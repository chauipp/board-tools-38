import { applyBoardDiff, isBoardDiff } from "../../../shared/board-diff.js";
import {
  BOARD_LIST_FIELDS, BOARD_THEME_FIELDS, BOARD_PLAY_FIELDS, BOARD_COUNTER_FIELDS, BOARD_GAME_DESIGN_FIELDS
} from "../../../shared/board-fields.js";

// Bản "gương" của board trên server, để dựng lại board đầy đủ từ gói
// board:update dạng phần chênh (shared/board-diff.js).
//
// Gương KHÔNG phải serverBaseRef/lastUpdatedAtRef của hàng đợi lưu: hai thứ đó
// có lúc lệch nhau có chủ ý (gói giữ lại khi PUT bay — mốc đã dời mà nền chưa;
// mốc lùi về sau một lần ghép hỏng). Gương chỉ đi theo những gì server thật sự
// đang giữ, ở đúng mốc của nó:
// - board tải lúc mở (loaded), gói đầy đủ, thân 409, kết quả tải lại (resync);
// - gói phần chênh đắp đúng mốc;
// - cú PUT của chính mình thành công: server giữ bản gương ở mốc mình khai cộng
//   đúng những field mình gửi (cú ghi có điều kiện), ở mốc phản hồi.
// Không chắc thì gương thành "không rõ nội dung" và gói phần chênh kế tiếp làm
// nó tải lại cả board — không bao giờ đoán.
//
// Mỗi board dựng xong được đưa cho `deliver` với đúng hình dạng của gói đầy đủ
// cũ, nên phần còn lại (handleBoardUpdate → applyRemoteBoard → hàng đợi lưu,
// lịch sử hoàn tác, overlay) chạy y như trước.

// Field server ghi từ thân PUT (routes/boards.js: pickBoardContent +
// resolveGameDesignFields).
const MIRROR_FIELDS = [
  "kind", ...BOARD_GAME_DESIGN_FIELDS, ...BOARD_LIST_FIELDS, ...BOARD_THEME_FIELDS, ...BOARD_PLAY_FIELDS, ...BOARD_COUNTER_FIELDS
];
const NON_CONTENT = new Set(["id", "name", "role", "view", "recentSaveIds", "recentSaveFrom", "updatedAt"]);
// Gói lệch mốc đang chờ (chờ PUT của mình về, chờ tải lại). Quá số này thì
// thôi chờ, tải lại cả board.
const MAX_BUFFER = 64;
const RESYNC_RETRY_MS = 3000;
// Tải lại hỏng liên tiếp quá số này (board bị xoá, mất mạng lâu) thì thôi hẹn
// giờ; gói phần chênh kế tiếp sẽ thử lại từ đầu.
const MAX_RESYNC_RETRIES = 5;

function msOf(at) {
  if (at == null) return NaN;
  const ms = new Date(at).getTime();
  return Number.isFinite(ms) ? ms : NaN;
}

function contentOf(board) {
  const out = {};
  for (const [k, v] of Object.entries(board)) if (!NON_CONTENT.has(k)) out[k] = v;
  return out;
}

