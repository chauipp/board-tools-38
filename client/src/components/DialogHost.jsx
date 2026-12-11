import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useLingui } from "@lingui/react/macro";
import {
  closeDialog, dismissNotice, getDialogState, noticeDuration, registerDialogHost, subscribeDialogs
} from "../lib/dialogs.js";

const FOCUSABLE = "button:not([disabled]), input:not([disabled])";

// Phần vẽ của lib/dialogs.js: hộp hỏi có / không, hộp đưa chữ ra để chép, và
// chồng thông báo tự tắt. Gắn MỘT lần ở gốc app (main.jsx).
export default function DialogHost() {
  const { t } = useLingui();
  const { dialog, notices } = useSyncExternalStore(subscribeDialogs, getDialogState);
  useEffect(() => registerDialogHost(), []);

  const boxRef = useRef(null);
  const dialogId = dialog?.id ?? null;
  const danger = dialog?.kind === "confirm" && !!dialog.danger;
  useEffect(() => {
    if (dialogId == null) return undefined;
    const box = boxRef.current;
    const before = document.activeElement;
    // Việc không hoàn tác được: Enter ngay lúc hộp vừa mở phải là "Hủy".
    const first = box?.querySelector(danger ? "[data-dialog-cancel]" : "[data-dialog-focus]");
    first?.focus();
    if (typeof first?.select === "function") first.select();
    // Bắt ở window, pha capture: phím tắt của board (Delete, Esc, chữ cái…)
    // cũng nghe ở window, và không được chạy khi một hộp thoại đang che board.
    function onKeyDown(e) {
      // stopImmediatePropagation: sự kiện bắn thẳng vào window thì listener
      // pha nổi trên window vẫn chạy nếu chỉ stopPropagation.
      e.stopImmediatePropagation();
      if (e.key === "Escape") { e.preventDefault(); closeDialog(dialogId, false); return; }
      if (e.key !== "Tab" || !box) return;
      const items = Array.from(box.querySelectorAll(FOCUSABLE));
      if (!items.length) return;
      const at = items.indexOf(document.activeElement);
      e.preventDefault();
      items[(at + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (before && before.isConnected && typeof before.focus === "function") before.focus();
    };
  }, [dialogId, danger]);

  if (!dialog && !notices.length) return null;
  return createPortal(
    <>
      {dialog && (
        <div
          className="app-dialog-overlay"
          // Chặn lan: panel đang mở phía sau (Bản lưu, inspector…) đóng khi có
          // cú bấm ra ngoài nó, mà hộp hỏi lại này là của chính panel đó.
          onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) closeDialog(dialog.id, false); }}
        >
          <div
            ref={boxRef}
            className="app-dialog"
            role={dialog.kind === "confirm" ? "alertdialog" : "dialog"}
            aria-modal="true"
            aria-labelledby="app-dialog-title"
            aria-describedby={dialog.message ? "app-dialog-text" : undefined}
          >
            <h2 id="app-dialog-title">{dialog.title}</h2>
            {dialog.message && <p id="app-dialog-text">{dialog.message}</p>}
            {dialog.kind === "copy" && (
              <input
                className="app-dialog-value mono"
                type="text"
                readOnly
                value={dialog.value}
                data-dialog-focus
                aria-labelledby="app-dialog-title"
                onFocus={(e) => e.target.select()}
              />
            )}
            <div className="app-dialog-actions">
              {dialog.kind === "confirm" ? (
                <>
                  <button type="button" className="btn ghost" data-dialog-cancel onClick={() => closeDialog(dialog.id, false)}>
                    {dialog.cancelLabel || t`Hủy`}
                  </button>
                  <button type="button" className={"btn" + (dialog.danger ? " danger" : "")} data-dialog-focus data-dialog-confirm onClick={() => closeDialog(dialog.id, true)}>
                    {dialog.confirmLabel || t`Đồng ý`}
                  </button>
                </>
              ) : (
                <button type="button" className="btn" data-dialog-cancel onClick={() => closeDialog(dialog.id, true)}>{t`Đóng`}</button>
              )}
            </div>
          </div>
        </div>
      )}
      {notices.length > 0 && (
        <div className="app-notices" onPointerDown={(e) => e.stopPropagation()}>
          {notices.map((notice) => <Notice key={notice.id} notice={notice} closeLabel={t`Đóng thông báo`} />)}
        </div>
      )}
    </>,
    document.body
  );
}

// Một thông báo: tự tắt sau khi đủ lâu để đọc; rê chuột vào hoặc đang focus thì
// dừng đếm, để câu dài không biến mất giữa chừng.
function Notice({ notice, closeLabel }) {
  const timer = useRef(0);
  const start = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => dismissNotice(notice.id), noticeDuration(notice.text));
  };
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => {
    start();
    return stop;
    // Chỉ chạy lúc thông báo xuất hiện: `start` đọc notice qua closure cùng lượt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice.id]);
  return (
    <div
      className={"app-notice " + notice.tone}
      role={notice.tone === "error" ? "alert" : "status"}
      onPointerEnter={stop}
      onPointerLeave={start}
      onFocus={stop}
      onBlur={start}
    >
      <span>{notice.text}</span>
      <button type="button" className="app-notice-close" aria-label={closeLabel} onClick={() => dismissNotice(notice.id)}>×</button>
    </div>
  );
}
