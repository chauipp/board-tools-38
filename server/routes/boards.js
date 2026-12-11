import { Router } from "express";
import { Board } from "../models.js";
import { getBoardRole, hasAllBoardsAccess } from "../auth.js";
import { rateLimit } from "../rate-limit.js";
import { asyncRoute } from "../http.js";
import { AUTH_FIELDS, AUTH_FIELDS_VERSIONED, loadBoardWithRole, nextUpdatedAt } from "../board-access.js";
import { DEFAULT_BOARD_KIND, MAX_BOARD_NAME_LENGTH, boardTextLocale, isBoardKind } from "../../shared/board-kinds.js";
import { boardTemplate, defaultStatuses, nextStatusIdFor } from "../board-templates.js";
import { resolveGameDesignFields, validateBoardPayload, withNormalizedFlow } from "../board-payload.js";
import { boardPayload, pickBoardContent, recentSaveFromOf, recentSaveIdsOf, saveIdOf, MAX_RECENT_SAVE_IDS } from "../board-fields.js";
import { broadcastBoardUpdate, boardUpdatePayload } from "../realtime/broadcast.js";
import { boardStateEpoch, forgetBoardState } from "../realtime/board-state-cache.js";
import { syncBoardRefs, orphanBoardFiles } from "../pdf-quota.js";
import { forgetDeletedBoard } from "../deleted-boards.js";
import { convertInlineImages, hasInlineImages, inlineImageErrorResponse, isInlineImage } from "../inline-images.js";

// CRUD của chính board: danh sách, tạo, đọc, lưu, xoá.
const router = Router();

router.get("/", asyncRoute(async (req, res) => {
  const email = req.user.email.toLowerCase();
  // Tài khoản có quyền xem mọi board thì danh sách không lọc theo thành viên.
  const scope = hasAllBoardsAccess(email)
    ? {}
    : { $or: [{ ownerEmail: email }, { "members.email": email }] };
  const boards = await Board.find(scope)
    .select("name kind ownerEmail members updatedAt")
    .lean();
  res.json(
    boards.map((b) => ({
      id: String(b._id),
      name: b.name,
      kind: b.kind || "idea",
      role: getBoardRole(b, email),
      updatedAt: b.updatedAt
    }))
  );
}, "Không đọc được danh sách board."));

// Tạo board là thao tác rẻ với người gọi nhưng đắt với hệ thống: mỗi board là
// một document trong Atlas M0 free, vốn chỉ có 512 MB cho TOÀN BỘ dữ liệu, và
// board có ảnh base64 thì một cái đã gần 5 MB. Không chặn thì một vòng lặp gọi
// API vài phút là lấp đầy DB và cả app ngừng ghi được — rẻ hơn nhiều so với
// việc lấp 8 GB kho PDF.
//
// Hai lớp: trần theo giờ chặn cú bùng phát, trần tổng chặn việc tích tụ chậm.
// Người dùng thật đang có nhiều nhất 5 board, nên cả hai đều rất rộng rãi.
const MAX_BOARDS_PER_USER = 100;
const createBoardLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  keyOf: (req) => req.user?.email,
  error: "too_many_boards"
});

router.post("/", createBoardLimiter, asyncRoute(async (req, res) => {
  const email = req.user.email.toLowerCase();
  const owned = await Board.countDocuments({ ownerEmail: email });
  if (owned >= MAX_BOARDS_PER_USER) {
    return res.status(403).json({ error: "board_limit_reached", limit: MAX_BOARDS_PER_USER });
  }
  // Tên phải là chuỗi (trước đây `name: 1` làm .trim() ném lỗi thành 500) và có
  // trần độ dài: tên chỉ được đặt ở đây, không chỗ nào khác cắt nó (CQ-31).
  const name = (typeof req.body?.name === "string" ? req.body.name.trim().slice(0, MAX_BOARD_NAME_LENGTH) : "") || "Untitled board";
  const kind = isBoardKind(req.body?.kind) ? req.body.kind : DEFAULT_BOARD_KIND;
  // Ngôn ngữ người tạo đang dùng: quyết định chữ có sẵn trong board (tên trạng
  // thái mặc định, chữ trên bảng mẫu). Mẫu không thuộc loại board này thì bỏ
  // qua: board mới là bảng trống.
  const locale = boardTextLocale(req.body?.locale);
  const statuses = defaultStatuses(kind, locale);
  const board = await Board.create({
    name,
    kind,
    ownerEmail: email,
    members: [],
    statuses,
    nextStatusId: nextStatusIdFor(statuses),
    ...boardTemplate(kind, req.body?.template, locale)
  });
  res.status(201).json({ id: String(board._id) });
}, "Không tạo được board."));

