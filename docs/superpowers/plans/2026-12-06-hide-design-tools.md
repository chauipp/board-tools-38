# Plan triển khai gỡ giao diện Game Design

> Model chính điều phối theo subagent-driven-development, hoặc executing-plans khi chạy tuần tự. Mỗi worker nhận duy nhất thẻ giao việc, ràng buộc chung và đường dẫn checkout.

**Mục tiêu** · Mở deepC như canvas tự do, gỡ các bề mặt Game Design hiện có và bảo toàn dữ liệu board cũ.

**Kiến trúc** · Ngắt đường vào tại lớp React, rồi dọn props và trạng thái hiển thị ở điểm tập trung. Lớp lưu trữ, workspace schema và engine sơ đồ tiếp tục nhận dữ liệu cũ.

**Stack** · React, Vite, Lingui, JavaScript, smoke harness và Playwright.

[Spec](../specs/2026-12-06-hide-design-tools-design.md)

## Ràng buộc chung

- Căn cứ checkout tại HEAD a0b5c936; nếu checkout tiến lên, model chính rà thay đổi trước khi giao lại. Chỉ áp dụng vào worktree đã giao.
- Mọi worker chỉ sửa file trong task. Dùng apply_patch. Không đổi server, shared schema, merge/rebase/normalize hoặc dữ liệu thật. Giữ test cũ; không xóa assertion chỉ để xanh.
- Worker gửi tên file, mô tả diff, lệnh và kết quả. Hễ phát hiện phụ thuộc ngoài task thì báo model chính kèm file/dòng. Model chính xử lý điểm giao nhau, review diff và tick ô ngay khi đạt.
- Chạy song song được 1, 2, 4, 6, 7, 8, 9 trên file tách biệt. Task 3 chờ 2, Task 5 chờ 4. Task 10 chờ toàn bộ 1–9; Task 11 chờ 10; Task 12 chờ 11. Không giao hai task cùng file cho hai worker đồng thời.
- Git theo AGENTS.md. Worker không commit hoặc push trừ khi được giao rõ; model chính kiểm tra danh tính và staged diff trước mọi commit/push.
- Dùng rtk cho shell. Nếu môi trường báo thiếu rtk, ghi nhận và dùng lệnh trực tiếp để debug/xác minh. Không in nội dung .env.
- i18n: dùng quy trình repo nếu i18n:check phát hiện catalog lệch. Model chính thực hiện một lần sau khi tích hợp; giữ chuỗi còn dùng trong các panel độc lập.

## Trạng thái trước khi giao việc

Diff IdeaCard.jsx đã có khi bắt đầu. Model chính và subagent giữ diff, rà lại theo Task 2 trước khi hoàn tất Task 3.

## Task triển khai

