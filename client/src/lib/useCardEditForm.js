import { useState } from "react";
import { cardEditFields } from "./card-edit.js";

// State của ô sửa thẻ tại chỗ (IdeaCard).
//
// Form được nạp lại từ thẻ NGAY TRONG lượt render mà `editing` chuyển sang
// true (M-4), không đợi tới useEffect: React vẽ lại tức thì trước khi commit,
// nên khung hình đầu tiên của ô sửa đã mang giá trị hiện tại của thẻ. Trước
// đây khung đầu hiện giá trị của lần sửa trước (ví dụ tên trước khi restore),
// và gõ + Enter đủ nhanh thì lưu luôn tên cũ đó.
//
// `seenEditing` bắt đầu là false để thẻ gắn kết thẳng ở chế độ sửa (thẻ vừa
// tạo) cũng đi qua cùng đường nạp, nhờ đó `desc` thiếu thành "".
// Trong lúc đang sửa, thẻ đổi ở nơi khác KHÔNG nạp lại form: chữ đang gõ giữ
// nguyên và `origin` vẫn là giá trị lúc mở ô (lib/card-edit.js).
export function useCardEditForm(node, editing) {
  const [seenEditing, setSeenEditing] = useState(false);
  const [title, setTitle] = useState(node.title);
  const [desc, setDesc] = useState(node.desc ?? "");
  const [tagId, setTagId] = useState(node.tagId ?? null);
  const [statusId, setStatusId] = useState(node.statusId ?? null);
  const [type, setType] = useState(node.type);
  const [typeFields, setTypeFields] = useState(node.typeFields ?? {});
  // Giá trị lúc mở ô sửa: khi lưu chỉ gửi trường khác với nó.
  const [origin, setOrigin] = useState(() => cardEditFields(node));

  if (editing !== seenEditing) {
    setSeenEditing(editing);
    if (editing) {
      const start = cardEditFields(node);
      setOrigin(start);
      setTitle(start.title); setDesc(start.desc); setTagId(start.tagId); setStatusId(start.statusId);
      setType(start.type); setTypeFields(start.typeFields);
    }
  }

  return { origin, title, setTitle, desc, setDesc, tagId, setTagId, statusId, setStatusId, type, setType, typeFields, setTypeFields };
}
