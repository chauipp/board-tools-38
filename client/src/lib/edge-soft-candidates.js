import { jobSides } from './edge-soft-ports.js';
import { makeSoftRoute } from './edge-soft-segments.js';
import {
  CONTROL_OFFSET_X, CONTROL_RADIUS, SIDES, SIDE_NORMALS, obstacleBox, routeBlocked,
} from './edge-soft-geometry.js';

const BLOCKER_REACH = 64;
// Lane cách thẻ đủ xa để chỗ rẽ là cung rộng, không phải góc gần vuông.
const LANE_CLEARANCE = 32;
const LANE_WIDEN = 24;
const MIN_LANE_GAP = 8;
const MAX_TURN = 100;
const MIN_TURN = 4;
const MAX_NORMAL_HANDLE = 80;
const NORMAL_HANDLE_RATIO = 0.85;
const TURN_HANDLE_RATIO = 0.8;

export function directSoftRoute(from, to) {
  const start = from.point;
  const end = to.point;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const outward = ({ x, y }) => Math.abs(dx * y - dy * x) <= 0.25;
  if (outward(from.normal) && outward(to.normal)
      && dx * from.normal.x + dy * from.normal.y > 0
      && dx * to.normal.x + dy * to.normal.y < 0) {
    return makeSoftRoute(start, [{ to: end }]);
  }

  // Tay nắm không dài quá 60% khe giữa hai cạnh đối diện: tay dài hơn khe làm
  // đường cong phình lố sang cột thẻ bên cạnh và bị loại vì xuyên thân.
  const along = dx * from.normal.x + dy * from.normal.y;
  const gapLimit = along > 0 ? Math.max(8, along * 0.6) : Infinity;
  const handle = Math.min(120, Math.hypot(dx, dy) * 0.45, gapLimit);
  const c1 = { x: start.x + from.normal.x * handle, y: start.y + from.normal.y * handle };
  const c2 = { x: end.x + to.normal.x * handle, y: end.y + to.normal.y * handle };
  return makeSoftRoute(start, [{ c1, c2, to: end }]);
}

function overlaps(r, area) {
  return r.cx + r.w / 2 >= area.x && r.cx - r.w / 2 <= area.x + area.w
    && r.cy + r.h / 2 >= area.y && r.cy - r.h / 2 <= area.y + area.h;
}

// Biên ngoài của rect theo pháp tuyến `n`: tọa độ xa nhất khi chiếu lên n.
// Cạnh phải có cụm nút thu gọn tính thêm phần nút nhô ra, để lane (và cầu
// vượt đặt trên lane) không sượt qua nút.
function outerExtent(r, n) {
  const controls = r.protectRight && n.x > 0 ? CONTROL_OFFSET_X + CONTROL_RADIUS : 0;
  return r.cx * n.x + r.cy * n.y + (n.x ? r.w : r.h) / 2 + controls;
}

// Vị trí lane theo pháp tuyến: mặc định cách biên ngoài LANE_CLEARANCE. Nếu
// ngay bên ngoài có thẻ khác (cùng dải dọc lane), lane lùi về giữa hành lang
// giữa hai mặt thẻ, để dây chạy giữa hai cột chứ không sát cột bên kia (dây
// vào cột bên kia sẽ bị cắt ngay trước mũi tên, không còn chỗ đặt cầu vượt).
// Lane vẫn không lấn vào cụm nút thu gọn.
function laneOffset(group, obstacles, normal) {
  const face = Math.max(...group.map(r => r.cx * normal.x + r.cy * normal.y + (normal.x ? r.w : r.h) / 2));
  const reach = Math.max(...group.map(r => outerExtent(r, normal)));
  const preferred = reach + LANE_CLEARANCE;
  const low = Math.min(...group.map(r => (normal.x ? r.cy - r.h / 2 : r.cx - r.w / 2)));
  const high = Math.max(...group.map(r => (normal.x ? r.cy + r.h / 2 : r.cx + r.w / 2)));
  let next = Infinity;
  for (const r of obstacles) {
    const near = r.cx * normal.x + r.cy * normal.y - (normal.x ? r.w : r.h) / 2;
    if (near < face) continue;
    const from = normal.x ? r.cy - r.h / 2 : r.cx - r.w / 2;
    const to = normal.x ? r.cy + r.h / 2 : r.cx + r.w / 2;
    if (to < low || from > high) continue;
    next = Math.min(next, near);
  }
  if (!Number.isFinite(next)) return preferred;
  return Math.min(preferred, Math.max(reach + MIN_LANE_GAP, (face + next) / 2));
}

