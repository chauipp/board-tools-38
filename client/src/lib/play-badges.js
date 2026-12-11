// @ts-check
// Chỗ đặt vòng số trên dây của lớp Chơi.
//
// Trượt vòng số dọc theo dây của nó để tránh vòng số, mũi tên và thân dây khác.

/** Bán kính vòng số (đơn vị canvas). */
export const PLAY_BADGE_R = 12;
const MIN_SCREEN_DIAMETER = 20;
const MAX_SCREEN_DIAMETER = 32;

/** Hệ số bù kích thước nhãn khi canvas bị thu phóng. @param {number} zoom */
export function playBadgeScale(zoom) {
  const diameter = PLAY_BADGE_R * 2 * zoom;
  return Math.max(MIN_SCREEN_DIAMETER, Math.min(MAX_SCREEN_DIAMETER, diameter)) / diameter;
}
/** Khe hở tối thiểu giữa hai vòng số. */
const GAP = 3;
/** Chiều dài phần mũi tên cần chừa ở đầu dây (marker 5× nét, nét ~2px). */
const ARROW_CLEAR = 11;
// Thử từ giữa dây ra hai phía. Không ra sát hai đầu: ở đó là thẻ.
const FRACTIONS = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];

/** @typedef {{ x: number, y: number }} Point */
/** @typedef {{ points: Point[], length: number, end: Point, label: Point }} RouteLike */
/** @typedef {{ id: number, route: RouteLike, label?: string }} BadgeRoute */
/** @typedef {{ id: number, a: Point, dx: number, dy: number, squared: number }} Segment */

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

// Lưới băm không gian: chỉ xét các ô quanh vị trí thử.
const CELL = 48;
const cellKey = (/** @type {number} */ cx, /** @type {number} */ cy) => cx + "," + cy;

/** @param {BadgeRoute[]} routes */
function indexSegments(routes) {
  /** @type {Map<string, Segment[]>} */
  const grid = new Map();
  for (const { id, route } of routes) {
    const points = route?.points || [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      // Chia đoạn dài để đường chéo không lấp cả hình chữ nhật bao quanh.
      const count = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / CELL));
      const dx = (b.x - a.x) / count, dy = (b.y - a.y) / count;
      const squared = dx * dx + dy * dy;
      if (!squared) continue;
      for (let part = 0; part < count; part++) {
        const start = { x: a.x + dx * part, y: a.y + dy * part };
        const end = { x: start.x + dx, y: start.y + dy };
        const segment = { id, a: start, dx, dy, squared };
        for (let x = Math.floor(Math.min(start.x, end.x) / CELL); x <= Math.floor(Math.max(start.x, end.x) / CELL); x++) {
          for (let y = Math.floor(Math.min(start.y, end.y) / CELL); y <= Math.floor(Math.max(start.y, end.y) / CELL); y++) {
            const key = cellKey(x, y);
            const bucket = grid.get(key);
            if (bucket) bucket.push(segment); else grid.set(key, [segment]);
          }
        }
      }
    }
  }
  return grid;
}

/** @param {Map<string, Segment[]>} grid @param {Point} p @param {number} id @param {number} clear */
function wireSlack(grid, p, id, clear) {
  let bestSquared = clear * clear;
  for (let x = Math.floor((p.x - clear) / CELL); x <= Math.floor((p.x + clear) / CELL); x++) {
    for (let y = Math.floor((p.y - clear) / CELL); y <= Math.floor((p.y + clear) / CELL); y++) {
      for (const segment of grid.get(cellKey(x, y)) || []) {
        if (segment.id === id) continue;
        const { a, dx, dy, squared } = segment;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / squared));
        const px = p.x - a.x - t * dx, py = p.y - a.y - t * dy;
        const distanceSquared = px * px + py * py;
        if (distanceSquared < 1e-12) return -clear;
        bestSquared = Math.min(bestSquared, distanceSquared);
      }
    }
  }
  return Math.sqrt(bestSquared) - clear;
}

/** @param {Map<string, { p: Point, clear: number }[]>} grid @param {Point} p @param {number} clear */
function addObstacle(grid, p, clear) {
  const key = cellKey(Math.floor(p.x / CELL), Math.floor(p.y / CELL));
  const bucket = grid.get(key);
  if (bucket) bucket.push({ p, clear }); else grid.set(key, [{ p, clear }]);
}

// Khoảng hở nhỏ nhất tới các vật cản quanh `p` (âm = đang đè lên nhau).
/** @param {Map<string, { p: Point, clear: number }[]>} grid @param {Point} p @param {number} reach */
function slack(grid, p, reach) {
  let best = Infinity;
  const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL);
  for (let dx = -reach; dx <= reach; dx++) {
    for (let dy = -reach; dy <= reach; dy++) {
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
 * @param {BadgeRoute[]} items
 * @param {Point[]} [tips]
 * @param {number} [radius]
 * @param {BadgeRoute[]} [routes] Dây đang vẽ, kể cả dây không có nhãn.
 * @returns {Map<number, Point>}
 */
export function placePlayBadges(items, tips = [], radius = PLAY_BADGE_R, routes = items) {
  /** @type {Map<number, Point>} */
  const out = new Map();
  if (items.length === 0) return out;
  /** @type {Map<string, { p: Point, clear: number }[]>} */
  const grid = new Map();
  for (const tip of tips) addObstacle(grid, tip, radius + ARROW_CLEAR);
  const reach = Math.ceil(Math.max(radius + ARROW_CLEAR, radius * 2 + GAP) / CELL);
  const wires = indexSegments(routes);
  for (const { id, route, label } of items) {
    if (!route?.points?.length) continue;
    let best = route.label || pointAlong(route.points, route.length, 0.5);
    let bestSlack = -Infinity;
    let bestWireSlack = -Infinity;
    const halfWidth = Math.max(PLAY_BADGE_R, 5 + (label?.length || 0) * 3.5) * radius / PLAY_BADGE_R;
    for (const fraction of FRACTIONS) {
      const p = fraction === 0.5 && route.label ? route.label : pointAlong(route.points, route.length, fraction);
      const s = slack(grid, p, reach);
      const wire = wireSlack(wires, p, id, halfWidth + GAP);
      if (s >= 0 && wire >= 0) { best = p; break; }
      // Khi dây chồng khít, ưu tiên giữ hai nhãn và mũi tên đọc được.
      const badgeSlack = Math.min(0, s);
      if (badgeSlack > bestSlack || (badgeSlack === bestSlack && wire > bestWireSlack)) {
        best = p;
        bestSlack = badgeSlack;
        bestWireSlack = wire;
      }
    }
    out.set(id, best);
    addObstacle(grid, best, radius * 2 + GAP);
  }
  return out;
}
