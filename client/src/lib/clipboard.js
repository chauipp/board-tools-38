// Chép chữ vào clipboard, trả true chỉ khi thật sự chép được. Trang không chạy
// HTTPS không có navigator.clipboard (`?.` thì im lặng bỏ qua), và người dùng có
// thể từ chối quyền — cả hai trường hợp trước đây vẫn báo "Đã sao chép".
export async function copyText(text, nav = globalThis.navigator) {
  if (!nav?.clipboard?.writeText) return false;
  try {
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
