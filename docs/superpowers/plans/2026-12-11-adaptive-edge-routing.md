# Kế hoạch triển khai định tuyến dây theo cạnh neo và số góc

> Dùng `executing-plans` khi triển khai theo từng task. Cập nhật checkbox sau khi kiểm tra mỗi task.

**Mục tiêu** là tìm tuyến dễ đọc cho cả bố cục thoáng lẫn bố cục dày, với số góc vừa đủ cho từng dây.

**Kiến trúc** giữ luồng `buildEdgeRoutes → routeSoftBatch → EdgeLayer`. Mở rộng việc xếp hạng cặp cạnh và sinh tuyến trước khi chỉnh điểm số. Dùng JavaScript ESM, Node test và Playwright.

## Ràng buộc chung

- Dùng kích thước thẻ theo đơn vị canvas. Các quyết định chọn tuyến phải xác định được từ cùng một đầu vào và độc lập với mức zoom.
- Giữ giao diện trả về của `buildEdgeRoutes` cho hiển thị SVG, animation, vòng số, hit-test, cầu vượt và xuất ảnh.
- Dùng vùng tránh vật cản và vùng nút hiện có. Giữ ngân sách cho tìm đường xuyên khe và đường dự phòng.
- Dữ liệu board cũ đọc được trực tiếp. Task này chỉ thay đổi tính tuyến tự động.

- [x] Task 1 — Đo hiện trạng và dựng ca hồi quy
  - [x] Thêm fixture ẩn danh từ bố cục ảnh vào `client/src/lib/edge-routing-fixtures.test-support.js`. Giữ tương quan vị trí, kích thước hai thẻ và các vật cản tạo hành lang. Có biến thể chặn hành lang bằng một thẻ.
  - [x] Trong `client/src/lib/edge-routing.test.js` và `edge-soft-batch.test.js`, kiểm tra cạnh bám, hướng mũi tên, tránh thân thẻ và số lần đổi hướng thực. Đo trước số góc, chiều dài, giao cắt, chiều dài chồng dây và thời gian dựng tuyến trên corpus có sẵn.
  - [x] Chạy test mới để xác nhận tái hiện được chỗ rẽ dư. Lưu số đo baseline cùng cấu hình chạy để so với các task sau.

- [x] Task 2 — Xếp hạng cặp cạnh theo khoảng hở
  - [x] Tại `client/src/lib/edge-soft-ports.js`, tính khoảng cách giữa các biên theo hai trục. Xếp cặp cạnh đối diện theo hướng tự nhiên, thêm cặp hỗn hợp khi cả hai đầu có thể đi ra ngoài theo hướng neo của mình. Giữ thứ tự cố định khi bằng điểm.
  - [x] Giữ phân bổ điểm bám và vùng nút cạnh phải hiện có. Cặp neo thay thế lấy điểm từ cùng kho điểm bám để nhiều dây cùng cạnh vẫn được tách đều.
  - [x] Thêm kiểm tra trong `edge-soft-ports.test.js` cho thẻ ngang, thẻ dọc, hai trục đều có khoảng hở, kích thước thẻ khác nhau và cạnh đông. Xác nhận cặp kỳ vọng xuất hiện trong danh sách, kể cả khi nó chưa đứng đầu.

- [x] Task 3 — Sinh tuyến ít góc và tính góc trước khi bo
  - [x] Tại `client/src/lib/edge-soft-candidates.js`, với mỗi cặp neo khả thi, thử tuyến thẳng, chữ L và tuyến 3 đoạn chạy theo một hành lang. Lấy hành lang từ khoảng giữa hai đầu và khe trống cạnh các vật cản lân cận. Loại tọa độ trùng, giới hạn số khe thử và sắp theo thứ tự ổn định.
  - [x] Dùng cùng hàm kiểm tra thân thẻ và vật cản cho từng tuyến. Loại tuyến quay ngược vào thẻ tại chân neo. Với tuyến vuông góc, bỏ điểm lặp, gộp đoạn thẳng hàng, đếm đổi hướng rồi chuyển thành SVG bo góc. Với đường cong trực tiếp, dùng giá trị tương ứng tuyến trực tiếp thay vì đếm điểm lấy mẫu.
  - [x] Tại `edge-soft-maze.js`, truyền số lần đổi hướng của tuyến tìm qua khe từ đường trục trước khi bo. Chỉ thử các cặp neo thay thế trong ngân sách tìm đường hiện có. Giữ tuyến dự phòng cho trường hợp bộ tìm đường không trả kết quả.
  - [x] Thêm test tại `edge-soft-candidates.test.js` và `edge-soft-maze.test.js` cho ca 0/1/2 góc, hành lang bị chặn, điểm lặp và tuyến đi sát màn chắn. Xác nhận tuyến 2 góc trong fixture DeepC được sinh ra.

