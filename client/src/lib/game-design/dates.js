// "Hôm nay" dạng YYYY-MM-DD theo giờ ĐỊA PHƯƠNG — cùng hệ với deadline nhập từ
// <input type="date">. toISOString() là ngày UTC: ở Việt Nam (UTC+7) một deadline
// hôm qua chưa "quá hạn" cho tới 7 giờ sáng.
export function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
