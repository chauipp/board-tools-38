import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeBoardDiff, applyBoardDiff, boardDiffPacket, isBoardDiff, jsonEqual, BOARD_DIFF_FORMAT
} from "../../../shared/board-diff.js";

const T0 = "2026-01-01T00:00:00.000Z";
const T1 = "2026-01-01T00:00:01.000Z";

function board(over = {}) {
  return {
    kind: "idea",
    gameDesignBrief: null,
    nodes: [
      { id: 1, title: "A", x: 0, y: 0, image: "data:image/png;base64," + "A".repeat(5000) },
      { id: 2, title: "B", x: 100, y: 0 },
      { id: 3, title: "C", x: 200, y: 0 }
    ],
    edges: [{ id: 1, from: 1, to: 2 }],
    groups: [],
    drawings: [{ id: 1, kind: "pen", points: [[0, 0], [1, 1]] }, { id: 2, kind: "rect", x: 1 }],
    statuses: [{ id: 1, name: "S" }],
    tags: [],
    palette: [],
    bg: "dots", grid: true, pack: null,
    nextNodeId: 4, nextEdgeId: 2, nextGroupId: 1, nextDrawingId: 3,
    ...over
  };
}

function packet(prev, next) {
  return boardDiffPacket(prev, next, { baseUpdatedAt: T0, updatedAt: T1, recentSaveIds: ["s1"], recentSaveFrom: T0 });
}

function roundTrip(prev, next) {
  const p = JSON.parse(JSON.stringify(packet(prev, next)));
  const out = applyBoardDiff(prev, p);
  assert.ok(out, "phải đắp được");
  assert.ok(jsonEqual(out, next), "đắp phần chênh lên bản trước phải ra đúng bản sau");
  return p;
}

test("board-diff: không đổi gì thì gói rỗng", () => {
  const p = packet(board(), board());
  assert.equal(p.diff, BOARD_DIFF_FORMAT);
  assert.deepEqual(p.set, {});
  assert.deepEqual(p.lists, {});
  assert.ok(isBoardDiff(p));
  assert.equal(isBoardDiff(board()), false);
});

test("board-diff: nhích một thẻ chỉ mang đúng thẻ đó, không mang ảnh của thẻ khác", () => {
  const prev = board();
  const next = board({ nodes: prev.nodes.map((n) => (n.id === 2 ? { ...n, x: 101 } : n)) });
  const p = roundTrip(prev, next);
  assert.deepEqual(p.lists, { nodes: { upsert: [{ id: 2, title: "B", x: 101, y: 0 }] } });
  assert.deepEqual(p.set, {});
  // Gói nhỏ hơn hẳn cả board (thẻ 1 mang ảnh 5 KB).
  assert.ok(JSON.stringify(p).length < JSON.stringify(next).length / 10);
});

test("board-diff: xoá, thêm, đổi field cấp board", () => {
  const prev = board();
  const next = board({
    nodes: [prev.nodes[0], prev.nodes[2], { id: 4, title: "D", x: 0, y: 9 }],
    edges: [],
    bg: "grid",
    nextNodeId: 5
  });
  const p = roundTrip(prev, next);
  assert.deepEqual(p.lists.nodes.remove, [2]);
  assert.deepEqual(p.lists.nodes.upsert.map((n) => n.id), [4]);
  assert.equal(p.lists.nodes.order, undefined);
  assert.deepEqual(p.lists.edges, { remove: [1] });
  assert.deepEqual(p.set, { bg: "grid", nextNodeId: 5 });
});

test("board-diff: đổi thứ tự (z-order) mang `order`, thêm vào giữa cũng vậy", () => {
  const prev = board();
  const toFront = board({ nodes: [prev.nodes[1], prev.nodes[2], prev.nodes[0]] });
  const p = roundTrip(prev, toFront);
  assert.deepEqual(p.lists.nodes.order, [2, 3, 1]);
  assert.equal(p.lists.nodes.upsert, undefined);
  const insertMid = board({ drawings: [prev.drawings[0], { id: 3, kind: "pen", points: [] }, prev.drawings[1]] });
  assert.deepEqual(roundTrip(prev, insertMid).lists.drawings.order, [1, 3, 2]);
});