- [x] Task 1: Bỏ hàng Thiết kế

  **File được sửa** · `client/src/components/board/BoardTopBar.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Xóa trọn island-row gd-tools-row và game-design-toolbar (kể cả nút Thiết kế và chín công cụ). Dọn import chỉ phục vụ phần vừa bỏ. Giữ nguyên chữ ký props ở lượt này nếu việc bỏ prop sẽ đụng IdeaMap. Giữ menu JSON, Snapshots, tìm kiếm và mục lục.
  - [x] Kiểm tra đầu ra. Tìm game-design-toolbar và gd-tools-row trong file, phải không còn. Rà menu chung vẫn render.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 2: Bỏ nút GD và thao tác tự mở form

  **File được sửa** · `client/src/components/IdeaCard.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Đổi onClick thẻ về h.click(node.id); bỏ button .gd-card-btn và prop onDesign nếu không còn được dùng. Giữ các kiểm tra quyền và event của bút sửa, bình luận, chọn/kéo thẻ.
  - [x] Kiểm tra đầu ra. Không còn onDesign hoặc gd-card-btn trong file. Bấm thẻ vẫn đi qua h.click.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 3: Bỏ metadata Game Design trên mặt thẻ

  **File được sửa** · `client/src/components/IdeaCard.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Chạy sau Task 2. Bỏ gd-card-type, preview thiết kế, blocker/cycle, delivery, analytics, A/B, Live Ops, post-launch, follow-up, balance và tiêu chí nghiệm thu chuyên biệt. Bỏ tính toán/import tương ứng; giữ title, desc, màu, trạng thái chung, tag, ảnh, bình luận và bố cục chung.
  - [x] Kiểm tra đầu ra. Rà không còn render metadata GD. Fixture thẻ có type/design vẫn render tên, mô tả và trạng thái chung.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 4: Bỏ form chuyên biệt khỏi dock

  **File được sửa** · `client/src/components/board/EditDock.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Bỏ lazy imports và nhánh render Brief, Flow, Balance, Handoff, Decisions, Insights, Impact, Playtests, Reports và GameDesignPanel. Bỏ gdPanel khỏi điều kiện dock. Giữ BoardSnapshotsPanel, Suspense/loading, bulkBar và điều kiện !treeUI. Chưa đụng edgeInspector ở task này.
  - [x] Kiểm tra đầu ra. Rà dock còn Snapshots, edgeInspector và bulk bar, không còn mount 10 panel chuyên biệt.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 5: Bỏ inspector quan hệ Game Design

  **File được sửa** · `client/src/components/board/EditDock.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Chạy sau Task 4. Bỏ edgeInspector, block render bên trong và các import/biến cục bộ phục vụ block. Không thay đổi EdgeLayer, handler toggle/update/delete hoặc menu dây chung. Dọn props của dock trong đợt tích hợp chung.
  - [x] Kiểm tra đầu ra. Chọn một dây legacy không mở dock rỗng. Snapshots và bulk bar còn trên đường render.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 6: Bỏ menu thêm thẻ mẫu

  **File được sửa** · `client/src/components/ToolRail.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Bỏ menu gameDesign, state/ref/effect riêng của menu và props gameDesign/onGameTemplate nếu không còn dùng. Giữ tạo thẻ thường, các công cụ canvas, Nối ý tưởng và shortcut.
  - [x] Kiểm tra đầu ra. Không còn menu template mechanic/quest/skill. Nút tạo thẻ thường và nút nối vẫn ở rail.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 7: Bỏ tùy chọn tạo board Game Design

  **File được sửa** · `client/src/pages/BoardList.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Bỏ lựa chọn Game Design, picker template, state/import/reset dành riêng cho các lựa chọn vừa bỏ. Dùng đúng đường tạo Tư duy sẵn có; gọi API với payload của nhánh Tư duy. Hiện tên của board cũ, bỏ nhãn phân loại Game Design nếu tile đang hiển thị. Không lọc board theo kind.
  - [x] Kiểm tra đầu ra. Tạo board từ dialog tối giản. List còn board legacy và mở đúng ID.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 8: Bỏ xuất Markdown chuyên biệt khỏi Mục lục

  **File được sửa** · `client/src/components/board/OutlinePanel.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Chuyển callback xuất Markdown thành xuất mục lục thông thường cho cả hai loại board. Giữ nút Xuất MD chung, đóng/mở mục lục, bấm nhảy thẻ/khung và xuất PNG.
  - [x] Kiểm tra đầu ra. Rà callback không còn gọi gameDesignMarkdown. Markdown thường, PNG và điều hướng mục lục vẫn hiện.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 9: Ẩn nhãn quan hệ GD trên dây

  **File được sửa** · `client/src/components/board/BoardCanvas.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Ở lời gọi EdgeLayer, tắt presentation gameDesign dùng để hiện nhãn GD. Giữ hướng mũi tên, đường đi, marker, chọn/kéo đầu dây và dữ liệu relation. Nếu gameDesign còn dùng cho hành vi khác trong EdgeLayer, chỉ tắt riêng nhánh trình bày sau khi rà component.
  - [x] Kiểm tra đầu ra. Dây legacy còn vẽ và sửa được; không còn nhãn chuyên biệt. Hai dây đến một đích vẫn hiển thị.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 10: Nối lại props, hook và workspace legacy

  **File được sửa** · `client/src/pages/IdeaMap.jsx`, `client/src/lib/useWorkspaceInspectors.js`, `client/src/components/board/BoardCanvas.jsx`, `client/src/components/board/ViewportOverlays.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Model chính thực hiện sau Task 1–9. So props tại cả hai đầu; xóa callback/state không còn consumer khỏi BoardTopBar, EditDock và các caller (có thể sửa chữ ký hai file này ở lượt tích hợp). Giữ exportVersionedJson và mọi caller chung còn sống. Không đổi workspace-state.js/schema; tại hook dùng inspector hiệu lực null cho kiểu GD đã gỡ, giữ tree/snapshots và không tự ghi workspace khi hydrate. Rà dependency, gameDesign và hook useGameDesignBoard trước khi bỏ destructure hoặc import, giữ phần còn caller. Gỡ props onDesign, balance, blocked và dependencyCycle khỏi BoardCanvas → IdeaCard khi không còn nơi đọc.
  - [x] Kiểm tra đầu ra. Chạy lint/typecheck; tìm các tên prop đã bỏ. Mở workspace fixture có inspector design/impact mà UI vẫn thao tác bình thường và không tự save board.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 11: Thêm kiểm tra tích hợp trên board legacy

  **File được sửa** · `client/src/__smoke__/scenarios/workspace.jsx`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Chạy sau Task 10. Mở fixture game-design qua entry thật, nạp workspace legacy, kiểm tra không có #game-design-toolbar, .gd-card-btn hoặc form Chi tiết sau khi chọn thẻ. Kiểm tra Snapshots/mục lục vẫn dùng được. Thêm fixture dữ liệu legacy có giá trị cụ thể cho node.design, relation, brief/flow/balance, dùng đường save thật của harness sau khi sửa tên/mô tả và đối chiếu dữ liệu trước/sau. Dùng test độc lập hiện có nếu harness workspace không có fixture save, không đổi server contract để chiều test.
  - [x] Kiểm tra đầu ra. Chạy smoke workspace, board và viewer bằng smoke runner hiện có. Giữ scenario game-design-panels vì mã panel độc lập vẫn tồn tại.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

