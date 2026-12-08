import { test } from "node:test";
import assert from "node:assert/strict";
import { sketchError, sketchNumberCount, sketchPathD } from "../../../shared/sketch.js";

test("sketchPathD: nét tay, đường, chữ nhật, tròn ra đúng đường SVG", () => {
  assert.equal(sketchPathD({ k: "pen", p: [1, 2, 3, 4, 5, 6] }), "M1 2 L3 4 L5 6");
  assert.equal(sketchPathD({ k: "line", p: [1, 2, 3, 4] }), "M1 2 L3 4");
  // Kéo ngược chiều vẫn ra đúng khung.
  assert.equal(sketchPathD({ k: "rect", p: [30, 20, 10, 5] }), "M10 5 H30 V20 H10 Z");
  assert.equal(sketchPathD({ k: "ellipse", p: [0, 0, 20, 10] }), "M0 5 A10 5 0 1 0 20 5 A10 5 0 1 0 0 5 Z");
});

test("sketchNumberCount và sketchError: đếm số, thiếu field là hợp lệ", () => {
  const sketch = { bg: "dots", strokes: [{ k: "pen", c: "#000", w: 2, p: [0, 0, 1, 1] }, { k: "rect", c: "#000", w: 2, p: [0, 0, 5, 5] }] };
  assert.equal(sketchNumberCount(sketch), 8);
  assert.equal(sketchNumberCount(undefined), 0);
  assert.equal(sketchError(undefined), null);
  assert.equal(sketchError(sketch), null);
  assert.match(sketchError({ bg: "dots", strokes: [{ k: "pen", c: "#000", w: 2, p: [0, 0] }] }), /số điểm/);
});
