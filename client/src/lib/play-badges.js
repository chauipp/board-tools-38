// @ts-check
// Chỗ đặt vòng số trên dây của lớp Chơi.
//
// Vòng số nằm ở giữa dây. Hai dây cắt nhau ở giữa, hay một dây ngắn mà giữa dây
// sát đầu mũi tên, thì vòng số đè lên nhau hoặc đè lên mũi tên. Hàm thuần ở đây
// trượt vòng số dọc theo CHÍNH dây của nó tới chỗ trống gần giữa nhất.

/** Bán kính vòng số (đơn vị canvas). */
export const PLAY_BADGE_R = 12;
/** Khe hở tối thiểu giữa hai vòng số. */
const GAP = 3;
/** Chiều dài phần mũi tên cần chừa ở đầu dây (marker 5× nét, nét ~2px). */
const ARROW_CLEAR = 11;
// Thử từ giữa dây ra hai phía. Không ra sát hai đầu: ở đó là thẻ.
const FRACTIONS = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];

/** @typedef {{ x: number, y: number }} Point */
/** @typedef {{ points: Point[], length: number, end: Point, label: Point }} RouteLike */

/**
 * Điểm nằm ở `fraction` (0–1) chiều dài của đường gấp khúc `points`.
 * @param {Point[]} points @param {number} length @param {number} fraction
 * @returns {Point}
 */
export function pointAlong(points, length, fraction) {
  if (!points.length) return { x: 0, y: 0 };
  let remaining = Math.max(0, Math.min(1, fraction)) * length;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (seg > 0 && remaining <= seg) {
      const t = remaining / seg;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    remaining -= seg;
  }
  return points[points.length - 1];
}

// Lưới băm không gian: mỗi lần thử chỉ so với vật cản ở 9 ô quanh điểm, nên
// vài nghìn dây chơi vẫn tuyến tính (so từng cặp là bình phương).
const CELL = 48;
const cellKey = (/** @type {number} */ cx, /** @type {number} */ cy) => cx + "," + cy;

/** @param {Map<string, { p: Point, clear: number }[]>} grid @param {Point} p @param {number} clear */
function addObstacle(grid, p, clear) {
  const key = cellKey(Math.floor(p.x / CELL), Math.floor(p.y / CELL));
  const bucket = grid.get(key);
  if (bucket) bucket.push({ p, clear }); else grid.set(key, [{ p, clear }]);
}

// Khoảng hở nhỏ nhất tới các vật cản quanh `p` (âm = đang đè lên nhau).
/** @param {Map<string, { p: Point, clear: number }[]>} grid @param {Point} p */
function slack(grid, p) {
  let best = Infinity;
  const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (const o of grid.get(cellKey(cx + dx, cy + dy)) || []) {
        const d = Math.hypot(o.p.x - p.x, o.p.y - p.y) - o.clear;
        if (d < best) best = d;
      }
    }
  }
  return best;
}

/**
 * Vị trí vòng số cho từng dây. `items` theo thứ tự ưu tiên (dây tạo trước giữ
 * chỗ giữa dây của mình). `tips`: đầu mũi tên của MỌI dây đang vẽ có mũi tên —
 * vòng số không đè lên chúng.
 * @param {{ id: number, route: RouteLike }[]} items
 * @param {Point[]} [tips]
 * @param {number} [radius]
 * @returns {Map<number, Point>}
 */
export function placePlayBadges(items, tips = [], radius = PLAY_BADGE_R) {
  /** @type {Map<string, { p: Point, clear: number }[]>} */
  const grid = new Map();
  for (const tip of tips) addObstacle(grid, tip, radius + ARROW_CLEAR);
  /** @type {Map<number, Point>} */
  const out = new Map();
  for (const { id, route } of items) {
    if (!route?.points?.length) continue;
    let best = route.label || pointAlong(route.points, route.length, 0.5);
    let bestSlack = -Infinity;
    for (const fraction of FRACTIONS) {
      const p = fraction === 0.5 && route.label ? route.label : pointAlong(route.points, route.length, fraction);
      const s = slack(grid, p);
      if (s >= 0) { best = p; bestSlack = s; break; }
      // Không chỗ nào trống hẳn: lấy chỗ ít đè nhất.
      if (s > bestSlack) { best = p; bestSlack = s; }
    }
    out.set(id, best);
    addObstacle(grid, best, radius * 2 + GAP);
  }
  return out;
}