- [x] Task 4 — Chọn tuyến và xử lý chỗ dây đông
  - [x] Trong `client/src/lib/edge-soft-batch.js`, thay đại lượng số đoạn render bằng số góc thực. Chấm theo chiều dài + phạt góc + phạt neo kém phù hợp + phạt cạnh đông + phạt cắt/chồng dây. Giữ tiêu chí hòa ổn định theo thứ tự ứng viên và ID. Dùng mức phạt hiện có làm mốc rồi hiệu chỉnh bằng corpus, ghi lại giá trị cuối và lý do.
  - [x] Kiểm tra đồng thời hai yêu cầu: hành lang thoáng chọn tuyến 2 góc của DeepC, còn cụm đông có thể chọn tuyến nhiều góc hơn khi giảm chồng/cắt đủ lớn. Giữ mức lọc ứng viên và ngưỡng tìm đường tương thích với hàm điểm mới.
  - [x] So sánh định tuyến một lượt với corpus baseline. Nếu vẫn còn ca dây ngắn chiếm hành lang gây vòng hoặc chồng đáng kể, thêm một lượt rà giới hạn cho dây có xung đột cao. Khi so tuyến cũ và mới, loại chính dây đó khỏi chỉ mục và tính cả tác động lên dây lân cận. Chỉ thay nếu chi phí cụm giảm. Đồng bộ chỉ mục tuyến và hành lang sau mỗi lần thay.
  - [x] Đo hiệu năng nhiều lần trên cùng máy, ưu tiên median và p95. Mốc kiểm tra ban đầu là median không quá 1,15 lần và p95 không quá 1,25 lần baseline trên corpus hiện có. Nếu vượt, giảm số hành lang thử hoặc phạm vi lượt rà trước khi tăng ngân sách.

- [ ] Task 5 — Kiểm chứng tích hợp và trình duyệt
  - [ ] Chạy `node --test client/src/lib/edge-routing.test.js client/src/lib/edge-routing-visibility.test.js client/src/lib/edge-soft-ports.test.js client/src/lib/edge-soft-candidates.test.js client/src/lib/edge-soft-maze.test.js client/src/lib/edge-soft-batch.test.js client/src/lib/png-export.test.js`, sau đó chạy `npm run verify` từ repo root.
  - [x] Dùng Playwright mở DeepC hoặc bản sao kiểm thử. Chụp cùng vị trí và mức zoom trước/sau. Kiểm tra dây mẫu trong Work và Play, kéo một thẻ đổi bố cục, zoom ra/vào, rồi xác nhận mũi tên, vòng số và chấm chuyển động vẫn theo đúng tuyến. Dùng bản sao cho thao tác đổi bố cục.
  - [x] Ghi vào summary kết quả ca DeepC, ca bị chặn, ca đông dây và bảng số đo trước/sau. Ghi rõ cảnh báo hoặc bước xác minh còn thiếu.

Task 5 đã chạy trên Chromium bằng board mô phỏng. Lỗi i18n và typecheck của bộ verify tái hiện trên main gốc. Chi tiết và số đo nằm trong summary.

## Kết quả

[Thiết kế](../specs/2026-12-11-adaptive-edge-routing-design.md) · [Kết quả thực thi](../summaries/2026-12-11-adaptive-edge-routing-summary.md)
