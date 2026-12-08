import { useEffect } from "react";

// Mức bám theo chuột mỗi khung hình (0..1): nhỏ hơn thì ánh sáng trôi chậm, mềm hơn.
const FOLLOW = 0.12;

// Đèn rọi theo chuột cho trang đăng nhập: ghi --spot-x/--spot-y lên `areaRef`
// và --rim-x/--rim-y (toạ độ trong thẻ) lên `cardRef`. CSS dùng các biến này để
// vẽ quầng sáng trên nền và phần viền thẻ sáng phía gần chuột. Người dùng chọn
// giảm chuyển động thì giữ nguyên vị trí mặc định trong CSS.
export function useSpotlight(areaRef, cardRef) {
  useEffect(() => {
    const area = areaRef.current;
    const card = cardRef.current;
    if (!area || !card || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    let target = null, pos = null, frame = 0;
    const paint = () => {
      pos.x += (target.x - pos.x) * FOLLOW;
      pos.y += (target.y - pos.y) * FOLLOW;
      const box = card.getBoundingClientRect();
      area.style.setProperty("--spot-x", `${pos.x}px`);
      area.style.setProperty("--spot-y", `${pos.y}px`);
      card.style.setProperty("--rim-x", `${pos.x - box.left}px`);
      card.style.setProperty("--rim-y", `${pos.y - box.top}px`);
      const settled = Math.abs(target.x - pos.x) < 0.5 && Math.abs(target.y - pos.y) < 0.5;
      frame = settled ? 0 : requestAnimationFrame(paint);
    };
    const onMove = (event) => {
      target = { x: event.clientX, y: event.clientY };
      pos ??= { ...target };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    area.addEventListener("pointermove", onMove);
    return () => {
      area.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [areaRef, cardRef]);
}
