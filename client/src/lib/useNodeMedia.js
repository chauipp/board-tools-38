import { useEffect, useRef } from "react";
import { startDrag } from "./drag-session.js";
import { CARD_W } from "./board-constants.js";
import { uploadBoardFile } from "./api.js";
import { withUploadedImage, withoutNodeImage } from "./node-image.js";
import { isUploadableImageType } from "../../../shared/board-files.js";
import { useLingui } from "@lingui/react/macro";

// Ảnh và PDF gắn vào thẻ: dán ảnh từ clipboard (listener paste gắn một lần), thả
// ảnh vào thẻ hoặc ra bảng, tải ảnh/PDF lên kho file của board, co giãn ảnh/PDF,
// gỡ ảnh. Trước nằm trong IdeaMap.jsx.
//
// Ảnh KHÔNG nhúng base64 vào board nữa (AGENTS.md: dữ liệu nhị phân lớn không
// nằm trong document MongoDB): tải lên cùng endpoint với PDF rồi node chỉ giữ
// node.imageFile = { fileId, name, size } (lib/node-image.js).
export function useNodeMedia({
  store, board, boardId, boardRef, role, roleRef, view, viewRef, viewportRef, selectedIdsRef, setBoard, setSelectedIds, recordHistory, saveNow, handleGroupResizeMouseDown
}) {
  const depsRef = useRef({});
  const { t } = useLingui();
  const finishGeom = (...a) => depsRef.current.finishGeom(...a);
  const publishGeom = (...a) => depsRef.current.publishGeom(...a);

  // Listener gắn MỘT lần và gọi handler của lượt render mới nhất qua ref, nên
  // applyImageToNode/createImageNode (và `t`, `store` chúng đọc) luôn hiện hành.
  const onPasteRef = useRef(null);
  useEffect(() => {
    onPasteRef.current = function onPaste(e) {
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (roleRef.current === "viewer") return;
      const current = boardRef.current;
      if (!current) return;
      const sel = selectedIdsRef.current;
      if (sel.size > 1) return;
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      if (!item) return;
      e.preventDefault();
      const file = item.getAsFile();
      if (!file) return;
      if (sel.size === 1) applyImageToNode(Array.from(sel)[0], file);
      else createImageNode(file);
    };
  });
  useEffect(() => {
    const onPaste = (e) => onPasteRef.current?.(e);
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  // Tải ảnh lên kho file; null nếu không được (đã báo người dùng). Cùng bảng mã
  // lỗi với PDF vì cùng endpoint, cùng hạn mức.
  async function uploadImage(file) {
    if (!isUploadableImageType(file?.type)) {
      window.alert(t`Định dạng ảnh này chưa được hỗ trợ.`);
      return null;
    }
    try {
      return await uploadBoardFile(boardId, file, { kind: "image" });
    } catch (err) {
      let msg = t`Không thể tải ảnh lên.`;
      if (err.code === "file_too_large") msg = t`Ảnh vượt giới hạn 30MB.`;
      else if (err.code === "storage_full") {
        msg = t`Kho file chung đã đầy (${err.used} / ${err.limit}). Xoá vài ảnh hoặc PDF không cần nữa rồi thử lại — dung lượng được trả lại sau khoảng một ngày.`;
      } else if (err.code === "user_quota_full") {
        msg = t`Bạn đã dùng hết phần dung lượng file của mình (${err.used} / ${err.limit}). Xoá vài ảnh hoặc PDF bạn đã tải lên rồi thử lại — dung lượng được trả lại sau khoảng một ngày.`;
      } else if (err.code === "too_many_uploads") {
        msg = t`Bạn vừa tải lên quá nhiều ảnh trong một giờ. Chờ một lát rồi thử lại.`;
      }
      window.alert(msg);
      return null;
    }
  }

  // Ảnh dán/thả vào thẻ: phần ghi vào board chạy SAU cú tải lên (vài trăm ms
  // tới vài giây), tức sau lượt render đã tạo ra hàm này — `board` đóng gói có
  // thể đã cũ. Nên phải đọc boardRef.current, và store.commit luôn truyền
  // `from: current` (không thì lịch sử ghi bằng `board` của lượt render cũ).
  // Thẻ có thể đã bị xoá trong lúc chờ: khi đó bỏ ảnh, không dựng lại thẻ.
  async function applyImageToNode(nodeId, file) {
    if (!boardRef.current?.nodes.some((n) => n.id === nodeId)) return;
    const uploaded = await uploadImage(file);
    if (!uploaded) return;
    const current = boardRef.current;
    if (!current || !current.nodes.some((n) => n.id === nodeId)) return;
    const next = { ...current, nodes: current.nodes.map((n) => (n.id === nodeId ? withUploadedImage(n, uploaded) : n)) };
    store.commit(next, { from: current });
  }

  // Cùng kỷ luật refs-only như applyImageToNode: được gọi từ listener "paste"
  // gắn-một-lần và sau cú tải lên. Vị trí giữa màn hình tính TRƯỚC khi tải, để
  // ảnh hiện ở chỗ người ta đang nhìn lúc dán.
  async function createImageNode(file, pos) {
    if (!boardRef.current || !viewportRef.current) return;
    let x, y;
    if (pos) {
      ({ x, y } = pos);
    } else {
      const rect = viewportRef.current.getBoundingClientRect();
      x = Math.round((rect.width / 2 - viewRef.current.panX) / viewRef.current.scale - CARD_W / 2);
      y = Math.round((rect.height / 2 - viewRef.current.panY) / viewRef.current.scale - 80);
    }
    const uploaded = await uploadImage(file);
    if (!uploaded) return;
    const current = boardRef.current;
    if (!current) return;
    const id = current.nextNodeId;
    const node = withUploadedImage({ id, title: t`Ảnh`, desc: "", tagId: null, statusId: null, x, y }, uploaded);
    const next = { ...current, nodes: [...current.nodes, node], nextNodeId: id + 1 };
    store.commit(next, { from: current });
    setSelectedIds(new Set([id]));
  }

  function handleImageDrop(e, nodeId) {
    e.preventDefault();
    e.stopPropagation();
    const f = Array.from(e.dataTransfer.files).find((x) => x.type.startsWith("image/"));
    if (f) applyImageToNode(nodeId, f);
  }

  // Thả file ảnh lên chỗ trống canvas → tạo thẻ ảnh tại điểm thả (thả lên thẻ
  // có sẵn do handleImageDrop xử lý và đã stopPropagation).
  function handleViewportImageDrop(e) {
    if (role === "viewer") return;
    const f = Array.from(e.dataTransfer?.files ?? []).find((x) => x.type.startsWith("image/") || x.type === "application/pdf");
    if (!f) return;
    e.preventDefault();
    const rect = viewportRef.current.getBoundingClientRect();
    const x = Math.round((e.clientX - rect.left - view.panX) / view.scale - CARD_W / 2);
    const y = Math.round((e.clientY - rect.top - view.panY) / view.scale - 40);
    if (f.type === "application/pdf") {
      uploadPdfFile(f, { x, y });
    } else {
      createImageNode(f, { x, y });
    }
  }

  async function uploadPdfFile(file, pos) {
    if (!boardRef.current) return;
    let pdf;
    try {
      pdf = await uploadBoardFile(boardId, file);
    } catch (err) {
      let msg = t`Không thể tải PDF lên.`;
      if (err.code === "file_too_large") msg = t`PDF vượt giới hạn 30MB.`;
      // Ba lỗi dưới đây dẫn tới ba việc phải làm khác nhau, nên không gộp
      // chung: kho chung đầy là chuyện cả nhóm; phần riêng đầy thì tự xoá là
      // xong; còn quá tay thì chỉ cần chờ.
      else if (err.code === "storage_full") {
        msg = t`Kho PDF chung đã đầy (${err.used} / ${err.limit}). Xoá vài thẻ PDF không cần nữa rồi thử lại — dung lượng được trả lại sau khoảng một ngày.`;
      } else if (err.code === "user_quota_full") {
        msg = t`Bạn đã dùng hết phần dung lượng PDF của mình (${err.used} / ${err.limit}). Xoá vài thẻ PDF bạn đã tải lên rồi thử lại — dung lượng được trả lại sau khoảng một ngày.`;
      } else if (err.code === "too_many_uploads") {
        msg = t`Bạn vừa tải lên quá nhiều PDF trong một giờ. Chờ một lát rồi thử lại.`;
      }
      window.alert(msg);
      return;
    }
    // Giữ như trước khi chuyển sang api.js: lỗi lúc dựng thẻ sau khi tải xong
    // cũng báo bằng alert, không thành promise bị từ chối mà không ai bắt.
    try {
      const current = boardRef.current;
      if (!current) return;
      const id = current.nextNodeId;
      const node = {
        id, title: pdf.name, desc: "", tagId: null, statusId: null,
        x: pos.x, y: pos.y, w: 420, pdfH: 500,
        pdf: { fileId: pdf.fileId, name: pdf.name, size: pdf.size }
      };
      const next = { ...current, nodes: [...current.nodes, node], nextNodeId: id + 1 };
      store.commit(next, { from: current });
      setSelectedIds(new Set([id]));
    } catch {
      window.alert(t`Không thể tải PDF lên.`);
    }
  }

  // Kéo góc ảnh đổi bề rộng thẻ (node.w); chiều cao ảnh theo tỉ lệ. Cùng
  // pattern với handleGroupResizeMouseDown: live update, 1 history entry lúc thả.
  function handleImageResizeMouseDown(e, nodeId) {
    const node = board.nodes.find((n) => n.id === nodeId);
    if (e.button !== 0 || !node || node.locked) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const scale = view.scale;
    const boardBeforeDrag = board;
    const startW = node.w || CARD_W;
    // Không có trần: kéo to tới đâu cũng được. Trần 560px cũ vô nghĩa từ khi ảnh
    // giữ nguyên độ phân giải gốc — ảnh 3000px vẫn nét ở 2000px, chặn ở 560 chỉ
    // là vứt đi phần dữ liệu đã lưu. MIN_W giữ lại để thẻ không co về 0 rồi mất
    // luôn chỗ để bấm vào.
    const MIN_W = 140;
    let latest = board;
    let moved = false;

    const onMove = (ev) => {
      const dx = (ev.clientX - startX) / scale;
      if (Math.abs(dx) > 0.5) moved = true;
      const w = Math.max(MIN_W, Math.round(startW + dx));
      setBoard((prev) => {
        const next = { ...prev, nodes: prev.nodes.map((n) => (n.id === node.id ? { ...n, w } : n)) };
        latest = next;
        return next;
      });
      if (moved) publishGeom({ nodes: [{ id: node.id, x: node.x, y: node.y, w }] });
    };
    function onUp() {
      if (!moved) return;
      recordHistory(boardBeforeDrag);
      finishGeom({ nodes: latest.nodes.filter((n) => n.id === node.id) });
      saveNow(latest);
    }
    startDrag(e, { onMove, onEnd: onUp });
  }

  // Khung PDF cần kéo cả hai chiều: chiều rộng quyết định cỡ trang, chiều cao
  // là cửa sổ đọc/scroll của tài liệu. Khác ảnh (giữ tỉ lệ), nên không dùng lại
  // tay cầm ảnh chỉ kéo ngang.
  function handlePdfResizeMouseDown(e, nodeId) {
    const node = board.nodes.find((n) => n.id === nodeId);
    if (e.button !== 0 || !node?.pdf || node.locked) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX, startY = e.clientY;
    const scale = view.scale;
    const boardBeforeDrag = board;
    const startW = node.w || 420, startH = node.pdfH || 500;
    let latest = board;
    let moved = false;
    const onMove = (ev) => {
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) moved = true;
      const w = Math.max(260, Math.round(startW + dx));
      const pdfH = Math.max(220, Math.round(startH + dy));
      setBoard((prev) => {
        const next = { ...prev, nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, w, pdfH } : n)) };
        latest = next;
        return next;
      });
      if (moved) publishGeom({ nodes: [{ id: node.id, x: node.x, y: node.y, w, h: pdfH }] });
    };
    function onUp() {
      if (!moved) return;
      recordHistory(boardBeforeDrag);
      finishGeom({
        nodes: latest.nodes
          .filter((n) => n.id === node.id)
          .map((n) => ({ ...n, h: n.pdfH }))
      });
      saveNow(latest);
    }
    startDrag(e, { onMove, onEnd: onUp });
  }

  function removeNodeImage(id) {
    store.commit({
      ...board,
      nodes: board.nodes.map((n) => (n.id === id ? withoutNodeImage(n) : n))
    });
  }

  return {
    applyImageToNode, createImageNode, handleImageDrop, handleViewportImageDrop, uploadPdfFile, handleImageResizeMouseDown, handlePdfResizeMouseDown, removeNodeImage,
    bind: (d) => { depsRef.current = d; }
  };
}
