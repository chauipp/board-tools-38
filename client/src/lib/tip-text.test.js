import { test } from "node:test";
import assert from "node:assert/strict";
import { placeTip, splitTip } from "./tip-text.js";

test("splitTip: lấy phím tắt ở ngoặc đơn cuối chuỗi", () => {
  assert.deepEqual(splitTip("Bút (P)"), { text: "Bút", key: "P" });
  assert.deepEqual(splitTip("Tìm kiếm (Ctrl+F)"), { text: "Tìm kiếm", key: "Ctrl+F" });
  assert.deepEqual(splitTip("Làm lại (Ctrl+Shift+Z)"), { text: "Làm lại", key: "Ctrl+Shift+Z" });
  assert.deepEqual(splitTip("Kết quả trước (Shift+Enter)"), { text: "Kết quả trước", key: "Shift+Enter" });
  assert.deepEqual(splitTip("Vẽ — bút, tẩy, hình khối, chữ (P)"), { text: "Vẽ — bút, tẩy, hình khối, chữ", key: "P" });
  assert.deepEqual(splitTip("Trợ giúp và phím tắt (?)"), { text: "Trợ giúp và phím tắt", key: "?" });
});

test("splitTip: ngoặc đơn không phải phím tắt thì giữ nguyên", () => {
  const explain = "Tẩy theo độ rộng — chỉ mất đúng phần quét qua (hình khối và chữ vẫn mất cả)";
  assert.deepEqual(splitTip(explain), { text: explain, key: null });
  assert.deepEqual(splitTip("Màu 3"), { text: "Màu 3", key: null });
  assert.deepEqual(splitTip("Thêm thẻ (N) rồi bấm lên bảng"), { text: "Thêm thẻ (N) rồi bấm lên bảng", key: null });
  assert.deepEqual(splitTip("(P)"), { text: "(P)", key: null });
});

test("splitTip: giá trị không phải chuỗi thành chuỗi rỗng", () => {
  assert.deepEqual(splitTip(null), { text: "", key: null });
  assert.deepEqual(splitTip(undefined), { text: "", key: null });
});

const screen = { w: 1000, h: 800 };
const tip = { w: 120, h: 30 };

test("placeTip: đặt đúng phía được chọn, canh giữa theo phần tử neo", () => {
  const anchor = { left: 400, top: 300, right: 440, bottom: 340 };
  assert.deepEqual(placeTip(anchor, tip, screen, "bottom"), { x: 360, y: 348 });
  assert.deepEqual(placeTip(anchor, tip, screen, "top"), { x: 360, y: 262 });
  assert.deepEqual(placeTip(anchor, tip, screen, "right"), { x: 448, y: 305 });
  assert.deepEqual(placeTip(anchor, tip, screen, "left"), { x: 272, y: 305 });
});

test("placeTip: hết chỗ thì lật sang phía đối diện", () => {
  // Nút sát đáy màn hình: "bottom" không vừa, lật lên trên.
  assert.deepEqual(placeTip({ left: 400, top: 760, right: 440, bottom: 790 }, tip, screen, "bottom"), { x: 360, y: 722 });
  // Nút sát mép phải: "right" không vừa, lật sang trái.
  assert.deepEqual(placeTip({ left: 950, top: 300, right: 990, bottom: 340 }, tip, screen, "right"), { x: 822, y: 305 });
});

test("placeTip: kẹp vào trong màn hình", () => {
  // Nút ở góc trên trái: tooltip phía dưới không được tràn ra mép trái.
  assert.deepEqual(placeTip({ left: 4, top: 10, right: 34, bottom: 40 }, tip, screen, "bottom"), { x: 6, y: 48 });
  // Hai phía đều không vừa: giữ phía được chọn rồi kẹp lại.
  assert.deepEqual(placeTip({ left: 0, top: 0, right: 1000, bottom: 800 }, tip, screen, "bottom"), { x: 440, y: 764 });
});
