[Thiết kế](../specs/2026-12-15-frame-flow-design.md) · [Kế hoạch](../plans/2026-12-15-frame-flow.md)
# Hoàn thiện tương tác khung
## Đã làm gì
- Khi chọn khung, có thể kéo dọc bốn cạnh và từ bốn góc. Nút nối, xóa và Xếp gọn vẫn nhận thao tác.
- Sáu Area từ một hàng thành hai hàng 4 + 2 ngay khi thu từ 1510 còn 1030 px. Khung tăng từ 210 lên 300 px và giữ nguyên cỡ thẻ.
- Kéo qua viền có lực cản 10 px và báo chiều bằng nét xanh liền hoặc cam đứt. Giữ Alt để bỏ lực cản.
- Một lượt kéo lưu một lần. Ctrl+Z phục hồi khung và nội dung cùng lúc. Nét vẽ và chữ được dịch theo tỉ lệ vị trí và giữ kích cỡ.
- Bảng chỉnh sửa ở mép phải giữ trạng thái thu gọn khi đổi vùng chọn và khi tải lại trang.
- Khung thuộc cây khóa vẫn resize được. Cây tính lại vị trí theo kích thước mới, giữ quan hệ nhánh, và các thẻ đi theo khung được xếp lại.
## File chính
- `client/src/components/FrameBox.jsx` và `client/src/styles/board/frames.css` tạo vùng bắt chuột cho từng hướng.
- `client/src/lib/frame-resize.js` chốt thành viên theo tâm, tính giới hạn và xếp hàng.
- `client/src/lib/resize-drag.js` ghép chỉnh sửa khi kéo, phát vị trí khung và thẻ, rồi lưu.
- `client/src/lib/frame-boundary.js` và `client/src/styles/board/frame-boundary.css` áp lực cản và báo hướng vượt biên.
- `client/src/__smoke__/scenarios/pointer-input.jsx` kiểm tra xuống hàng trước lúc nhả, số lần lưu và hoàn tác.
## Khác với plan
Phần bổ sung sau nghiệm thu gồm bảng chỉnh sửa thu gọn và hỗ trợ resize khung thuộc cây đã khóa. Trên Windows, bước kiểm tra i18n chạy qua npx-cli.js cục bộ với catalog dùng LF.
## Còn dở / cần lưu ý
- Playwright chạy frontend thật với API và socket mô phỏng. Đã kiểm tra kéo và undo tám hướng, zoom, viewer, khung khóa, khác lớp, kéo thẻ, chữ và nét vào ra. Chưa kiểm tra hai máy đồng thời trên server thật.
- Bộ lọc đã được kiểm lại với một loại cũ chưa đăng ký và với Mechanic, hiện là loại thẻ hợp lệ.
- Thẻ khóa có thể khiến khung cao hơn do dành trọn dải chứa thẻ khóa. Khung chồng nhau có quan hệ thành viên độc lập.
- Playwright trên 7155 đã kiểm tra nút thu gọn ở viewport 375 px và thử khung con có sáu thẻ, kéo ba hướng, Ctrl+Z và tải lại sau khi lưu bằng dữ liệu mẫu.
