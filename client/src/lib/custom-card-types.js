import { customCardTypeId, withNodeType } from "../../../shared/card-types.js";

// Hàm thuần cho loại thẻ tự tạo của board (board.cardTypes, xem
// shared/card-types.js). Trả về board mới; board cũ thiếu field thì coi như
// danh sách rỗng và bộ đếm bắt đầu từ 1.

export function addCustomCardType(board, { name, icon, color }) {
  const id = board.nextCardTypeId || 1;
  return { ...board, cardTypes: [...(board.cardTypes ?? []), { id, name, icon, color }], nextCardTypeId: id + 1 };
}

export function updateCustomCardType(board, id, { name, icon, color }) {
  return { ...board, cardTypes: (board.cardTypes ?? []).map((item) => (item.id === id ? { ...item, name, icon, color } : item)) };
}

// Xoá loại và bỏ loại khỏi mọi thẻ đang mang nó (thẻ về "chưa có loại"). Gỡ hẳn
// field vì server không nhận type: null; typeFields của thẻ giữ nguyên.
export function removeCustomCardType(board, id) {
  const type = customCardTypeId(id);
  return {
    ...board,
    cardTypes: (board.cardTypes ?? []).filter((item) => item.id !== id),
    nodes: board.nodes.map((node) => (node.type === type ? withNodeType(node, undefined) : node))
  };
}