// Các data URL ảnh đang nằm trong board đã lưu. Chỉ đọc khi cú PUT mang base64
// tới (client cũ), và chỉ lấy trường ảnh.
async function storedInlineImages(boardId) {
  const stored = await Board.findById(boardId, { "nodes.image": 1 }).lean();
  const nodes = Array.isArray(stored?.nodes) ? stored.nodes : [];
  return new Set(nodes.map((node) => node?.image).filter(isInlineImage));
}

router.get("/:id", asyncRoute(async (req, res) => {
  const found = await loadBoardWithRole(req, res, "viewer");
  if (!found) return;
  const { board, role } = found;
  const obj = board.toObject();
  res.json({
    id: String(obj._id),
    name: obj.name,
    role,
    ...boardPayload(obj),
    view: obj.view
  });
}, "Không đọc được dữ liệu board."));

// 409 kèm nội dung mới nhất để client ghép thay đổi của mình lên đó rồi lưu lại
// (client/src/lib/rebase.js) — đỡ một vòng mạng nữa đúng vào lúc hai người
// đang thao tác nhanh. Board bị xoá trong lúc đó thì 404.
async function sendConflict(res, boardId) {
  const fresh = await Board.findById(boardId);
  if (!fresh) return res.status(404).json({ error: "not_found" });
  return res.status(409).json({ error: "conflict", board: boardPayload(fresh.toObject()) });
}

// Client khai "bản tôi đang dựa trên có mốc này"; nếu mốc trên server đã khác
// thì trong lúc client dựng payload đã có người khác lưu xong, và cú PUT này
// mang một board KHÔNG chứa thay đổi của họ — ghi thẳng là xoá sổ nó, âm thầm,
// cả trên server lẫn trên màn hình họ khi gói board:update phát lại về.
//
// Không khai `baseUpdatedAt` thì bỏ qua chốt này: client cũ, và luồng "Nhập
// JSON" (cố ý thay cả bảng) vẫn ghi đè được như trước.
function isStaleBase(baseUpdatedAt, stored) {
  return !!(baseUpdatedAt && stored && new Date(baseUpdatedAt).getTime() !== new Date(stored).getTime());
}

// Ảnh base64 không được vào lại document board (AGENTS.md): client cũ chưa tải
// lại trang, hay JSON nhập từ bản xuất cũ, vẫn gửi data URL. Đổi chúng thành
// file trong kho trước khi ghi; fileId tất định nên cú lưu sau gửi lại đúng
// data URL đó cũng chỉ trỏ về cùng file.
//
// Hai loại base64, xử lý khác nhau (R29-2):
// - MỚI (chưa có trong board đang lưu): phải đổi được, không thì chặn (400
//   định dạng lạ / 413 / 507 hạn mức) — để lọt là base64 quay lại DB.
// - CŨ (đúng chuỗi đã nằm sẵn trong board): cố đổi, nhưng đổi không được thì
//   giữ nguyên và vẫn lưu. Nó vốn đã ở trong DB, giữ lại không thêm byte nào;
//   chặn thì người đã hết hạn mức, hay board có ảnh định dạng lạ, không lưu
//   nổi kể cả một chữ.
//
// Sửa `content.nodes` tại chỗ. Trả null nếu lưu tiếp được, hoặc { status, body }
// để trả lời ngay.
async function moveInlineImagesToStorage(content, boardId, email) {
  if (!hasInlineImages(content.nodes)) return null;
  const legacy = await storedInlineImages(boardId);
  const ctx = { boardId, email, quota: "user" };
  let result;
  try {
    result = await convertInlineImages(content.nodes, { ...ctx, select: (url) => !legacy.has(url) });
  } catch (e) {
    const reply = inlineImageErrorResponse(e);
    if (!reply) throw e;
    return reply;
  }
  if (result.skipped) return { status: 400, body: { error: "invalid_board", detail: "ảnh base64 không đổi sang file được" } };
  content.nodes = result.nodes;
  if (hasInlineImages(content.nodes)) {
    try {
      content.nodes = (await convertInlineImages(content.nodes, ctx)).nodes;
    } catch (e) {
      console.warn(`Board ${boardId}: giữ ảnh base64 cũ, chưa đổi ra file được (${e?.code || e?.message || e})`);
    }
  }
  return null;
}

