// Phần dùng chung của mọi kịch bản smoke: dựng IdeaMap THẬT (API và socket
// giả do smoke-run.mjs cài sẵn trên globalThis) và các helper bắn sự kiện.
// Mỗi kịch bản chạy trong một process + JSDOM riêng (xem smoke-run.mjs), nên
// ở đây không giữ trạng thái gì giữa các kịch bản.
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { I18nProvider } from "@lingui/react";
import { i18n } from "../lib/i18n.js";
import IdeaMap from "../pages/IdeaMap.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import DialogHost from "../components/DialogHost.jsx";

export async function mountBoard() {
  const root = createRoot(document.getElementById("root"));
  await act(async () => {
    root.render(
      <I18nProvider i18n={i18n}>
        {/* Như main.jsx: hộp hỏi lại và thông báo của app (lib/dialogs.js). */}
        <DialogHost />
        <AuthProvider>
          <MemoryRouter initialEntries={["/idea-map/b1"]}>
            <Routes><Route path="/idea-map/:boardId" element={<IdeaMap />} /></Routes>
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    );
  });
  return root;
}

// Một con trỏ Pointer Events (pointerdown/move/up/cancel). Mặc định là con trỏ
// chính, kiểu "mouse", id 1, nút trái; `opts` ghi đè được mọi trường (pointerType
// "touch"/"pen", pointerId, isPrimary, ctrlKey, shiftKey, button…). Trả về sự
// kiện đã bắn để bài kiểm đọc được defaultPrevented.
const POINTER_OF = { mousedown: "pointerdown", mousemove: "pointermove", mouseup: "pointerup" };
export const pointer = (type, x, y, target, opts = {}) => {
  const pressed = type === "pointerdown" || type === "pointermove";
  const ev = new window.PointerEvent(type, {
    bubbles: true, cancelable: type !== "pointercancel", composed: true,
    clientX: x, clientY: y,
    // Như trình duyệt: pointermove không đổi nút nào thì button = -1.
    button: type === "pointermove" ? -1 : 0,
    // Nút đang giữ, dạng bitmask: trái 1, phải 2, giữa 4.
    buttons: pressed ? ({ 0: 1, 1: 4, 2: 2 }[opts.button ?? 0] ?? 1) : 0,
    pointerId: 1, pointerType: "mouse", isPrimary: true,
    ...opts
  });
  (target || window).dispatchEvent(ev);
  return ev;
};

// Chuột thật: mỗi "mousedown/mousemove/mouseup" là một pointer event, rồi
// — như trình duyệt — một sự kiện chuột TƯƠNG THÍCH theo sau, trừ khi
// pointerdown của lượt bấm đó đã bị preventDefault (khi đó trình duyệt nuốt
// mousedown/mousemove/mouseup cho tới lúc nhả). Kiểu khác (click, contextmenu…)
// bắn thẳng MouseEvent như cũ.
let compatSuppressed = false;
export const mouse = (type, x, y, target, opts = {}) => {
  const ptype = POINTER_OF[type];
  if (ptype) {
    const pev = pointer(ptype, x, y, target, { ...opts, pointerType: "mouse", pointerId: 1, isPrimary: true });
    if (type === "mousedown") compatSuppressed = pev.defaultPrevented;
    const skip = compatSuppressed;
    if (type === "mouseup") compatSuppressed = false;
    if (skip) return;
  }
  (target || window).dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, ...opts }));
};

// Kéo một <input type="range">. Phải đi qua setter GỐC của prototype: React
// thay setter `value` của phần tử bằng bản của nó để theo dõi giá trị, nên gán
// el.value = … rồi bắn "input" sẽ bị React coi là "không có gì đổi" và bỏ qua
// hẳn onChange. Đây là cái bẫy tiêu chuẩn khi test input có kiểm soát.
export const setRangeValue = (el, v) => {
  const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value");
  desc.set.call(el, String(v));
  el.dispatchEvent(new window.Event("input", { bubbles: true }));
};
