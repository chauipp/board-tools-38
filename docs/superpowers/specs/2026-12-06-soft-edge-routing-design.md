# Dây nối cong mềm trên Idea Map

[Bản Pen.dev](#zJzg3) · [Ca REVIEW](#v5O4il) · [Sơ đồ dày](#LZD92)

File thiết kế trên máy là `G:/board-tools-38/design/branch-collapse.pen`. Ba ID Pen.dev ở trên dùng để định vị trên canvas; thư mục minh họa không phải đầu vào khi chạy app.

## Kết quả trên canvas

- Giữ bố cục, kích thước thẻ, màu, nhãn, chiều mũi tên và dữ liệu quan hệ. Dây đơn thuận hướng thẳng hoặc cong nhẹ. Dây nhiều đầu tách theo thứ tự các thẻ đối diện ngay ở mép, cả khi nhiều dây cùng đi vào.
- Dây dài ưu tiên hành lang thoáng. Ca REVIEW giữ cả ba dây ra, và dây READY FOR DEV → thẻ dùng chung vòng phía phải, tách khỏi nhánh gần. Ưu tiên tránh thân thẻ, sau đó giảm dây chồng hoặc cắt nhau, rồi mới cân nhắc độ dài.
- Đường vòng dùng chuyển tiếp cong mềm, ít đổi hướng. Nếu hai dây vẫn cắt nhau trên đoạn thẳng đủ chỗ, dùng một nhịp cầu nhỏ, không chấm nối. Khi hai thẻ quá sát hoặc không còn đường hợp lệ trong ngân sách, giữ dây có thể thao tác và ưu tiên trạng thái ổn định.
- Thu gọn vẫn chỉ ẩn thẻ riêng. Thẻ và dây dùng chung còn nguyên; thẻ ẩn không làm vật cản hay chiếm điểm nối. Dây còn thấy dịch lối khi cần, có thể ưu tiên chừa cụm `+` / `−` / số.
- Khung nhóm là nền, nên dây có thể đi qua khoảng trống bên trong; hình học vật cản dựa trên các thẻ thực. Các nhóm dùng trực tiếp làm đầu dây vẫn giữ quy tắc thành viên của router hiện tại. Thẻ bầu dục bám đúng viền nhìn thấy.

## Phạm vi và tương thích

- Chỉ sửa client. Không đổi API, schema, dữ liệu lưu, cơ chế xếp cây hay cơ chế kéo thả thẻ.
- SVG, vùng bấm, tay kéo đầu dây, nhãn, quét chọn và PNG dùng cùng hình học đường đi. PNG vẫn xuất toàn bộ board; canvas chỉ định tuyến phần đang hiện.
- Giữ màu/nét đứt đã đặt, chế độ chỉ xem và skin vẽ tay. Pan/zoom không chọn lại đường. Không thêm dependency sản phẩm hoặc công tắc cấu hình.
- Cảnh đông dùng tìm kiếm hữu hạn và đường dự phòng xác định. Không cam kết loại mọi giao cắt với vị trí thẻ tùy ý.

## Nghiệm thu

Ca REVIEW và sơ đồ dày phải so trực tiếp với Pen.dev. Kiểm thêm dây ngang/dọc/lệch, tỏa/nhập, ngược chiều, bị chắn, hai chiều, vòng lặp, thẻ bầu dục, nhánh đóng, khung nhóm, kéo/resize và trao đổi dữ liệu từ xa. Tại 80%, 100%, 150% và viewport 375 × 667 kiểm vùng bấm, vẽ, tay kéo, xem/thu gọn và console/network trên Chromium. Chạy `npm run verify` và đo hiệu năng cùng máy theo plan.

## Plan thực thi

[Kế hoạch dây nối cong mềm](../plans/2026-12-06-soft-edge-routing.md) · [Kết quả nghiệm thu](../summaries/2026-12-06-soft-edge-routing-summary.md)