- [x] Task 12: Rà giao diện, dữ liệu và bàn giao

  **File được sửa** · `docs/superpowers/plans`, `docs/superpowers/summaries`

  - [x] Mở file, đọc khối liên quan và xem diff hiện tại.
  - [x] Model chính review từng diff và rà thay đổi ngoài whitelist. Chạy rtk npm run verify ở root. Dùng ch-verifying-ui-with-playwright, kiểm trên fixture/board thử có thể sửa, gồm owner/editor, viewer, tiếng Việt, một viewport hẹp và workspace cũ. Thử tạo thẻ, đổi tên/mô tả, nối A→C + B→C, đổi style hoặc xóa một dây trên dữ liệu thử, mở Snapshots/mục lục, tải lại. So ảnh trước/sau. Tick từng task sau review; cập nhật summary riêng theo kết quả thực.
  - [x] Kiểm tra đầu ra. Ghi lệnh, kết quả, đường dẫn ảnh nếu có và blocker cụ thể. Chỉ báo đã kiểm UI sau khi mở trình duyệt và xem các luồng liên quan.
  - [x] Gửi diff và kết quả cho model chính, kèm bất kỳ lệch phạm vi nào.

## Điều chỉnh khi tích hợp

- Task 8 giữ nút xuất Markdown trong Mục lục. Hai loại board dùng cùng nội dung mục lục kể từ khi gỡ bản xuất Game Design.
- Task 10 còn đấu nối xuất JSON/MD trong useBoardImportExport.js, menu dây trong useEdgeLayerHandlers.js và giao diện chỉ xem trong readonly.css. Viewer không hiện nút sửa/xóa/yêu thích trên thẻ hay menu chỉnh dây.
- Task 11 cập nhật fixture trong smoke-run.mjs và kỳ vọng giao diện trong dialogs.jsx, tree-panel.jsx. Fixture lưu rồi tải lại chỉ áp dụng cho kịch bản workspace.

## Kiểm tra của model chính

- Kiểm tra từng task theo spec trước khi nhận. Yêu cầu sửa đúng task khi thấy thay đổi dữ liệu hoặc hành vi ngoài phạm vi.
- Kiểm tra diff cuối có một đường tạo board Tư duy, một đường tạo thẻ thường, hai đầu vào cùng một thẻ và một luồng mở board legacy.
- Xác nhận schema và nội dung vẫn được kiểm thử qua JSON/snapshot và thao tác save. Nếu không thể đăng nhập vào board thử, ghi rõ phần bị chặn và dùng fixture UI cho các bước độc lập.
- Khi tất cả checkbox đạt, cập nhật file kết quả đúng bốn mục theo AGENTS.md rồi mới bàn giao.

## Kết quả

[Summary triển khai](../summaries/2026-12-06-hide-design-tools-summary.md)
