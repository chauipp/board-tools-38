import { Router } from "express";
import { Board, BoardSnapshot } from "../models.js";
import { asyncRoute } from "../http.js";
import { AUTH_FIELDS, AUTH_FIELDS_VERSIONED, loadBoardWithRole, nextUpdatedAt } from "../board-access.js";
import { normalizeGameDesignFlow, resolveGameDesignFields, validateBoardPayload } from "../board-payload.js";
import { BOARD_COUNTER_FIELDS, boardPayload, pickBoardContent, recentSaveFromOf, recentSaveIdsOf, safeNextStatusId } from "../board-fields.js";
import { broadcastBoardUpdate } from "../realtime/broadcast.js";
import { forgetBoardState } from "../realtime/board-state-cache.js";
import { syncBoardRefs } from "../pdf-quota.js";
import { convertInlineImages, hasInlineImages, inlineImageErrorResponse } from "../inline-images.js";
import { BOARD_SNAPSHOT_LIMITS } from "../../shared/board-snapshots.js";

const router = Router();
const MAX_SNAPSHOTS_PER_BOARD = BOARD_SNAPSHOT_LIMITS.perBoard;

// Bản chụp NỘI DUNG: bỏ mốc và danh sách mã lưu (R5-6) — mã lưu là sổ sách của
// riêng các lần PUT (R5-1), khôi phục một bản chụp không được mang nó theo.
function snapshotPayload(obj) {
  const { updatedAt, recentSaveIds, recentSaveFrom, ...payload } = boardPayload(obj);
  return payload;
}

function snapshotSummary(snapshot) {
  return {
    id: String(snapshot._id),
    label: snapshot.label || "",
    createdBy: snapshot.createdBy,
    createdAt: snapshot.createdAt
  };
}

router.get("/:id/snapshots", asyncRoute(async (req, res) => {
  const found = await loadBoardWithRole(req, res, "viewer", AUTH_FIELDS);
  if (!found) return;
  const snapshots = await BoardSnapshot.find({ boardId: found.board._id })
    .sort({ createdAt: -1 })
    .limit(MAX_SNAPSHOTS_PER_BOARD)
    .lean();
  res.json({ snapshots: snapshots.map(snapshotSummary) });
}, "Không đọc được snapshot."));

router.post("/:id/snapshots", asyncRoute(async (req, res) => {
  const found = await loadBoardWithRole(req, res, "editor", AUTH_FIELDS);
  if (!found) return;
  const label = typeof req.body?.label === "string" ? req.body.label.trim().slice(0, BOARD_SNAPSHOT_LIMITS.label) : "";
  const current = await Board.findById(found.board._id);
  if (!current) return res.status(404).json({ error: "not_found" });
  const snapshot = await BoardSnapshot.create({
    boardId: current._id,
    label,
    createdBy: req.user.email,
    board: snapshotPayload(current.toObject())
  });
  const overflow = await BoardSnapshot.find({ boardId: current._id })
    .sort({ createdAt: -1 })
    .skip(MAX_SNAPSHOTS_PER_BOARD)
    .select("_id")
    .lean();
  if (overflow.length) await BoardSnapshot.deleteMany({ _id: { $in: overflow.map((item) => item._id) } });
  res.status(201).json({ snapshot: snapshotSummary(snapshot) });
}, "Không tạo được snapshot."));

// Tách bộ đếm id (ghi bằng $max) khỏi phần nội dung (ghi thẳng).
function splitCounters(board) {
  const content = { ...board };
  const counters = {};
  for (const field of BOARD_COUNTER_FIELDS) {
    delete content[field];
    if (Number.isFinite(board[field])) counters[field] = board[field];
  }
  return { content, counters };
}

function countersOf(doc) {
  const out = {};
  for (const field of BOARD_COUNTER_FIELDS) if (Number.isFinite(doc?.[field])) out[field] = doc[field];
  return out;
}

