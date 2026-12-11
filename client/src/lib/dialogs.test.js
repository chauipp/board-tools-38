import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_NOTICES, closeDialog, confirmDialog, copyDialog, dismissNotice, getDialogState, noticeDuration, notify,
  registerDialogHost, subscribeDialogs
} from "./dialogs.js";

// Node không có `window`: chưa có DialogHost thì các hàm lùi về hộp của trình
// duyệt, mà ở đây không có nên câu trả lời là "không" — và không ném lỗi.
test("chưa có DialogHost: không ném lỗi, không để lại trạng thái", async () => {
  assert.equal(await confirmDialog({ title: "Hỏi" }), false);
  assert.equal(await copyDialog({ title: "Chép", value: "x" }), false);
  assert.equal(notify("Báo"), 0);
  assert.deepEqual(getDialogState(), { dialog: null, notices: [] });
});

test("hộp hỏi lại: mở, trả lời, báo cho người nghe đúng lúc", async () => {
  const off = registerDialogHost();
  let changes = 0;
  const unsubscribe = subscribeDialogs(() => { changes += 1; });
  const answer = confirmDialog({ title: "Xoá?", message: "Không hoàn tác được.", confirmLabel: "Xoá", danger: true });
  const dialog = getDialogState().dialog;
  assert.equal(changes, 1);
  assert.equal(dialog.kind, "confirm");
  assert.deepEqual([dialog.title, dialog.message, dialog.confirmLabel, dialog.danger], ["Xoá?", "Không hoàn tác được.", "Xoá", true]);
  // Id lạ (hộp đã đóng từ trước) không đóng nhầm hộp đang mở.
  closeDialog(dialog.id + 100, true);
  assert.equal(getDialogState().dialog, dialog);
  closeDialog(dialog.id, true);
  assert.equal(await answer, true);
  assert.equal(getDialogState().dialog, null);
  // Đóng lần hai là vô hại.
  closeDialog(dialog.id, false);
  assert.equal(changes, 2);
  unsubscribe();
  off();
});

test("nhiều hộp thoại: lần lượt theo thứ tự gọi, mỗi hộp nhận đúng câu trả lời của nó", async () => {
  const off = registerDialogHost();
  const first = confirmDialog({ title: "Một" });
  const second = copyDialog({ title: "Hai", value: "http://x" });
  const third = confirmDialog({ title: "Ba" });
  assert.equal(getDialogState().dialog.title, "Một");
  closeDialog(getDialogState().dialog.id, false);
  assert.equal(getDialogState().dialog.kind, "copy");
  assert.equal(getDialogState().dialog.value, "http://x");
  closeDialog(getDialogState().dialog.id, true);
  assert.equal(getDialogState().dialog.title, "Ba");
  closeDialog(getDialogState().dialog.id, true);
  assert.deepEqual(await Promise.all([first, second, third]), [false, true, true]);
  assert.equal(getDialogState().dialog, null);
  off();
});

test("DialogHost cuối cùng rời trang: mọi câu đang chờ được trả lời là không", async () => {
  const offA = registerDialogHost();
  const offB = registerDialogHost();
  const open = confirmDialog({ title: "Đang mở" });
  const queued = confirmDialog({ title: "Đang chờ" });
  notify("Còn đó");
  // Còn một host khác: chưa có gì bị huỷ.
  offA();
  assert.equal(getDialogState().dialog.title, "Đang mở");
  assert.equal(getDialogState().notices.length, 1);
  offB();
  assert.deepEqual(await Promise.all([open, queued]), [false, false]);
  assert.deepEqual(getDialogState(), { dialog: null, notices: [] });
});

test("thông báo: không lặp câu, giữ tối đa vài dòng mới nhất, tắt từng dòng", () => {
  const off = registerDialogHost();
  const a = notify("Ảnh quá lớn.");
  assert.equal(notify("Ảnh quá lớn."), a, "cùng một câu đang hiện thì trả lại dòng cũ");
  const b = notify("Đã chép.", { tone: "info" });
  assert.deepEqual(getDialogState().notices.map((n) => [n.text, n.tone]), [["Ảnh quá lớn.", "error"], ["Đã chép.", "info"]]);
  dismissNotice(a);
  assert.deepEqual(getDialogState().notices.map((n) => n.id), [b]);
  // Tắt rồi thì cùng câu đó hiện lại được.
  assert.notEqual(notify("Ảnh quá lớn."), a);
  const before = getDialogState();
  dismissNotice(-1);
  assert.equal(getDialogState(), before, "id lạ không đổi trạng thái");
  for (let i = 0; i < MAX_NOTICES + 2; i++) notify(`Lỗi ${i}`);
  const texts = getDialogState().notices.map((n) => n.text);
  assert.equal(texts.length, MAX_NOTICES);
  assert.equal(texts.at(-1), `Lỗi ${MAX_NOTICES + 1}`);
  // Thông báo không mở hộp thoại, hộp thoại không xoá thông báo.
  assert.equal(getDialogState().dialog, null);
  const ask = confirmDialog({ title: "Hỏi" });
  assert.equal(getDialogState().notices.length, MAX_NOTICES);
  closeDialog(getDialogState().dialog.id, true);
  assert.equal(getDialogState().notices.length, MAX_NOTICES);
  off();
  return ask;
});

test("noticeDuration: câu dài hiện lâu hơn, trong khoảng 5–16 giây", () => {
  assert.equal(noticeDuration(""), 5000);
  assert.equal(noticeDuration("Ngắn."), 5000);
  assert.ok(noticeDuration("x".repeat(80)) > noticeDuration("x".repeat(40)));
  assert.equal(noticeDuration("x".repeat(5000)), 16000);
});
