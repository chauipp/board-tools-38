// Chốt kiểm dùng chung cho các gói live mang nét (live:ink, live:laser, lượt
// dời nét trong live-text.js). CQ-40: trước đây ba chốt này được chép tay ở
// từng file. File này không import sanitize-ink.js để live-text.js (mà
// sanitize-ink.js import) dùng được mà không vòng import.
import { LIVE_COORD_MAX } from "../../shared/live-limits.js";

// color là token kiểu "pen-red" — 32 ký tự là quá rộng rãi cho nó. w hợp lệ từ
// client hiện là 2/4/8; chấp một dải rộng hơn thay vì đúng ba giá trị đó để
// không phải redeploy server mỗi khi client đổi danh sách độ dày. Chặn ở đây
// để một client lỗi (hoặc cố tình) không bơm chuỗi màu khổng lồ hay w khổng lồ
// rồi bắt server phát vệt bút phủ kín màn hình cho cả phòng tới khi hết TTL.
export const MAX_LIVE_INK_COLOR_LEN = 32;
export const MIN_LIVE_INK_W = 1;
export const MAX_LIVE_INK_W = 64;

// pts là [x0,y0,x1,y1,…]: phải có ít nhất một điểm và độ dài CHẴN (lẻ một số
// là dữ liệu hỏng, không phải thiếu điểm cuối). Mỗi số phải hữu hạn và nằm
// trong biên độ toạ độ: Number.isFinite một mình cho qua 1e9.
export function validPts(pts) {
  return Array.isArray(pts) && pts.length >= 2 && pts.length % 2 === 0
    && pts.every((v) => Number.isFinite(v) && Math.abs(v) <= LIVE_COORD_MAX);
}

export function validColor(color) {
  return typeof color === "string" && color.length <= MAX_LIVE_INK_COLOR_LEN;
}

export function validStrokeWidth(w) {
  return Number.isFinite(w) && w >= MIN_LIVE_INK_W && w <= MAX_LIVE_INK_W;
}
