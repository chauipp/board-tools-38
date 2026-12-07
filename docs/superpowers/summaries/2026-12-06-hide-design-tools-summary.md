# Kết quả gỡ giao diện Game Design

[Đặc tả](../specs/2026-12-06-hide-design-tools-design.md) · [Plan](../plans/2026-12-06-hide-design-tools.md)

## Đã làm gì

- Gỡ hàng Thiết kế, nút GD, form thiết kế và các mẫu chuyên biệt khỏi luồng dùng board.
- Board mới dùng canvas tư duy. Board Game Design cũ mở bằng luồng canvas chung với thẻ, dây, Xếp cây, mục lục và Snapshots.
- Sửa tên/mô tả và tải lại fixture legacy giữ loại thẻ, dữ liệu thiết kế, Brief, Flow, Balance và quan hệ dây.
- Kiểm tra trên Chromium bằng Playwright với owner, editor và viewer, gồm khung xem 720 px. Đã thử tạo board, thêm thẻ, nối hai nhánh vào cùng đích, sửa nét dây, mở mục lục và Snapshots.

- Kiểm thử đạt 981 bài client, 10 kịch bản smoke và 270 bài server.

## File chính

- `IdeaMap.jsx`, `BoardTopBar.jsx`, `EditDock.jsx`, `ToolRail.jsx`, `BoardList.jsx` gỡ điểm vào chuyên biệt và đấu nối lại các luồng chung.
- `IdeaCard.jsx`, `BoardCanvas.jsx`, `useEdgeLayerHandlers.js` đưa thẻ và dây legacy qua giao diện chung, giới hạn thao tác theo quyền.
- `useWorkspaceInspectors.js` đọc workspace cũ và chỉ hiển thị Tree hoặc Snapshots.
- `useBoardImportExport.js` dùng chung xuất JSON và xuất Markdown mục lục.
- `workspace.jsx`, `tree-panel.jsx`, `dialogs.jsx` và `smoke-run.mjs` giữ kiểm tra luồng chung và thêm kiểm tra lưu/tải lại dữ liệu legacy.

## Khác với plan

- Giữ nút Xuất MD cho mục lục với cùng nội dung trên cả hai loại board. Đã gỡ bản xuất Game Design chuyên biệt.
- Cập nhật thêm các bài smoke vẫn yêu cầu nút và CSS Game Design cũ. Giới hạn mock lưu/tải lại mới cho workspace để giữ cách các scenario khác mô phỏng server.
- `npm run verify` dùng bộ gọi Lingui tương thích Windows ngoài repo do `spawnSync npx` báo ENOENT trên máy này.

## Còn dở / cần lưu ý

- Kiểm tra trình duyệt dùng board fixture. Dữ liệu thật của deepC chưa được dùng để chạy các thao tác ghi.