router.post("/:id/snapshots/:snapshotId/restore", asyncRoute(async (req, res) => {
  const found = await loadBoardWithRole(req, res, "editor", AUTH_FIELDS_VERSIONED);
  if (!found) return;
  const snapshot = await BoardSnapshot.findOne({ _id: req.params.snapshotId, boardId: found.board._id }).lean();
  if (!snapshot) return res.status(404).json({ error: "snapshot_not_found" });

  const source = snapshot.board;
  const normalized = Object.prototype.hasOwnProperty.call(source, "gameDesignFlow")
    ? { ...source, gameDesignFlow: normalizeGameDesignFlow(source.gameDesignFlow) }
    : source;
  const invalid = validateBoardPayload(normalized);
  if (invalid) return res.status(409).json({ error: "invalid_snapshot", detail: invalid });
  const gameDesign = resolveGameDesignFields(normalized, found.board);
  const picked = pickBoardContent(normalized);
  // Snapshot chụp trước khi ảnh chuyển sang kho file còn mang ảnh base64; đổi
  // ra file trước khi ghi vào board (xem inline-images.js). Bản snapshot giữ
  // nguyên: nó vẫn khôi phục được lần nữa, và fileId tất định nên lần sau trỏ về
  // đúng file này. Bytes vốn đã nằm trong DB nên chỉ chặn khi kho chung đầy.
  if (hasInlineImages(picked.nodes)) {
    let result;
    try {
      result = await convertInlineImages(picked.nodes, { boardId: found.board._id, email: req.user.email, quota: "global" });
    } catch (e) {
      const reply = inlineImageErrorResponse(e);
      if (!reply) throw e;
      return res.status(reply.status).json(reply.body);
    }
    picked.nodes = result.nodes;
  }
  const updatedAt = nextUpdatedAt(found.board.updatedAt);
  const restored = {
    ...gameDesign,
    ...picked,
    // Snapshot chụp trước bản sửa B1 còn mang bộ đếm trùng id (9 trạng thái,
    // nextStatusId = 9). Chuẩn hoá TRƯỚC khi ghi: bản lưu, gói broadcast và
    // phản hồi đều phải mang bộ đếm dùng được (review PR #5, vòng 2).
    nextStatusId: safeNextStatusId(normalized),
    updatedAt
  };
  // Bộ đếm id không bao giờ lùi (R5-7b, Claude vòng 5): snapshot cũ mang bộ đếm
  // cũ, mà id từ đó tới nay đã được cấp — kể cả cho thứ đã xoá. Hạ bộ đếm là lần
  // tạo sau cấp lại một id mà máy khác (hay lịch sử hoàn tác) còn đang cầm.
  // Lấy số lớn hơn NGAY TRONG lệnh ghi ($max, R12-3 review #12): so với bản đọc
  // ở đầu route thì một cú PUT lọt vào giữa lúc đọc và lúc ghi (nâng bộ đếm lên
  // 17) vẫn bị ghi đè bằng số cũ (16).
  const { content, counters } = splitCounters(restored);
  // Restore chỉ thay NỘI DUNG: danh sách mã lưu trong DB giữ nguyên. Nhưng gói
  // phát đi phải mang nó (R6-1, Codex vòng 6): máy nào vừa mất phản hồi của một
  // cú PUT đã ghi cần thấy mã của mình ở đây, nếu không nó tưởng cú đó chưa vào
  // và gửi lại nội dung TRƯỚC restore. Đọc lại SAU khi ghi, để cả cú PUT lọt vào
  // ngay trước lệnh ghi này cũng có mặt — và bộ đếm là bộ đếm thật trong DB.
  const after = await Board.findByIdAndUpdate(found.board._id, { ...content, $max: counters }, {
    new: true,
    projection: { recentSaveIds: 1, recentSaveAt: 1, ...Object.fromEntries(BOARD_COUNTER_FIELDS.map((f) => [f, 1])) }
  });
  // Board bị xoá giữa lúc đọc và lúc ghi: không có gì để phát hay đồng bộ ref.
  if (!after) return res.status(404).json({ error: "not_found" });
  const payload = {
    ...content,
    ...counters,
    ...countersOf(after),
    recentSaveIds: recentSaveIdsOf(after),
    recentSaveFrom: recentSaveFromOf(after),
    updatedAt: updatedAt.toISOString()
  };
  // Board bị thay hẳn, ngoài đường PUT: bản server nhớ để tính phần chênh không
  // còn đúng. Phát cả board (như trước); cú PUT kế tiếp cũng phát cả board.
  forgetBoardState(found.board._id);
  await broadcastBoardUpdate(req, found.board._id, payload);
  res.json({ ok: true, board: payload });
  syncBoardRefs(found.board._id, picked.nodes).catch(() => {});
}, "Không khôi phục được snapshot."));

export default router;
