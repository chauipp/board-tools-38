import { MAX_RECENT_SAVE_IDS } from "../../../shared/board-fields.js";
import { COLLECTIONS, combinePlans, hasRemap, remapBoard, reservePlan } from "./rebase.js";

// Hàng đợi lưu board: một cú PUT bay tại một thời điểm, 409 thì ghép lại
// (rebase) rồi thử tiếp, ghép hỏng thì gác bản nháp lại chứ không ghi đè. Trước nằm trong IdeaMap.jsx
// (saveNow / settleSave / saveDebounced); tách ra đây để test được bằng
// node:test. Không dính React: mọi thứ đụng state/ref được tiêm qua tham số.
//
// Vì sao phải xếp hàng (trước là ghi chú ở savingRef trong IdeaMap.jsx):
// không cho cú saveNow() thứ hai bay chồng lên cú đang bay. Nó sẽ chốt
// `base`/`baseUpdatedAt` TỪ TRƯỚC khi cú thứ nhất về, nên nếu cú thứ nhất vừa
// thêm một thẻ (ví dụ dán ảnh) thì `base` của cú thứ hai vẫn chưa biết thẻ đó
// tồn tại. Khi đó cú thứ hai đụng conflict, rebaseBoard thấy thẻ đó có trên
// server nhưng không có trong base của mình → tưởng lầm là thẻ CỦA NGƯỜI KHÁC
// trùng id, tự cấp cho nó một id mới rồi giữ lại CẢ HAI — đúng hiện tượng "dán
// ảnh xong kéo rộng ra thì hiện thêm 1 ảnh cỡ gốc ở vị trí cũ". Xếp hàng ở đây
// để `base` luôn phản ánh đúng lần lưu gần nhất của CHÍNH MÌNH trước khi tính
// delta tiếp.

// Trần số lần ghép lại. Mỗi vòng đều tiến (mốc mới hơn, delta nhỏ đi), nên
// chạm trần nghĩa là có ai đó đang lưu liên tục nhanh hơn mình — lúc đó gác
// bản nháp lại, đợi board:update kế tiếp, còn hơn quay vòng mãi.
export const MAX_REBASE_TRIES = 3;

// Nhịp tự gửi lại bản nháp gác sau lỗi mạng/5xx/429 (R4-5 c). Lần thứ n chờ
// phần tử thứ n, hết mảng thì giữ phần tử cuối — tới khi lưu được.
export const STALLED_RETRY_MS = [2000, 5000, 15000, 30000];

