import { test } from "node:test";
import assert from "node:assert/strict";
import { validPts, validColor, validStrokeWidth, MAX_LIVE_INK_COLOR_LEN, MIN_LIVE_INK_W, MAX_LIVE_INK_W } from "./sanitize-stroke.js";
import { LIVE_COORD_MAX } from "../../shared/live-limits.js";

test("CQ-40 validPts: mảng số chẵn, hữu hạn, trong biên độ toạ độ", () => {
  assert.equal(validPts([0, 0]), true);
  assert.equal(validPts([-LIVE_COORD_MAX, LIVE_COORD_MAX]), true);
  for (const bad of [null, [], [1], [1, 2, 3], [0, NaN], [0, Infinity], [0, LIVE_COORD_MAX + 1], [0, "1"]]) {
    assert.equal(validPts(bad), false, JSON.stringify(bad));
  }
});

test("CQ-40 validColor / validStrokeWidth: biên", () => {
  assert.equal(validColor("x".repeat(MAX_LIVE_INK_COLOR_LEN)), true);
  assert.equal(validColor("x".repeat(MAX_LIVE_INK_COLOR_LEN + 1)), false);
  assert.equal(validColor(5), false);
  assert.equal(validStrokeWidth(MIN_LIVE_INK_W), true);
  assert.equal(validStrokeWidth(MAX_LIVE_INK_W), true);
  assert.equal(validStrokeWidth(MIN_LIVE_INK_W - 0.5), false);
  assert.equal(validStrokeWidth(MAX_LIVE_INK_W + 1), false);
  assert.equal(validStrokeWidth(NaN), false);
});
