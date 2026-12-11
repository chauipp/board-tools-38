import { proposeSoftRoutes } from './edge-soft-candidates.js';
import { createRouteIndex, routeConflicts } from './edge-soft-conflicts.js';
import { controlHits, controlZones } from './edge-soft-geometry.js';
import { createLaneIndex, softMazeRoute } from './edge-soft-maze.js';
import { allocatePortBanks, facingSidePairs, jobSides } from './edge-soft-ports.js';

const MAX_NEIGHBOURS = 24;
const MIN_OVERLAP = 8;
const OVERLAP_STEP = 4;
const BEND_COST = 90;
const SIDE_RANK_COST = 8;
const MAX_FULL_FALLBACKS = 40;
// Mọi tiêu chí quy về "px đường đi" để không tiêu chí nào thắng tuyệt đối:
// một chỗ cắt (có cầu vượt) đáng ~150px vòng, sượt cụm nút thu gọn (chỉ hiện
// khi rê chuột) đáng ~60px, mỗi px chạy đè dây khác đáng 4px.
const CROSSING_COST = 150;
const CONTROL_COST = 60;
const OVERLAP_COST = 4;
// Đường vòng đi ra từ cạnh mà dây khác đang dùng làm cạnh chính sẽ chạy
// ngang chùm dây đó ngay sát thẻ: mỗi dây như vậy đáng ~120px.
const BUSY_SIDE_COST = 120;

const compareId = (a, b) => {
  const x = String(a);
  const y = String(b);
  return x < y ? -1 : x > y ? 1 : 0;
};

const centerDistance = ({ a, b }) => Math.hypot(b.cx - a.cx, b.cy - a.cy);

function boundsCenterDistance(a, b) {
  return (a.minX + a.maxX - b.minX - b.maxX) ** 2 + (a.minY + a.maxY - b.minY - b.maxY) ** 2;
}

// Chi phí được làm tròn tới 1/1000 px để hòa ổn định trước sai số dấu phẩy
// động; hòa thì ứng viên đứng trước (index nhỏ hơn) thắng.
const costKey = cost => Math.round(cost * 1000);
const beats = (key, index, best) => !best || key < best.key || (key === best.key && index < best.index);

// Cụm nút thu gọn có thể bị sượt: của hai thẻ đầu dây và các thẻ vật cản.
function zonesFor(job) {
  const zones = [];
  for (const r of [job.a, job.b]) if (r.protectRight) zones.push(...controlZones(r));
  for (const r of job.obstacles) if (r.protectRight) zones.push(...controlZones(r));
  return zones;
}