// Ghi CÓ ĐIỀU KIỆN ngay trong lệnh cập nhật. Chốt isStaleBase chỉ đọc mốc rồi so
// — hai cú PUT cùng mốc có thể cùng đọc thấy "chưa ai lưu" trước khi cú nào
// kịp ghi, rồi cả hai cùng ghi và cú sau xoá cú trước (review PR #5, vòng 2).
// Đặt điều kiện mốc vào chính bộ lọc thì MongoDB chỉ cho đúng một cú thắng;
// cú còn lại không khớp bản ghi nào (written = null) và nhận 409 kèm bản mới.
async function writeSave(board, { changes, view, saveId, conditional }) {
  const current = board.updatedAt;
  // Mốc mới phải KHÁC mốc cũ: hai lần lưu trong cùng một mili-giây mà trùng mốc
  // thì người đang cầm mốc đó ghi đè được lần lưu thứ hai mà không ai hay.
  const updatedAt = nextUpdatedAt(current);
  const known = recentSaveIdsOf(board);
  const recentSaveIds = saveId ? [...known, saveId].slice(-MAX_RECENT_SAVE_IDS) : known;
  // Mốc ngay trước lần lưu này, đi cặp với mã của nó (R5-7 a).
  const savedAfter = current ? new Date(current) : new Date(0);
  const knownAt = Array.isArray(board.recentSaveAt) ? board.recentSaveAt : [];
  const recentSaveAt = saveId ? [...knownAt, savedAfter].slice(-MAX_RECENT_SAVE_IDS) : knownAt;
  // Đọc TRƯỚC khi ghi (realtime/board-state-cache.js): restore chen vào giữa
  // lúc ghi và lúc nhớ bản mới thì bản đó bị bỏ.
  const epoch = boardStateEpoch(board._id);
  const written = await Board.findOneAndUpdate(
    conditional ? { _id: board._id, updatedAt: current } : { _id: board._id },
    {
      ...changes, view, updatedAt,
      // Ghi mã trong CÙNG lệnh với nội dung: board có nội dung của cú này thì
      // cũng có mã của nó, không có khe nào ở giữa.
      ...(saveId ? {
        $push: {
          recentSaveIds: { $each: [saveId], $slice: -MAX_RECENT_SAVE_IDS },
          recentSaveAt: { $each: [savedAfter], $slice: -MAX_RECENT_SAVE_IDS }
        }
      } : {})
    },
    // Đọc lại danh sách mã SAU khi ghi (R6-1): gói phát đi phản ánh đúng DB, kể
    // cả mã của cú PUT không mốc nào chen vào giữa lúc đọc và lúc ghi.
    { new: true, projection: { _id: 1, recentSaveIds: 1, recentSaveAt: 1 } }
  );
  return { written, updatedAt, recentSaveIds, recentSaveAt, epoch };
}

