import test from "node:test";
import assert from "node:assert/strict";
import { createMoveSession } from "./move-session.js";
import { createFrameBoundary, createFrameFeedback } from "./frame-boundary.js";

const frame = { id: 7, x: 100, y: 0, w: 200, h: 160 };
const board = {
  groups: [frame],
  nodes: [{ id: 1, x: 0, y: 40 }, { id: 2, x: 0, y: 80 }],
  drawings: [{ id: 3, kind: "text", pts: [0, 40], w: 80, h: 20 }]
};
const drag = (opts = {}) => createMoveSession({
  board, nodeIds: [1], cardSize: () => ({ w: 80, h: 40 }), scale: 1, ...opts
});

test("Tâm đi vào, vượt lực cản, quay ra ngay trong một lượt kéo", () => {
  const session = drag();
  const enter = session.step(64, 0);
  assert.deepEqual(enter.crossing, { id: 7, direction: "enter" });
  assert.ok(enter.dx < 60);
  assert.equal(enter.guides.some((g) => g.axis === "v"), false);
  assert.equal(session.step(72, 0).dx, 72);
  const exit = session.step(56, 0);
  assert.deepEqual(exit.crossing, { id: 7, direction: "exit" });
  assert.ok(exit.dx >= 60);
  assert.equal(session.step(48, 0).dx, 48);
  assert.equal(session.step(0, 0).crossing, null);
});

test("Lực cản theo pixel màn hình, không chặn trục song song hay phím Alt", () => {
  for (const scale of [0.5, 1, 2]) {
    const session = drag({ scale });
    const hold = session.step(60 + 8 / scale, 20);
    assert.ok(hold.dx < 60);
    assert.equal(hold.dy, 20);
    assert.ok(session.step(60 + 12 / scale, 20).dx > 60);
  }
  assert.equal(drag().step(64, 0, true).dx, 64);
});

test("Kéo cụm theo tâm chung, không tự cản bởi khung đi theo hay khung khác lớp", () => {
  const session = drag({ nodeIds: [1, 2] });
  session.step(120, -110);
  const up = session.step(120, -77);
  assert.deepEqual(up.crossing, { id: 7, direction: "enter" });
  assert.ok(up.dy < -80);
  const next = session.apply(board, up);
  assert.equal(next.nodes[1].y - next.nodes[0].y, 40);
  assert.equal(drag({ groupIds: [7] }).step(80, 0).crossing, null);
  assert.equal(drag({ layer: "play" }).step(64, 0).crossing, null);
});

test("Giữ snap ở zoom lẻ, bỏ đúng một đường gióng khi cạnh cản", () => {
  const session = drag({ scale: 1.25 });
  const aligned = session.step(1.123, 20.123);
  assert.ok(Math.abs(aligned.dx) < 1e-9);
  assert.ok(Math.abs(aligned.dy - 20) < 1e-9);
  assert.equal(aligned.guides.length, 2);
  const held = session.step(59.123, 20.123);
  assert.ok(held.dx < 60);
  assert.ok(Math.abs(held.dy - 20) < 1e-9);
  assert.deepEqual(held.guides.map((g) => g.axis), ["h"]);
});

test("Tâm khung đi qua khung thứ hai, kéo ngược lại vẫn báo ra", () => {
  const moving = { ...frame, id: 8, x: -200 };
  const session = drag({ board: { ...board, groups: [moving, frame] }, nodeIds: [], groupIds: [8] });
  const enter = session.step(205, 0);
  assert.deepEqual(enter.crossing, { id: 7, direction: "enter" });
  assert.ok(enter.items.groups[0].x < 0);
  assert.equal(session.step(230, 0).items.groups[0].x, 30);
  assert.deepEqual(session.step(195, 0).crossing, { id: 7, direction: "exit" });
});

test("Chữ tính theo hộp chữ, nét vẽ tính theo hộp bao, không lấy điểm đầu", () => {
  for (const drawing of [board.drawings[0], { id: 3, pts: [10, 40, 70, 80], w: 2 }]) {
    const track = createFrameBoundary({ ...board, drawings: [drawing] }, { drawingIds: new Set([3]) }, null, 1);
    assert.ok(track(66, 0).dx < 60);
    assert.equal(track(72, 0).dx, 72);
    assert.ok(track(55, 0).dx >= 60);
  }
});

test("Lùi khỏi biên khi chưa qua thì tắt viền ngay", () => {
  const session = drag();
  assert.equal(session.step(66, 0).crossing.direction, "enter");
  assert.equal(session.step(52, 0).crossing, null);
});

test("Đổi chiều và nhả chuột đều dọn viền", () => {
  const element = { dataset: {} };
  const feedback = createFrameFeedback({ querySelector: () => element });
  feedback({ id: 7, direction: "enter" });
  assert.equal(element.dataset.frameCrossing, "enter");
  feedback({ id: 7, direction: "exit" });
  assert.equal(element.dataset.frameCrossing, "exit");
  feedback();
  assert.deepEqual(element.dataset, {});
});
