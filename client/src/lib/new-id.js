// Id cho mục mới trong form game-design (brief, flow, balance, các section).
// `crypto.randomUUID` chỉ có trên trang bảo mật (HTTPS hoặc localhost): mở app
// qua HTTP bằng IP LAN thì nó là undefined, gọi thẳng là ném lỗi khi thêm mục.
// Fallback phải có phần ngẫu nhiên: chỉ `Date.now()` thì hai mục thêm trong
// cùng một mili giây trùng id (CQ-22).
export function newId(prefix) {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return uuid;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
