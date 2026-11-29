import { applyStep, remapBoard, hasRemap, COLLECTIONS } from "./rebase.js";

// Lịch sử hoàn tác / làm lại của bảng, dạng hàm thuần trên
// `{ past, future, nudgeBase }`. Trước nằm rải trong IdeaMap.jsx (state
// past/future + nudgeBaseRef); tách ra để test được bằng node:test.
//
// MỖI BƯỚC LÀ MỘT CẶP `{ before, after }` (R5-3, Codex vòng 5): bản ngay trước
// và ngay sau thao tác của MÌNH. Trước đây mỗi bước chỉ là bản chụp cả board,
// và hoàn tác thay cả board bằng bản đó rồi lưu kèm mốc mới nhất — mọi thứ
// người khác làm sau bước ấy bị xoá (hai người cùng tạo thẻ 1, mình bị cấp lại
// id 2, Ctrl+Z gửi `nodes: []`, mất cả thẻ của người kia). Giờ hoàn tác chỉ rút
// lại đúng phần chênh `after → before` trên bản hiện tại, và giữ những chỗ
// người khác đã đổi sau đó (lib/rebase.js: applyStep).
//
// `after` chưa có khi ghi bước (thao tác có thể còn đang tiếp diễn: kéo, gõ).
// Nó được CHỐT (seal) bằng bản local đúng lúc có thứ khác chen vào: gói
// board:update của người khác, kết quả ghép sau 409, bước kế tiếp, hoặc chính
// lúc bấm hoàn tác. Trước những lúc đó bản local chỉ gồm việc của mình.
//
// `nudgeBase`: bản board lúc BẮT ĐẦU một loạt nhích bằng phím mũi tên. Cả loạt
// chỉ ghi lịch sử MỘT lần, ở cuối loạt — nhích 20 nhịp rồi Ctrl+Z phải về chỗ
// trước loạt, không phải lùi 20 lần.
//
// Mọi hàm trả về object MỚI (hoặc chính `h` khi không có gì đổi) và không bao
// giờ sửa mảng cũ — IdeaMap dùng định danh `past`/`future` làm deps của effect.

export const MAX_HISTORY = 50;

export function emptyHistory() {
  return { past: [], future: [], nudgeBase: null };
}

function pushPast(past, step) {
  const nextPast = [...past, step];
  return nextPast.length > MAX_HISTORY ? nextPast.slice(nextPast.length - MAX_HISTORY) : nextPast;
}

// Chốt loạt nhích đang dở (nếu có) thành một bước lịch sử. `after` truyền vào
// khi biết bản ngay sau loạt (seal, undo); không thì để chốt sau.
export function flushNudge(h, after = null) {
  if (h.nudgeBase == null) return h;
  return { past: pushPast(h.past, { before: h.nudgeBase, after }), future: [], nudgeBase: null };
}

// Ghi một bước: `prevBoard` là bản TRƯỚC thao tác. Bước trước đó (và loạt nhích
// đang dở) được chốt bằng chính `prevBoard` — đó là bản ngay sau chúng. Làm gì
// mới thì không còn gì để làm lại.
export function record(h, prevBoard) {
  const sealed = seal(h, prevBoard);
  return { past: pushPast(sealed.past, { before: prevBoard, after: null }), future: [], nudgeBase: null };
}

// Nhịp nhích đầu tiên của một loạt ghi lại bản gốc; các nhịp sau giữ nguyên.
export function beginNudge(h, current) {
  if (h.nudgeBase != null) return h;
  return { ...seal(h, current), nudgeBase: current };
}

// Chốt `after` của bước mới nhất bằng `board` (bản local ngay trước khi có thứ
// khác chen vào). Loạt nhích đang dở thì chốt luôn thành một bước. Bước đã chốt
// thì giữ nguyên.
export function seal(h, board) {
  if (h.nudgeBase != null) return flushNudge(h, board);
  const top = h.past[h.past.length - 1];
  if (!top || top.after != null) return h;
  return { ...h, past: [...h.past.slice(0, -1), { ...top, after: board }] };
}

// Thứ mình vừa tạo bị cấp lại id sau khi ghép với bản của người khác: mọi bản
// trong lịch sử đổi id theo, nếu không hoàn tác "bỏ thẻ 1" sẽ bỏ nhầm thẻ của
// người kia đang mang id 1.
export function remapHistory(h, plan) {
  if (!hasRemap(plan)) return h;
  const step = (s) => ({ ...s, before: remapBoard(s.before, plan), after: s.after && remapBoard(s.after, plan) });
  return {
    past: h.past.map(step),
    future: h.future.map(step),
    nudgeBase: h.nudgeBase && remapBoard(h.nudgeBase, plan)
  };
}