// Chọn một Route cho mỗi job. Dây ngắn chọn trước; mỗi ứng viên được chấm
// bằng một chi phí (độ dài + phạt số góc, chạm nút, cắt và chồng dây so với
// tối đa 24 tuyến láng giềng đã chọn), hòa thì lấy thứ tự ứng viên. Không có ứng viên hợp lệ
// thì gọi `fallback(job, fast)`; sau 40 lần, fallback được yêu cầu chạy nhanh.
export function routeSoftBatch(jobs, fallback, intersectsRect) {
  const banks = allocatePortBanks(jobs);
  // Số đầu dây lấy mỗi cạnh của mỗi thẻ làm cạnh chính.
  const busy = new Map();
  const mark = (rect, side) => {
    if (!busy.has(rect)) busy.set(rect, { left: 0, right: 0, top: 0, bottom: 0 });
    busy.get(rect)[side]++;
  };
  for (const job of jobs) {
    const [fromSide, toSide] = jobSides(job);
    mark(job.a, fromSide);
    mark(job.b, toSide);
  }
  const busyCost = (job, sides) => {
    if (!sides) return 0;
    const [fromSide, toSide] = jobSides(job);
    // Cạnh chính của chính dây này không bị tính: chùm dây cùng cạnh là bình thường.
    const at = (rect, side, own) => (side === own ? 0 : busy.get(rect)?.[side] ?? 0);
    return BUSY_SIDE_COST * (at(job.a, sides.from, fromSide) + at(job.b, sides.to, toSide));
  };
  const order = [...jobs].sort((p, q) => centerDistance(p) - centerDistance(q) || compareId(p.edge.id, q.edge.id));
  const index = createRouteIndex();
  const lanes = createLaneIndex();
  const routes = new Map();
  let fallbacks = 0;

  // Đường xuyên khe tốn nhất, nên có ngân sách: sau MAX_FULL_FALLBACKS lần
  // trong một lần định tuyến thì thôi thử (và fallback được yêu cầu chạy nhanh).
  const mazeBudgetLeft = () => fallbacks < MAX_FULL_FALLBACKS;
  function tryMaze(job, sides) {
    if (!mazeBudgetLeft()) return null;
    const maze = softMazeRoute(job, banks, intersectsRect, lanes, sides);
    if (job.obstacles.length) fallbacks++;
    return maze;
  }

  // Chấm các ứng viên, trả { key, index, candidate } tốt nhất (hoặc giữ `best` cũ).
  function pick(job, zones, candidates, firstIndex, best) {
    // Phần chi phí không cần so với dây khác. Tổng chi phí luôn ≥ phần này,
    // nên ứng viên nào có phần này đã không thắng nổi ứng viên tốt nhất thì
    // bỏ qua bước so giao cắt (tốn nhất). Kết quả giống hệt khi chấm đủ.
    const ranked = candidates.map((candidate, i) => ({
      candidate,
      candidateIndex: firstIndex + i,
      base: candidate.length
        + BEND_COST * (candidate.bends ?? 0)
        + SIDE_RANK_COST * (candidate.sideRank ?? 0)
        + CONTROL_COST * controlHits(candidate, zones)
        + busyCost(job, candidate.sides),
    })).sort((p, q) => p.base - q.base || p.candidateIndex - q.candidateIndex);
    for (const { candidate, candidateIndex, base } of ranked) {
      if (!beats(costKey(base), candidateIndex, best)) continue;
      const neighbours = index.query(candidate.bounds)
        .sort((p, q) => boundsCenterDistance(candidate.bounds, p.route.bounds) - boundsCenterDistance(candidate.bounds, q.route.bounds)
          || compareId(p.id, q.id))
        .slice(0, MAX_NEIGHBOURS);
      let overlap = 0;
      let crossings = 0;
      for (const { route: other } of neighbours) {
        const conflict = routeConflicts(candidate, other);
        if (conflict.overlap >= MIN_OVERLAP) overlap += conflict.overlap;
        crossings += conflict.crossings;
      }
      const key = costKey(base
        + CROSSING_COST * crossings
        + OVERLAP_COST * OVERLAP_STEP * Math.floor(overlap / OVERLAP_STEP));
      if (beats(key, candidateIndex, best)) best = { key, index: candidateIndex, candidate };
    }
    return best;
  }

  for (const job of order) {
    const candidates = proposeSoftRoutes(job, banks, intersectsRect);
    let route;
    if (!candidates.length) {
      const fast = !mazeBudgetLeft();
      route = tryMaze(job);
      if (!route && job.obstacles.length) {
        const [primaryFrom, primaryTo] = jobSides(job);
        const alternate = facingSidePairs(job).find(([from, to]) => {
          return from !== primaryFrom || to !== primaryTo;
        });
        if (alternate) route = tryMaze(job, alternate);
      }
      route ||= fallback(job, fast);
    } else {
      const zones = zonesFor(job);
      let best = pick(job, zones, candidates, 0, null);
      // Lối thẳng bị chắn: thử thêm đường xuyên khe giữa các thẻ, nhưng chỉ khi
      // nó còn có thể thắng. Đường xuyên khe đi theo trục nên dài ít nhất ~0.9 ×
      // khoảng cách Manhattan giữa hai đầu (bo góc cắt bớt một chút).
      if (!candidates.some(candidate => candidate.direct) && mazeBudgetLeft()) {
        const { start, end } = candidates[0];
        const lowerBound = 0.9 * (Math.abs(end.x - start.x) + Math.abs(end.y - start.y));
        if (best.key > costKey(lowerBound)) {
          const maze = tryMaze(job);
          if (maze) best = pick(job, zones, [maze], candidates.length, best);
        }
      }
      route = best.candidate;
    }
    routes.set(job.edge.id, route);
    index.add(job.edge.id, route);
    lanes.add(route);
  }
  return routes;
}
