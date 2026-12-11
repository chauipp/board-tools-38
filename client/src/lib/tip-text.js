// @ts-check
// Tách phím tắt khỏi chữ của một `title`. Các nút trong app ghi phím tắt ở cuối
// title trong ngoặc đơn — "Bút (P)", "Tìm kiếm (Ctrl+F)" — nên tooltip
// (components/TipLayer.jsx) lấy được phím ra để vẽ thành ô phím riêng mà không
// phải khai lại ở từng nút.
//
// Chỉ nhận ngoặc đơn CUỐI chuỗi và chỉ khi bên trong đúng là một phím hay một
// tổ hợp phím: "(hình khối và chữ vẫn mất cả)" là lời giải thích, giữ nguyên.

const MODIFIER = "(?:Ctrl|Shift|Alt|Cmd|⌘)";
const KEY = "(?:[A-Za-z0-9?]|Enter|Esc|Delete|Space|Tab|F\\d{1,2}|[←→↑↓])";
const TRAILING_KEY = new RegExp(`\\s*\\(((?:${MODIFIER}\\+)*${KEY})\\)\\s*$`);

/**
 * @param {unknown} title
 * @returns {{ text: string, key: string | null }}
 */
export function splitTip(title) {
  const raw = typeof title === "string" ? title.trim() : "";
  const match = raw.match(TRAILING_KEY);
  if (!match) return { text: raw, key: null };
  const text = raw.slice(0, match.index).trim();
  // Title chỉ có mỗi phím tắt thì không có gì để tách.
  return text ? { text, key: match[1] } : { text: raw, key: null };
}

/**
 * Chỗ đặt tooltip quanh phần tử neo, trong toạ độ màn hình. Ưu tiên phía `side`;
 * không đủ chỗ thì lật sang phía đối diện, rồi kẹp vào trong màn hình.
 * @param {{ left: number, top: number, right: number, bottom: number }} anchor
 * @param {{ w: number, h: number }} tip
 * @param {{ w: number, h: number }} screen
 * @param {"top" | "bottom" | "left" | "right"} side
 * @param {number} [gap]
 * @param {number} [margin]
 * @returns {{ x: number, y: number }}
 */
export function placeTip(anchor, tip, screen, side, gap = 8, margin = 6) {
  const fits = {
    top: anchor.top - gap - tip.h >= margin,
    bottom: anchor.bottom + gap + tip.h <= screen.h - margin,
    left: anchor.left - gap - tip.w >= margin,
    right: anchor.right + gap + tip.w <= screen.w - margin
  };
  /** @type {Record<string, "top" | "bottom" | "left" | "right">} */
  const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" };
  const use = fits[side] || !fits[opposite[side]] ? side : opposite[side];
  const cx = (anchor.left + anchor.right) / 2, cy = (anchor.top + anchor.bottom) / 2;
  let x, y;
  if (use === "top" || use === "bottom") {
    x = cx - tip.w / 2;
    y = use === "top" ? anchor.top - gap - tip.h : anchor.bottom + gap;
  } else {
    x = use === "left" ? anchor.left - gap - tip.w : anchor.right + gap;
    y = cy - tip.h / 2;
  }
  /** @param {number} v @param {number} max */
  const clamp = (v, max) => Math.round(Math.max(margin, Math.min(v, max - margin)));
  return { x: clamp(x, screen.w - tip.w), y: clamp(y, screen.h - tip.h) };
}
