# Gỡ giao diện Game Design để dùng canvas tự do

## Hành vi đã chốt

- Gỡ nút GD, tự mở Chi tiết thiết kế khi bấm thẻ và toàn bộ hàng Thiết kế gồm Game Brief, Game Flow, Balance, Handoff, Decisions, Insights, Impact, Playtests, Reports.
- Gỡ menu template thẻ, template tạo board, nhãn và chỉ báo chuyên biệt trên thẻ, trình sửa quan hệ Game Design và lối xuất Markdown chuyên biệt. Board mới dùng luồng Tư duy hiện có.
- Board Game Design cũ tiếp tục mở và chỉnh như canvas thường. Giữ nguyên loại board cũ và dữ liệu đã lưu, gồm nội dung thiết kế, loại thẻ, quan hệ dây, brief, flow và balance. Giữ tương thích với JSON, snapshot và đồng bộ.
- Giữ công cụ chung gồm thẻ tên/mô tả, dây nối và thao tác dây chung, tìm kiếm, nhóm, trạng thái, cây, minimap, mục lục, bình luận, PNG, JSON và Snapshots.
- Nhánh này chỉ gỡ đường vào UI chuyên biệt. Giữ xử lý dữ liệu, server và mã panel độc lập để có thể chọn dùng lại sau. Không thêm tùy chọn bật lại vào giao diện.
- Workspace cũ lưu panel GD vẫn đọc được. Panel đó không được render hoặc chiếm chỗ khi mở board. Tree và Snapshots vẫn mở được.

## Tiêu chí nghiệm thu

- Board kiểu cũ và board Tư duy đều dùng được cho chuỗi Game → Chapter → Map → Puzzle.
- A → C và B → C cùng tồn tại. Chọn dây vẫn thao tác được qua menu chung.
- Chỉnh tên/mô tả của thẻ legacy, lưu rồi tải lại không làm mất metadata legacy. So bằng fixture, không sửa thử trên board thật của người dùng.
- Owner/editor còn sửa được theo quyền hiện có. Viewer vẫn chỉ đọc. Kiểm tra trên trình duyệt thật.

## Plan thực thi

[Plan theo từng task](../plans/2026-12-06-hide-design-tools.md) · [Kết quả](../summaries/2026-12-06-hide-design-tools-summary.md)