// Bước được Undo/Redo đẩy sang chiều ngược lại mang `fx = { skip }` (R12-2).
// Undo/Redo được tính trên màn hình; khi lưu, hàng đợi xét lại nó trên bản
// server mới nhất (lib/save-queue.js: guards) và ghi vào `fx.skip[bộ sưu tập]`
// id của những thứ server KHÔNG cho áp (người kia đã xoá thẻ, đã sửa thẻ mình
// định bỏ…). Chiều ngược lại bỏ qua đúng những thứ đó: Undo không bỏ được thẻ
// người kia đã xoá thì Redo không được dựng lại nó. `fx` là cùng một object
// với guard đã gửi đi, nên nó được điền sau, khi PUT gặp 409.
//
// `fx.fields[bộ sưu tập][id]` (R12-7): trường của một phần tử mà server không
// cho áp (người kia đã đổi nó). Chiều ngược lại coi trường đó là không đổi:
// mình đổi tên A → B và dời thẻ, người kia đổi tên về A, Undo chỉ thực sự lùi
// vị trí — Redo chỉ được dời lại thẻ, không được ghi B đè tên của người kia.
// Trường cấp bảng nằm ở `fx.fields[""][null]`.
function effective(step) {
  const skip = step.fx?.skip || {};
  const fields = step.fx?.fields || {};
  if (!Object.keys(skip).length && !Object.keys(fields).length) return step;
  const strip = (board) => {
    if (!board) return board;
    const out = { ...board };
    for (const [key, ids] of Object.entries(skip)) if (Array.isArray(out[key])) out[key] = out[key].filter((o) => !ids.has(o.id));
    return out;
  };
  const before = strip(step.before);
  let after = strip(step.after);
  if (after && before) {
    after = { ...after };
    for (const [key, byItem] of Object.entries(fields)) {
      if (key === "") {
        for (const ks of byItem.values()) for (const k of ks) after[k] = before[k];
        continue;
      }
      if (!Array.isArray(after[key])) continue;
      const B = new Map((before[key] || []).map((o) => [o.id, o]));
      after[key] = after[key].map((o) => {
        const ks = byItem.get(o.id);
        const b = B.get(o.id);
        if (!ks || !b) return o;
        const copy = { ...o };
        for (const k of ks) {
          if (Object.prototype.hasOwnProperty.call(b, k)) copy[k] = b[k];
          else delete copy[k];
        }
        return copy;
      });
    }
  }
  return { before, after };
}

// Mọi id có trong lịch sử, theo bộ sưu tập (lib/save-queue.js: localIds).
export function historyIds(h) {
  const out = {};
  for (const { key } of COLLECTIONS) out[key] = new Set();
  const add = (board) => {
    if (!board) return;
    for (const { key } of COLLECTIONS) for (const o of board[key] || []) if (o && Number.isFinite(o.id)) out[key].add(o.id);
  };
  for (const s of [...h.past, ...h.future]) { add(s.before); add(s.after); }
  add(h.nudgeBase);
  return out;
}

// Lùi một bước. `current` là bản đang hiển thị. Trả null khi không có gì để
// lùi (hoặc kết quả không lành lặn), còn lại `{ history, board }` với `board`
// là bản phải hiện ra và lưu. Đang giữa loạt nhích thì lùi về đúng mốc trước
// loạt.
export function undo(h, current) {
  const sealed = seal(h, current);
  if (sealed.past.length === 0) return null;
  const step = effective(sealed.past[sealed.past.length - 1]);
  const board = applyStep(current, step.after, step.before);
  if (!board) return null;
  const fx = { skip: {} };
  // Bước làm lại là phần Undo THỰC SỰ đã đổi (`board → current`), không phải
  // bước gốc (R12-2): người kia đã xoá thẻ mình tạo thì Undo không đổi gì, và
  // Redo cũng không được dựng lại thẻ đó.
  return {
    history: { past: sealed.past.slice(0, -1), future: [{ before: board, after: current, fx }, ...sealed.future], nudgeBase: null },
    board,
    fx
  };
}

// Làm lại một bước: áp lại phần chênh `before → after` lên bản hiện tại; bước
// lùi được ghi lại cũng chỉ là phần thực sự đã đổi (`current → board`). Đang
// giữa loạt nhích thì CHỈ chốt loạt đó (board: null — màn hình không đổi):
// loạt nhích là thao tác mới nhất, không còn gì phía trước để làm lại. `past` ở
// nhánh làm lại không bị cắt trần — giữ đúng hành vi cũ.
export function redo(h, current) {
  if (h.nudgeBase != null) return { history: flushNudge(h, current), board: null };
  if (h.future.length === 0) return null;
  const step = effective(h.future[0]);
  const board = applyStep(current, step.before, step.after);
  if (!board) return null;
  const fx = { skip: {} };
  return {
    history: { past: [...h.past, { before: current, after: board, fx }], future: h.future.slice(1), nudgeBase: null },
    board,
    fx
  };
}
