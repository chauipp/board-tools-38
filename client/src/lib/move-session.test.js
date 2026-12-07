import test from "node:test";
import assert from "node:assert/strict";
import { createMoveSession, MOVE_SNAP_PX } from "./move-session.js";

// Thẻ 100x50; thẻ 3 đứng ở x=400 làm mốc bắt dính.
const size = () => ({ w: 100, h: 50 });
const board = () => ({
  nodes: [
    { id: 1, x: 0, y: 0, w: 100, title: "A" },
    { id: 2, x: 0, y: 100, title: "B" },
    { id: 3, x: 400, y: 1000, title: "mốc" }
  ],
  groups: [{ id: 7, x: -20, y: -20, w: 200, h: 200, title: "G" }],
  drawings: [{ id: 5, pts: [10, 10, 20, 20] }, { id: 6, pts: [0, 0, 1, 1] }]
});

test("move-session: dời từ toạ độ gốc, làm tròn, chỉ đụng thứ đang kéo", () => {
  const b = board();
  const s = createMoveSession({ board: b, nodeIds: [1], groupIds: [7], drawingIds: new Set([5]), cardSize: size, scale: 1 });
  const step = s.step(10.4, 20.6, true);
  assert.deepEqual(step.guides, []);
  assert.deepEqual(step.items, {
    nodes: [{ id: 1, x: 10, y: 21, w: 100 }],
    groups: [{ id: 7, x: -10, y: 1, w: 200, h: 200 }]
  });
  const next = s.apply(b, step);
  assert.deepEqual(next.nodes.map((n) => [n.id, n.x, n.y]), [[1, 10, 21], [2, 0, 100], [3, 400, 1000]]);
  assert.equal(next.nodes[0].title, "A");
  assert.deepEqual(next.groups[0], { id: 7, x: -10, y: 1, w: 200, h: 200, title: "G" });
  assert.deepEqual(next.drawings[0].pts, [20, 31, 30, 41]);
  assert.equal(next.drawings[1], b.drawings[1]);
  // Nhịp thứ hai vẫn tính từ mốc gốc, không cộng dồn lên `next`.
  const again = s.apply(next, s.step(1, 1, true));
  assert.deepEqual([again.nodes[0].x, again.nodes[0].y, again.drawings[0].pts[0]], [1, 1, 11]);
});

test("move-session: bắt dính theo pixel màn hình, bỏ qua thứ đang kéo", () => {
  const b = board();
  const s = createMoveSession({ board: b, nodeIds: [1], cardSize: size, scale: 2 });
  // Mép trái 397 cách mốc x=400 là 3 canvas = 6 px màn hình: còn trong ngưỡng.
  const near = s.step(397, 1000, false);
  assert.equal(near.dx, 400);
  assert.equal(near.guides.length, 1);
  // 3.5 canvas = 7 px màn hình: ngoài ngưỡng MOVE_SNAP_PX.
  assert.ok(3.5 * 2 > MOVE_SNAP_PX);
  assert.equal(s.step(396.5, 1000, false).dx, 396.5);
  // Khung 7 (mép trái x=-20) đứng yên thì là mốc: thẻ 1 dời -17 dính về -20.
  const alone = createMoveSession({ board: b, nodeIds: [1], cardSize: size, scale: 1 });
  assert.equal(alone.step(-17, 0, false).dx, -20);
  // Khung đi theo cú kéo thì không tự làm mốc cho chính nó.
  const withGroup = createMoveSession({ board: b, nodeIds: [1], groupIds: [7], cardSize: size, scale: 1 });
  assert.equal(withGroup.step(-17, 0, false).dx, -17);
});

test("move-session: gói geom không gửi `groups` khi không kéo khung", () => {
  const b = board();
  const nodesOnly = createMoveSession({ board: b, nodeIds: [1, 2], cardSize: size, scale: 1 });
  const step = nodesOnly.step(5, 5, true);
  assert.deepEqual(Object.keys(nodesOnly.payload(step.items)), ["nodes"]);
  const latest = nodesOnly.apply(b, step);
  assert.deepEqual(nodesOnly.finalItems(latest), { nodes: latest.nodes.slice(0, 2) });
  assert.equal(latest.groups, b.groups);
  assert.equal(latest.drawings, b.drawings);

  const group = createMoveSession({ board: b, nodeIds: [], groupIds: [7], cardSize: size, scale: 1 });
  const g = group.step(5, 5, true);
  assert.deepEqual(group.payload(g.items), { nodes: [], groups: [{ id: 7, x: -15, y: -15, w: 200, h: 200 }] });
  const after = group.apply(b, g);
  assert.deepEqual(group.finalItems(after), { nodes: [], groups: [after.groups[0]] });
});
