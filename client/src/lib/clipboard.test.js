import { test } from "node:test";
import assert from "node:assert/strict";
import { copyText } from "./clipboard.js";

// P3: "Đã sao chép" hiện cả khi không có clipboard API (trang không HTTPS) —
// `await navigator.clipboard?.writeText()` không ném lỗi khi clipboard là
// undefined. copyText phải nói thật là có chép được hay không.
test("copyText: chỉ trả true khi thật sự chép được", async () => {
  assert.equal(await copyText("x", {}), false, "không có navigator.clipboard");
  assert.equal(await copyText("x", { clipboard: { writeText: async () => { throw new Error("denied"); } } }), false, "bị từ chối");
  let got = null;
  assert.equal(await copyText("xin chào", { clipboard: { writeText: async (t) => { got = t; } } }), true);
  assert.equal(got, "xin chào");
});
