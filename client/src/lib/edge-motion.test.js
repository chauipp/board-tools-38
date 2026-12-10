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
