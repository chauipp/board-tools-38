// Ảnh thẻ base64 (node.image = "data:image/...") → file trong kho file của board.
//
// Luật dự án: không để dữ liệu nhị phân lớn trong document board. Ảnh mới đã
// được client tải lên kho (POST /api/boards/:id/files?kind=image); file này lo
// phần còn lại: board CŨ còn ảnh base64 (script migrate-inline-images.mjs) và
// mọi cú ghi vẫn mang base64 tới (client cũ chưa tải lại trang, nhập JSON cũ,
// khôi phục snapshot cũ) — PUT và restore đổi chúng thành file trước khi ghi,
// nên base64 không quay lại DB được.
//
// fileId của ảnh tách ra là TẤT ĐỊNH: băm từ boardId + bytes. Cùng một ảnh trên
// cùng một board luôn ra cùng một file, nên chạy lại migration, client cũ gửi
// lại cùng data URL ở mỗi cú lưu, hay hai tiến trình cùng đổi một lúc đều chỉ ra
// một file và một dòng sổ — không nhân bản dung lượng, không mất ảnh.
import { createHash } from "node:crypto";
import { BOARD_FILE_MAX_BYTES, IMAGE_MIME_EXT } from "../shared/board-files.js";

const DATA_URL_RE = /^data:([^;,]*)((?:;[^;,]*)*),/i;

export function isInlineImage(value) {
  return typeof value === "string" && /^data:/i.test(value.slice(0, 5));
}

export function hasInlineImages(nodes) {
  return Array.isArray(nodes) && nodes.some((node) => isInlineImage(node?.image));
}

// null nếu không phải data URL ảnh thuộc danh sách định dạng của kho. Chuỗi
// lạ (định dạng khác, base64 hỏng) giữ nguyên ở chỗ gọi — không đoán, vì đoán
// sai là mất ảnh.
export function parseImageDataUrl(value) {
  if (!isInlineImage(value)) return null;
  const m = DATA_URL_RE.exec(value);
  if (!m) return null;
  const mime = m[1].trim().toLowerCase();
  const ext = IMAGE_MIME_EXT[mime];
  if (!ext) return null;
  const isBase64 = m[2].toLowerCase().split(";").includes("base64");
  const payload = value.slice(m[0].length);
  let buffer;
  try {
    buffer = isBase64
      ? Buffer.from(payload.replace(/\s+/g, ""), "base64")
      : Buffer.from(decodeURIComponent(payload), "utf8");
  } catch {
    return null;
  }
  if (!buffer.length) return null;
  return { mime, ext, buffer };
}

