// @ts-check
// Hộp thoại và thông báo CỦA APP, thay cho window.confirm / alert / prompt của
// trình duyệt: hộp của trình duyệt không theo giao diện sáng/tối, không dịch
// được nút, chặn cả trang, và trên vài trình duyệt người dùng tắt hẳn được.
//
// Chỗ nào cũng gọi được (component, hook, hàm thường) vì trạng thái nằm ở
// module này; phần vẽ là components/DialogHost.jsx, gắn một lần ở gốc app
// (main.jsx). Chưa có DialogHost nào trên trang (ví dụ một component được dựng
// riêng lẻ) thì lùi về hộp của trình duyệt, để câu hỏi không bao giờ bị nuốt.
//
// Chuỗi hiển thị do NƠI GỌI đưa vào (đã dịch bằng `t`); module này không biết
// gì về ngôn ngữ.

/**
 * @typedef {{ kind: "confirm", id: number, title: string, message?: string, confirmLabel?: string, cancelLabel?: string, danger?: boolean, resolve: (ok: boolean) => void }} ConfirmDialog
 * @typedef {{ kind: "copy", id: number, title: string, message?: string, value: string, resolve: (ok: boolean) => void }} CopyDialog
 * @typedef {{ id: number, text: string, tone: "error" | "info" }} Notice
 * @typedef {{ dialog: ConfirmDialog | CopyDialog | null, notices: readonly Notice[] }} DialogState
 */

export const MAX_NOTICES = 3;

/** @type {DialogState} */
let state = { dialog: null, notices: [] };
/** Hộp thoại đang chờ sau hộp đang mở: hỏi lần lượt, không chồng lên nhau. */
/** @type {(ConfirmDialog | CopyDialog)[]} */
let waiting = [];
let hosts = 0;
let nextId = 1;
/** @type {Set<() => void>} */
const listeners = new Set();

/** @param {DialogState} next */
function set(next) {
  state = next;
  for (const fn of listeners) fn();
}

/** @param {() => void} fn */
export function subscribeDialogs(fn) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export function getDialogState() { return state; }

/** DialogHost báo nó đang có mặt; trả hàm gỡ. */
export function registerDialogHost() {
  hosts += 1;
  return () => {
    hosts -= 1;
    if (hosts > 0) return;
    // Host cuối cùng rời trang: không còn ai vẽ, trả lời "không" cho mọi câu
    // đang chờ để promise của người gọi không treo mãi.
    const pending = state.dialog ? [state.dialog, ...waiting] : waiting;
    waiting = [];
    set({ dialog: null, notices: [] });
    for (const dialog of pending) dialog.resolve(false);
  };
}

/** @param {ConfirmDialog | CopyDialog} dialog */
function open(dialog) {
  if (state.dialog) waiting.push(dialog);
  else set({ ...state, dialog });
}

/**
 * Đóng hộp thoại đang mở với câu trả lời `ok`, rồi mở hộp đang chờ (nếu có).
 * @param {number} id
 * @param {boolean} ok
 */
export function closeDialog(id, ok) {
  const dialog = state.dialog;
  if (!dialog || dialog.id !== id) return;
  set({ ...state, dialog: waiting.shift() ?? null });
  dialog.resolve(ok);
}

/**
 * Hỏi người dùng có / không. Trả promise ra `true` khi họ đồng ý.
 * @param {{ title: string, message?: string, confirmLabel?: string, cancelLabel?: string, danger?: boolean }} options
 * @returns {Promise<boolean>}
 */
export function confirmDialog(options) {
  if (hosts === 0) {
    const text = options.message ? `${options.title}\n\n${options.message}` : options.title;
    return Promise.resolve(typeof window !== "undefined" && typeof window.confirm === "function" ? window.confirm(text) : false);
  }
  return new Promise((resolve) => { open({ kind: "confirm", id: nextId++, ...options, resolve }); });
}

/**
 * Đưa một đoạn chữ ra để người dùng tự chép (khi app không ghi được vào
 * clipboard). Promise xong khi hộp đóng.
 * @param {{ title: string, message?: string, value: string }} options
 * @returns {Promise<boolean>}
 */
export function copyDialog(options) {
  if (hosts === 0) {
    if (typeof window !== "undefined" && typeof window.prompt === "function") window.prompt(options.title, options.value);
    return Promise.resolve(false);
  }
  return new Promise((resolve) => { open({ kind: "copy", id: nextId++, ...options, resolve }); });
}

/**
 * Thông báo ngắn, tự tắt, không chặn thao tác. Cùng một câu đang hiện thì
 * không thêm dòng thứ hai. Trả id (0 khi đã lùi về alert của trình duyệt).
 * @param {string} text
 * @param {{ tone?: "error" | "info" }} [options]
 */
export function notify(text, options = {}) {
  if (hosts === 0) {
    if (typeof window !== "undefined" && typeof window.alert === "function") window.alert(text);
    return 0;
  }
  const same = state.notices.find((notice) => notice.text === text);
  if (same) return same.id;
  const notice = { id: nextId++, text, tone: options.tone ?? "error" };
  set({ ...state, notices: [...state.notices, notice].slice(-MAX_NOTICES) });
  return notice.id;
}

/** @param {number} id */
export function dismissNotice(id) {
  if (!state.notices.some((notice) => notice.id === id)) return;
  set({ ...state, notices: state.notices.filter((notice) => notice.id !== id) });
}

/**
 * Thông báo hiện bao lâu: đủ để đọc hết, câu dài thì lâu hơn.
 * @param {string} text
 */
export function noticeDuration(text) {
  return Math.min(16000, Math.max(5000, 2500 + text.length * 70));
}
