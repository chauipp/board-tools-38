import { computeSnap } from "./snap.js";
import { createFrameBoundary } from "./frame-boundary.js";
import { moveDrawing } from "./shape.js";
import { EMPTY_ARRAY, EMPTY_SET } from "./board-constants.js";

// Khoảng bắt dính khi kéo, tính bằng pixel MÀN HÌNH (chia cho scale ra canvas).
export const MOVE_SNAP_PX = 6;

// Lõi chung của cú kéo thẻ (useNodeInteractions) và cú kéo khung
// (useGroupInteractions): chốt toạ độ gốc của mọi thứ đang đi theo cú kéo, rồi
// mỗi nhịp chuột tính lại TỪ MỐC ĐÓ (không cộng dồn). Không đụng DOM hay state:
// handler vẫn tự lo vùng chọn, lịch sử, lưu và phát geom.
//
// - nodeIds / groupIds: thẻ và khung đi theo cú kéo.
// - drawingIds: nét vẽ đi theo (vùng chọn có cả nét).
// - cardSize(id): cỡ khung của thẻ, đo MỘT lần lúc bấm.
//
// Kích thước thẻ và các hình chữ nhật để bắt dính dựng SẴN một lần cho cả cú
// kéo. Bản cũ dựng lại `otherRects` — một mảng chứa MỌI thẻ khác, mỗi phần tử
// kèm một phép đo DOM — ở mỗi nhịp chuột; với bảng 100 thẻ đó là 100 lần buộc
// trình duyệt tính lại layout cho một lần nhích chuột. Không có gì trong số đó
// đổi giữa chừng: thẻ khác đứng yên.
export function createMoveSession({ board, nodeIds, groupIds = EMPTY_ARRAY, drawingIds = EMPTY_SET, cardSize, scale, layer }) {
  const nodeStart = new Map(nodeIds.map((id) => {
    const n = board.nodes.find((nn) => nn.id === id);
    return [id, { x: n.x, y: n.y, w: n.w, size: cardSize(id) }];
  }));
  const groupStart = new Map(groupIds.map((id) => {
    const g = board.groups.find((gg) => gg.id === id);
    return [id, { x: g.x, y: g.y, w: g.w, h: g.h }];
  }));
  // Dời nét từ toạ độ GỐC: `moveDrawing` cộng vào pts được truyền vào, nên đưa
  // nó bản có pts lúc bắt đầu kéo thay vì bản đang hiển thị.
  const drawingStart = new Map(
    (board.drawings || []).filter((d) => drawingIds.has(d.id)).map((d) => [d.id, d.pts])
  );
  const boundary = createFrameBoundary(board, {
    nodeIds: nodeStart, groupIds: groupStart, drawingIds
  }, (id) => nodeStart.get(id).size, scale, layer);
  const otherRects = [
    ...board.nodes.filter((n) => !nodeStart.has(n.id)).map((n) => {
      const { w, h } = cardSize(n.id);
      return { x: n.x, y: n.y, w, h };
    }),
    // Khung đang bị kéo theo không được tự làm mốc bắt dính cho chính nó.
    ...board.groups.filter((g) => !groupStart.has(g.id)).map((g) => ({ x: g.x, y: g.y, w: g.w, h: g.h }))
  ];

  // Hình chữ nhật bao mọi thứ đang kéo, sau khi dời (dx, dy).
  function bounds(dx, dy) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const add = (x, y, w, h) => {
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + w); maxY = Math.max(maxY, y + h);
    };
    nodeStart.forEach((s) => add(s.x + dx, s.y + dy, s.size.w, s.size.h));
    groupStart.forEach((s) => add(s.x + dx, s.y + dy, s.w, s.h));
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  // Vị trí mới (đã làm tròn) của thẻ và khung: cũng là gói geom phát cho người
  // khác, nên CHỈ gồm những thứ đang bị kéo.
  function items(dx, dy) {
    const at = (s) => ({ x: Math.round(s.x + dx), y: Math.round(s.y + dy) });
    return {
      nodes: nodeIds.map((id) => { const s = nodeStart.get(id); return { id, ...at(s), w: s.w }; }),
      groups: groupIds.map((id) => { const s = groupStart.get(id); return { id, ...at(s), w: s.w, h: s.h }; })
    };
  }

  return {
    // Một nhịp kéo, (dx, dy) theo canvas. `free` (giữ Alt): không bắt dính.
    // Trả cả tín hiệu vượt biên. Bỏ đường gióng trên trục bị cản.
    step(dx, dy, free) {
      const snap = free ? null : computeSnap(bounds(dx, dy), otherRects, MOVE_SNAP_PX / scale);
      const adjusted = boundary(dx, dy, free, snap);
      const guides = snap ? snap.guides.filter((g) => g.axis === "v"
        ? adjusted.dx === dx + snap.dx : adjusted.dy === dy + snap.dy) : EMPTY_ARRAY;
      return { ...adjusted, guides, items: items(adjusted.dx, adjusted.dy) };
    },

    // Board `prev` với mọi thứ đang kéo đặt về vị trí của một nhịp `step`.
    apply(prev, { dx, dy, items: moving }) {
      const nodeAt = new Map(moving.nodes.map((m) => [m.id, m]));
      const groupAt = new Map(moving.groups.map((g) => [g.id, g]));
      return {
        ...prev,
        nodes: prev.nodes.map((n) => {
          const m = nodeAt.get(n.id);
          return m ? { ...n, x: m.x, y: m.y } : n;
        }),
        groups: groupAt.size === 0 ? prev.groups : prev.groups.map((g) => {
          const m = groupAt.get(g.id);
          return m ? { ...g, x: m.x, y: m.y } : g;
        }),
        drawings: drawingStart.size === 0 ? prev.drawings : prev.drawings.map((d) => {
          const from = drawingStart.get(d.id);
          return from ? moveDrawing({ ...d, pts: from }, dx, dy) : d;
        })
      };
    },

    // Thứ đang kéo, lấy từ board `latest`: gói geom cuối lúc nhả chuột.
    finalItems(latest) {
      return geomPayload({
        nodes: latest.nodes.filter((n) => nodeStart.has(n.id)),
        groups: latest.groups.filter((g) => groupStart.has(g.id))
      }, groupStart.size > 0);
    },

    // Gói geom của một nhịp `step` (không gửi `groups` rỗng).
    payload(moving) {
      return geomPayload(moving, moving.groups.length > 0);
    }
  };
}

function geomPayload({ nodes, groups }, withGroups) {
  return withGroups ? { nodes, groups } : { nodes };
}
