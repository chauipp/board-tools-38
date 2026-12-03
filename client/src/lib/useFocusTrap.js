import { useEffect } from "react";

const FOCUSABLE = "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";

// Hộp thoại (PR E trợ năng): lúc mở, đưa focus vào trong nếu nó chưa ở trong
// (autoFocus của một ô thì giữ nguyên); Tab / Shift+Tab xoay vòng trong hộp,
// không lọt ra board phía sau.
export function useFocusTrap(ref, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    if (!el.contains(document.activeElement)) el.querySelector(FOCUSABLE)?.focus();
    function onKeyDown(e) {
      if (e.key !== "Tab") return;
      const items = Array.from(el.querySelectorAll(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    el.addEventListener("keydown", onKeyDown);
    return () => el.removeEventListener("keydown", onKeyDown);
  }, [ref, active]);
}
