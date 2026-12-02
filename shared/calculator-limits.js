// @ts-check
// Trần của bàn tính (Calculator) — dùng chung server (server/calculator.js:
// kiểm payload) và client (pages/Calculator.jsx: chặn ở ô nhập). Lệch một chỗ
// là client lưu ra thứ server từ chối, và vì mỗi cú lưu gửi cả bàn tính nên
// mọi cú sau cũng hỏng theo (U-2).

export const CALC_LIMITS = {
  maxStats: 100,
  maxNameLen: 80,
  // Nới rộng có chủ đích: người dùng gõ số vào ô là chính, nên trần chỉ để chặn
  // payload phi lý (chuỗi số dài vô tận, giá trị sinh ra do lỗi), không phải để
  // áp luật cân bằng game lên người ta.
  maxNumber: 1e9
};

// Giá trị một ô số của bàn tính từ chữ người dùng gõ: không phải số thì 0,
// còn lại kẹp vào [0, maxNumber] — đúng miền server nhận.
/** @param {unknown} raw */
export function calcNumberFromInput(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.min(Math.max(n, 0), CALC_LIMITS.maxNumber);
}
