import { jobSides } from './edge-soft-ports.js';
import { makeSoftRoute } from './edge-soft-segments.js';
import { SIDE_NORMALS, box, boundsOverlap, endpointBody, endpointBox, obstacleBox } from './edge-soft-geometry.js';

// Đường vòng "mê cung" cho dây không có ứng viên trực tiếp/lane nào: tìm
// đường trên lưới các đường giữa khe giữa các thẻ (không ôm sát mép), phạt
// mỗi lần rẽ để ít gấp khúc, rồi bo mọi góc bằng cung tròn.

const STUB = 16;
const CLEAR = 10;
const TIGHT_CLEAR = 4;
const OUTER = 36;
const BEND_COST = 60;
const RADII = [28, 16, 8, 4];
const KAPPA = 0.5523;
const REACH = 100;
const MAX_OBSTACLES = 30;
const LANE_STEP = 12;
const SHARED_COST = 3;
const DIRS = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

const dirIndex = n => DIRS.findIndex(d => d.x === Math.sign(n.x) && d.y === Math.sign(n.y));

// Đường lưới: giữa mỗi khe, cộng hai làn lệch ±LANE_STEP nếu khe đủ rộng, để
// nhiều dây chung một khe có làn riêng thay vì chồng lên nhau.
function lines(values, low, high) {
  const sorted = [...new Set(values)].sort((p, q) => p - q);
  const out = new Set([low, high, low + LANE_STEP, high - LANE_STEP]);
  for (let i = 1; i < sorted.length; i++) {
    const mid = (sorted[i - 1] + sorted[i]) / 2;
    out.add(mid);
    if (sorted[i] - sorted[i - 1] >= 2 * LANE_STEP + 8) {
      out.add(mid - LANE_STEP);
      out.add(mid + LANE_STEP);
    }
  }
  return [...out].sort((p, q) => p - q);
}

// Chỉ mục các đoạn thẳng ngang/dọc của những dây đã chọn, theo ô 4px.
export function createLaneIndex() {
  const buckets = new Map();
  // Key số (chẵn: ngang, lẻ: dọc) — key chuỗi trong vòng lặp tìm đường quá chậm.
  const key = (horizontal, v) => Math.round(v / 4) * 2 + (horizontal ? 0 : 1);
  return {
    add(route) {
      let from = route.start;
      for (const segment of route.segments ?? []) {
        const to = segment.to;
        if (!segment.c1) {
          const horizontal = Math.abs(to.y - from.y) < 1e-6;
          const vertical = Math.abs(to.x - from.x) < 1e-6;
          if (horizontal || vertical) {
            const v = horizontal ? from.y : from.x;
            const lo = horizontal ? Math.min(from.x, to.x) : Math.min(from.y, to.y);
            const hi = horizontal ? Math.max(from.x, to.x) : Math.max(from.y, to.y);
            const k = key(horizontal, v);
            if (!buckets.has(k)) buckets.set(k, []);
            buckets.get(k).push([v, lo, hi]);
          }
        }
        from = to;
      }
    },
    // Độ dài trùng của đoạn [lo,hi] tại tọa độ v với các đoạn song song cách ≤ 6px.
    shared(horizontal, v, lo, hi) {
      if (!buckets.size) return 0;
      let total = 0;
      for (let b = Math.round((v - 6) / 4); b <= Math.round((v + 6) / 4); b++) {
        const list = buckets.get(b * 2 + (horizontal ? 0 : 1));
        if (!list) continue;
        for (const [w, l, h] of list) {
          if (Math.abs(w - v) > 6) continue;
          total += Math.max(0, Math.min(hi, h) - Math.max(lo, l));
        }
      }
      return total;
    },
  };
}

class Heap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(item) {
    const a = this.items;
    a.push(item);
    let i = a.length - 1;
    while (i) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= item[0]) break;
      a[i] = a[p];
      i = p;
    }
    a[i] = item;
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= a.length) break;
        if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++;
        if (a[c][0] >= last[0]) break;
        a[i] = a[c];
        i = c;
      }
      a[i] = last;
    }
    return top;
  }
}

