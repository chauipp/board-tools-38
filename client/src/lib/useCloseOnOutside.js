import { useEffect } from "react";

// `pointerdown` chứ không `mousedown`: các handler bấm trên bảng (và các panel
// chặn lan bằng stopPropagation) đều đã chuyển sang Pointer Events, và một
// pointerdown đã preventDefault thì trình duyệt không bắn `mousedown` nữa.
//
// `capture` (U-10): nghe ở pha bắt thay vì pha nổi. Thẻ, khung, thanh công cụ,
// minimap, mục lục… gọi stopPropagation trên pointerdown của chúng, nên ở pha
// nổi listener này không bao giờ nghe thấy cú bấm đó — menu chuột phải của thẻ
// A còn mở trong khi thẻ B đã được chọn, và chọn màu lúc đó tô nhầm thẻ A.
// Popover nhỏ (menu, bảng màu, bình luận) dùng capture. Panel trong dock thì
// không: kéo chính thẻ đang xem không được đóng inspector của nó.
export function useCloseOnOutside(ref, onClose, { capture = false } = {}) {
  useEffect(() => {
    function onDocMouseDown(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("pointerdown", onDocMouseDown, capture);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDocMouseDown, capture);
      window.removeEventListener("keydown", onKey);
    };
  }, [ref, onClose, capture]);
}
