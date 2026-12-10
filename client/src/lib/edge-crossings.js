import { routeConflicts } from "./edge-soft-conflicts.js";
import { BRIDGE_STYLES, DEFAULT_BRIDGE_STYLE, LEGACY_BRIDGE_STYLE, isBridgeId } from "../../../shared/edge-bridges.js";

// Cầu vượt do người dùng chọn. Lưu theo cặp dây, không theo tọa độ:
// `edge.bridgeOver` là danh sách { id, style } các dây mà dây này vượt lên.
// Mọi chỗ hai dây cắt nhau đều có cầu; kéo thẻ làm đổi chỗ cắt thì cầu đi
// theo; hai dây thôi cắt nhau thì cầu tự biến mất. Id trỏ tới dây đã xóa bị
// bỏ qua. Mục dạng số (bản thử đầu tiên) được đọc là kiểu vòm.
//
// Hai kiểu:
// - "cut" (viền nền): dây trên liền mạch, dây dưới đứt đúng một dải dọc theo
//   dây trên. Đẹp ở mọi góc cắt, kể cả trên đường cong. Mặc định.
// - "arc" (vòm): dây trên nhảy qua bằng một nửa vòng tròn. Hợp với hai đoạn
//   thẳng cắt gần vuông góc.

export { BRIDGE_STYLES, DEFAULT_BRIDGE_STYLE };
export const BRIDGE_RADIUS = 5;
// Khe che dây trên quanh giao điểm (kiểu vòm), rộng hơn vòm một chút.
const HOLE_RADIUS = BRIDGE_RADIUS + 0.4;
// Kiểu viền nền: bề rộng dải khoét trên dây dưới, và bán kính vùng quanh giao
// điểm mà dải đó có hiệu lực (để chỉ khoét đúng chỗ cắt, không cả dây).
export const CUT_WIDTH = 7;
export const CUT_REACH = 14;

export const sameId = (a, b) => String(a) === String(b);

// Danh sách cầu của một dây, đã chuẩn hóa: [{ id, style }].
export function bridgeEntriesOf(edge) {
  if (!Array.isArray(edge?.bridgeOver)) return [];
  const out = [];
  for (const entry of edge.bridgeOver) {
    if (isBridgeId(entry)) out.push({ id: entry, style: LEGACY_BRIDGE_STYLE });
    else if (entry && isBridgeId(entry.id)) {
      out.push({ id: entry.id, style: BRIDGE_STYLES.includes(entry.style) ? entry.style : DEFAULT_BRIDGE_STYLE });
    }
  }
  return out;
}

function direction(route, index) {
  const p = route.points[index];
  const q = route.points[index + 1] ?? p;
  const length = Math.hypot(q.x - p.x, q.y - p.y);
  return length ? { x: (q.x - p.x) / length, y: (q.y - p.y) / length } : { x: 1, y: 0 };
}

// Các chỗ dây `edgeId` cắt dây khác (chỉ dây đang được rê chuột nên rẻ).
export function crossingsOf(edgeId, routes, activeIds) {
  const route = routes.get(edgeId);
  if (!route) return [];
  const out = [];
  for (const [otherId, other] of routes) {
    if (sameId(otherId, edgeId) || (activeIds && !activeIds.has(otherId))) continue;
    const b = other.bounds;
    const a = route.bounds;
    if (b.maxX < a.minX || b.minX > a.maxX || b.maxY < a.minY || b.minY > a.maxY) continue;
    for (const site of routeConflicts(route, other).sites) out.push({ at: site.point, otherId });
  }
  return out;
}

// Cầu cần vẽ cho mọi cặp trong bridgeOver:
// - arcs: Map<id dây trên, [{ at, dir }]>  (kiểu vòm, vẽ trên dây trên)
// - cuts: Map<id dây dưới, [{ at, overId }]> (kiểu viền nền, khoét dây dưới)
export function bridgesFor(edges, routes) {
  const arcs = new Map();
  const cuts = new Map();
  let keys = null;
  const push = (map, id, item) => {
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(item);
  };
  for (const edge of edges) {
    const over = routes.get(edge.id);
    const entries = bridgeEntriesOf(edge);
    if (!over || !entries.length) continue;
    keys ??= new Map([...routes.keys()].map((id) => [String(id), id]));
    for (const { id: underId, style } of entries) {
      const underKey = keys.get(String(underId));
      if (underKey === undefined || sameId(underKey, edge.id)) continue;
      for (const site of routeConflicts(over, routes.get(underKey)).sites) {
        if (style === "arc") push(arcs, edge.id, { at: site.point, dir: direction(over, site.aIndex) });
        else push(cuts, underKey, { at: site.point, overId: edge.id });
      }
    }
  }
  return { arcs, cuts };
}

