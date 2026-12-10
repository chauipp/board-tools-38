import assert from "node:assert/strict";
import { test } from "node:test";
import { edgeMotionTiming } from "./edge-motion.js";

test("dây ngắn phát cặp mới ngay khi chấm nhỏ tới đích", () => {
  const timing = edgeMotionTiming(350);
  assert.deepEqual(timing, { travel: 1, gap: 0.24, interval: 1.24, lanes: 1 });
});

test("dây dài giữ nhịp 3 giây giữa các chấm lớn và giữ tốc độ", () => {
  const timing = edgeMotionTiming(2100);
  assert.deepEqual(timing, { travel: 6, gap: 0.24, interval: 3, lanes: 3 });
});

test("dây không có độ dài không chạy animation", () => {
  assert.equal(edgeMotionTiming(0), null);
});

test("tốc độ, độ trễ và nhịp lặp tùy chỉnh áp dụng cho dây ngắn lẫn dài", () => {
  const prefs = { speed: 200, gap: 0.5, interval: 2 };
  assert.deepEqual(edgeMotionTiming(200, prefs), { travel: 1, gap: 0.5, interval: 1.5, lanes: 1 });
  assert.deepEqual(edgeMotionTiming(800, prefs), { travel: 4, gap: 0.5, interval: 2, lanes: 3 });
});
