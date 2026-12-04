// Phân loại sự kiện chuột/phím dùng chung cho các handler của bảng (CQ-39).

// Đích là chỗ gõ chữ: phím tắt, Space-để-lia, chặn bôi đen và chặn menu chuột
// phải đều phải nhường. Trước có 5 bản viết tay, lệch nhau (bản có `select`,
// bản không), nên Space trong một ô chọn vẫn bị nuốt để lia bảng ở chỗ này mà
// không ở chỗ kia.
export function isEditableTarget(el) {
  if (!el) return false;
  const tag = (el.tagName || "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable === true;
}

// Cú ấn này là để lia bảng: chuột phải, hoặc chuột trái khi đang giữ Space.
// Các handler xét nó TRƯỚC mọi việc khác, để lúc nào cũng lia được.
export function isPanGesture(e, spaceHeld) {
  return e.button === 2 || (e.button === 0 && spaceHeld);
}
