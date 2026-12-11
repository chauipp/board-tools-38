import { useEffect, useState, useRef } from "react";
import { edgesMatch, screenToCanvas } from "./board-geometry.js";
import { startDrag } from "./drag-session.js";
import { clearBridge, setBridge, setBridgeStyle } from "./edge-crossings.js";
import { LAYER_PLAY, addEdgeToLayer, inLayer, layersOf, removeEdgeFromLayer } from "./board-layers.js";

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

  // Bật "Nối ý tưởng" mà vẫn còn ở mode Vẽ thì vô dụng: `.ink-capture` phủ
  // kín viewport ở mode Vẽ và nuốt hết click lên thẻ, nên không bấm chọn
  // được thẻ nguồn/đích nào — bật lên rồi coi như chết. Bật link mode phải
  // kéo về mode Chuột (select) trước; tắt link mode thì giữ nguyên mode hiện
  // tại. Dùng chung cho cả phím tắt `l` và nút trên ToolRail.
  function toggleLinkMode() {
    const turningOn = !linkMode;
    if (turningOn) enterMode("select");
    setLinkMode(turningOn);
    setPendingSource(null);
  }

  // Nút "Nối" trên thanh của thẻ đang chọn (CardSelectBar.jsx): bật chế độ nối
  // với thẻ đó đã là thẻ bắt đầu, và chỉ cho MỘT lần nối — bấm thẻ đích (hoặc
  // bấm lại thẻ bắt đầu để thôi) là chế độ nối tự tắt. Khác nút Nối thẻ trên
  // thanh công cụ, vốn ở lại cho tới khi người dùng thoát.
  const linkOnceRef = useRef(false);
  function startLinkFrom(nodeId) {
    enterMode("select");
    setLinkMode(true);
    setPendingSource(nodeId);
    linkOnceRef.current = true;
  }
  useEffect(() => {
    if (!linkMode) linkOnceRef.current = false;
    else if (linkOnceRef.current && pendingSource == null) { linkOnceRef.current = false; setLinkMode(false); }
  }, [linkMode, pendingSource]);

  // Một lượt kéo dây (CQ-37: trước đây ba bản chép): vẽ dây nháp theo con trỏ,
  // đánh dấu thẻ/khung đang nằm dưới nó, thả ra trên một đích thì `onDrop(t)`.
  // - isSelf(t)     đích không hợp lệ (chính đầu dây đang cố định)
  // - showDraft(p)  vẽ dây nháp tới điểm canvas p; clearDraft() bỏ nó
  // - onClick()     có thì: chưa kéo quá `threshold` mà đã nhả là một cú bấm
  // pointercancel: bỏ dây nháp, không nối và không gọi onClick.
  // Trả false khi không phải chuột trái (không bắt đầu gì).
  // - accepts(t)   đích có nhận được dây này không (mặc định: mọi thẻ/khung
  //                 thuộc lớp đang xem, xem linkable)
  function startLinkDrag(e, { isSelf, accepts = linkable, showDraft, clearDraft, onDrop, onClick, threshold = 0 }) {
    if (e.button !== 0) return false;
    e.preventDefault();
    e.stopPropagation();
    const rect = viewportRef.current.getBoundingClientRect();
    function targetAt(clientX, clientY) {
      const t = entityAtPoint(clientX, clientY);
      return t && !isSelf(t) && accepts(t) ? t : null;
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

  // Lớp Làm / Chơi: dây chỉ nối được những thứ thuộc lớp đang xem. Thẻ đang mờ
  // (thuộc lớp kia) không phải đích; khung không có lớp nên chỉ nối được ở chế
  // độ Làm — dây chơi nối thẻ với thẻ.
  const layerMode = () => store.layerModeRef.current;
  function inLayers(t, layers) {
    if (t.kind === "group") return layers.every((layer) => layer !== LAYER_PLAY);
    const node = latest().nodes.find((n) => n.id === t.id);
    return !!node && layers.every((layer) => inLayer(node, layer));
  }
  const linkable = (t) => inLayers(t, [layerMode()]);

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
      // Đầu mới phải thuộc MỌI lớp của dây: dây thuộc cả hai lớp mà cắm vào một
      // thẻ chỉ thuộc lớp Làm thì nó rơi khỏi lớp Chơi mà không ai bảo.
      accepts: (t) => inLayers(t, layersOf(edge)),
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

  // Nối hai thứ ở LỚP ĐANG XEM: đã có dây thuộc lớp này giữa chúng thì gỡ dây
  // khỏi lớp (dây chỉ thuộc lớp này thì xoá); có dây đúng chiều nhưng chỉ thuộc
  // lớp kia thì thêm nó vào lớp này (không vẽ thêm một dây trùng); không thì
  // tạo dây mới — commit gắn lớp cho nó (lib/board-layers.js: stampNewItems).
  function toggleEdge(a, aKind, b, bKind) {
    const current = latest();
    const layer = layerMode();
    if (!linkable({ id: a, kind: aKind }) || !linkable({ id: b, kind: bKind })) return;
    const between = current.edges.filter((e) => edgesMatch(e, a, aKind, b, bKind));
    const existing = between.find((e) => inLayer(e, layer));
    const sameWay = between.find((e) => e.from === a && (e.fromKind || "node") === aKind && e.to === b && (e.toKind || "node") === bKind);
    if (existing) {
      store.commit(removeEdgeFromLayer(current, existing.id, layer), { from: current });
    } else if (sameWay) {
      store.commit(addEdgeToLayer(current, sameWay.id, layer), { from: current });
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
    linkMode, setLinkMode, pendingSource, setPendingSource, linkDraft, setLinkDraft, edgeMenu, setEdgeMenu, crossingMenu, setCrossingMenu, bridgeEdges, restyleBridge, unbridgeEdges, edgeDrag, setEdgeDrag, toggleLinkMode, startLinkFrom, handleConnectorMouseDown, handleGroupConnectorMouseDown, handleEdgeEndpointMouseDown, toggleEdge, updateEdge, deleteEdge,
    bind: (d) => { depsRef.current = d; }
  };
}
