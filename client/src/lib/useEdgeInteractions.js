import { useState, useRef } from "react";
import { edgesMatch, screenToCanvas } from "./board-geometry.js";
import { startDrag } from "./drag-session.js";
import { clearBridge, setBridge, setBridgeStyle } from "./edge-crossings.js";

// Dây nối giữa thẻ/khung: chế độ nối (linkMode/pendingSource), kéo dây mới từ
// connector của thẻ hoặc khung, kéo đầu dây có sẵn sang chỗ khác, menu dây và
// thêm/sửa/xoá dây. Trước nằm trong IdeaMap.jsx. createLinkedNode, enterMode,
// entityAtPoint gắn qua bind() mỗi lượt render.
export function useEdgeInteractions({
  store, board, setSelectedEdgeIds, setDropTargetId, viewRef, viewportRef
}) {
  const depsRef = useRef({});
  const createLinkedNode = (...a) => depsRef.current.createLinkedNode(...a);
  const enterMode = (...a) => depsRef.current.enterMode(...a);
  const entityAtPoint = (...a) => depsRef.current.entityAtPoint(...a);

  const [linkMode, setLinkMode] = useState(false);
  const [pendingSource, setPendingSource] = useState(null);
  const [linkDraft, setLinkDraft] = useState(null);
  const [edgeMenu, setEdgeMenu] = useState(null); // { id, x, y } | null
  // Menu ở giao điểm hai dây: { a, b, x, y } (a là dây đang rê chuột) | null.
  const [crossingMenu, setCrossingMenu] = useState(null);
  const [edgeDrag, setEdgeDrag] = useState(null); // { edgeId, end: "from"|"to", fixedKind, fixedId, x, y } | null

  // Bật "Nối ý tưởng" mà vẫn còn ở mode Sửa thì vô dụng: `.ink-capture` phủ
  // kín viewport ở mode Sửa và nuốt hết click lên thẻ, nên không bấm chọn
  // được thẻ nguồn/đích nào — bật lên rồi coi như chết. Bật link mode phải
  // kéo về mode Chuột (select) trước; tắt link mode thì giữ nguyên mode hiện
  // tại. Dùng chung cho cả phím tắt `l` và nút trên ToolRail.
  function toggleLinkMode() {
    const turningOn = !linkMode;
    if (turningOn) enterMode("select");
    setLinkMode(turningOn);
    setPendingSource(null);
  }

  // Một lượt kéo dây (CQ-37: trước đây ba bản chép): vẽ dây nháp theo con trỏ,
  // đánh dấu thẻ/khung đang nằm dưới nó, thả ra trên một đích thì `onDrop(t)`.
  // - isSelf(t)     đích không hợp lệ (chính đầu dây đang cố định)
  // - showDraft(p)  vẽ dây nháp tới điểm canvas p; clearDraft() bỏ nó
  // - onClick()     có thì: chưa kéo quá `threshold` mà đã nhả là một cú bấm
  // pointercancel: bỏ dây nháp, không nối và không gọi onClick.
  // Trả false khi không phải chuột trái (không bắt đầu gì).
  function startLinkDrag(e, { isSelf, showDraft, clearDraft, onDrop, onClick, threshold = 0 }) {
    if (e.button !== 0) return false;
    e.preventDefault();
    e.stopPropagation();
    const rect = viewportRef.current.getBoundingClientRect();
    function targetAt(clientX, clientY) {
      const t = entityAtPoint(clientX, clientY);
      return t && !isSelf(t) ? t : null;
    }
    // rAF: mỗi nhịp gọi document.elementFromPoint — một phép hit-test buộc
    // trình duyệt tính lại layout. Ở tần số chuột thô đó là vài trăm lần/giây.
    const onMove = (ev) => {
      showDraft(screenToCanvas(ev.clientX, ev.clientY, rect, viewRef.current));
      const t = targetAt(ev.clientX, ev.clientY);
      setDropTargetId(t ? { id: t.id, kind: t.kind } : null);
    };
    function clear() { clearDraft(); setDropTargetId(null); }
    function onUp(ev, session) {
      if (onClick && !session.moved) { onClick(); return; }
      clear();
      const t = targetAt(ev.clientX, ev.clientY);
      if (t) onDrop(t);
    }
    startDrag(e, { onMove, onEnd: onUp, onCancel: clear, release: "cancel", threshold });
    return true;
  }

  // Kéo từ connector của thẻ: thả lên thẻ/khung khác thì nối; chỉ bấm (chưa
  // kéo quá 5px) thì tạo thẻ nối tiếp theo hướng của connector.
  function handleConnectorMouseDown(e, nodeId, direction) {
    startLinkDrag(e, {
      threshold: 5,
      isSelf: (t) => t.kind === "node" && t.id === nodeId,
      showDraft: (p) => setLinkDraft({ fromId: nodeId, fromKind: "node", x: p.x, y: p.y }),
      clearDraft: () => setLinkDraft(null),
      onDrop: (t) => toggleEdge(nodeId, "node", t.id, t.kind),
      onClick: () => createLinkedNode(nodeId, direction)
    });
  }

  function handleGroupConnectorMouseDown(e, groupId) {
    startLinkDrag(e, {
      isSelf: (t) => t.kind === "group" && t.id === groupId,
      showDraft: (p) => setLinkDraft({ fromId: groupId, fromKind: "group", x: p.x, y: p.y }),
      clearDraft: () => setLinkDraft(null),
      onDrop: (t) => toggleEdge(groupId, "group", t.id, t.kind)
    });
  }

  // Cầm một đầu dây có sẵn và kéo sang thẻ/khung khác để đổi hướng nối. Khung
  // (group) là điểm đến hợp lệ y hệt thẻ — cả hai đi qua entityAtPoint chung.
  function handleEdgeEndpointMouseDown(e, edge, end) {
    const fixedKind = end === "from" ? (edge.toKind || "node") : (edge.fromKind || "node");
    const fixedId = end === "from" ? edge.to : edge.from;
    const started = startLinkDrag(e, {
      isSelf: (t) => t.id === fixedId && t.kind === fixedKind,
      showDraft: (p) => setEdgeDrag({ edgeId: edge.id, end, fixedKind, fixedId, x: p.x, y: p.y }),
      clearDraft: () => setEdgeDrag(null),
      onDrop: (t) => updateEdge(edge.id, end === "from" ? { from: t.id, fromKind: t.kind } : { to: t.id, toKind: t.kind })
    });
    if (started) setEdgeMenu(null);
  }

  // Đọc board MỚI NHẤT (boardRef), không phải `board` đóng gói (U-9): kéo dây
  // gọi các hàm này từ onUp của lượt render lúc pointerdown, và board:update
  // của người khác về giữa cú kéo thì `board` đó đã cũ — dựng `next` từ nó rồi
  // PUT là đè mất thay đổi của người kia. Cùng kỷ luật với commitStroke.
  const latest = () => store.boardRef.current ?? board;

  function toggleEdge(a, aKind, b, bKind) {
    const current = latest();
    const existing = current.edges.find((e) => edgesMatch(e, a, aKind, b, bKind));
    if (existing) {
      store.commit({ ...current, edges: current.edges.filter((e) => e.id !== existing.id) }, { from: current });
    } else {
      const edge = { id: current.nextEdgeId, from: a, fromKind: aKind, to: b, toKind: bKind, ...(current.kind === "game-design" ? { relation: "depends-on" } : {}) };
      store.commit({ ...current, edges: [...current.edges, edge], nextEdgeId: current.nextEdgeId + 1 }, { from: current });
    }
  }

  function updateEdge(id, patch) {
    const current = latest();
    store.commit({ ...current, edges: current.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)) }, { from: current });
  }

  // Cầu vượt: dây `overId` vượt lên dây `underId` ở mọi chỗ hai dây cắt nhau.
  // Là một lần sửa board như mọi lần sửa dây khác: lưu, đồng bộ, hoàn tác được.
  function commitEdges(change) {
    const current = latest();
    const edges = change(current.edges);
    if (edges !== current.edges) store.commit({ ...current, edges }, { from: current });
  }

  // `style` chọn sẵn ở menu khi cặp chưa có cầu; thiếu thì giữ kiểu đang có.
  function bridgeEdges(overId, underId, style) {
    commitEdges((edges) => setBridge(edges, overId, underId, style));
    setCrossingMenu(null);
  }

  // Đổi kiểu cầu của cặp (vòm / viền nền); menu vẫn mở để so hai kiểu.
  function restyleBridge(a, b, style) {
    commitEdges((edges) => setBridgeStyle(edges, a, b, style));
  }

  function unbridgeEdges(a, b) {
    commitEdges((edges) => clearBridge(edges, a, b));
    setCrossingMenu(null);
  }

  function deleteEdge(id) {
    const current = latest();
    store.commit({ ...current, edges: current.edges.filter((e) => e.id !== id) }, { from: current });
    setEdgeMenu(null);
    setSelectedEdgeIds((prev) => { if (!prev.has(id)) return prev; const next = new Set(prev); next.delete(id); return next; });
  }

  return {
    linkMode, setLinkMode, pendingSource, setPendingSource, linkDraft, setLinkDraft, edgeMenu, setEdgeMenu, crossingMenu, setCrossingMenu, bridgeEdges, restyleBridge, unbridgeEdges, edgeDrag, setEdgeDrag, toggleLinkMode, handleConnectorMouseDown, handleGroupConnectorMouseDown, handleEdgeEndpointMouseDown, toggleEdge, updateEdge, deleteEdge,
    bind: (d) => { depsRef.current = d; }
  };
}