export function createRemoteMirror({
  fetchFull,
  deliver = () => {},
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id)
}) {
  // { at: ms, iso, state | null }. state null: biết mốc, không rõ nội dung.
  let mirror = null;
  let buffer = [];
  let inFlight = 0;         // số cú PUT của mình chưa có kết quả
  let resyncing = false;
  let retryTimer = null;
  let failures = 0;
  let deliverFn = deliver;
  let disposed = false;
  const stats = { applied: 0, full: 0, resyncs: 0, dropped: 0 };

  function emit(state, meta) {
    deliverFn({ ...state, recentSaveIds: meta.recentSaveIds, recentSaveFrom: meta.recentSaveFrom, updatedAt: meta.updatedAt });
  }

  // Một bản đầy đủ của server. Chỉ thay gương khi nó mới hơn (hoặc gương chưa
  // rõ nội dung ở đúng mốc đó).
  function adoptFull(board) {
    const at = msOf(board?.updatedAt);
    if (!Number.isFinite(at)) return false;
    if (mirror && (at < mirror.at || (at === mirror.at && mirror.state))) return false;
    mirror = { at, iso: board.updatedAt, state: contentOf(board) };
    return true;
  }

  function scheduleRetry() {
    if (retryTimer != null || disposed) return;
    retryTimer = setTimer(() => { retryTimer = null; if (buffer.length) resync(); }, RESYNC_RETRY_MS);
  }

  function resync() {
    if (resyncing || disposed || !fetchFull) return;
    resyncing = true;
    stats.resyncs++;
    let request;
    try { request = Promise.resolve(fetchFull()); } catch (e) { request = Promise.reject(e); }
    request
      .then((board) => {
        resyncing = false;
        if (disposed || !board) return;
        if (adoptFull(board)) emit(mirror.state, board);
        // Chỉ coi là khỏi khi lần tải này thật sự lấp được lệch (R30-1).
        if (drain(true)) failures = 0;
      }, (e) => {
        resyncing = false;
        resyncFailed(e);
      });
  }

  // Tải lại hỏng, hoặc tải được mà vẫn không lấp được lệch (bản tải về cũ hơn
  // gói đang chờ, ví dụ restore snapshot đua với một PUT): hẹn thử lại thay vì
  // tải tiếp ngay — không thì client tải cả board liên tục cho tới khi có người
  // lưu tiếp (R30-1). Quá MAX_RESYNC_RETRIES lần liền thì bỏ các gói đang chờ;
  // gói kế tiếp bắt đầu lại từ đầu. Bỏ thì đếm vào stats.dropped và để lại dấu
  // trong console (CQ-29): đây là lúc màn hình có thể đã lệch với server.
  function resyncFailed(reason) {
    failures++;
    if (failures >= MAX_RESYNC_RETRIES) {
      stats.dropped += buffer.length;
      console.warn(`[remote-mirror] tải lại ${MAX_RESYNC_RETRIES} lần không lấp được lệch, bỏ ${buffer.length} gói đang chờ`, reason ?? "");
      failures = 0;
      buffer = [];
      return;
    }
    scheduleRetry();
  }

  // Thử đắp một gói phần chênh. "ok" | "stale" | "gap".
  function tryApply(packet) {
    const at = msOf(packet.updatedAt);
    if (!Number.isFinite(at)) return "stale";
    if (mirror && at <= mirror.at) return "stale";
    if (!mirror || !mirror.state || msOf(packet.baseUpdatedAt) !== mirror.at) return "gap";
    const next = applyBoardDiff(mirror.state, packet);
    if (!next) return "gap";
    mirror = { at, iso: packet.updatedAt, state: next };
    stats.applied++;
    emit(next, packet);
    return "ok";
  }

  // Đắp các gói đang chờ theo thứ tự mốc. Lệch mốc mà còn PUT của mình bay thì
  // đợi: rất có thể gói đó dựng trên chính cú PUT ấy, mà phản hồi chưa về.
  // `afterResync`: gọi ngay sau một lần tải lại — còn lệch thì không tải lại
  // ngay mà hẹn giờ. Trả true khi đắp hết hàng chờ.
  function drain(afterResync = false) {
    if (resyncing || !mirror) return false;
    buffer.sort((a, b) => msOf(a.updatedAt) - msOf(b.updatedAt));
    while (buffer.length) {
      const result = tryApply(buffer[0]);
      if (result === "gap") {
        if (inFlight > 0 && buffer.length <= MAX_BUFFER) return false;
        if (afterResync) resyncFailed();
        else resync();
        return false;
      }
      if (result === "stale") stats.dropped++;
      buffer.shift();
    }
    return true;
  }

  return {
    stats,
    setDeliver(fn) { deliverFn = fn || (() => {}); },
    // Board tải lúc mở (GET).
    loaded(board) {
      adoptFull(board);
      drain();
    },
    // Một gói board:update từ socket, dạng nào cũng được.
    receive(packet) {
      if (!packet || typeof packet !== "object") return;
      if (!isBoardDiff(packet)) {
        stats.full++;
        adoptFull(packet);
        deliverFn(packet);
        drain();
        return;
      }
      buffer.push(packet);
      // Chưa tải xong board: giữ lại, `loaded` sẽ đắp.
      if (!mirror) {
        if (buffer.length > MAX_BUFFER) buffer.shift();
        return;
      }
      drain();
    },
    // Hàng đợi lưu sắp gửi một cú PUT khai mốc `baseUpdatedAt`.
    beginSave(baseUpdatedAt) {
      inFlight++;
      return { base: msOf(baseUpdatedAt) };
    },
    // Cú PUT đó có kết quả. `sent`: board đã gửi; `res`: phản hồi 200; `error`:
    // lỗi (409 mang `board`).
    endSave(token, sent, res, error) {
      inFlight = Math.max(0, inFlight - 1);
      if (res && res.ok !== false && !res.duplicate) {
        const at = msOf(res.updatedAt);
        if (Number.isFinite(at) && (!mirror || at > mirror.at)) {
          if (mirror && mirror.state && Number.isFinite(token?.base) && mirror.at === token.base) {
            const state = { ...mirror.state };
            for (const field of MIRROR_FIELDS) if (sent && sent[field] !== undefined) state[field] = sent[field];
            mirror = { at, iso: res.updatedAt, state };
          } else {
            mirror = { at, iso: res.updatedAt, state: null };
          }
        }
      } else if (error && error.code === "CONFLICT" && error.board) {
        adoptFull(error.board);
      }
      drain();
    },
    // Board bị thay hẳn bởi chính mình (khôi phục snapshot).
    replaced(board) {
      mirror = null;
      adoptFull(board);
      drain();
    },
    dispose() {
      disposed = true;
      if (retryTimer != null) clearTimer(retryTimer);
      retryTimer = null;
      buffer = [];
    },
    // Cho test.
    peek() { return mirror ? { updatedAt: mirror.iso, state: mirror.state, buffered: buffer.length, resyncing } : null; }
  };
}
