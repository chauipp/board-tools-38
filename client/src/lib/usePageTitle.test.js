import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_NAME, pageTitle } from "./usePageTitle.js";

test("tiêu đề tab: tên board kèm tên app, không có tên thì chỉ tên app", () => {
  assert.equal(pageTitle("deepC"), "deepC | Board Tools 38");
  assert.equal(pageTitle("  deepC  "), "deepC | Board Tools 38");
  assert.equal(pageTitle(""), APP_NAME);
  assert.equal(pageTitle("   "), APP_NAME);
  assert.equal(pageTitle(undefined), APP_NAME);
});
