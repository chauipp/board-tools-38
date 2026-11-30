import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { startDrag } from "./drag-session.js";

// Khung hình giả: requestAnimationFrame chỉ chạy khi test gọi frame().
let frames = new Map();
let nextFrame = 1;
beforeEach(() => {
  frames = new Map();
  globalThis.requestAnimationFrame = (cb) => { const id = nextFrame++; frames.set(id, cb); return id; };
  globalThis.cancelAnimationFrame = (id) => { frames.delete(id); };
});
function frame() { const cbs = [...frames.values()]; frames.clear(); cbs.forEach((cb) => cb()); }

function fakeTarget() {
  const listeners = new Map();
  return {
    addEventListener: (type, fn) => { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
    removeEventListener: (type, fn) => { listeners.get(type)?.delete(fn); },
    fire: (type, ev = {}) => { [...(listeners.get(type) || [])].forEach((fn) => fn({ type, ...ev })); },
    count: () => [...listeners.values()].reduce((n, s) => n + s.size, 0)
  };
}
const down = { clientX: 100, clientY: 100 };

test("gộp nhịp di theo khung hình, luôn dùng vị trí mới nhất", () => {
  const target = fakeTarget();
  const seen = [];
  startDrag(down, { target, onMove: (ev) => seen.push(ev.clientX) });
  target.fire("pointermove", { clientX: 110, clientY: 100 });
  target.fire("pointermove", { clientX: 120, clientY: 100 });
  assert.deepEqual(seen, []);
  frame();
  assert.deepEqual(seen, [120]);
});

test("nhả chuột: gỡ hết listener, chạy nốt nhịp treo RỒI mới gọi onEnd", () => {
  const target = fakeTarget();
  const order = [];
  startDrag(down, { target, onMove: (ev) => order.push("move " + ev.clientX), onEnd: (ev, s) => order.push("end " + s.moved) });
  target.fire("pointermove", { clientX: 130, clientY: 100 });
  target.fire("pointerup", { clientX: 130, clientY: 100 });
  assert.deepEqual(order, ["move 130", "end true"]);
  assert.equal(target.count(), 0);
  target.fire("pointermove", { clientX: 200, clientY: 100 });
  frame();
  assert.equal(order.length, 2);
});

test("release: cancel bỏ nhịp còn treo", () => {
  const target = fakeTarget();
  const seen = [];
  startDrag(down, { target, release: "cancel", onMove: (ev) => seen.push(ev.clientX), onEnd: () => seen.push("end") });
  target.fire("pointermove", { clientX: 130, clientY: 100 });
  target.fire("pointerup", {});
  frame();
  assert.deepEqual(seen, ["end"]);
});

test("ngưỡng: chưa đi xa hơn threshold thì chưa phải kéo", () => {
  const target = fakeTarget();
  const seen = [];
  let ended = null;
  startDrag(down, { target, threshold: 5, onMove: (ev) => seen.push(ev.clientX), onEnd: (ev, s) => { ended = s.moved; } });
  target.fire("pointermove", { clientX: 105, clientY: 100 }); frame(); // đúng bằng ngưỡng: chưa
  assert.deepEqual(seen, []);
  target.fire("pointermove", { clientX: 106, clientY: 100 }); frame();
  assert.deepEqual(seen, [106]);
  target.fire("pointerup", {});
  assert.equal(ended, true);
});

test("bấm-không-kéo: onEnd nhận moved = false", () => {
  const target = fakeTarget();
  let moved = null;
  startDrag(down, { target, threshold: 4, onEnd: (ev, s) => { moved = s.moved; } });
  target.fire("pointermove", { clientX: 101, clientY: 101 }); frame();
  target.fire("pointerup", {});
  assert.equal(moved, false);
});

test("không throttle: onMove chạy ngay từng nhịp", () => {
  const target = fakeTarget();
  const seen = [];
  startDrag(down, { target, throttle: false, onMove: (ev) => seen.push(ev.clientX) });
  target.fire("pointermove", { clientX: 1, clientY: 0 });
  target.fire("pointermove", { clientX: 2, clientY: 0 });
  assert.deepEqual(seen, [1, 2]);
});

test("cancel(): gỡ listener, bỏ nhịp treo, gọi onCancel, không gọi onEnd", () => {
  const target = fakeTarget();
  const log = [];
  const cancel = startDrag(down, { target, onMove: () => log.push("move"), onEnd: () => log.push("end"), onCancel: () => log.push("cancel") });
  target.fire("pointermove", { clientX: 150, clientY: 100 });
  cancel();
  frame();
  target.fire("pointerup", {});
  cancel();
  assert.deepEqual(log, ["cancel"]);
  assert.equal(target.count(), 0);
});

test("blur: end chốt lượt kéo, cancel huỷ nó", () => {
  const t1 = fakeTarget();
  let endType = null;
  startDrag(down, { target: t1, blur: "end", onEnd: (ev) => { endType = ev.type; } });
  t1.fire("blur");
  assert.equal(endType, "blur");
  assert.equal(t1.count(), 0);

  const t2 = fakeTarget();
  const log = [];
  startDrag(down, { target: t2, blur: "cancel", onEnd: () => log.push("end"), onCancel: () => log.push("cancel") });
  t2.fire("blur");
  assert.deepEqual(log, ["cancel"]);
  assert.equal(t2.count(), 0);
});

test("Esc huỷ lượt kéo và chặn phím lan tiếp; phím khác thì không", () => {
  const target = fakeTarget();
  const log = [];
  startDrag(down, { target, cancelOnEscape: true, onCancel: () => log.push("cancel") });
  let stopped = false;
  target.fire("keydown", { key: "a", preventDefault() {}, stopImmediatePropagation() { stopped = true; } });
  assert.deepEqual(log, []);
  target.fire("keydown", { key: "Escape", preventDefault() {}, stopImmediatePropagation() { stopped = true; } });
  assert.deepEqual(log, ["cancel"]);
  assert.equal(stopped, true);
  assert.equal(target.count(), 0);
});

test("chỉ theo đúng con trỏ đã bấm: ngón thứ hai không di, không kết thúc lượt kéo", () => {
  const target = fakeTarget();
  const log = [];
  startDrag({ clientX: 100, clientY: 100, pointerId: 7, pointerType: "touch" }, {
    target, throttle: false, onMove: (ev) => log.push("move " + ev.clientX), onEnd: (ev) => log.push("end " + ev.pointerId)
  });
  target.fire("pointermove", { pointerId: 8, clientX: 300, clientY: 100 });
  target.fire("pointerup", { pointerId: 8, clientX: 300, clientY: 100 });
  assert.deepEqual(log, []);
  target.fire("pointermove", { pointerId: 7, clientX: 120, clientY: 100 });
  target.fire("pointerup", { pointerId: 7, clientX: 120, clientY: 100 });
  assert.deepEqual(log, ["move 120", "end 7"]);
  assert.equal(target.count(), 0);
});

test("pointercancel: có onCancel thì huỷ, không có thì chốt tại chỗ (onEnd với type pointercancel)", () => {
  const t1 = fakeTarget();
  const log = [];
  startDrag(down, { target: t1, onMove: () => log.push("move"), onEnd: () => log.push("end"), onCancel: () => log.push("cancel") });
  t1.fire("pointermove", { clientX: 150, clientY: 100 });
  t1.fire("pointercancel", {});
  frame();
  assert.deepEqual(log, ["cancel"]);
  assert.equal(t1.count(), 0);

  const t2 = fakeTarget();
  const seen = [];
  startDrag(down, { target: t2, onMove: (ev) => seen.push(ev.clientX), onEnd: (ev, s) => seen.push(ev.type + " " + s.moved) });
  t2.fire("pointermove", { clientX: 150, clientY: 100 });
  t2.fire("pointercancel", {});
  assert.deepEqual(seen, [150, "pointercancel true"]);
  assert.equal(t2.count(), 0);
});

test("bắt con trỏ cho bút/ngón tay, KHÔNG cho chuột; nhả khi lượt kết thúc", () => {
  const calls = [];
  const el = {
    held: new Set(),
    setPointerCapture(id) { calls.push("set " + id); this.held.add(id); },
    hasPointerCapture(id) { return this.held.has(id); },
    releasePointerCapture(id) { calls.push("release " + id); this.held.delete(id); }
  };
  const t1 = fakeTarget();
  startDrag({ clientX: 0, clientY: 0, pointerId: 1, pointerType: "mouse", currentTarget: el }, { target: t1 });
  t1.fire("pointerup", { pointerId: 1 });
  assert.deepEqual(calls, []);

  const t2 = fakeTarget();
  startDrag({ clientX: 0, clientY: 0, pointerId: 2, pointerType: "pen", currentTarget: el }, { target: t2 });
  assert.deepEqual(calls, ["set 2"]);
  t2.fire("pointerup", { pointerId: 2 });
  assert.deepEqual(calls, ["set 2", "release 2"]);
});
