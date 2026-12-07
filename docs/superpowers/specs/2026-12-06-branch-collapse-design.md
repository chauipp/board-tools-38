# Thiết kế thu gọn nhánh trên canvas

Mốc thiết kế là khung `Vòng tròn rỗng trên đường nối` trong `design/branch-collapse.pen`. Kịch bản chuẩn dùng cạnh có hướng: Gốc → REVIEW, Gốc → Blocked, REVIEW → Ready/Mid/Approved, Ready → Shared, Blocked → Shared. Thu REVIEW chỉ ẩn Mid và Approved. Ready, Shared và cả hai cạnh vào Shared vẫn hiện. Nút báo 2.

Mọi quyết định hiển thị tính từ dữ liệu board đầy đủ. Đường có hướng được đọc từ from tới to. Khung nhóm và các cạnh nối nhóm luôn được giữ, nên đầu thẻ của cạnh nối nhóm cũng được coi là điểm dùng chung. Thẻ, dây, vị trí và bố cục đã lưu giữ nguyên. Thu gọn là trạng thái cục bộ của lượt xem board, áp dụng cho cả viewer; đổi board hoặc tải lại sẽ mở lại. Không thêm API, trường MongoDB hay thư viện.

Vòng tròn rỗng hiện khi hover thẻ cha, hover chính nút, chọn thẻ hoặc focus nút. Vòng tròn có số luôn hiện khi đang đóng. Không dùng dấu trừ hoặc chữ thường trực. Giữ bốn dấu cộng tại vị trí cũ. Dùng nhãn truy cập cho mở/đóng, Enter/Space và focus hiển thị. Chỉ dựng nút nếu có thẻ thực sự ẩn hoặc nút đang ở trạng thái đóng. Không tự dồn vị trí thẻ. Thẻ và dây ẩn không còn là mục tiêu thao tác trên canvas.

## Plan thực thi

[Xem kế hoạch](../plans/2026-12-06-branch-collapse.md) · [Xem bàn giao](../summaries/2026-12-06-branch-collapse-summary.md)