export function inlineImageFileId(boardId, buffer, ext) {
  const hex = createHash("sha256").update(String(boardId)).update("\0").update(buffer).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}.${ext}`;
}

export function imageNameFor(node) {
  const title = typeof node?.title === "string" ? node.title.trim() : "";
  return (title || "Ảnh").slice(0, 180);
}

export class InlineImageError extends Error {
  constructor(code, extra = {}) {
    super(code);
    this.code = code;
    Object.assign(this, extra);
  }
}

// Nạp lười: test của hàm thuần không phải dựng Mongo/R2.
async function defaultDeps() {
  const [{ PdfFile }, storage, quota] = await Promise.all([
    import("./models.js"),
    import("./pdf-storage.js"),
    import("./pdf-quota.js")
  ]);
  return {
    findLedger: (fileId) => PdfFile.findOne({ fileId }).select("fileId orphanedAt").lean(),
    recordUpload: quota.recordUpload,
    forgetUpload: quota.forgetUpload,
    storeBuffer: storage.storeBuffer,
    checkRoom: quota.checkRoom
  };
}

// Đổi mọi ảnh base64 trong `nodes` thành node.imageFile. Trả mảng MỚI (không
// sửa mảng vào) cùng số ảnh đã đổi. Node không có base64 giữ nguyên tham chiếu.
//
// `quota`: "user" (cú ghi của người dùng — tính như một lần upload của họ, cùng
// hai cửa hạn mức chung/riêng), "global" (migration — bytes vốn đã nằm trong DB,
// chỉ chặn khi kho chung đầy), hoặc "none".
//
// `select(dataUrl)`: chỉ đổi những ảnh nó trả true; ảnh khác giữ nguyên và không
// tính vào skipped (PUT dùng để tách ảnh mới khỏi ảnh đã nằm sẵn trong board).
export async function convertInlineImages(nodes, { boardId, email = "", quota = "user", select = null } = {}, deps) {
  if (!hasInlineImages(nodes)) return { nodes, converted: 0, skipped: 0 };
  const picked = (node) => isInlineImage(node?.image) && (!select || select(node.image));
  if (!nodes.some(picked)) return { nodes, converted: 0, skipped: 0 };
  const d = deps || await defaultDeps();

  // Lượt 1: giải mã và tính fileId, chưa ghi gì.
  const plans = new Map(); // fileId → { buffer, name, ext, mime, isNew }
  const perNode = nodes.map((node) => {
    if (!picked(node)) return null;
    const parsed = parseImageDataUrl(node.image);
    if (!parsed) return null;
    if (parsed.buffer.length > BOARD_FILE_MAX_BYTES) {
      throw new InlineImageError("file_too_large");
    }
    const fileId = inlineImageFileId(boardId, parsed.buffer, parsed.ext);
    if (!plans.has(fileId)) plans.set(fileId, { ...parsed, name: imageNameFor(node) });
    return fileId;
  });
  let skipped = 0;
  for (let i = 0; i < nodes.length; i++) if (picked(nodes[i]) && !perNode[i]) skipped += 1;
  if (!plans.size) return { nodes, converted: 0, skipped };

  for (const [fileId, plan] of plans) {
    const row = await d.findLedger(fileId);
    plan.isNew = !row;
  }

  const incoming = [...plans.values()].filter((p) => p.isNew).reduce((sum, p) => sum + p.buffer.length, 0);
  if (incoming && quota !== "none") {
    const room = await d.checkRoom(incoming, email);
    const blocked = quota === "global" ? room.reason === "storage_full" : !room.ok;
    if (blocked) throw new InlineImageError(room.reason, { room });
  }

  // Lượt 2: sổ trước, bytes sau — cùng thứ tự với route upload (xem
  // routes/board-files.js): lỗi giữa chừng chỉ để lại dòng sổ không bytes.
  for (const [fileId, plan] of plans) {
    let recorded = false;
    if (plan.isNew) {
      try {
        await d.recordUpload({ fileId, boardId: String(boardId), email, name: plan.name, size: plan.buffer.length });
        recorded = true;
      } catch (e) {
        // Tiến trình khác vừa ghi đúng dòng sổ này (cùng ảnh, cùng board).
        if (e?.code !== 11000) throw e;
      }
    }
    // Luôn ghi bytes, kể cả khi dòng sổ đã có (R29-1): dòng sổ không chứng minh
    // bytes đã vào kho — tiến trình bị ngắt giữa recordUpload và storeBuffer,
    // forgetUpload lỗi, hay dòng mồ côi vừa bị dọn bytes đều để lại dòng sổ
    // không bytes. Bỏ base64 khỏi board khi đó là mất ảnh. Ghi đè cùng bytes
    // vào cùng key (fileId băm từ bytes) là vô hại, và chỉ xảy ra khi còn
    // base64 gửi tới.
    try {
      await d.storeBuffer(fileId, plan.buffer);
    } catch (e) {
      if (recorded) await d.forgetUpload(fileId).catch(() => {});
      throw e;
    }
  }

  const out = nodes.map((node, i) => {
    const fileId = perNode[i];
    if (!fileId) return node;
    const plan = plans.get(fileId);
    const { image, ...rest } = node;
    return { ...rest, imageFile: { fileId, name: plan.name, size: plan.buffer.length } };
  });
  return { nodes: out, converted: perNode.filter(Boolean).length, skipped };
}

// Trả lời lỗi đổi ảnh theo đúng mã của route upload, để client hiện cùng thông
// báo. null nếu không phải lỗi của bước này.
export function inlineImageErrorResponse(err) {
  if (!(err instanceof InlineImageError)) return null;
  if (err.code === "file_too_large") return { status: 413, body: { error: "file_too_large" } };
  return { status: 507, body: { error: err.code } };
}

// Migration của MỘT board (scripts/migrate-inline-images.mjs gọi lần lượt).
//
// Ghi theo cùng kỷ luật với PUT /boards/:id: điều kiện `updatedAt` nằm ngay
// trong bộ lọc của lệnh ghi, và mốc mới khác mốc cũ. Có người lưu chen vào giữa
// lúc đọc và lúc ghi thì lệnh ghi không khớp gì — đọc lại bản mới rồi làm lại,
// không bao giờ ghi đè bản của họ bằng nodes[] cũ. Client đang mở board cầm mốc
// cũ nên cú lưu kế tiếp của nó nhận 409 kèm bản đã đổi và tự ghép lên (rebase).
//
// Idempotent: board không còn base64 thì không ghi gì; fileId tất định nên chạy
// lại sau một lần dở dang cũng chỉ trỏ về đúng các file đã ghi.
export async function migrateBoardInlineImages(boardId, { dryRun = false, maxAttempts = 5 } = {}, deps) {
  const d = deps || await defaultMigrationDeps();
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const board = await d.loadBoard(boardId);
    if (!board || !hasInlineImages(board.nodes)) return { status: "clean", converted: 0, skipped: 0, attempts: attempt };
    const inline = board.nodes.filter((n) => isInlineImage(n?.image));
    const convertible = inline.filter((n) => parseImageDataUrl(n.image));
    const skipped = inline.length - convertible.length;
    const bytes = convertible.reduce((sum, n) => sum + n.image.length, 0);
    if (dryRun) return { status: "dry-run", converted: convertible.length, skipped, bytes, attempts: attempt };
    if (!convertible.length) return { status: "clean", converted: 0, skipped, attempts: attempt };

    const result = await d.convert(board.nodes, { boardId: board._id, email: board.ownerEmail || "", quota: "global" });
    const written = await d.writeBoard(board, result.nodes, d.nextUpdatedAt(board.updatedAt));
    if (written) return { status: "migrated", converted: result.converted, skipped: result.skipped, bytes, attempts: attempt };
  }
  return { status: "busy", converted: 0, skipped: 0, attempts: maxAttempts };
}

async function defaultMigrationDeps() {
  const [{ Board }, { nextUpdatedAt }] = await Promise.all([import("./models.js"), import("./board-access.js")]);
  return {
    loadBoard: (id) => Board.findById(id, { nodes: 1, updatedAt: 1, ownerEmail: 1 }).lean(),
    convert: (nodes, ctx) => convertInlineImages(nodes, ctx),
    nextUpdatedAt,
    writeBoard: async (board, nodes, updatedAt) => {
      const res = await Board.updateOne(
        { _id: board._id, updatedAt: board.updatedAt ?? null },
        { $set: { nodes, updatedAt } }
      );
      return res.matchedCount === 1;
    }
  };
}