router.put("/:id", asyncRoute(async (req, res) => {
  const found = await loadBoardWithRole(req, res, "editor", `${AUTH_FIELDS_VERSIONED} recentSaveIds recentSaveAt`);
  if (!found) return;
  const boardId = found.board._id;

  // Cú này đã được ghi rồi (R5-1, Codex vòng 5): client gửi lại đúng cú PUT
  // mà nó không nhận được phản hồi. Trả 200 với mốc hiện tại, không ghi lại,
  // không phát lại — ghi lần nữa là ghi đè mọi thứ đã lưu sau nó.
  const saveId = saveIdOf(req.body);
  if (saveId && recentSaveIdsOf(found.board).includes(saveId)) {
    return res.json({ ok: true, updatedAt: new Date(found.board.updatedAt).toISOString(), duplicate: true });
  }

  // Kiểm TRƯỚC khi ghi. Client đã kiểm khá nhiều, nhưng client là thứ ai cũng
  // thay được — còn cái ghi vào Mongo thì cả phòng phải đọc lên và vẽ lại.
  const body = withNormalizedFlow(req.body);
  const invalid = validateBoardPayload(body);
  if (invalid) return res.status(400).json({ error: "invalid_board", detail: invalid });

  const { view, clientId, baseUpdatedAt } = body;
  const content = pickBoardContent(body);
  // Loại board chỉ đổi qua PATCH /:id/kind (chủ board). Tab đang mở từ trước
  // vẫn gửi `kind` cũ trong mỗi cú lưu; nhận nó là âm thầm đổi ngược loại board.
  const gameDesign = resolveGameDesignFields({ ...body, kind: found.board.kind || DEFAULT_BOARD_KIND }, found.board);

  // Đây là chỗ DUY NHẤT ở PUT đọc nội dung board, và nó chỉ chạy khi thật sự va chạm.
  if (isStaleBase(baseUpdatedAt, found.board.updatedAt)) return sendConflict(res, req.params.id);

  const imageReply = await moveInlineImagesToStorage(content, boardId, req.user.email);
  if (imageReply) return res.status(imageReply.status).json(imageReply.body);

  const current = found.board.updatedAt;
  const conditional = !!(baseUpdatedAt && current);
  const { written, updatedAt, recentSaveIds, recentSaveAt, epoch } = await writeSave(found.board, {
    changes: { ...gameDesign, ...content }, view, saveId, conditional
  });
  if (!written && conditional) return sendConflict(res, req.params.id);

  // Phát cho người khác trong board ngay sau khi lưu thành công — không
  // gồm `view`: camera là riêng từng người, không đồng bộ qua kênh này.
  // clientId là socket.id của chính người lưu (nếu socket presence đã
  // kết nối) — .except() loại người gửi khỏi broadcast của chính họ.
  // Cùng chuẩn hoá như phòng presence trong realtime/handshake.js: lấy id từ document,
  // không từ URL — hex viết hoa/thường khác nhau vẫn phải vào đúng phòng.
  //
  // Gói là PHẦN CHÊNH so với bản đã phát lần trước khi server còn giữ đúng bản
  // ở mốc `current` (cú ghi có điều kiện), không thì cả board như trước —
  // realtime/broadcast.js: boardUpdatePayload.
  const payload = boardUpdatePayload({
    boardId,
    // Chỉ cú ghi có điều kiện mới chắc chắn nằm ngay sau bản ở mốc `current`.
    baseAt: conditional ? current : null,
    changes: { ...gameDesign, ...content },
    meta: {
      // Board cũ (chưa có field) hoặc model giả trong test: dùng danh sách đã tính.
      recentSaveIds: Array.isArray(written?.recentSaveIds) ? written.recentSaveIds : recentSaveIds,
      recentSaveFrom: recentSaveFromOf(Array.isArray(written?.recentSaveAt) ? written : { recentSaveAt }),
      updatedAt: updatedAt.toISOString()
    },
    bytes: Number(req.headers["content-length"]) || 0,
    epoch
  });
  await broadcastBoardUpdate(req, boardId, payload, clientId);
  res.json({ ok: true, updatedAt: updatedAt.toISOString() });

  // Thẻ PDF nào vừa mất khỏi nodes[] thì ghi nhận là mồ côi, để bộ dọn rác trả
  // lại dung lượng sau thời gian chờ. Chạy SAU khi đã trả lời và không await:
  // đây là sổ sách nội bộ, không bao giờ được làm chậm hay làm chết một cú lưu
  // của người dùng — hỏng thì vòng reconcile của cron sửa lại.
  syncBoardRefs(boardId, content.nodes).catch((e) => {
    console.warn(`[pdf-quota] không đồng bộ được sổ PDF của board ${boardId}: ${e.message}`);
  });
}, "Không lưu được dữ liệu board."));

// Đổi loại board (bảng thường ↔ Game Design). Chỉ chủ board; nội dung giữ
// nguyên, kể cả dữ liệu game design đã lưu.
router.patch("/:id/kind", asyncRoute(async (req, res) => {
  const kind = req.body?.kind;
  if (!isBoardKind(kind)) return res.status(400).json({ error: "invalid_kind" });
  const found = await loadBoardWithRole(req, res, "owner", AUTH_FIELDS);
  if (!found) return;
  await Board.updateOne({ _id: found.board._id }, { $set: { kind } });
  res.json({ ok: true, kind });
}, "Không đổi được loại board."));

router.delete("/:id", asyncRoute(async (req, res) => {
  const found = await loadBoardWithRole(req, res, "owner", AUTH_FIELDS);
  if (!found) return;
  await Board.findByIdAndDelete(req.params.id);
  forgetBoardState(found.board._id);
  // Xoá board là xoá mọi thẻ trong đó, nên PDF của nó cũng thành mồ côi. Vẫn
  // qua thời gian chờ như xoá thẻ lẻ, không xoá thẳng: xoá board nhầm là chuyện
  // xảy ra được, và trong thời gian chờ thì bytes vẫn còn để cứu.
  await orphanBoardFiles(found.board._id).catch((e) => {
    console.warn(`[pdf-quota] không đánh dấu được PDF của board vừa xoá: ${e.message}`);
  });
  // Snapshot cùng thời gian chờ như file; WorkspaceState xoá luôn. Lỗi ở đây
  // không làm hỏng cú xoá: cron (sweepDeletedBoards) bắt lại phần sót.
  await forgetDeletedBoard(found.board._id).catch((e) => {
    console.warn(`[deleted-boards] không dọn được snapshot/workspace của board vừa xoá: ${e.message}`);
  });
  res.json({ ok: true });
}, "Không xoá được board."));

export default router;
