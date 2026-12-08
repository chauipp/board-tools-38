import { useEffect } from "react";

export const APP_NAME = "Board Tools 38";

// "deepC | Board Tools 38" khi đang mở một board có tên, ngoài ra chỉ "Board Tools 38".
export function pageTitle(name) {
  const trimmed = String(name ?? "").trim();
  return trimmed ? `${trimmed} | ${APP_NAME}` : APP_NAME;
}

// Đặt tiêu đề tab theo tên board; rời trang thì trả về tên app.
export function usePageTitle(name) {
  useEffect(() => {
    document.title = pageTitle(name);
    return () => { document.title = APP_NAME; };
  }, [name]);
}
