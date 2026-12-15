import { startDrag } from "./drag-session.js";
import { createFrameResize } from "./frame-resize.js";

// Kéo góc đổi cỡ một thẻ (ảnh, PDF). Board đổi trực tiếp từng nhịp
// (setBoard) và phát qua kênh geom; lúc thả mới ghi MỘT bước lịch sử và lưu.
// Bấm mà không kéo thì không làm gì.
//
// - collection      "groups" | "nodes"
// - item            vật bị kéo, đọc lúc bấm
// - scale           tỉ lệ zoom lúc bấm (quãng kéo đổi từ pixel màn hình sang canvas)
// - resize(dx, dy)  các trường cỡ mới theo quãng kéo, ví dụ { w, h }
// - axes            "xy" | "x": quãng kéo theo trục nào thì tính là đã kéo
//                   (ảnh chỉ kéo ngang, kéo dọc không đổi gì)
// - toGeom(fields)  đổi trường cỡ trong board sang trường của kênh geom
//                   (PDF lưu chiều cao ở pdfH, kênh geom đọc h)
export function startResizeDrag(e, {
  board, scale, collection, item, resize, axes = "xy", toGeom = (fields) => fields,
  setBoard, publishGeom, finishGeom, recordHistory, saveNow
}) {
  const startX = e.clientX, startY = e.clientY;
  let latest = board;
  let moved = false;

  const onMove = (ev) => {
    const dx = (ev.clientX - startX) / scale;
    const dy = (ev.clientY - startY) / scale;
    if (Math.abs(dx) > 0.5 || (axes === "xy" && Math.abs(dy) > 0.5)) moved = true;
    const fields = resize(dx, dy);
    setBoard((prev) => {
      const next = { ...prev, [collection]: prev[collection].map((it) => (it.id === item.id ? { ...it, ...fields } : it)) };
      latest = next;
      return next;
    });
    if (moved) publishGeom({ [collection]: [{ id: item.id, x: item.x, y: item.y, ...toGeom(fields) }] });
  };
  function onUp() {
    if (!moved) return;
    recordHistory(board);
    finishGeom({ [collection]: latest[collection].filter((it) => it.id === item.id).map((it) => ({ ...it, ...toGeom(it) })) });
    saveNow(latest);
  }
  startDrag(e, { onMove, onEnd: onUp });
}

// Hai bố cục từ cùng một snapshot giữ nguyên thứ tự. Board đang xem có thể đã
// thêm, xoá hoặc đổi thứ tự phần tử nên chỉ ghép theo id và trường hình học.
const geometry = { groups: ["x", "y", "w", "h"], nodes: ["x", "y"], drawings: ["pts"] };
function sameGeometryValue(a, b) {
  return a === b || (Array.isArray(a) && a.length === b?.length && a.every((v, i) => v === b[i]));
}

function applyGeometry(current, from, to) {
  if (from === to) return current;
  if (current === from) return to;
  let next = current;
  for (const [key, fields] of Object.entries(geometry)) {
    if (from[key] === to[key]) continue;
    const changes = new Map();
    to[key].forEach((item, i) => {
      const before = from[key][i];
      if (before !== item) changes.set(item.id, { before, item });
    });
    if (!changes.size) continue;
    let changed = false;
    const items = current[key].map(value => {
      const change = changes.get(value.id);
      if (!change || value.locked) return value;
      const { before, item } = change;
      let result = value;
      for (const field of fields) {
        if (before[field] === item[field] || !sameGeometryValue(value[field], before[field])) continue;
        if (result === value) result = { ...value };
        result[field] = item[field];
      }
      if (result !== value) changed = true;
      return result;
    });
    if (changed) next = { ...next, [key]: items };
  }
  return next;
}

export function startFrameResizeDrag(e, { store, groupId, direction, scale, sizeOf, publishGeom, finishGeom }) {
  const start = store.boardRef.current;
  const resize = createFrameResize(start, groupId, direction, sizeOf);
  const movedNodes = new Set();
  const movedGroups = new Set([groupId]);
  let base = start, layout = start, preview = start;
  let published = false;

  function update(target) {
    const current = store.boardRef.current;
    // Nếu có sửa đổi chen vào, gỡ riêng phần xem trước khỏi bản mới nhất
    // để khi hoàn tác vẫn giữ các sửa đổi đó.
    if (current !== preview) base = applyGeometry(current, layout, start);
    const group = base.groups.find(g => g.id === groupId);
    layout = !group || group.locked ? start : target;
    preview = applyGeometry(base, start, layout);
    if (preview !== current) store.preview(preview);
  }

  function payload() {
    return {
      groups: preview.groups.filter(g => movedGroups.has(g.id)),
      nodes: preview.nodes.filter(n => movedNodes.has(n.id))
    };
  }

  function onMove(ev, { startX, startY }) {
    const target = resize((ev.clientX - startX) / scale, (ev.clientY - startY) / scale);
    if (!published && target === start) return;
    // Gửi cả thẻ quay về chỗ cũ để xoá vị trí tạm ở máy người xem.
    target.nodes.forEach((n, i) => { if (n !== start.nodes[i]) movedNodes.add(n.id); });
    target.groups.forEach((g, i) => { if (g !== start.groups[i]) movedGroups.add(g.id); });
    update(target);
    if (!published && preview === base) return;
    published = true;
    publishGeom(payload());
  }

  function onEnd() {
    if (!published) return;
    if (store.boardRef.current !== preview) update(layout);
    finishGeom(payload());
    if (preview !== base) store.commit(preview, { from: base });
  }
  startDrag(e, { onMove, onEnd, blur: "end" });
}