function search(s, t, startDir, endDir, rects, lanes) {
  const xsRaw = [s.x, t.x];
  const ysRaw = [s.y, t.y];
  for (const r of rects) {
    xsRaw.push(r.x, r.x + r.w);
    ysRaw.push(r.y, r.y + r.h);
  }
  const xs = lines(xsRaw, Math.min(...xsRaw) - OUTER, Math.max(...xsRaw) + OUTER);
  const ys = lines(ysRaw, Math.min(...ysRaw) - OUTER, Math.max(...ysRaw) + OUTER);
  for (const v of [s.x, t.x]) if (!xs.includes(v)) xs.push(v);
  for (const v of [s.y, t.y]) if (!ys.includes(v)) ys.push(v);
  xs.sort((p, q) => p - q);
  ys.sort((p, q) => p - q);
  const W = xs.length;
  const total = W * ys.length;
  const blocked = new Uint8Array(total);
  // Chỉ số đầu tiên có giá trị > v (tìm nhị phân trên mảng đã sắp).
  const after = (values, v) => {
    let lo = 0;
    let hi = values.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (values[mid] <= v) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  for (const r of rects) {
    const i0 = after(xs, r.x);
    const j0 = after(ys, r.y);
    for (let j = j0; j < ys.length && ys[j] < r.y + r.h; j++) {
      for (let i = i0; i < W && xs[i] < r.x + r.w; i++) blocked[j * W + i] = 1;
    }
  }
  const source = ys.indexOf(s.y) * W + xs.indexOf(s.x);
  const target = ys.indexOf(t.y) * W + xs.indexOf(t.x);
  if (blocked[source] || blocked[target]) return null;
  const cost = new Float64Array(total * 4).fill(Infinity);
  // Độ dài chạy chung làn của mỗi cạnh lưới, tính một lần (mỗi cạnh được xét
  // lại từ nhiều trạng thái hướng). Khóa: nút nhỏ hơn × 2 + trục.
  const sharedMemo = lanes ? new Float64Array(total * 2).fill(NaN) : null;
  const prev = new Int32Array(total * 4).fill(-1);
  const heap = new Heap();
  const h = n => Math.abs(xs[n % W] - t.x) + Math.abs(ys[Math.floor(n / W)] - t.y);
  const first = source * 4 + startDir;
  cost[first] = 0;
  heap.push([h(source), first]);
  while (heap.size) {
    const [f, item] = heap.pop();
    if (item < 0) {
      // Mục "đã tới đích" (đã cộng phí rẽ cuối): lấy ra đầu tiên là rẻ nhất.
      const path = [];
      for (let st = -1 - item; st !== -1; st = prev[st]) {
        const n = st >> 2;
        path.push({ x: xs[n % W], y: ys[Math.floor(n / W)] });
      }
      return path.reverse();
    }
    const state = item;
    const node = state >> 2;
    const dir = state & 3;
    const here = cost[state];
    if (f > here + h(node) + 1e-9) continue;
    if (node === target) {
      heap.push([here + (dir === endDir ? 0 : BEND_COST), -1 - state]);
      continue;
    }
    const col = node % W;
    const row = Math.floor(node / W);
    for (let d = 0; d < 4; d++) {
      const nc = col + DIRS[d].x;
      const nr = row + DIRS[d].y;
      if (nc < 0 || nc >= W || nr < 0 || nr >= ys.length) continue;
      const next = nr * W + nc;
      if (blocked[next]) continue;
      const step = Math.abs(xs[nc] - xs[col]) + Math.abs(ys[nr] - ys[row]);
      const horizontal = DIRS[d].y === 0;
      let shared = 0;
      if (sharedMemo) {
        const memoKey = Math.min(node, next) * 2 + (horizontal ? 0 : 1);
        shared = sharedMemo[memoKey];
        if (Number.isNaN(shared)) {
          shared = horizontal
            ? lanes.shared(true, ys[row], Math.min(xs[col], xs[nc]), Math.max(xs[col], xs[nc]))
            : lanes.shared(false, xs[col], Math.min(ys[row], ys[nr]), Math.max(ys[row], ys[nr]));
          sharedMemo[memoKey] = shared;
        }
      }
      const nextCost = here + step + SHARED_COST * shared + (d === dir ? 0 : BEND_COST);
      const nextState = next * 4 + d;
      if (nextCost >= cost[nextState]) continue;
      cost[nextState] = nextCost;
      prev[nextState] = state;
      heap.push([nextCost + h(next), nextState]);
    }
  }
  return null;
}

function simplify(points) {
  const out = [];
  for (const p of points) {
    if (out.length && Math.abs(out.at(-1).x - p.x) < 1e-9 && Math.abs(out.at(-1).y - p.y) < 1e-9) continue;
    while (out.length > 1) {
      const a = out.at(-2);
      const b = out.at(-1);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (Math.abs(dx * (p.y - b.y) - dy * (p.x - b.x)) > 1e-9
          || dx * (p.x - b.x) + dy * (p.y - b.y) < 0) break;
      out.pop();
    }
    out.push(p);
  }
  return out;
}

export function roundedOrthogonalRoute(path, maxRadius = RADII[0]) {
  const points = simplify(path);
  if (points.length < 2) return null;
  const segments = [];
  const unit = (a, b) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    return { x: (b.x - a.x) / length, y: (b.y - a.y) / length, length };
  };
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1];
    const b = points[i];
    const c = points[i + 1];
    const into = unit(a, b);
    const out = unit(b, c);
    // Mỗi góc dùng tối đa nửa đoạn mỗi bên, để góc kề không giẫm lên nhau.
    const r = Math.min(maxRadius, into.length / 2, out.length / 2);
    const entry = { x: b.x - into.x * r, y: b.y - into.y * r };
    const exit = { x: b.x + out.x * r, y: b.y + out.y * r };
    segments.push({ to: entry });
    segments.push({
      c1: { x: entry.x + into.x * r * KAPPA, y: entry.y + into.y * r * KAPPA },
      c2: { x: exit.x - out.x * r * KAPPA, y: exit.y - out.y * r * KAPPA },
      to: exit,
    });
  }
  segments.push({ to: points.at(-1) });
  const route = makeSoftRoute(points[0], segments);
  return route && Object.assign(route, { bends: points.length - 2 });
}

