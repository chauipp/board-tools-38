import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { startResizeDrag } from "./resize-drag.js";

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
