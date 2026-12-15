import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { startFrameResizeDrag, startResizeDrag } from "./resize-drag.js";
import { emptyHistory, record, undo } from "./history.js";

// Khung hình giả và window giả: requestAnimationFrame chỉ chạy khi test gọi frame().
let frames = new Map();
let nextFrame = 1;
let target;
beforeEach(() => {
  frames = new Map();
  globalThis.requestAnimationFrame = (cb) => { const id = nextFrame++; frames.set(id, cb); return id; };
  globalThis.cancelAnimationFrame = (id) => { frames.delete(id); };
  const listeners = new Map();
  target = {
    addEventListener: (type, fn) => { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
    removeEventListener: (type, fn) => { listeners.get(type)?.delete(fn); },
    fire: (type, ev = {}) => { [...(listeners.get(type) || [])].forEach((fn) => fn({ type, ...ev })); }
  };
  globalThis.window = target;
});
function frame() { const cbs = [...frames.values()]; frames.clear(); cbs.forEach((cb) => cb()); }

function harness(board) {
  const calls = { published: [], finished: [], history: [], saved: [] };
  let current = board;
  const deps = {
    setBoard: (fn) => { current = fn(current); },
    publishGeom: (items) => calls.published.push(items),
    finishGeom: (items) => calls.finished.push(items),
    recordHistory: (b) => calls.history.push(b),
    saveNow: (b) => calls.saved.push(b)
  };
  return { calls, deps, board: () => current };
}

const pdfBoard = { nodes: [{ id: 1, x: 10, y: 20, w: 420, pdfH: 500 }, { id: 2, x: 0, y: 0 }], groups: [] };

const board = {
  groups: [{ id: 1, x: 0, y: 0, w: 400, h: 150 }],
  nodes: [{ id: 1, x: 28, y: 28 }, { id: 2, x: 152, y: 28 }, { id: 3, x: 800, y: 0 }],
  drawings: [{ id: 4, kind: "text", pts: [300, 40], w: 60, h: 40 }],
  edges: []
};

function resizeFrame() {
  const calls = { published: [], finished: [], saved: [] };
  const boardRef = { current: board };
  let history = emptyHistory();
  const store = {
    boardRef,
    preview(next) { boardRef.current = next; },
    commit(next, { from }) {
      history = record(history, from);
      boardRef.current = next;
      calls.saved.push(next);
    }
  };
  startFrameResizeDrag({ clientX: 100, clientY: 50, pointerId: 1 }, {
    store, scale: 2, groupId: 1, direction: "e", sizeOf: () => ({ w: 100, h: 70 }),
    publishGeom: items => calls.published.push(items),
    finishGeom: items => calls.finished.push(items)
  });
  const move = (dx, pointerId = 1) => target.fire("pointermove", { clientX: 100 + dx, clientY: 240, pointerId });
  return { calls, boardRef, move, history: () => history };
}

test("co cạnh theo zoom, chỉ nhận đúng con trỏ, chốt cả nhịp cuối và hoàn tác một lần", () => {
  const h = resizeFrame();
  h.move(-200, 2);
  target.fire("pointerup", { pointerId: 2 });
  frame();
  assert.equal(h.boardRef.current, board);
  h.move(-100);
  frame();
  assert.equal(h.boardRef.current.groups[0].w, 350);
  assert.equal(h.boardRef.current.groups[0].h, 150);
  h.move(-400);
  target.fire("pointerup", { pointerId: 1 });
  const next = h.boardRef.current;
  assert.equal(next.groups[0].w, 200);
  assert.ok(next.nodes[1].y > next.nodes[0].y);
  assert.notDeepEqual(next.drawings, board.drawings);
  assert.deepEqual(h.calls.published.at(-1), { groups: next.groups, nodes: [next.nodes[1]] });
  assert.deepEqual(h.calls.finished, [h.calls.published.at(-1)]);
  assert.deepEqual(h.calls.saved, [next]);
  assert.equal(h.history().past.length, 1);
  const restored = undo(h.history(), next).board;
  for (const key of ["groups", "nodes", "drawings"]) assert.deepEqual(restored[key], board[key]);
});

test("giữ sửa đổi đồng thời đến sau nhịp kéo cuối cả khi lưu lẫn hoàn tác", () => {
  const h = resizeFrame();
  h.move(-400);
  frame();
  const remote = {
    ...board,
    groups: [{ ...board.groups[0], title: "Mới" }],
    nodes: [{ ...board.nodes[1], title: "Đổi" }, { id: 5, x: 10, y: 30 }],
    drawings: [{ ...board.drawings[0], pts: [300, 40], text: "Mới" }]
  };
  h.boardRef.current = remote;
  target.fire("pointerup");
  const [next] = h.calls.saved;
  assert.equal(next.groups[0].w, 200);
  assert.equal(next.groups[0].title, "Mới");
  assert.equal(next.nodes[0].title, "Đổi");
  assert.ok(next.nodes[0].y > 28);
  assert.equal(next.nodes[1], remote.nodes[1]);
  assert.equal(next.drawings[0].text, "Mới");
  assert.notDeepEqual(next.drawings[0].pts, remote.drawings[0].pts);
  const restored = undo(h.history(), next).board;
  for (const key of ["groups", "nodes", "drawings"]) assert.deepEqual(restored[key], remote[key]);
});

test("không ghi bước rỗng nếu chỉ kéo dọc cạnh phải hoặc quay về gốc", () => {
  const h = resizeFrame();
  h.move(0);
  target.fire("pointerup");
  assert.deepEqual(h.calls, { published: [], finished: [], saved: [] });
  const back = resizeFrame();
  back.move(-400);
  frame();
  back.move(0);
  target.fire("pointercancel");
  assert.deepEqual(back.boardRef.current, board);
  assert.deepEqual(back.calls.finished, [{ groups: board.groups, nodes: [board.nodes[1]] }]);
  assert.equal(back.calls.saved.length, 0);
  assert.equal(back.history().past.length, 0);
});

test("kéo: đổi cỡ từng nhịp, phát geom, lúc thả ghi một bước lịch sử và lưu", () => {
  const h = harness(pdfBoard);
  startResizeDrag({ clientX: 0, clientY: 0 }, {
    ...h.deps, board: pdfBoard, scale: 2, collection: "nodes", item: pdfBoard.nodes[0],
    resize: (dx, dy) => ({ w: Math.round(420 + dx), pdfH: Math.round(500 + dy) }),
    toGeom: ({ w, pdfH }) => ({ w, h: pdfH })
  });
  target.fire("pointermove", { clientX: 40, clientY: 20 });
  frame();
  assert.deepEqual(h.board().nodes[0], { id: 1, x: 10, y: 20, w: 440, pdfH: 510 });
  assert.equal(h.board().nodes[1], pdfBoard.nodes[1]);
  assert.deepEqual(h.calls.published, [{ nodes: [{ id: 1, x: 10, y: 20, w: 440, h: 510 }] }]);
  target.fire("pointerup", { clientX: 40, clientY: 20 });
  assert.deepEqual(h.calls.history, [pdfBoard]);
  assert.deepEqual(h.calls.finished, [{ nodes: [{ id: 1, x: 10, y: 20, w: 440, pdfH: 510, h: 510 }] }]);
  assert.deepEqual(h.calls.saved, [h.board()]);
});

test("bấm không kéo (hoặc ảnh kéo dọc): không phát, không ghi lịch sử, không lưu", () => {
  const h = harness(pdfBoard);
  startResizeDrag({ clientX: 0, clientY: 0 }, {
    ...h.deps, board: pdfBoard, scale: 1, collection: "nodes", item: pdfBoard.nodes[0], axes: "x",
    resize: (dx) => ({ w: Math.round(420 + dx) })
  });
  target.fire("pointermove", { clientX: 0, clientY: 80 });
  frame();
  target.fire("pointerup", { clientX: 0, clientY: 80 });
  assert.deepEqual(h.calls, { published: [], finished: [], history: [], saved: [] });
});
