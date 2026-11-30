import { useEffect } from "react";

// `pointerdown` chứ không `mousedown`: các handler bấm trên bảng (và các panel
// chặn lan bằng stopPropagation) đều đã chuyển sang Pointer Events, và một
// pointerdown đã preventDefault thì trình duyệt không bắn `mousedown` nữa.
export function useCloseOnOutside(ref, onClose) {
  useEffect(() => {
    function onDocMouseDown(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("pointerdown", onDocMouseDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDocMouseDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [ref, onClose]);
}
