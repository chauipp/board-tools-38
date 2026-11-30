// File gắn vào thẻ (PDF và ảnh) đi qua cùng một kho file và cùng một endpoint
// `POST /api/boards/:id/files`; board chỉ giữ metadata `{ fileId, name, size }`.
// Client dùng bảng này để biết file nào được tải lên, server dùng để chặn và để
// đặt phần mở rộng cho fileId. Thêm định dạng mới thì thêm Ở ĐÂY.

export const BOARD_FILE_MAX_BYTES = 30 * 1024 * 1024;

export const PDF_MIME = "application/pdf";

// mime → phần mở rộng của fileId. fileId mang đuôi để kho local trả đúng
// Content-Type mà không cần sổ sách.
export const IMAGE_MIME_EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/bmp": "bmp",
  "image/tiff": "tiff",
  "image/heic": "heic",
  "image/heif": "heif",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
  "image/svg+xml": "svg"
};

export const FILE_EXT_MIME = {
  pdf: PDF_MIME,
  ...Object.fromEntries(Object.entries(IMAGE_MIME_EXT).map(([mime, ext]) => [ext, mime]))
};

// fileId do server sinh: 36 ký tự dạng uuid + đuôi đã biết. Chặn path traversal
// trước khi ghép đường dẫn, và là điều kiện để một node.imageFile hợp lệ.
export const BOARD_FILE_ID_RE = new RegExp(`^[0-9a-f-]{36}\\.(?:${Object.keys(FILE_EXT_MIME).join("|")})$`, "i");

export function isUploadableImageType(mime) {
  return Object.prototype.hasOwnProperty.call(IMAGE_MIME_EXT, String(mime || "").toLowerCase());
}

export function isImageFileId(fileId) {
  if (typeof fileId !== "string" || !BOARD_FILE_ID_RE.test(fileId)) return false;
  return !fileId.toLowerCase().endsWith(".pdf");
}

export function boardFileUrl(boardId, fileId) {
  return `/api/boards/${encodeURIComponent(boardId)}/files/${encodeURIComponent(fileId)}`;
}
