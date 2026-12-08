import { cleanTypeFields } from "../../../shared/card-types.js";

// Ô sửa thẻ tại chỗ (IdeaCard) chỉ được gửi những trường người dùng THẬT SỰ
// đổi so với lúc mở ô (R3-3, Codex vòng 3). Trước đây nó gửi lại đủ cả bốn
// trường: chỉ đổi tên thôi cũng ghi `statusId`/`tagId` cũ — lấy lúc mở ô — đè
// lên giá trị người khác vừa đổi trong lúc mình đang gõ, kể cả khi không có
// 409 nào. Hàm thuần để test được bằng node:test.

// `origin`: giá trị các trường lúc mở ô sửa. `draft`: giá trị trong form lúc
// bấm lưu. `fallbackTitle`: tên dùng khi ô tên bị xoá trắng (đã dịch).
export function editedCardFields(origin, draft, fallbackTitle) {
  const out = {};
  const title = draft.title.trim() || fallbackTitle;
  if (title !== origin.title) out.title = title;
  const desc = draft.desc.trim();
  // So với bản đã cắt khoảng trắng: mở ô rồi lưu ngay thì không tính là đổi.
  if (desc !== (origin.desc ?? "").trim()) out.desc = desc;
  for (const key of ["tagId", "statusId"]) {
    const value = draft[key] ?? null;
    if (value !== (origin[key] ?? null)) out[key] = value;
  }
  // Loại thẻ và trường riêng chỉ có ở ô sửa của board Game Design: thiếu trong
  // draft là "không đụng tới". Bỏ loại thì gửi `type: undefined` (JSON bỏ hẳn
  // field), vì server không nhận `type: null`.
  if ("type" in draft && (draft.type || undefined) !== (origin.type || undefined)) out.type = draft.type || undefined;
  if ("typeFields" in draft) {
    const next = cleanTypeFields(draft.typeFields);
    if (JSON.stringify(next) !== JSON.stringify(cleanTypeFields(origin.typeFields))) out.typeFields = next;
  }
  return out;
}

// Giá trị các trường của ô sửa lấy từ một thẻ — dùng làm `origin` lẫn giá trị
// khởi đầu của form, để hai thứ không bao giờ lệch nhau.
export function cardEditFields(node) {
  return {
    title: node.title, desc: node.desc ?? "", tagId: node.tagId ?? null, statusId: node.statusId ?? null,
    type: node.type, typeFields: node.typeFields ?? {}
  };
}
