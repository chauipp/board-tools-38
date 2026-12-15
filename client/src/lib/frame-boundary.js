import { DEFAULT_LAYER, inLayer } from "../../../shared/board-layers.js";
import { pointInRect } from "./board-geometry.js";
import { itemsBounds } from "./selection-box.js";

const RESIST_PX = 10;
const HIGHLIGHT_PX = 36;

// Chỉ xét cạnh mà tâm đi qua. Giữ tâm bên cũ tới khi con trỏ vượt đủ xa,
// vẫn cho trượt dọc cạnh. Chừa 1 đơn vị để làm tròn không đổi phía của tâm.
function holdAxis(outside, target, min, max, entering, limit) {
  const edge = outside < min ? min : outside > max ? max : null;
  if (edge == null || Math.abs(target - edge) > limit) return target;
  const sign = edge === min ? -1 : 1;
  return edge + (entering ? sign : -sign);
}

// Tính tâm một lần cho cả cụm. Dùng vị trí vừa hiển thị làm mốc nhận biết
// chiều đi, còn độ dời luôn tính từ lúc nhấn, kể cả khi kéo ngược nhiều lần.
export function createFrameBoundary(board, selection, sizeOf, scale, layer = DEFAULT_LAYER) {
  const frames = board.groups.filter((g) => !selection.groupIds?.has(g.id) && inLayer(g, layer));
  const bounds = frames.length && itemsBounds(board, selection, sizeOf);
  if (!bounds) return (dx, dy, free, snap) => ({ dx: dx + (snap?.dx || 0), dy: dy + (snap?.dy || 0), crossing: null });
  const cx = bounds.x + bounds.w / 2, cy = bounds.y + bounds.h / 2;
  let lastX = cx, lastY = cy;
  let crossing = null, flashX, flashY, held = false;

  return (dx, dy, free = false, snap) => {
    const x = cx + dx, y = cy + dy;
    let nextX = dx + (snap?.dx || 0), nextY = dy + (snap?.dy || 0);
    // Đổi ý khi còn bị cản thì tắt ngay. Khi đã qua biên, giữ viền thêm
    // một quãng ngắn để một nhịp chuột nhanh cũng có tín hiệu.
    if (held || (crossing && Math.hypot(x - flashX, y - flashY) * scale > HIGHLIGHT_PX)) crossing = null;
    held = false;
    for (const frame of frames) {
      const entering = !pointInRect(lastX, lastY, frame);
      // Đường gióng có thể bắt tâm lên biên trước khi chuột tới, hoặc giữ
      // tâm lại đúng trên biên lúc ra. Kiểm cả hai để không hụt tín hiệu.
      const rawCrossed = pointInRect(x, y, frame) === entering;
      if (!rawCrossed && pointInRect(cx + nextX, cy + nextY, frame) !== entering) continue;
      crossing = { id: frame.id, direction: entering ? "enter" : "exit" };
      flashX = x;
      flashY = y;
      if (!free) {
        const limit = RESIST_PX / scale;
        const tx = rawCrossed ? x : cx + nextX, ty = rawCrossed ? y : cy + nextY;
        const heldX = holdAxis(entering ? lastX : tx, tx, frame.x, frame.x + frame.w, entering, limit);
        const heldY = holdAxis(entering ? lastY : ty, ty, frame.y, frame.y + frame.h, entering, limit);
        if (heldX !== tx) nextX = heldX - cx;
        if (heldY !== ty) nextY = heldY - cy;
        held = heldX !== tx || heldY !== ty;
      }
      break;
    }
    lastX = cx + nextX;
    lastY = cy + nextY;
    return { dx: nextX, dy: nextY, crossing };
  };
}

// Viền sống đúng một phiên kéo, không nằm trong dữ liệu lưu hay gói geom.
export function createFrameFeedback(viewport) {
  let element = null;
  let active = null;
  return (crossing = null) => {
    if (crossing?.id === active?.id && crossing?.direction === active?.direction) return;
    if (element) delete element.dataset.frameCrossing;
    active = crossing;
    element = crossing && viewport.querySelector(`.frame-box[data-group-id="${crossing.id}"]`);
    if (element) element.dataset.frameCrossing = crossing.direction;
  };
}