export function softMazeRoute(job, banks, intersectsRect, lanes, sides = jobSides(job)) {
  const bank = banks.get(job.edge.id);
  if (!bank) return null;
  const [fromSide, toSide] = sides;
  if (!bank.from[fromSide] || !bank.to[toSide]) return null;
  const from = { point: bank.from[fromSide].point, normal: SIDE_NORMALS[fromSide] };
  const to = { point: bank.to[toSide].point, normal: SIDE_NORMALS[toSide] };
  const start = from.point;
  const end = to.point;
  const s = { x: start.x + from.normal.x * STUB, y: start.y + from.normal.y * STUB };
  const t = { x: end.x + to.normal.x * STUB, y: end.y + to.normal.y * STUB };
  const reach = {
    minX: Math.min(s.x, t.x) - REACH, minY: Math.min(s.y, t.y) - REACH,
    maxX: Math.max(s.x, t.x) + REACH, maxY: Math.max(s.y, t.y) + REACH,
  };
  const mid = { x: (s.x + t.x) / 2, y: (s.y + t.y) / 2 };
  const near = job.obstacles
    .filter(r => boundsOverlap(reach, box(r)))
    .map(r => ({ r, d: Math.hypot(r.cx - mid.x, r.cy - mid.y) }))
    .sort((p, q) => p.d - q.d)
    .slice(0, MAX_OBSTACLES)
    .map(({ r }) => r);
  // s/t nằm cách thẻ đầu dây STUB > CLEAR nên không bị coi là kẹt trong thẻ.
  const startDir = dirIndex(from.normal);
  const endDir = dirIndex({ x: -to.normal.x, y: -to.normal.y });
  const ends = [job.a, job.b].map(endpointBody);
  const active = new Set(near);
  for (let attempt = 0; attempt < 3; attempt++) {
    // Khe hẹp (thẻ xếp sát nhau) không đủ CLEAR mỗi bên: thử lại với khoảng hở nhỏ.
    let path = null;
    for (const clear of [CLEAR, TIGHT_CLEAR]) {
      path = search(s, t, startDir, endDir, [...ends, ...active].map(r => box(r, clear)), lanes);
      if (path) break;
    }
    if (!path) return null;
    const points = [start, ...path, end];
    // Khe hẹp: góc bo lớn cắt lẹm vào góc thẻ bên trong. Thu nhỏ dần bán kính.
    let hits = [];
    for (const radius of RADII) {
      const route = roundedOrthogonalRoute(points, radius);
      if (!route) return null;
      if (intersectsRect(route, endpointBox(job.a)) || intersectsRect(route, endpointBox(job.b))) continue;
      hits = job.obstacles.filter(r => {
        const ob = obstacleBox(r);
        return boundsOverlap(route.bounds, ob) && intersectsRect(route, ob);
      });
      if (!hits.length) {
        route.sides = { from: fromSide, to: toSide };
        return route;
      }
    }
    // Đường đi xuyên thẻ nằm ngoài vùng đã xét: thêm thẻ đó vào lưới, tìm lại.
    const before = active.size;
    hits.forEach(r => active.add(r));
    if (active.size === before) return null;
  }
  return null;
}
