// Ảnh của thẻ có hai dạng trong giai đoạn chuyển:
//   - node.imageFile = { fileId, name, size }: ảnh nằm trong kho file của board
//     (cùng kho với PDF), board chỉ giữ metadata. Mọi ảnh mới đều ở dạng này.
//   - node.image = "data:image/...": ảnh base64 cũ nhúng trong board. Server đổi
//     dạng này ra file (migration + lúc lưu), nhưng client vẫn phải vẽ được nó
//     cho tới khi board được đổi xong.
import { boardFileUrl } from "../../../shared/board-files.js";

export function hasNodeImage(node) {
  return !!(node?.imageFile?.fileId || node?.image);
}

export function nodeImageSrc(node, boardId) {
  if (node?.imageFile?.fileId) return boardFileUrl(boardId, node.imageFile.fileId);
  return typeof node?.image === "string" && node.image ? node.image : null;
}

// Gắn ảnh vừa tải lên. Bỏ `image` cũ: để lại thì thẻ mang cả hai dạng, và
// base64 cũ lại theo cú lưu về server.
export function withUploadedImage(node, uploaded) {
  const { image, ...rest } = node;
  return { ...rest, imageFile: { fileId: uploaded.fileId, name: uploaded.name, size: uploaded.size } };
}

export function withoutNodeImage(node) {
  const { image, imageFile, ...rest } = node;
  return rest;
}
