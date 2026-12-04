import { MAX_HISTORY } from "./history.js";

// Phần thuần của trang Bàn tính (pages/Calculator.jsx), tách ra để test được
// (CQ-36): lịch sử hoàn tác và mô phỏng đối đầu.

// ---- Lịch sử hoàn tác ----
//
// Mỗi bước là bản chụp CẢ bàn tính. Không dùng lib/history.js: lịch sử của
// board là cặp `{ before, after }` rút lại bằng rebase để giữ thay đổi của
// người khác; bàn tính là của riêng từng người nên không cần. Chỉ dùng chung
// trần MAX_HISTORY.

export function emptyCalcHistory() {
  return { past: [], future: [] };
}

function capped(past) {
  return past.length > MAX_HISTORY ? past.slice(past.length - MAX_HISTORY) : past;
}

// `prev` là bàn tính TRƯỚC thao tác. Làm gì mới thì không còn gì để làm lại.
export function recordCalc(h, prev) {
  return { past: capped([...h.past, prev]), future: [] };
}

// { history, state } với `state` là bàn tính cần hiện; null khi không có bước nào.
export function undoCalc(h, current) {
  if (h.past.length === 0) return null;
  return { history: { past: h.past.slice(0, -1), future: [current, ...h.future] }, state: h.past[h.past.length - 1] };
}

export function redoCalc(h, current) {
  if (h.future.length === 0) return null;
  return { history: { past: capped([...h.past, current]), future: h.future.slice(1) }, state: h.future[0] };
}

// Ctrl+Z giữa lúc đang gõ trong một ô (U-25): ô về giá trị lúc bắt đầu gõ, phần
// vừa gõ vào hàng làm lại. `past` không đổi vì phần gõ dở chưa thành bước.
export function revertTyping(h, current) {
  return { past: h.past, future: [current, ...h.future] };
}

// ---- Đối đầu ----

// Mô phỏng dừng sau chừng này lượt nếu chưa ai gục (kết quả "timeout").
export const DUEL_MAX_ROUNDS = 500;

function normalize(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

// Chỉ số đầu tiên có tên chứa một từ trong `includes` và không chứa từ nào
// trong `excludes` (không phân biệt dấu, hoa thường).
export function findStat(stats, includes, excludes = []) {
  return stats.find((s) => {
    const n = normalize(s.name);
    return includes.some((k) => n.includes(k)) && !excludes.some((k) => n.includes(k));
  });
}

// Sát thương mỗi lượt của hai build, đọc từ các chỉ số có tên Máu/Giáp/Xuyên
// giáp/Tấn công. `canSimulate` false khi thiếu Máu, Giáp hoặc Tấn công.
export function duelPreview(stats) {
  const hp = findStat(stats, ["mau", "hp"]);
  const armor = findStat(stats, ["giap", "armor"], ["xuyen"]);
  const pierce = findStat(stats, ["xuyen", "pierce"]);
  const atk = findStat(stats, ["tan cong", "atk", "attack", "sat thuong", "damage"]);
  if (!hp || !armor || !atk) return { canSimulate: false, dmgToA: 0, dmgToB: 0, hp: null };
  const pierceA = pierce ? pierce.a : 0;
  const pierceB = pierce ? pierce.b : 0;
  return {
    canSimulate: true,
    dmgToB: Math.max(0, atk.a - Math.max(0, armor.b - pierceA)),
    dmgToA: Math.max(0, atk.b - Math.max(0, armor.a - pierceB)),
    hp
  };
}

// Kết quả cho DuelMessage: { kind, rounds?, hp? }.
export function simulateDuel(stats) {
  const { canSimulate, dmgToA, dmgToB, hp } = duelPreview(stats);
  if (!canSimulate) return { kind: "cannotSimulate" };
  if (dmgToB === 0 && dmgToA === 0) return { kind: "stalemate" };
  let hpA = hp.a, hpB = hp.b, rounds = 0;
  while (hpA > 0 && hpB > 0 && rounds < DUEL_MAX_ROUNDS) {
    hpB -= dmgToB;
    hpA -= dmgToA;
    rounds++;
  }
  if (hpA <= 0 && hpB <= 0) return { kind: "draw", rounds };
  if (hpB <= 0) return { kind: "aWins", rounds, hp: Math.max(0, Math.round(hpA)) };
  if (hpA <= 0) return { kind: "bWins", rounds, hp: Math.max(0, Math.round(hpB)) };
  return { kind: "timeout", rounds };
}
