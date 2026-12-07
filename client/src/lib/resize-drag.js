import { startDrag } from "./drag-session.js";

// Kéo góc đổi cỡ một khung hay một thẻ (ảnh, PDF). CQ-37: trước đây ba bản
// chép (useGroupInteractions, useNodeMedia ×2). Board đổi trực tiếp từng nhịp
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