// Tham số:
// - canSave()               false thì không lưu gì cả (viewer). Đọc qua hàm chứ
//                           không nhận giá trị: saveNow là chốt chặn cuối, nó
//                           phải đúng kể cả khi được gọi từ một closure cũ.
// - prepare(next)           sửa bản sắp lưu trước khi gửi (IdeaMap: xếp lại cây
//                           khoá), trả về bản sẽ lưu. Chạy ở MỌI vòng, kể cả vòng
//                           ghép lại.
// - save(next, stamp, saveId)  gửi PUT kèm mốc `stamp` (mốc bản nền) và mã lưu
//                           `saveId` (R5-1, mỗi cú PUT một mã). Hàng đợi
//                           không còn tự chuyển sang ghi đè không mốc (R3-5).
//                           Trả Promise<{ updatedAt }>, lỗi 409 mang
//                           `code: "CONFLICT"` và `board` (bản server). Lỗi
//                           HTTP khác mang `status`; lỗi mạng thì không.
// - makeSaveId()            sinh mã lưu; mặc định crypto.randomUUID().
// - rebase(server, base, next)  đắp delta base → next lên bản server; null = hỏng.
// - rebaseDetailed(server, base, next)  như rebase nhưng trả `{ board, plan }`,
//                           `plan` là bản đồ đổi id (lib/rebase.js). Có thì dùng
//                           thay cho `rebase`, và plan được đưa cho merge/adopt.
// - merge(rebased, plan)    trộn bản đã ghép với bản local hiện tại (giữ thẻ
//                           đang gõ dở); trả về bản sẽ lưu tiếp / sẽ hiện.
// - adopt(board, plan)      đưa bản đã trộn lên màn hình.
// - getBase/setBase, getStamp/setStamp  bản nền + mốc updatedAt mà ta tin
//                           server đang giữ.
// - onState({ error })      error: true khi lưu hỏng, null khi lưu được.
//
// BẢN CHỜ VÀ BẢN NỀN CỦA NÓ (review PR #7, vòng 2). Có hai chỗ một board nằm
// chờ: `pending` (xếp sau cú PUT đang bay) và `timerEntry` (cú lưu hẹn giờ của
// saveDebounced). Mỗi bản chờ đi kèm BẢN NỀN mà nó được dựng trên đó. Mỗi khi
// biết một bản server mới — 409 của cú đang bay, hoặc board:update của người
// khác (rebaseQueued) — bản chờ được đắp lại `nền → bản chờ` lên bản server đó
// và nhận bản server làm nền mới. Thiếu việc này thì bản chờ là một board CŨ
// được gửi kèm mốc MỚI: server chấp nhận, và thay đổi của người kia bị xoá âm
// thầm. Id đổi do va chạm (hai người cùng tạo thẻ số 1) phải nhất quán giữa
// cú đang bay và mọi bản chờ: các bản chờ được ghép lần lượt, mỗi bản thừa
// hưởng bản đồ đổi id của cú đang bay và của các bản trước nó (rebaseChain,
// R4-1). Ghép riêng từng bản thì mỗi bản tự đánh số, và một id đã công bố cho
// thẻ này bị trao cho thẻ khác ở cú PUT sau.
export function createSaveQueue({
  canSave = () => true,
  prepare = (next) => next,
  save,
  rebase,
  rebaseDetailed,
  merge = (rebased) => rebased,
  adopt = () => {},
  getBase,
  setBase,
  getStamp,
  setStamp,
  onState = () => {},
  maxTries = MAX_REBASE_TRIES,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  makeSaveId = defaultSaveId,
  // Id đang nằm trong lịch sử hoàn tác: () => ({ [bộ sưu tập]: Set<id> }).
  // `onLocalIdsTaken(plan)` nhận bản đồ dời những id trong số đó mà server vừa
  // cấp cho thứ khác (xem takenScan). Không truyền thì bỏ qua.
  localIds = null,
  onLocalIdsTaken = null
}) {
  let saving = false;
  let pending = null;     // { board, base } | null
  let timer = null;
  let timerEntry = null;  // { board, base } | null
  // Gói board:update mới nhất về trong lúc một PUT đang bay (R3-1, Codex vòng
  // 3). Chưa thể biết gói đó ĐÃ gồm cú PUT này hay chưa: nếu người kia lưu SAU
  // mình thì có (và PUT sẽ thành công), nếu TRƯỚC thì không (và PUT sẽ 409, vì
  // server ghi có điều kiện theo mốc). Đắp bản chờ lên gói đó ngay lúc ấy là
  // đoán; đoán "chưa gồm" thì thẻ mình vừa tạo bị coi là thẻ của người khác
  // trùng id và bị nhân đôi. Nên giữ gói lại, đợi PUT có kết quả rồi mới xử.
  let heldRemote = null;
  // Bản nháp bị gác lại (R3-5, Codex vòng 3): 409 mà ghép hỏng hoặc đã thử quá
  // số lần. Trước đây chỗ này ghi đè cả board không kèm mốc, xoá luôn dữ liệu
  // mới của người khác. Giờ bản nháp nằm đây, được đắp lại lên mỗi board:update
  // như mọi bản chờ, và được thử lưu lại ngay sau đó. Thao tác mới của người
  // dùng (mới hơn nó) thì thay chỗ nó.
  let stalled = null;     // { board, base } | null
  // Hẹn giờ tự gửi lại `stalled` (R4-5 c). Trước đây bản nháp gác chỉ được gửi
  // lại khi có board:update hoặc thao tác mới: mạng chập rồi có lại, phòng
  // không ai lưu, người dùng ngồi yên thì nó nằm đó (chỉ có banner lỗi), đóng
  // tab là mất. `retryRound` đếm số lần đã hẹn, về 0 khi lưu được.
  let retryTimer = null;
  let retryRound = 0;
  // Bản nháp mà cú gửi kế tiếp đang gửi lại (đặt ngay trước start ở hẹn giờ,
  // send đọc rồi xoá). Để failed biết cú lỗi chỉ là lần thử lại của cú lỗi
  // trước, cùng nội dung, cùng nền, cùng mốc (R15-1).
  let retrySource = null;
  // Tắt khi rời board (setAutoRetry, góp ý review #15): hàng đợi của board cũ
  // không được tự thử lại mãi tới khi đóng tab.
  let autoRetry = true;
  // Thế hệ của hàng đợi (R5-2, Codex vòng 5). discardQueued — board bị THAY
  // HẲN, ví dụ khôi phục snapshot — mở thế hệ mới. Cú PUT đã rời máy trước đó
  // vẫn sẽ về, nhưng nó lưu nội dung TRƯỚC khi thay: phản hồi của nó, dù thành
  // công, 409 hay lỗi mạng, không được đụng nền/mốc, không gác bản nháp, không
  // sinh cú PUT nào nữa. Trước đây 409 của nó mang về đúng bản vừa khôi phục,
  // và hàng đợi ghép nội dung cũ lên đó rồi gửi lại — snapshot [8] thành [8, 9].
  let generation = 0;
  // Các cú PUT lỗi mà CHƯA BIẾT server đã ghi hay chưa (R5-1, Codex vòng 5):
  // mất mạng, hết giờ, 5xx — server có thể đã ghi rồi mới mất phản hồi. Mỗi
  // mục { saveIds, board, base, stamp }. Board kế tiếp nhận được (board:update, thân
  // 409) mang `recentSaveIds`; mã của cú nào có trong đó thì cú đó ĐÃ được ghi,
  // và phần của nó không được đắp lại lần nữa — đắp lại là thẻ vừa tạo bị coi
  // là thẻ trùng id của người khác và nhân đôi. Bỏ hết danh sách khi bản nền
  // dời đi: từ đó mọi delta tính từ nền mới, không còn dính tới các cú này.
  let unknown = [];
  // Các bước hoàn tác/làm lại CHƯA chắc đã lên server (R12-1, review #12): mỗi
  // mục { from, to } là phần chênh mà bước đó đã áp lên màn hình. Bước đó chỉ
  // đúng khi điều kiện của nó (lib/rebase.js: applyStep) còn đúng — mà màn hình
  // lúc bấm có thể chưa có bản mới nhất của người kia. Nên MỌI lần ghép một bản
  // chờ lên một bản server (409, board:update, gói giữ lại) đều xét lại các
  // bước này trên chính bản server đó (lib/rebase.js, tham số `guards` của
  // rebaseBoardDetailed). Bỏ khi một cú PUT gửi SAU
  // bước đó thành công — server đã có nó, và bản nền dời sang đó.
  let guards = [];
  // Các bản mình đã GỬI mà chưa chắc server nhận hay chưa (R12-11): cú PUT
  // đổi tên B đã ghi mà phản hồi chưa về, gói của người kia đến trước phản hồi
  // đó — server giữ B, là của mình, không phải "người kia đã đổi". Mỗi guard
  // chụp danh sách này lúc được bấm (`guard.sent`): chỉ những bản gửi TRƯỚC nó
  // mới là trạng thái của mình trước bước đó; bản gửi sau đã mang kết quả của
  // chính bước đó. Bỏ khi không còn guard nào.
  let sentLog = [];
  // Mọi id từng có trong một bản nền (bản server, hoặc bản mình đã lưu thành
  // công) — tức là đã từng lên server. Chỉ tăng. Guard đọc nó để biết thứ được
  // Undo dựng lại có phải là thứ đã công bố hay không (lib/rebase.js: guardAdds).
  const seen = {};
  for (const { key } of COLLECTIONS) seen[key] = new Set();
  function markSeen(board) {
    if (!board) return;
    for (const { key } of COLLECTIONS) for (const id of idSet(board, key)) seen[key].add(id);
  }
  // Bản đồ đổi id vừa được đưa cho lịch sử (adopt/onPlan/onLocalIdsTaken):
  // các guard đang chờ cũng chụp màn hình dưới id cũ, nên dời theo cùng bản đồ
  // đó (R12-11). Không dời thì guard "bỏ thẻ 2" — thẻ mình giờ đã là thẻ 3 —
  // so với thẻ 2 của người kia và khôi phục nhầm nó. Sửa tại chỗ: định danh
  // guard còn được dùng để biết cú PUT nào chứa nó (sentGuards).
  function remapGuards(plan) {
    if (!hasRemap(plan)) return;
    for (const g of guards) {
      g.from = remapBoard(g.from, plan);
      g.to = remapBoard(g.to, plan);
      if (g.sent) g.sent = g.sent.map((b) => remapBoard(b, plan));
    }
  }

  // Undo/Redo dựng lại thứ mang id X chưa từng lên server (`seen` không có),
  // mà bộ đếm của bản nền đã vượt X (R12-11): server có thể đã cấp X cho người
  // khác trong lúc mình không thấy — họ tạo rồi xoá nó, hoặc nó vẫn còn ở bản
  // server mà mình chưa nhận. Dựng lại dưới X là đè lên / trùng với thứ của họ,
  // và không có 409 nào báo trước nếu X lúc đó đang trống. Cấp id mới ngay lúc
  // lưu. Trả `{ next, plan }`, hoặc null khi không có gì phải đổi.
  function freshReadds(guard, next) {
    const base = getBase();
    if (!base || !next) return null;
    const plan = {};
    for (const { key, counter } of COLLECTIONS) {
      const F = idSet(guard.from, key);
      const issued = Number.isFinite(base[counter]) ? base[counter] : 1;
      const own = new Set();
      for (const b of [...sentLog, ...unknown.map((u) => u.board)]) for (const id of idSet(b, key)) own.add(id);
      const xs = [...idSet(guard.to, key)].filter((x) => !F.has(x) && x < issued && !seen[key].has(x) && !own.has(x));
      if (!xs.length) continue;
      let free = Math.max(
        nextFree(base, key, counter),
        nextFree(next, key, counter),
        localIds ? Math.max(0, ...(localIds()[key] || [])) + 1 : 1
      );
      const m = new Map();
      for (const x of xs) m.set(x, free++);
      plan[key] = m;
    }
    if (!Object.keys(plan).length) return null;
    return { next: remapBoard(next, plan), plan };
  }

  function adoptPlanned(board, plan) {
    remapGuards(plan);
    adopt(board, plan);
  }

  function adoptBase(board) {
    markSeen(board);
    setBase(board);
  }

  // `inherit`: bản đồ đổi id của bản cũ hơn trên cùng `server` (lib/rebase.js).
  function doRebase(server, base, next, inherit = null) {
    if (rebaseDetailed) {
      const r = guards.length
        ? rebaseDetailed(server, base, next, inherit, guards)
        : rebaseDetailed(server, base, next, inherit);
      if (r?.notes) noteGuards(r.notes);
      return r || null;
    }
    const board = rebase(server, base, next);
    return board ? { board, plan: null } : null;
  }

  // Phần của một bước hoàn tác/làm lại mà server không cho áp (lib/rebase.js:
  // guardChanges): ghi vào `fx.skip` của bước, lịch sử đọc nó ở chiều ngược lại
  // (lib/history.js — R12-2).
  function noteGuards(notes) {
    for (const { guard, key, id, field } of notes) {
      if (!guard.fx) continue;
      if (field === undefined) (guard.fx.skip[key] ||= new Set()).add(id);
      else {
        const fields = (guard.fx.fields ||= {});
        const byItem = (fields[key ?? ""] ||= new Map());
        if (!byItem.has(id ?? null)) byItem.set(id ?? null, new Set());
        byItem.get(id ?? null).add(field);
      }
    }
  }

  // Id của thứ mình tạo rồi xoá TRƯỚC KHI nó kịp lên server (R12-10): thứ đó
  // không nằm trong bản chờ nào, nên không phép ghép nào đổi id cho nó, nhưng
  // lịch sử hoàn tác vẫn nhớ nó dưới id cũ. Server có thể cấp đúng id đó cho
  // thẻ của người khác; khi ấy Undo "dựng lại / dời / đổi tên thẻ X" rơi vào
  // thẻ của người kia. Mỗi lần nhận một bản server mới làm nền, tìm những id
  // như thế: có trong lịch sử, server vừa có, bản nền trước chưa có, và không
  // thuộc bản chờ nào của mình (thứ trong bản chờ đã được phép ghép lo). Gọi
  // TRƯỚC khi ghép (cần bản chờ và nền cũ); takenFinish chọn id mới SAU khi
  // ghép (cần các id đích của phép ghép để không trùng).
  function takenScan(server, extraBoards = []) {
    if (!localIds || !server) return null;
    const ids = localIds();
    if (!ids) return null;
    const prev = getBase();
    markSeen(prev);
    const boards = [...extraBoards, stalled?.board, pending?.board, timerEntry?.board, ...unknown.map((u) => u.board)].filter(Boolean);
    // Ứng viên: id chỉ còn trong lịch sử — chưa từng lên server (`seen`), không
    // ở bản nền, không thuộc bản chờ nào (thứ trong bản chờ đã có phép ghép lo).
    const cands = {};
    for (const { key } of COLLECTIONS) {
      const mine = ids[key];
      if (!mine || !mine.size) continue;
      const inBase = idSet(prev, key);
      const inQueue = new Set();
      for (const b of boards) for (const id of idSet(b, key)) inQueue.add(id);
      const xs = [...mine].filter((x) => !inBase.has(x) && !inQueue.has(x) && !seen[key].has(x));
      if (xs.length) cands[key] = xs;
    }
    return Object.keys(cands).length ? { cands, ids, server, boards } : null;
  }

  // Trong các ứng viên, id nào vừa bị lấy — server có nó (người kia được cấp),
  // hoặc phép ghép của chính mình vừa cấp nó cho thứ khác (id đích trong
  // `plans`) — thì cấp id mới, báo cho lịch sử (onLocalIdsTaken), và nâng bộ
  // đếm của bản sắp hiện lên `shown` để lần tạo sau không cấp lại id mới đó.
  // Gọi TRƯỚC khi lịch sử nhận bản đồ của phép ghép (adopt/onPlan): dời id cũ
  // ra chỗ khác trước, rồi mới đổi thứ khác sang id đó. Trả về bản đã nâng.
  function takenFinish(scan, shown, plans = []) {
    if (!scan) return shown;
    const plan = {};
    const out = shown ? { ...shown } : shown;
    for (const { key, counter } of COLLECTIONS) {
      const xs = scan.cands[key];
      if (!xs) continue;
      const onServer = idSet(scan.server, key);
      const targets = new Set();
      for (const p of plans) if (p?.[key]) for (const [from, to] of p[key]) if (from !== to) targets.add(to);
      const hit = xs.filter((x) => onServer.has(x) || targets.has(x));
      if (!hit.length) continue;
      let free = Math.max(
        nextFree(scan.server, key, counter),
        nextFree(shown, key, counter),
        ...scan.boards.map((b) => nextFree(b, key, counter)),
        Math.max(0, ...scan.ids[key]) + 1,
        ...plans.map((p) => (p?.[key] ? Math.max(0, ...p[key].values()) + 1 : 1))
      );
      const m = new Map();
      for (const x of hit) m.set(x, free++);
      plan[key] = m;
      if (out) out[counter] = Math.max(Number.isFinite(out[counter]) ? out[counter] : 1, free);
    }
    if (Object.keys(plan).length) {
      remapGuards(plan);
      onLocalIdsTaken?.(plan);
    }
    return out;
  }

  // Ghép lần lượt các bản chờ, CŨ trước MỚI sau, lên cùng `server`; mỗi bản
  // thừa hưởng bản đồ đổi id của mọi bản trước nó, bắt đầu từ `inherit` (bản đồ
  // của cú đang bay, nếu có). Mỗi bản chờ được dựng trên màn hình, mà màn hình
  // đã gồm các bản trước — nên cùng một id cũ là cùng một thứ, và phải nhận
  // cùng một id mới (R4-1, review vòng 4). `baseOf(entry)` cho bản nền dùng để
  // tính delta; `onto(entry, r)` ghi kết quả. Trả về kết quả của bản mới nhất.
  function rebaseChain(entries, server, baseOf, onto, inherit = null) {
    let latest = null;
    let acc = inherit;
    for (const entry of entries) {
      if (!entry) continue;
      const r = doRebase(server, baseOf(entry), entry.board, acc);
      onto(entry, r);
      if (!r) continue;
      acc = combinePlans(acc, r.plan);
      // Bản đồ trả ra là bản GỘP của cả chuỗi (kể cả `inherit` — cú đang bay):
      // màn hình hiện bản mới nhất, nhưng mọi thứ còn cầm id cũ (lịch sử hoàn
      // tác, thẻ đang sửa) phải dời theo MỌI lần đổi id, không chỉ của bản đó.
      // Thiếu thì thẻ mình tạo bị cấp lại id ở cú đang bay mà lịch sử vẫn nhớ id
      // cũ — giờ là thẻ người kia — và Undo dựng lại sai chỗ (R12-10).
      latest = { ...r, plan: acc };
    }
    return latest;
  }

  // Mốc dạng thời gian thì không bao giờ lùi: phản hồi của một PUT cũ có thể về
  // SAU gói board:update mới hơn của người khác. Mốc không phải thời gian (test)
  // thì coi như luôn mới.
  function isOlderStamp(candidate, current) {
    const a = Date.parse(candidate), b = Date.parse(current);
    return Number.isFinite(a) && Number.isFinite(b) && a < b;
  }

  function cancelTimer() {
    if (timer) { clearTimer(timer); timer = null; }
    timerEntry = null;
  }

  // `server` cho biết cú PUT lỗi nào thực ra đã được ghi (xem `unknown`). Nếu
  // có: mọi bản chờ đang dựng trên nền của cú đó nhận chính cú đó làm nền (phần
  // của nó đã nằm trên server), bản nháp gác lại đúng bằng cú đó thì bỏ (không
  // còn gì để lưu), và trả về cú đó. Không có thì trả null. Gọi TRƯỚC khi ghép
  // các bản chờ lên `server`.
  function noteApplied(server) {
    const ids = Array.isArray(server?.recentSaveIds) ? server.recentSaveIds : null;
    if (!ids || !unknown.length) return null;
    // Cú mới nhất đã vào là đủ: cú sau được dựng trên màn hình, mà màn hình đã
    // gồm các cú trước.
    let hit = null;
    for (const u of unknown) if (u.saveIds.some((id) => ids.includes(id))) hit = u;
    const applied = hit ? unknown.slice(0, unknown.indexOf(hit) + 1) : [];
    const lost = unknown;
    unknown = [];
    if (!hit) {
      const outside = lost.filter((u) => !windowCovers(server, ids, u.stamp));
      return outside.length ? assumeApplied(server, outside) : null;
    }
    // Nội dung cú đó đã lên server: id trong đó là đã công bố (`seen`), không
    // phải id lịch sử bị người khác lấy (takenScan).
    markSeen(hit.board);
    // Bước hoàn tác/làm lại trong các cú đó đã lên server: thôi xét lại chúng.
    // Để lại thì lần ghép sau so chúng với chính giá trị mình đã lưu, coi đó là
    // "người kia đã đổi", và lịch sử ghi nhầm bước là không áp được — Redo
    // không làm lại gì (R12-8, họ hàng).
    const done = new Set(applied.flatMap((u) => u.sentGuards || []));
    if (done.size) guards = guards.filter((g) => !done.has(g));
    if (!guards.length) sentLog = [];
    if (stalled && stalled.board === hit.board) stalled = null;
    for (const entry of [stalled, pending, timerEntry]) if (entry && entry.base === hit.base) entry.base = hit.board;
    onState({ error: null });
    return hit;
  }

  // Danh sách mã của `server` có còn phủ chỗ cú PUT gửi kèm mốc `stamp` có thể
  // được ghi hay không (R5-7 a). Server ghi có điều kiện: cú đó chỉ có thể nằm
  // ngay sau trạng thái `stamp`. Danh sách chưa đầy thì chưa mất mã nào; đầy
  // thì nó phủ các lần lưu ghi lên mốc từ `recentSaveFrom` trở đi. Server cũ
  // (không có recentSaveFrom) hoặc cú không mốc: không biết, coi là không phủ.
  function windowCovers(server, ids, stamp) {
    if (ids.length < MAX_RECENT_SAVE_IDS) return true;
    const from = Date.parse(server?.recentSaveFrom), at = Date.parse(stamp);
    return Number.isFinite(from) && Number.isFinite(at) && at >= from;
  }

  // Cú lỗi nằm NGOÀI phần danh sách mã còn phủ (R5-7 a): server chỉ nhớ
  // MAX_RECENT_SAVE_IDS mã, nên cú đó có thể đã được ghi rồi bị đẩy ra khỏi
  // danh sách khi phòng lưu tiếp lúc máy này không nhận được gói (socket rớt).
  // Không biết chắc, nên chỉ nhận phần chắc nhất: thứ các cú đó TẠO mà server
  // đang có y hệt (cùng id, cùng nội dung) coi là đã lên server — nó được thêm
  // vào nền của mọi bản chờ, để phép ghép không tạo nó lần nữa dưới id mới.
  // Thứ server có cùng id mà khác nội dung thì vẫn là của người khác, giữ cả
  // hai như cũ. Giới hạn: cú đó thật ra chưa tới server, và trong lúc máy này
  // không nhận được gói phòng đã lưu hơn MAX_RECENT_SAVE_IDS lần, trong đó có
  // một peer tạo thứ y hệt dưới đúng id ấy — khi đó hai thứ thành một. Trả về
  // cú mới nhất với nền đã vá (như noteApplied), hoặc null nếu không có gì.
  function assumeApplied(server, lost) {
    const adds = {};
    for (const u of lost) {
      for (const { key } of COLLECTIONS) {
        const before = idSet(u.base, key);
        const theirs = new Map((server[key] || []).filter((o) => o && Number.isFinite(o.id)).map((o) => [o.id, o]));
        for (const o of u.board?.[key] || []) {
          if (!o || !Number.isFinite(o.id) || before.has(o.id)) continue;
          if (theirs.has(o.id) && sameContent(theirs.get(o.id), o)) (adds[key] ||= new Map()).set(o.id, o);
        }
      }
    }
    if (!Object.keys(adds).length) return null;
    const patch = (b) => {
      if (!b) return b;
      const out = { ...b };
      for (const { key, counter } of COLLECTIONS) {
        const m = adds[key];
        if (!m) continue;
        const have = idSet(b, key);
        const extra = [...m.values()].filter((o) => !have.has(o.id));
        if (!extra.length) continue;
        out[key] = [...(b[key] || []), ...extra];
        const top = Math.max(...extra.map((o) => o.id)) + 1;
        if (!Number.isFinite(out[counter]) || out[counter] < top) out[counter] = top;
      }
      return out;
    };
    const last = lost[lost.length - 1];
    const patched = new Map();
    const patchOnce = (b) => {
      if (!patched.has(b)) patched.set(b, patch(b));
      return patched.get(b);
    };
    for (const entry of [stalled, pending, timerEntry]) if (entry) entry.base = patchOnce(entry.base);
    const assumed = { saveIds: [], base: last.base, board: patchOnce(last.base) };
    markSeen(assumed.board);
    return assumed;
  }

  // Đắp lại mọi bản chờ lên `server`. Trả về bản chờ MỚI NHẤT sau khi ghép (cú
  // hẹn giờ mới hơn cú xếp hàng) cùng plan của nó, hoặc null nếu không có gì chờ.
  // `inherit`: bản đồ đổi id của cú đang bay vừa được ghép lên chính `server`.
  function requeueOnto(server, inherit = null) {
    return rebaseChain([stalled, pending, timerEntry], server, (e) => e.base, (entry, r) => {
      // Ghép hỏng thì giữ nguyên bản chờ — đúng hành vi cũ, không tệ hơn.
      if (!r) return;
      entry.board = r.board;
      entry.base = server;
    }, inherit);
  }

  // Người khác vừa lưu và bản của họ (`server`) sắp thành bản nền mới: gọi hàm
  // này TRƯỚC khi dời nền/mốc. Trả về board nên hiện lên màn hình (bản server
  // cộng những gì mình làm mà chưa lưu), hoặc null nếu không có gì đang chờ.
  // `onPlan(plan)` nhận bản đồ đổi id của bản sẽ hiện (R5-4): ghép lên bản của
  // người kia có thể cấp lại id cho thứ mình vừa tạo, và mọi thứ còn cầm id cũ
  // (thẻ đang sửa, vùng chọn) phải dời theo — như adopt ở nhánh 409.
  function rebaseQueued(server, onPlan) {
    // noteApplied TRƯỚC takenScan (R12-12, Codex vòng 8): cú lỗi chưa rõ kết quả
    // giữ id của nó khỏi takenScan; khi biết nó KHÔNG được ghi thì id đó chỉ
    // còn trong lịch sử và phải được xét như mọi id lịch sử khác.
    noteApplied(server);
    const scan = takenScan(server);
    // Người gọi tự dời nền sang `server`; ghi nhận id của nó ở đây.
    markSeen(getBase());
    markSeen(server);
    const wasStalled = stalled;
    const latest = requeueOnto(server);
    // Bản nháp gác lại vừa ghép được lên bản mới nhất: thử lưu lại. Qua timer
    // chứ không gửi ngay, vì người gọi còn đang dời nền/mốc sang `server`.
    // Trừ khi server đã từ chối hẳn nó (400/403/…): gửi lại y như cũ chỉ bị từ
    // chối tiếp, nên chỉ giữ nó trên màn hình, đợi người dùng thao tác.
    if (wasStalled && stalled.base === server && wasStalled.retry !== false) {
      stalled = null;
      if (!timerEntry) {
        timerEntry = wasStalled;
        timer = setTimer(fireTimer, 0);
      }
    }
    if (latest) remapGuards(latest.plan);
    if (latest && onPlan) onPlan(latest.plan);
    if (scan) return takenFinish(scan, latest ? latest.board : server, [latest?.plan]);
    return latest ? latest.board : null;
  }

  // Gọi TRƯỚC rebaseQueued khi một board:update về. Trả true nghĩa là đang có
  // PUT bay: hàng đợi đã giữ gói lại và sẽ tự đưa nó lên màn hình (adopt) khi
  // PUT có kết quả — người gọi KHÔNG được đụng board, bản nền hay bản chờ. Mốc
  // (getStamp) thì người gọi vẫn dời như thường: không cú PUT nào rời máy trước
  // lúc gói được xử, và `saved` dựa vào mốc đó để biết gói mới hơn phản hồi.
  function deferRemote(server) {
    if (!saving) return false;
    heldRemote = server;
    return true;
  }

  // Đưa lên màn hình bản chờ mới nhất, hoặc chính bản server nếu không còn gì
  // chờ. `merge` giữ thẻ đang gõ dở.
  function show(latest, server, scan = null) {
    if (latest) adoptPlanned(takenFinish(scan, merge(latest.board, latest.plan), [latest.plan]), latest.plan);
    else adoptPlanned(takenFinish(scan, merge(server, null)), null);
  }

  // PUT `flight` vừa thành công và gói giữ lại `remote` mới hơn nó: gói đó là
  // bản của người lưu SAU mình, nên đã gồm `flight`. Mọi bản chờ được dựng trên
  // `flight` (chúng mới hơn nó), nên delta của chúng tính từ `flight`, không từ
  // nền cũ — tính từ nền cũ là đắp lại cả thẻ `flight` vừa tạo, ra thẻ trùng.
  function adoptHeldAfterSave(remote, flight) {
    const scan = takenScan(remote, [flight]);
    const latest = rebaseChain([pending, timerEntry], remote, () => flight, (entry, r) => {
      if (r) entry.board = r.board;
      entry.base = remote;
    });
    adoptBase(remote);
    show(latest, remote, scan);
  }

  // PUT hỏng (lỗi mạng, không phải 409): server vẫn giữ `remote`, chưa có gì
  // của mình. Đắp toàn bộ phần chưa lưu — tính từ nền cũ — lên `remote`, để bản
  // chờ gửi sau không xoá thay đổi của người kia.
  function adoptHeldAfterFailure(remote, flight, flightBase, retry) {
    // Cú hỏng chỉ được ghép lại khi không còn bản chờ nào mới hơn mang phần của
    // nó đi; khi có, thứ chỉ nằm trong cú hỏng (tạo rồi xoá trước lúc gửi bản
    // chờ) không được phép ghép nào lo — để takenScan xét nó như id lịch sử.
    const scan = takenScan(remote, !stalled && !pending && !timerEntry ? [flight] : []);
    let latest = requeueOnto(remote);
    if (!latest) {
      // Không còn gì chờ: phần của cú hỏng vẫn phải còn trên màn hình, và được
      // gác lại để board:update kế tiếp đắp lại rồi thử lưu (R4-2, như R3-5).
      // Thiếu bước gác thì gói board:update sau thay luôn màn hình và cú này mất.
      latest = doRebase(remote, flightBase, flight);
      stalled = latest ? { board: latest.board, base: remote, retry } : { board: flight, base: flightBase, retry };
    }
    adoptBase(remote);
    show(latest, remote, scan);
  }

  // Cú lưu hiện tại (kể cả các vòng ghép lại của riêng nó) vừa xong — cho nó
  // chạy tiếp cú đang xếp hàng, nếu có, với `base` giờ đã mới nhất.
  function settleSave() {
    saving = false;
    if (pending == null) return;
    const queued = pending;
    pending = null;
    // Rút bản chờ ra gửi là việc NỘI BỘ: không được huỷ cú hẹn giờ. Cú hẹn giờ
    // (nếu có) mới hơn bản này và sẽ tự gửi khi tới hạn.
    start(queued.board);
  }

  // Người dùng vừa làm một việc mới và muốn lưu ngay: nó thay cho cú hẹn giờ.
  // `opts.guard`: { from, to } khi bản này là kết quả hoàn tác/làm lại (xem `guards`).
  // Không cắt trần (R12-6): bỏ điều kiện của một bước chưa lên server là bản
  // chờ gửi đi như thể bước đó áp được vô điều kiện — Undo thứ 21 xoá cả thẻ
  // người kia vừa sửa. Danh sách tự rút lại mỗi khi một PUT chứa chúng thành công.
  function saveNow(next, opts) {
    // Bản nền ban đầu (lúc tải board) do người gọi đặt thẳng: ghi nhận nó ở
    // đây, trước mọi thao tác có thể cần biết id nào đã từng lên server.
    markSeen(getBase());
    // `base`: bản nền lúc bấm, để phân biệt việc của người kia với việc của
    // chính mình chưa lên server (lib/rebase.js: guardChanges, R12-9).
    if (opts?.guard) {
      // `seen` chụp lúc bấm: id chỉ được thấy SAU đó là của người khác (server
      // cấp lại id của thứ mình chưa kịp lưu) — không phải chính thứ mình dựng
      // lại (lib/rebase.js: guardAdds).
      const seenNow = {};
      for (const { key } of COLLECTIONS) seenNow[key] = new Set(seen[key]);
      const g = { ...opts.guard, base: getBase(), seen: seenNow, sent: sentLog };
      const fresh = freshReadds(g, next);
      if (fresh) {
        // Màn hình và lịch sử dời theo (adopt nhận plan, như mọi lần đổi id).
        next = fresh.next;
        g.to = remapBoard(g.to, fresh.plan);
        remapGuards(fresh.plan);
        adopt(next, fresh.plan);
      }
      guards = [...guards, g];
    }
    cancelTimer();
    enqueue(next, getBase());
  }

  function enqueue(next, base) {
    if (!canSave()) return;
    // Đang có một cú PUT bay (kể cả đang ghép lại): không bắn cú mới đè lên nó.
    // `base` chốt lúc gửi sẽ là bản NGAY LÚC ĐÓ, mà cú đang bay có thể sắp
    // thêm một thẻ mà `base` chưa biết — bắn chồng lên là hạt giống của đúng
    // bug "dán ảnh rồi kéo rộng ra thì hiện thêm 1 ảnh cỡ gốc ở vị trí cũ" (xem
    // ghi chú đầu file). Chỉ giữ lại BẢN MỚI NHẤT cần lưu; những state ở giữa
    // không cần lưu riêng.
    if (saving) { pending = { board: prepare(next), base }; return; }
    start(next);
  }

  function start(next) {
    if (!canSave()) return;
    // Mọi bản gửi đi đều mới hơn bản nháp gác lại (được dựng trên màn hình, mà
    // màn hình đã gồm nó). Để nó lại thì board:update sau sẽ gửi lại bản CŨ đó.
    stalled = null;
    saving = true;
    send(prepare(next), 0);
  }

  // Gói board:update đang giữ (xem `deferRemote`), lấy ra một lần.
  function takeHeld() {
    const remote = heldRemote;
    heldRemote = null;
    return remote;
  }

  // Bỏ các bước hoàn tác/làm lại đã nằm trong một cú vừa vào server.
  function clearSentGuards(sentGuards) {
    guards = guards.filter((g) => !sentGuards.includes(g));
    if (!guards.length) sentLog = [];
  }

  // Màn hình sau một lần ghép: bản chờ mới nhất nếu có, không thì chính bản
  // ghép (`merged`: bản ghép đã giữ thẻ đang gõ dở).
  function adoptRebased(scan, rebased, latest, merged = merge(rebased.board, rebased.plan)) {
    if (latest) adoptPlanned(takenFinish(scan, merge(latest.board, latest.plan), [rebased.plan, latest.plan]), latest.plan);
    else adoptPlanned(takenFinish(scan, merged, [rebased.plan]), rebased.plan);
  }

  // `sentGuards`: các bước hoàn tác/làm lại có trong NỘI DUNG của cú này. Lần
  // gửi lại sau 409 vẫn là nội dung đó (đã ghép), nên thừa hưởng đúng danh sách
  // của lần gửi đầu — không lấy các bước bấm SAU nó (R12-5): những bước đó nằm
  // ở bản chờ, và cú cũ này thành công không có nghĩa là chúng đã lên server.
  function send(next, tries, sentGuards = guards) {
    // Mốc và bản nền được CHỐT ngay đây, trước khi cú PUT rời máy: nếu đọc lại ở
    // trong .catch thì lúc đó chúng có thể đã bị một gói board:update chen vào
    // sửa mất, và delta sẽ tính từ nhầm mốc.
    const flight = {
      next,
      tries,
      sentGuards,
      base: getBase(),
      baseUpdatedAt: getStamp(),
      saveId: makeSaveId(),
      retryOf: retrySource,
    };
    retrySource = null;
    sentLog = [...sentLog, next];
    const gen = generation;
    // Phản hồi của thế hệ cũ: bỏ qua hẳn (xem `generation`).
    const current = () => gen === generation;
    let accepted = false;
    save(next, flight.baseUpdatedAt, flight.saveId)
      .then((res) => { if (current()) { accepted = true; onSaved(flight, res); } })
      .catch((e) => {
        if (!current()) return;
        // Server ĐÃ nhận cú này, lỗi là của code xử lý phản hồi phía máy mình
        // (CQ-5). Vẫn đi tiếp nhánh lỗi như trước để hàng đợi không kẹt ở
        // `saving` (lần gửi lại sẽ 409 rồi ghép), nhưng phải để lại dấu vết:
        // trước đây nó trông y như một cú lưu mất mạng.
        if (accepted) console.error("[save-queue] lỗi khi xử lý phản hồi của cú lưu server đã nhận", e);
        if (e?.code !== "CONFLICT") onFailed(flight, e);
        else onConflict(flight, e);
      });
  }

  function onSaved({ next, sentGuards }, res) {
    const remote = takeHeld();
    retryRound = 0;
    // PUT có mốc mà thành công: không cú lỗi nào trước nó đã được ghi (nếu
    // có, mốc đã đổi và cú này phải 409). Nền sắp dời sang `next`.
    unknown = [];
    clearSentGuards(sentGuards);
    // Gói giữ lại mới hơn phản hồi: người kia lưu SAU cú này, bản của họ đã
    // gồm nó. Mốc tương ứng useLiveSync đã dời rồi; chỉ còn nền và bản chờ.
    // (Mốc không so được — test — thì cũng coi là mới hơn: PUT có mốc mà
    // thành công nghĩa là không ai ghi chen TRƯỚC nó.)
    if (remote && !isOlderStamp(remote.updatedAt, res.updatedAt)) {
      adoptHeldAfterSave(remote, next);
    } else if (!isOlderStamp(res.updatedAt, getStamp())) {
      setStamp(res.updatedAt);
      adoptBase(next);
      // Bản chờ mới hơn cú vừa lưu, và server giờ giữ đúng cú đó: nền của
      // chúng là `next`. Để nền cũ thì gói board:update kế tiếp sẽ đắp lại cả
      // phần đã lưu (thẻ vừa tạo bị nhân đôi — cùng họ lỗi R3-1).
      for (const entry of [pending, timerEntry]) if (entry) entry.base = next;
    }
    onState({ error: null });
    settleSave();
  }

  // `stamp`: mốc gửi kèm — cú này chỉ có thể được ghi ngay sau trạng
  // thái đó (R5-7 a, xem windowCovers). Lần tự gửi lại cùng nội dung,
  // cùng nền, cùng mốc với cú lỗi ngay trước (R4-5 c) không thêm mục
  // mới mà thêm mã vào mục đó: mất mạng lâu thì danh sách không dài ra,
  // và không mục nào bị bỏ — bỏ mục cũ nhất là quên đúng cú có thể đã
  // được ghi (R15-1, Codex: PUT đầu đã ghi, 20 lần thử lại đều lỗi trước
  // khi tới server, rồi lưu thêm một thẻ trùng).
  // So bản THỰC GỬI (sau prepare), không phải bản nháp đầu vào (R15-3,
  // Codex): prepare có thể xếp lại cây khoá theo kích thước vừa đo, và
  // khi đó lần gửi lại mang nội dung khác — mã của lần trước (có thể đã
  // ghi) không được xác nhận thay cho nó. So nội dung chứ không so tham
  // chiếu: prepare có thể trả object mới mà nội dung y hệt.
  // Gộp xong thì mục trỏ sang bản vừa gửi (cùng nội dung): bản nháp gác
  // sắp dựng từ chính `next`, và noteApplied nhận ra nó theo tham chiếu.
  // Giữ bản cũ thì gói xác nhận PUT đầu không bỏ được bản nháp đó, và
  // client gửi thêm một PUT thừa (R15-4, Codex).
  function noteUnknown({ next, base, baseUpdatedAt, saveId, retryOf, sentGuards }) {
    const last = unknown[unknown.length - 1];
    if (retryOf && last && last.base === base && last.stamp === baseUpdatedAt && (last.board === next || sameContent(last.board, next))) {
      last.saveIds.push(saveId);
      last.board = next;
    } else {
      unknown = [...unknown, { saveIds: [saveId], board: next, base, sentGuards, stamp: baseUpdatedAt }];
    }
  }

  function onFailed(flight, e) {
    const { next, base, saveId, sentGuards } = flight;
    const remote = takeHeld();
    const kind = failureKind(e);
    if (kind === "unknown") noteUnknown(flight);
    const applied = remote ? noteApplied(remote) : null;
    // Gói giữ lại về SAU khi server đã ghi chính cú này (người kia lưu sau
    // mình): cú này đã vào, chỉ có phản hồi là mất. Xử như PUT thành công.
    if (applied && applied.saveIds.includes(saveId)) {
      clearSentGuards(sentGuards);
      adoptHeldAfterSave(remote, next);
      settleSave();
      return;
    }
    onState({ error: true });
    const retry = kind !== "rejected";
    // Chỉ một cú lỗi CŨ HƠN (cùng nền) đã vào: phần chưa lưu của cú này tính
    // từ cú đó, không từ nền cũ — tính từ nền cũ là đắp lại cả phần đã ghi.
    const from = applied && applied.base === base ? applied.board : base;
    if (remote) adoptHeldAfterFailure(remote, next, from, retry);
    // Không có bản chờ nào mới hơn để mang phần này đi: gác bản nháp lại
    // trên đúng nền của nó (R4-2, review vòng 4). Trước đây nó chỉ còn trên
    // màn hình, và gói board:update kế tiếp thay màn hình bằng bản server.
    else if (!pending && !timerEntry) stalled = { board: next, base, retry };
    settleSave();
    armRetry();
  }

  // Có người lưu chen vào giữa. Bản của họ đi kèm ngay trong lỗi; đắp
  // những gì mình đã đổi (base → next) lên đó rồi lưu lại. Gói giữ lại
  // (nếu có) không gồm cú này — nó 409 — nên chỉ dùng nó khi mới hơn.
  function onConflict({ next, tries, sentGuards, base, baseUpdatedAt }, e) {
    const remote = takeHeld();
    const server = remote && e.board && isOlderStamp(e.board.updatedAt, remote.updatedAt) ? remote : e.board;
    // Một cú lỗi trước đó (cùng nền) thực ra đã được ghi — chính nó làm
    // mốc đổi và cú này 409: delta tính từ cú đó, không từ nền cũ (R5-1).
    const applied = server ? noteApplied(server) : null;
    // Sau noteApplied: xem rebaseQueued.
    const scan = server ? takenScan(server, [next]) : null;
    const from = applied && applied.base === base ? applied.board : base;
    const rebased = server ? doRebase(server, from, next) : null;
    if (!rebased || tries >= maxTries) {
      // Ghép ra board không lành lặn (id trùng, dây mất đầu), hoặc đã thử
      // quá số lần vì ai đó lưu liên tục. KHÔNG ghi đè (R3-5): gác bản nháp
      // lại, báo lỗi, và thử lại khi biết bản server kế tiếp hoặc khi người
      // dùng thao tác tiếp. Không mất gì của mình, không xoá gì của ai.
      if (rebased) {
        // Ghép được, chỉ hết lượt: gác bản ĐÃ ghép, nền là bản server, để
        // màn hình thấy luôn thay đổi của người kia.
        const latest = requeueOnto(server, reservePlan(rebased.plan, rebased.board, server));
        stalled = { board: rebased.board, base: server };
        setStamp(server.updatedAt);
        adoptBase(server);
        adoptRebased(scan, rebased, latest);
      } else {
        // Ghép hỏng: giữ nguyên bản nháp trên nền cũ. Mốc lùi về đúng mốc
        // của nền đó (gói giữ lại, nếu có, đã bị bỏ), để cú PUT sau 409 và
        // ghép từ đúng nền thay vì lọt qua với một board thiếu dữ liệu mới.
        stalled = { board: next, base: from };
        setStamp(baseUpdatedAt);
      }
      onState({ error: true });
      settleSave();
      return;
    }
    // Giữ nguyên đúng cái thẻ đang gõ dở — cùng luật với lúc áp một
    // board:update, nên không có hai cách trộn khác nhau để lệch nhau.
    const merged = merge(rebased.board, rebased.plan);
    // Các bản chờ được dựng TRƯỚC khi ghép: đắp lại chúng lên bản server,
    // với cùng bản đồ đổi id mà cú sắp gửi lại dùng (R4-1).
    const latest = requeueOnto(server, reservePlan(rebased.plan, rebased.board, server));
    setStamp(server.updatedAt);
    adoptBase(server);
    // Màn hình hiện bản MỚI NHẤT: bản ghép cộng những gì người dùng làm
    // trong lúc chờ, chứ không lùi về bản ghép của riêng cú đang bay.
    adoptRebased(scan, rebased, latest, merged);
    send(prepare(merged), tries + 1, sentGuards);
  }

  // Hẹn gửi lại bản nháp gác lại sau lỗi không phải 409 (xem `retryTimer`).
  // Lỗi bị từ chối hẳn (400/403/…) thì không: gửi lại y như cũ chỉ bị từ chối
  // tiếp. Bản nháp gác sau 409 cũng không: ghép hỏng thì ghép lại trên cùng bản
  // server vẫn hỏng, còn hết lượt nghĩa là phòng đang lưu liên tục và
  // board:update kế tiếp sẽ tới.
  function armRetry() {
    if (!autoRetry || !stalled || stalled.retry !== true) return;
    // Hẹn cũ (nếu còn) là cho một bản nháp trước: thay bằng hẹn cho bản này.
    if (retryTimer) clearTimer(retryTimer);
    const entry = stalled;
    const ms = STALLED_RETRY_MS[Math.min(retryRound, STALLED_RETRY_MS.length - 1)];
    retryRound += 1;
    retryTimer = setTimer(() => {
      retryTimer = null;
      // Đã có thứ mới hơn mang phần này đi (bản chờ, cú đang bay, board:update
      // đã đắp lại và hẹn gửi), hoặc bản nháp đã đổi: không làm gì.
      if (stalled !== entry || saving || pending || timerEntry) return;
      retrySource = entry;
      start(entry.board);
    }, ms);
  }

  function fireTimer() {
    const entry = timerEntry;
    timer = null;
    timerEntry = null;
    if (entry) enqueue(entry.board, entry.base);
  }

  function saveDebounced(next, ms = 500) {
    markSeen(getBase());
    if (timer) clearTimer(timer);
    timerEntry = { board: next, base: getBase() };
    timer = setTimer(fireTimer, ms);
  }

  // Bỏ mọi bản đang chờ (không đụng cú đang bay). Dùng khi board bị THAY HẲN,
  // ví dụ khôi phục snapshot: bản chờ dựng trên board cũ mà gửi sau đó sẽ đè
  // mất bản vừa khôi phục.
  function discardQueued() {
    // Cú đang bay (nếu có) thành thế hệ cũ. Thả cờ đang lưu để chỉnh sửa đầu
    // tiên sau khi thay board gửi đi ngay với mốc mới, không phải xếp sau một
    // cú PUT mà kết quả đằng nào cũng bị bỏ.
    generation += 1;
    saving = false;
    unknown = [];
    guards = [];
    sentLog = [];
    pending = null;
    stalled = null;
    heldRemote = null;
    if (retryTimer) { clearTimer(retryTimer); retryTimer = null; }
    retryRound = 0;
    cancelTimer();
  }

  // Bật/tắt việc tự gửi lại bản nháp gác (R4-5 c). Tắt thì huỷ luôn hẹn đang
  // chờ; bật lại thì hẹn lại nếu còn bản nháp. Không đụng cú lưu hẹn giờ
  // thường (saveDebounced): thao tác cuối trước khi rời board vẫn được gửi.
  function setAutoRetry(on) {
    autoRetry = !!on;
    if (!autoRetry && retryTimer) { clearTimer(retryTimer); retryTimer = null; }
    if (autoRetry && !retryTimer) armRetry();
  }

  return { saveNow, saveDebounced, rebaseQueued, deferRemote, discardQueued, setAutoRetry };
}

