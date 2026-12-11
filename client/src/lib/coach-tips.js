// @ts-check
// Mẹo theo ngữ cảnh cho người mới (components/board/CoachTip.jsx,
// lib/useCoachTips.js). Mỗi mẹo hiện MỘT lần, đúng lúc nó có ích: ngay sau khi
// người dùng tự làm tới bước mà mẹo nói tiếp. Không có tour bật lên lúc mở
// board — tour bị bấm bỏ qua trước khi đọc, và phải viết lại mỗi lần đổi giao
// diện.
//
// File này là phần logic thuần: mẹo nào tới lượt, mẹo nào thôi không cần nữa.
// Đã xem mẹo nào và công tắc "tắt hết" lưu ở localStorage, riêng từng máy và
// chung cho mọi board (như lib/rail-prefs.js). Workspace state của server theo
// từng board nên không hợp: mở board thứ hai là mọi mẹo hiện lại từ đầu.

export const COACH_TIPS_KEY = "boardtools.coachTips";

// Thứ tự ở đây là thứ tự hiện khi nhiều mẹo tới lượt cùng lúc, và là thứ tự của
// "Xem lại hướng dẫn nhanh".
//   edit     có thẻ đầu tiên        → nhấp đúp để sửa, bấm để chọn
//   connect  có thẻ thứ hai         → nối hai thẻ
//   status   có dây đầu tiên / 3 thẻ → kéo chip trạng thái vào thẻ
//   help     có 5 thẻ               → nút ? và phím tắt
export const COACH_TIP_IDS = Object.freeze(["edit", "connect", "status", "help"]);

/** @typedef {{ seen: string[], off: boolean }} CoachState */
/** @typedef {{ cards: number, edges: number, withStatus: number, statusChips: number }} BoardFacts */

/** @returns {CoachState} */
const emptyState = () => ({ seen: [], off: false });

/** @param {Pick<Storage, "getItem"> | null | undefined} storage @returns {CoachState} */
export function loadCoachTips(storage) {
  // Storage vắng, ném lỗi (chế độ riêng tư) hay chứa rác: coi như chưa xem gì.
  try {
    const raw = JSON.parse(storage?.getItem(COACH_TIPS_KEY) ?? "null");
    if (!raw || typeof raw !== "object") return emptyState();
    const seen = Array.isArray(raw.seen) ? COACH_TIP_IDS.filter((id) => raw.seen.includes(id)) : [];
    return { seen, off: raw.off === true };
  } catch { return emptyState(); }
}

/** @param {Pick<Storage, "setItem"> | null | undefined} storage @param {CoachState} state */
export function saveCoachTips(storage, state) {
  try { storage?.setItem(COACH_TIPS_KEY, JSON.stringify({ seen: state.seen, off: state.off })); } catch { /* không lưu được thì thôi */ }
}

/**
 * Những con số của board mà các mẹo dựa vào.
 * `statusPanelOpen`: bảng chip trạng thái ở thanh đáy có đang mở không — mẹo
 * "kéo chip vào thẻ" vô nghĩa khi không có chip nào trên màn hình.
 * @param {{ nodes?: Array<{ statusId?: unknown }>, edges?: unknown[], statuses?: unknown[] } | null | undefined} board
 * @param {boolean} statusPanelOpen
 * @returns {BoardFacts}
 */
export function boardFacts(board, statusPanelOpen) {
  const nodes = board?.nodes ?? [];
  return {
    cards: nodes.length,
    edges: board?.edges?.length ?? 0,
    withStatus: nodes.filter((n) => n.statusId != null).length,
    statusChips: statusPanelOpen ? (board?.statuses?.length ?? 0) : 0
  };
}

/**
 * Mẹo vừa tới lượt: board VỪA vượt qua một mốc trong lúc người dùng đang ở đây.
 * Xét bước chuyển (trước → sau) chứ không xét trạng thái: người đã quen mở một
 * board cũ có sẵn ba chục thẻ không vượt mốc nào, nên không bị mẹo nào làm
 * phiền.
 * @param {BoardFacts} prev @param {BoardFacts} now @returns {string[]}
 */
export function crossedTips(prev, now) {
  const crossed = (/** @type {"cards" | "edges"} */ key, /** @type {number} */ n) => prev[key] < n && now[key] >= n;
  const out = [];
  if (crossed("cards", 1)) out.push("edit");
  if (crossed("cards", 2) && now.edges === 0) out.push("connect");
  if ((crossed("edges", 1) || crossed("cards", 3)) && now.statusChips > 0 && now.withStatus === 0) out.push("status");
  if (crossed("cards", 5)) out.push("help");
  return out;
}

/**
 * Mẹo không còn cần nữa vì người dùng vừa tự làm đúng việc đó: nối được một
 * dây, gán được một trạng thái.
 * @param {BoardFacts} prev @param {BoardFacts} now @returns {string[]}
 */
export function learnedTips(prev, now) {
  const out = [];
  if (now.edges > prev.edges) out.push("connect");
  if (now.withStatus > prev.withStatus) out.push("status");
  return out;
}

/**
 * Hàng đợi mẹo sau khi thêm `add` và bỏ `drop`: không lặp, không chứa mẹo đã
 * xem, theo thứ tự của COACH_TIP_IDS. Trả lại chính `queue` nếu không đổi gì,
 * để setState không dựng lại vô ích.
 * @param {string[]} queue @param {string[]} add @param {string[]} drop @param {string[]} seen
 * @returns {string[]}
 */
export function nextQueue(queue, add, drop, seen) {
  // Mẹo đầu hàng đang hiện trên màn hình: nó đã được ghi là "đã xem" ngay lúc
  // hiện, nên không lọc nó theo `seen` — chỉ bỏ khi người dùng đã tự làm việc đó.
  const head = queue[0];
  const want = new Set([...queue, ...add.filter((id) => !seen.includes(id))]);
  for (const id of drop) want.delete(id);
  const rest = COACH_TIP_IDS.filter((id) => want.has(id) && id !== head);
  const next = head != null && want.has(head) ? [head, ...rest] : rest;
  return next.length === queue.length && next.every((id, i) => id === queue[i]) ? queue : next;
}
