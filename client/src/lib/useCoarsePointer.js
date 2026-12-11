import { useEffect, useState } from "react";

const QUERY = "(pointer: coarse)";

// Có môi trường không có matchMedia (jsdom là một): coi như đang dùng chuột.
function read() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches;
}

// Thiết bị trỏ chính là ngón tay (điện thoại, máy tính bảng) hay không. Dùng để
// viết hướng dẫn đúng với thiết bị: không nói "chuột phải" hay "phím Esc" với
// người đang chạm tay. Cùng câu hỏi mà `@media (pointer: coarse)` trả lời trong
// CSS (styles/board/responsive.css).
export function useCoarsePointer() {
  const [coarse, setCoarse] = useState(read);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia(QUERY);
    // Máy lai (laptop gập thành máy tính bảng) đổi thiết bị trỏ chính giữa chừng.
    const onChange = () => setCoarse(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return coarse;
}
