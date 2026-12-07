// Hình học dùng chung của router dây mềm (ứng viên, đường xuyên khe, chấm
// điểm): cạnh và pháp tuyến, hộp va chạm của thẻ, thân thẻ bầu dục và cụm nút
// thu gọn. Một chỗ duy nhất, để các phần của router không lệch nhau về việc
// một đường có "xuyên thẻ" hay "sượt nút" hay không.

export const SIDES = ['left', 'right', 'top', 'bottom'];
export const SIDE_NORMALS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
};

// Đường đi phải cách thẻ khác ít nhất OBSTACLE_PADDING; thân thẻ đầu dây co
// vào ENDPOINT_INSET để điểm nối nằm đúng trên viền không bị coi là xuyên thân.
export const OBSTACLE_PADDING = 4;
export const ENDPOINT_INSET = 0.001;

// Cụm nút + / − / số cạnh phải thẻ: hai nút tròn đường kính 16, tâm cách
// viền 12px và lệch ±11px khỏi đường giữa (xem connectors.css).
export const CONTROL_OFFSET_X = 12;
export const CONTROL_OFFSET_Y = 11;
export const CONTROL_RADIUS = 8;

// Rect tâm { cx, cy, w, h } → hộp { x, y, w, h } nới `pad` mỗi phía.
export function box(r, pad = 0) {
  return { x: r.cx - r.w / 2 - pad, y: r.cy - r.h / 2 - pad, w: r.w + 2 * pad, h: r.h + 2 * pad };
}

// Hộp va chạm của một thẻ khi làm vật cản, dựng một lần cho mỗi object rect
// (router dựng rect mới mỗi lần chạy, nên cache theo object là đủ).
const obstacleBoxes = new WeakMap();
export function obstacleBox(r) {
  let b = obstacleBoxes.get(r);
  if (!b) {
    b = box(r, OBSTACLE_PADDING);
    obstacleBoxes.set(r, b);
  }
  return b;
}

// Thân thẻ đầu dây. Thẻ bầu dục dùng hình chữ nhật nội tiếp elip: điểm nối
// lệch tâm nằm trên viền elip, tức là bên trong hình chữ nhật bao.
export function endpointBody(r) {
  return r.shape === 'ellipse' ? { cx: r.cx, cy: r.cy, w: r.w / Math.SQRT2, h: r.h / Math.SQRT2 } : r;
}

const endpointBoxes = new WeakMap();
export function endpointBox(r) {
  let b = endpointBoxes.get(r);
  if (!b) {
    b = box(endpointBody(r), -ENDPOINT_INSET);
    endpointBoxes.set(r, b);
  }
  return b;
}

export function boundsOverlap(bounds, b) {
  return !(b.x > bounds.maxX || b.x + b.w < bounds.minX || b.y > bounds.maxY || b.y + b.h < bounds.minY);
}

// Đường có xuyên thân thẻ đầu dây hay thẻ khác không.
export function routeBlocked(route, a, b, obstacles, intersectsRect) {
  if (intersectsRect(route, endpointBox(a)) || intersectsRect(route, endpointBox(b))) return true;
  for (const r of obstacles) {
    const ob = obstacleBox(r);
    if (boundsOverlap(route.bounds, ob) && intersectsRect(route, ob)) return true;
  }
  return false;
}

// Hai nút tròn của cụm thu gọn ở cạnh phải thẻ (rect.protectRight).
export function controlZones(rect) {
  if (!rect?.protectRight) return [];
  const x = rect.cx + rect.w / 2 + CONTROL_OFFSET_X;
  return [-CONTROL_OFFSET_Y, CONTROL_OFFSET_Y].map(dy => ({ x, y: rect.cy + dy, r: CONTROL_RADIUS }));
}

// Số nút mà đường đi sượt qua.
export function controlHits(route, zones) {
  let hits = 0;
  for (const zone of zones) {
    if (route.bounds.maxX < zone.x - zone.r || route.bounds.minX > zone.x + zone.r
      || route.bounds.maxY < zone.y - zone.r || route.bounds.minY > zone.y + zone.r) continue;
    if (route.points.some(p => Math.hypot(p.x - zone.x, p.y - zone.y) < zone.r)) hits++;
  }
  return hits;
}