function laneRoute(from, to, laneU, normal) {
  const tangent = normal.x ? { x: 0, y: 1 } : { x: 1, y: 0 };
  const along = p => p.x * tangent.x + p.y * tangent.y;
  const across = p => p.x * normal.x + p.y * normal.y;
  const at = (u, v) => ({
    x: normal.x * u + tangent.x * v,
    y: normal.y * u + tangent.y * v,
  });
  const vStart = along(from.point);
  const vEnd = along(to.point);
  const span = Math.abs(vEnd - vStart);
  const turn = Math.min(MAX_TURN, span / 3);
  if (turn < MIN_TURN) return null;
  const sign = Math.sign(vEnd - vStart);
  const T = { x: tangent.x * sign, y: tangent.y * sign };
  const startGap = laneU - across(from.point);
  const endGap = laneU - across(to.point);
  if (startGap <= 0 || endGap <= 0) return null;

  const entry = at(laneU, vStart + sign * turn);
  const exit = at(laneU, vEnd - sign * turn);
  const startHandle = Math.min(MAX_NORMAL_HANDLE, startGap * NORMAL_HANDLE_RATIO);
  const endHandle = Math.min(MAX_NORMAL_HANDLE, endGap * NORMAL_HANDLE_RATIO);
  const bend = turn * TURN_HANDLE_RATIO;
  const segments = [{
    c1: { x: from.point.x + from.normal.x * startHandle, y: from.point.y + from.normal.y * startHandle },
    c2: { x: entry.x - T.x * bend, y: entry.y - T.y * bend },
    to: entry,
  }];
  if (span - 2 * turn > 1e-9) segments.push({ to: exit });
  segments.push({
    c1: { x: exit.x + T.x * bend, y: exit.y + T.y * bend },
    c2: { x: to.point.x + to.normal.x * endHandle, y: to.point.y + to.normal.y * endHandle },
    to: to.point,
  });
  return makeSoftRoute(from.point, segments);
}

// Dây tự nối: vòng ở góc phải trên, ra từ cạnh phải (1/4 chiều cao từ trên)
// và vào lại cạnh trên (1/4 chiều rộng từ phải), như vòng lặp trong sơ đồ
// trạng thái. Kiểu cũ (móc nhỏ dưới đáy thẻ) gần như không thấy được.
// Tay nắm 80px: vòng nhô ra khỏi thẻ ~24px bên phải và ~31px phía trên.
const SELF_LOOP_REACH = 80;
function selfLoopRoute(r) {
  const start = { x: r.cx + r.w / 2, y: r.cy - r.h / 4 };
  const end = { x: r.cx + r.w / 4, y: r.cy - r.h / 2 };
  return withSides(makeSoftRoute(start, [{
    c1: { x: start.x + SELF_LOOP_REACH, y: start.y },
    c2: { x: end.x, y: end.y - SELF_LOOP_REACH },
    to: end,
  }]), 'right', 'top');
}

// Ghi cạnh ra/vào của ứng viên để bước chấm điểm biết nó dùng cạnh nào.
// Route là object mới do makeSoftRoute tạo nên gắn thẳng, không cần sao chép.
function withSides(route, from, to) {
  if (route) route.sides = { from, to };
  return route;
}

// Tối đa 6 ứng viên không xuyên thân thẻ: lối trực tiếp từ cặp cạnh ưu
// tiên, bốn đường vòng ngoài cùng phía, và một lane nới rộng ở phía thoáng
// nhất. Thứ tự trả về là thứ tự hòa khi chấm điểm.
export function proposeSoftRoutes(job, banks, intersectsRect) {
  const bank = banks.get(job.edge.id);
  if (!bank) return [];
  const { a, b } = job;
  if (a === b) {
    const loop = selfLoopRoute(a);
    return job.obstacles.some(r => intersectsRect(loop, obstacleBox(r))) ? [] : [loop];
  }
  const [fromSide, toSide] = jobSides(job);
  const candidates = [];
  const keep = route => {
    if (route && !routeBlocked(route, a, b, job.obstacles, intersectsRect)) candidates.push(route);
  };
  if (bank.from[fromSide] && bank.to[toSide]) {
    const direct = withSides(directSoftRoute(bank.from[fromSide], bank.to[toSide]), fromSide, toSide);
    if (direct) direct.direct = true;
    keep(direct);
  }

  const left = Math.min(a.cx - a.w / 2, b.cx - b.w / 2) - BLOCKER_REACH;
  const top = Math.min(a.cy - a.h / 2, b.cy - b.h / 2) - BLOCKER_REACH;
  const area = {
    x: left,
    y: top,
    w: Math.max(a.cx + a.w / 2, b.cx + b.w / 2) + BLOCKER_REACH - left,
    h: Math.max(a.cy + a.h / 2, b.cy + b.h / 2) + BLOCKER_REACH - top,
  };
  const blockers = job.obstacles.filter(r => overlaps(r, area));
  const lanes = [];
  for (const side of SIDES) {
    const from = bank.from[side];
    const to = bank.to[side];
    if (!from || !to) continue;
    const normal = SIDE_NORMALS[side];
    const laneU = laneOffset([a, b, ...blockers], job.obstacles, normal);
    lanes.push({ side, laneU, normal, from, to });
    keep(withSides(laneRoute(from, to, laneU, normal), side, side));
  }

  // Phía thoáng nhất: ít thẻ nhất trong dải 64px ngay ngoài lane. Hòa lấy phải.
  // `blockers` đã là các thẻ trong `area`, nên chỉ cần lọc tiếp trên đó.
  const crowding = ({ laneU, normal }) => blockers.filter(r => {
    const near = r.cx * normal.x + r.cy * normal.y - (normal.x ? r.w : r.h) / 2;
    return near <= laneU + BLOCKER_REACH && outerExtent(r, normal) >= laneU;
  }).length;
  const order = ['right', 'bottom', 'left', 'top'];
  const clearest = lanes
    .map(lane => ({ lane, crowd: crowding(lane) }))
    .sort((p, q) => p.crowd - q.crowd || order.indexOf(p.lane.side) - order.indexOf(q.lane.side))[0]?.lane;
  if (clearest) keep(withSides(laneRoute(clearest.from, clearest.to, clearest.laneU + LANE_WIDEN, clearest.normal), clearest.side, clearest.side));
  return candidates.slice(0, 6);
}
