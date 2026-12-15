# Frame flow Implementation Plan
**Mục tiêu** Giữ nội dung trong frame lúc resize và báo rõ lúc vượt biên.
**Kiến trúc** React + JS thuần, phiên kéo từ snapshot gốc, dùng startDrag, store và live geometry sẵn có. [Thiết kế](../specs/2026-12-15-frame-flow-design.md)
**Điều phối** Ba luồng đầu độc lập. Task 4 chờ 1, 2, 3. Task 5 chờ 4. Agent cha rà diff và nghiệm thu từng phần.
- [x] Task 1: Bố cục tự động
  - [x] Tạo client/src/lib/frame-resize.js và test. createFrameResize(board,id,dir,sizeOf) trả về hàm (dx,dy) theo đơn vị canvas, trả board mới. Chốt tâm và kích thước đầu phiên, giữ thứ tự đọc, đo từng hàng.
  - [x] Kiểm sáu Area, 8 hướng, một thẻ, khung rỗng, khóa, chữ và hình, kéo ngược về gốc bằng node --test.
- [x] Task 2: Điều khiển trên khung
  - [x] Sửa FrameBox, frames.css, useBoardItemHandlers để chuyển hướng n/ne/e/se/s/sw/w/nw. Giữ góc se cũ và các nút ưu tiên.
  - [x] Kiểm con trỏ và vùng bắt khi chọn, khóa, khác lớp, viewer. Chạy lint.
- [x] Task 3: Phản hồi vượt biên
  - [x] Tích hợp vào move-session, useDrawingSelection và luồng kéo. Phản hồi theo tâm, tỉ lệ zoom, bỏ qua chính khung đang kéo. Style riêng cho vào và ra.
  - [x] Test vào, ra, tiếp tục kéo, dọn trạng thái và snap. Chạy node --test.
- [x] Task 4: Ghép phiên resize
  - [x] Nối useGroupInteractions với Task 1 và 2. Chỉ áp geometry thay đổi lên board mới nhất. Đồng bộ frame và thẻ khi kéo, lưu một lần khi thả, tránh history trống.
  - [x] Kiểm pointer, scale, undo, sửa đồng thời và hồi quy bằng test.
- [x] Task 5: Kiểm thử tích hợp
  - [x] Bổ sung smoke test thao tác thực trên IdeaMap cho chọn khung, thu chiều ngang, hoàn tác. Chạy smoke.
  - [x] Agent cha chạy npm run verify, Playwright 8 hướng, thẻ qua biên hai chiều, so ảnh trước/sau, kiểm màn hẹp. Ghi nhận giới hạn và kết quả.

## Tiêu chí nghiệm thu

| Thao tác | Kết quả cần quan sát |
|---|---|
| Chọn frame, rê dọc cạnh và góc | Con trỏ đúng trục, vùng kéo phủ dọc cạnh. Các nút nối, xóa, sửa tên và Xếp gọn vẫn bấm được. |
| Kéo cạnh phải của khung rộng 1510 xuống 1030 với 6 thẻ 210 px | Bốn thẻ ở hàng đầu, hai thẻ ở hàng dưới, giữ thứ tự trái qua phải. Khung tự cao lên trong khi kéo. |
| Kéo từ trái hoặc trên | Cạnh phải hoặc đáy đứng yên. Không lấy thẻ mới khi khung phủ lên giữa phiên kéo. |
| Đổi hướng ngay trong cùng lượt | Tính lại từ tọa độ ban đầu, tránh cộng dồn sai số. Quay về gốc khôi phục bố cục cũ. |
| Co khung có phần tử khóa | Giới hạn kích thước, chừa khoảng cho phần tử cố định. Không thu nhỏ chữ, hình ảnh hay PDF. |
| Kéo thẻ, nhóm thẻ, chữ, hình hoặc khung qua ranh giới | Tính theo tâm hộp bao, cản nhẹ trong 10 px màn hình. Vào có viền xanh liền, ra có viền cam đứt. Giữ Alt để kéo tự do. |
| Nhả chuột hoặc mất focus | Dọn viền, kết thúc phiên. Một lần Undo trả cả khung và phần tử về chỗ cũ. Bấm trống không tạo lịch sử. |
| Đổi quyền và lớp | Viewer và khung bị khóa hoặc khác lớp không có tay nắm. |

## Thực thi và xử lý lỗi

Mỗi agent chỉ sửa phần được giao trong worktree chung. Khi test đỏ, tái hiện bằng ca nhỏ nhất rồi chạy lại nhóm liên quan trước khi nhận bàn giao. Agent cha đối chiếu diff với bảng trên. Dùng board mẫu qua Playwright để kiểm tra vị trí thật ở từng nhịp và chụp ảnh. Chạy `npm run verify` từ root để kiểm lint, catalog, kiểu dữ liệu, unit test, build, smoke và server. Khi kiểm tra thất bại, lưu bước tái hiện và giới hạn trong tổng kết. Không đổi định dạng lưu board hay tạo migration.

## Kết quả
[Tổng kết](../summaries/2026-12-15-frame-flow-summary.md)
