# Bàn giao thu gọn nhánh

[Spec](../specs/2026-12-06-branch-collapse-design.md) · [Plan](../plans/2026-12-06-branch-collapse.md)

## Đã làm gì

- Cặp nút bên phải thẻ có `+` phía trên và `−` phía dưới, cách đều đường giữa thẻ. Khi nhánh đóng, số thẻ ẩn thay dấu `−` tại chỗ.
- Thu gọn REVIEW chỉ ẩn hai thẻ riêng. READY FOR DEV, thẻ dùng chung và hai dây dẫn đến thẻ dùng chung vẫn hiện.
- Người có quyền chỉ xem cũng có thể thu gọn. Người chỉnh sửa có thể bấm `+` để tạo thẻ mới ngay cả khi nhánh đang đóng. Nhánh tự mở để lộ ô sửa thẻ mới.
- Playwright đã kiểm tra tâm của cụm và vùng bấm ở 80%, 100% và 150%. Bấm `+` tạo thẻ nối tiếp, bấm `−` thu gọn và bấm số để mở lại. Kiểm thêm Tab, Enter, Space, chế độ chỉ xem, đổi board và khung nhìn 375 × 667. [Nhánh mở](C:/Users/royal/.codex/visualizations/2026/12/06/01a24b08-18ee-7fc2-ad77-5026b58b49cf/stacked-02-hover-the.png) · [Đã thu gọn](C:/Users/royal/.codex/visualizations/2026/12/06/01a24b08-18ee-7fc2-ad77-5026b58b49cf/stacked-04-da-thu-gon.png) · [Khung nhìn hẹp](C:/Users/royal/.codex/visualizations/2026/12/06/01a24b08-18ee-7fc2-ad77-5026b58b49cf/stacked-07-man-hinh-hep.png)
- `npm run verify` thoát mã 0 trên worktree. Lint, kiểm catalog, typecheck và build đạt, cùng 999 kiểm thử client, 10 kịch bản smoke và 270 kiểm thử server. [Log nghiệm thu](C:/Users/royal/.codex/visualizations/2026/12/06/01a24b08-18ee-7fc2-ad77-5026b58b49cf/branch-collapse-verify.log)

## File chính

- `client/src/lib/branch-collapse.js` tính thẻ riêng, giữ đường dùng chung và đảm bảo vòng lặp giữa các nhánh đóng vẫn còn nút mở.
- `client/src/lib/useBranchCollapse.js` giữ trạng thái theo board và mở nhánh nếu cần hiện thẻ đang chỉnh.
- `client/src/components/BranchCollapseButton.jsx` và `client/src/styles/board/connectors.css` định nghĩa dấu thu gọn, số thẻ ẩn và cách căn giữa cụm nút.
- `client/src/components/board/BoardCanvas.jsx`, `client/src/pages/IdeaMap.jsx` và `client/src/lib/useBoardSelection.js` áp dụng trạng thái hiển thị và lọc vùng chọn.
- `client/src/lib/branch-collapse.test.js` có 18 ca kiểm thử đồ thị. `client/src/__smoke__/scenarios/board.jsx` kiểm tra luồng thu gọn, mở lại và tạo thẻ nối tiếp.

## Khác với plan

- Sau khi duyệt Pen.dev, nút thu gọn được đưa xuống dưới dấu `+` và cả cặp được căn giữa theo chiều cao của thẻ.
- Bổ sung ca cạnh cập nhật từ xa biến hai nhánh đang đóng thành vòng lặp. Giữ ít nhất một nút mở có thể thao tác.
- Bổ sung giới hạn tương tác cho thân thẻ và tay cầm dây trong chế độ chỉ xem, do thân thẻ cần nhận hover để hiện nút.
- Tái dùng chỉ mục khi sửa nội dung hoặc tọa độ thẻ. Bước tính khả năng thu gọn cho chuỗi 5.000 thẻ đạt khoảng 6 ms trong phép đo ở worktree.

## Còn dở / cần lưu ý

- Thay đổi nằm trong worktree `codex/collapse-branches` dưới dạng diff chưa commit.
- Thu gọn áp dụng trên canvas. Minimap và mục lục vẫn phản ánh toàn bộ board. Nếu chọn một kết quả đang ẩn, camera có thể lia tới vị trí thẻ; người xem có thể mở nhánh để thấy thẻ.
- Trình kiểm catalog dùng bộ chuyển `npx` sang `npx.cmd` khi chạy trên Windows. Bộ chuyển nằm ngoài mã dự án.
