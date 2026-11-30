// Bản nội dung board mà server vừa PHÁT cho phòng, theo từng board, kèm mốc
// updatedAt của nó — để lần lưu sau chỉ phát phần chênh (shared/board-diff.js).
//
// Vì sao không đọc bản cũ từ MongoDB: PUT cố ý không đọc nội dung board
// (board-access.js: AUTH_FIELDS_VERSIONED) — nodes[] có ảnh base64, client tự lưu
// mỗi 500ms. Bản ở đây là chính thân của cú PUT trước (đã có sẵn trong bộ nhớ).
//
// Chỉ dùng được khi KHỚP ĐÚNG mốc: cú PUT có điều kiện chỉ ghi khi DB đang ở mốc
// `current`, nên bản ở mốc đó chắc chắn là bản ngay trước lần ghi này. Lệch mốc
// (server vừa khởi động, ai đó ghi qua đường khác, process khác ghi) thì không
// có bản → phát cả board như trước. Không bao giờ đoán.
//
// Bản lưu ở đây có thể THIẾU field (cú PUT không gửi field đó): đúng với ngữ
// nghĩa của gói đầy đủ cũ — field thiếu thì người nhận giữ giá trị của mình.

const MAX_ENTRIES = 32;
// Board có ảnh là vài MB: chặn tổng theo kích thước thân PUT đã tạo ra bản đó.
const MAX_BYTES = 96 * 1024 * 1024;

const entries = new Map();   // boardId → { at, state, bytes, epoch }
const epochs = new Map();    // boardId → số lần bị thay hẳn (restore, xoá)
let totalBytes = 0;

function keyOf(boardId) { return String(boardId); }
function msOf(at) {
  const ms = at instanceof Date ? at.getTime() : new Date(at).getTime();
  return Number.isFinite(ms) ? ms : NaN;
}

function drop(key) {
  const entry = entries.get(key);
  if (!entry) return;
  totalBytes -= entry.bytes;
  entries.delete(key);
}

// Thế hệ hiện tại của board: cú PUT đọc nó TRƯỚC khi ghi và đưa lại khi nhớ
// bản mới. Restore/xoá chen vào giữa thì thế hệ đã đổi và bản đó bị bỏ.
export function boardStateEpoch(boardId) {
  return epochs.get(keyOf(boardId)) || 0;
}

// Bản đúng mốc `at`, hoặc null.
export function cachedBoardState(boardId, at) {
  const key = keyOf(boardId);
  const entry = entries.get(key);
  if (!entry) return null;
  const ms = msOf(at);
  if (!Number.isFinite(ms) || entry.at !== ms) return null;
  // Dùng gần đây → lên cuối hàng (LRU).
  entries.delete(key);
  entries.set(key, entry);
  return entry.state;
}

export function rememberBoardState(boardId, at, state, { bytes = 0, epoch = 0 } = {}) {
  const key = keyOf(boardId);
  const ms = msOf(at);
  if (!Number.isFinite(ms) || epoch !== boardStateEpoch(boardId)) return;
  const cur = entries.get(key);
  // Hai cú PUT xong không theo thứ tự: không để bản cũ đè bản mới hơn.
  if (cur && cur.at >= ms) return;
  drop(key);
  const size = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (size > MAX_BYTES) return;
  entries.set(key, { at: ms, state, bytes: size });
  totalBytes += size;
  while (entries.size > MAX_ENTRIES || totalBytes > MAX_BYTES) {
    const oldest = entries.keys().next().value;
    if (oldest === key && entries.size === 1) break;
    drop(oldest);
  }
}

// Board bị thay hẳn ngoài đường PUT (khôi phục snapshot) hoặc bị xoá.
export function forgetBoardState(boardId) {
  const key = keyOf(boardId);
  drop(key);
  epochs.set(key, boardStateEpoch(boardId) + 1);
}

// Chỉ cho test.
export function resetBoardStateCache() {
  entries.clear();
  epochs.clear();
  totalBytes = 0;
}