test("board-diff: danh sách thiếu id / trùng id đi nguyên mảng qua `set`", () => {
  const prev = board({ groups: [{ id: 1 }, { id: 1 }] });
  const next = board({ groups: [{ id: 1 }, { id: 1, x: 2 }] });
  const p = roundTrip(prev, next);
  assert.deepEqual(p.set.groups, next.groups);
  assert.equal(p.lists.groups, undefined);
  const noId = roundTrip(board({ edges: [{ from: 1 }] }), board({ edges: [{ from: 2 }] }));
  assert.ok(noId.set.edges);
});

test("board-diff: field có ở bản sau mà bản trước không có thì đi qua `set`", () => {
  const prev = board();
  delete prev.drawings;
  const next = board();
  const p = roundTrip(prev, next);
  assert.deepEqual(p.set.drawings, next.drawings);
});

test("board-diff: field undefined ở bản sau không được nhắc tới (giữ như gói đầy đủ cũ)", () => {
  const prev = board();
  const next = { ...board(), bg: undefined };
  const p = packet(prev, next);
  assert.equal(Object.hasOwn(p.set, "bg"), false);
});

test("board-diff: đắp lên bản nền SAI thì trả null, không đoán", () => {
  const prev = board();
  const next = board({ nodes: prev.nodes.filter((n) => n.id !== 3) });
  const p = packet(prev, next);
  // Bản nền không có thẻ 3 → không xoá được → null.
  assert.equal(applyBoardDiff(board({ nodes: prev.nodes.slice(0, 2) }), p), null);
  // `order` không khớp số phần tử.
  const reorder = packet(prev, board({ nodes: [prev.nodes[2], prev.nodes[0], prev.nodes[1]] }));
  assert.equal(applyBoardDiff(board({ nodes: [...prev.nodes, { id: 9 }] }), reorder), null);
  // Danh sách nền không phải mảng.
  assert.equal(applyBoardDiff({ ...prev, nodes: undefined }, packet(prev, board({ nodes: [prev.nodes[0], prev.nodes[1], { ...prev.nodes[2], x: 1 }] }))), null);
  // Không phải gói diff.
  assert.equal(applyBoardDiff(prev, { set: {} }), null);
});

test("board-diff: chuỗi nhiều lần lưu đắp lần lượt ra đúng bản cuối", () => {
  let cur = board();
  const states = [cur];
  for (let i = 0; i < 20; i++) {
    const nodes = cur.nodes.map((n) => (n.id === (i % 3) + 1 ? { ...n, x: n.x + i } : n));
    if (i % 5 === 0) nodes.push({ id: 10 + i, title: "n" + i, x: i, y: i });
    if (i % 7 === 3) nodes.splice(1, 1);
    if (i % 4 === 1) nodes.reverse();
    cur = { ...cur, nodes, nextNodeId: 10 + i + 1 };
    states.push(cur);
  }
  let mirror = states[0];
  for (let i = 1; i < states.length; i++) {
    const p = JSON.parse(JSON.stringify(packet(states[i - 1], states[i])));
    mirror = applyBoardDiff(mirror, p);
  }
  assert.ok(jsonEqual(mirror, states[states.length - 1]));
});

test("board-diff: jsonEqual bỏ qua thứ tự key và key undefined", () => {
  assert.ok(jsonEqual({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 }));
  assert.ok(jsonEqual({ a: 1, b: undefined }, { a: 1 }));
  assert.equal(jsonEqual([1, 2], [2, 1]), false);
  assert.equal(jsonEqual({ a: null }, { a: 0 }), false);
  assert.equal(jsonEqual([], {}), false);
});

test("board-diff: computeBoardDiff không bao giờ đưa meta vào set", () => {
  const { set } = computeBoardDiff(board(), { ...board(), updatedAt: T1, recentSaveIds: ["x"] });
  assert.deepEqual(set, {});
});