// Vòm nửa tròn tại giao điểm, nhô về phía trên màn hình (dây dọc: phía trái),
// để mọi cầu trên bảng nhô cùng một phía.
export function bridgeArc({ at, dir }, radius = BRIDGE_RADIUS) {
  let nx = -dir.y;
  let ny = dir.x;
  if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
  // Trục y màn hình hướng xuống: sweep=1 là quay theo chiều kim đồng hồ. Đi
  // từ trái sang phải mà muốn vòm nhô lên trên (pháp tuyến ở bên trái hướng
  // đi, tích chéo âm) thì cần sweep=1.
  const sweep = dir.x * ny - dir.y * nx > 0 ? 0 : 1;
  const sx = at.x - dir.x * radius;
  const sy = at.y - dir.y * radius;
  const ex = at.x + dir.x * radius;
  const ey = at.y + dir.y * radius;
  return { start: { x: sx, y: sy }, end: { x: ex, y: ey }, d: `M ${sx} ${sy} A ${radius} ${radius} 0 0 ${sweep} ${ex} ${ey}`, sweep, normal: { x: nx, y: ny } };
}

export function bridgeHoles(list) {
  return list.map(({ at }) => ({ at, r: HOLE_RADIUS }));
}

function withEntries(edge, entries) {
  const next = { ...edge };
  if (entries.length) next.bridgeOver = entries;
  else delete next.bridgeOver;
  return next;
}

// Bỏ mục trỏ tới `otherId` khỏi dây; không có mục đó thì trả nguyên dây.
function withoutEntry(edge, otherId) {
  const entries = bridgeEntriesOf(edge);
  const rest = entries.filter((entry) => !sameId(entry.id, otherId));
  return rest.length === entries.length ? edge : withEntries(edge, rest);
}

// Thông tin cầu của cặp (a, b): { owner: id dây vượt lên, style } hoặc null.
export function bridgeInfo(edges, a, b) {
  const edgeA = edges.find((edge) => sameId(edge.id, a));
  const edgeB = edges.find((edge) => sameId(edge.id, b));
  const onA = bridgeEntriesOf(edgeA).find((entry) => sameId(entry.id, b));
  if (onA) return { owner: a, style: onA.style };
  const onB = bridgeEntriesOf(edgeB).find((entry) => sameId(entry.id, a));
  if (onB) return { owner: b, style: onB.style };
  return null;
}

// Dây `overId` vượt lên dây `underId`; bỏ chiều ngược lại nếu có. Không truyền
// `style` thì giữ kiểu đang có của cặp, chưa có thì dùng kiểu mặc định.
export function setBridge(edges, overId, underId, style) {
  const nextStyle = style ?? bridgeInfo(edges, overId, underId)?.style ?? DEFAULT_BRIDGE_STYLE;
  return edges.map((edge) => {
    if (sameId(edge.id, overId)) {
      const rest = bridgeEntriesOf(edge).filter((entry) => !sameId(entry.id, underId));
      return withEntries(edge, [...rest, { id: underId, style: nextStyle }]);
    }
    return sameId(edge.id, underId) ? withoutEntry(edge, overId) : edge;
  });
}

// Đổi kiểu cầu của cặp (a, b) đang có; chưa có cầu thì không làm gì.
export function setBridgeStyle(edges, a, b, style) {
  const info = bridgeInfo(edges, a, b);
  if (!info || info.style === style) return edges;
  return setBridge(edges, info.owner, sameId(info.owner, a) ? b : a, style);
}

// Bỏ cầu giữa hai dây (cả hai chiều).
export function clearBridge(edges, a, b) {
  return edges.map((edge) => {
    if (sameId(edge.id, a)) return withoutEntry(edge, b);
    if (sameId(edge.id, b)) return withoutEntry(edge, a);
    return edge;
  });
}

// Id (dạng chuỗi) các dây đang có cầu với dây `id`, ở bất kỳ chiều nào. Một
// lượt qua danh sách dây, thay cho bridgeInfo từng cặp.
export function bridgePartnersOf(edges, id) {
  const partners = new Set();
  for (const edge of edges) {
    if (sameId(edge.id, id)) {
      for (const entry of bridgeEntriesOf(edge)) partners.add(String(entry.id));
    } else if (bridgeEntriesOf(edge).some((entry) => sameId(entry.id, id))) {
      partners.add(String(edge.id));
    }
  }
  return partners;
}