// Lỗi lưu (không phải 409) thuộc loại nào (R5-1):
// - "unknown": không biết server đã ghi hay chưa — mất mạng, hết giờ (không có
//   mã HTTP), 5xx. Được tự gửi lại, nhưng phải kiểm mã lưu trước (`unknown`).
// - "retry": chắc chắn chưa ghi nhưng nên thử lại — 429.
// - "rejected": server từ chối hẳn — 400, 403, 404, 413… Gửi lại y như cũ chỉ bị
//   từ chối tiếp: giữ bản nháp, báo lỗi, đợi người dùng.
function idSet(board, key) {
  const list = board && Array.isArray(board[key]) ? board[key] : [];
  const out = new Set();
  for (const o of list) if (o && Number.isFinite(o.id)) out.add(o.id);
  return out;
}

// Id nhỏ nhất chắc chắn chưa ai dùng theo `board`: trên bộ đếm và trên mọi id.
function nextFree(board, key, counter) {
  if (!board) return 1;
  const c = Number.isFinite(board[counter]) ? board[counter] : 1;
  return Math.max(c, Math.max(0, ...idSet(board, key)) + 1);
}

export function failureKind(e) {
  if (e?.code === "READ_ONLY") return "rejected";
  const status = e?.status;
  if (!Number.isFinite(status) || status >= 500) return "unknown";
  if (status === 429) return "retry";
  return "rejected";
}

// Cùng nội dung, không phụ thuộc thứ tự thuộc tính của object (R15-2: peer
// lưu lại thẻ với thuộc tính xếp khác vẫn là đúng thẻ đó). Thứ tự phần tử
// mảng thì vẫn tính: [1, 2] và [2, 1] là hai nội dung khác nhau.
export function sameContent(a, b) {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => sameContent(x, b[i]));
  const ka = Object.keys(a).filter((k) => a[k] !== undefined);
  const kb = Object.keys(b).filter((k) => b[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && sameContent(a[k], b[k]));
}

function defaultSaveId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}
