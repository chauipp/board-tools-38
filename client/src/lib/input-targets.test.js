import { test } from "node:test";
import assert from "node:assert/strict";
import { isEditableTarget, isPanGesture } from "./input-targets.js";

test("CQ-39 isEditableTarget: input, textarea, select, contentEditable; không phân biệt hoa thường", () => {
  for (const tagName of ["INPUT", "textarea", "SELECT"]) assert.equal(isEditableTarget({ tagName }), true, tagName);
  assert.equal(isEditableTarget({ tagName: "DIV", isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: "DIV", isContentEditable: false }), false);
  assert.equal(isEditableTarget({}), false);
  assert.equal(isEditableTarget(null), false);
});

test("CQ-39 isPanGesture: chuột phải, hoặc chuột trái khi giữ Space", () => {
  assert.equal(isPanGesture({ button: 2 }, false), true);
  assert.equal(isPanGesture({ button: 0 }, true), true);
  assert.equal(isPanGesture({ button: 0 }, false), false);
  assert.equal(isPanGesture({ button: 1 }, true), false);
});
