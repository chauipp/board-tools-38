# Kết quả triển khai dây nối cong mềm

[Spec](../specs/2026-12-06-soft-edge-routing-design.md) · [Plan](../plans/2026-12-06-soft-edge-routing.md)

Nhánh `feat/soft-edge-routing` từ `main` `ce86887`. Cập nhật 2026-12-07 (Claude). Chưa commit.

## Đã làm gì

- `buildEdgeRoutes` dùng router mềm: chia điểm nối theo cạnh (`allocatePortBanks`), mỗi dây chọn giữa lối trực tiếp và tối đa 5 đường vòng ngoài (`proposeSoftRoutes`), chấm cả bảng theo [chạm nút, chồng dây, cắt dây, độ dài] (`routeSoftBatch`), rồi thêm cầu vượt (`addSoftBridges`). Router cũ còn là `buildLegacyEdgeRoutes` và làm đường dự phòng.
- Canvas: router chỉ thấy phần đang hiện (thẻ/dây thu gọn không làm vật cản); cạnh phải của thẻ có nút thu gọn được chừa chỗ (cổng offset 0 hoặc ≥ 22px).
- SVG: nét thường 0.85 × `--edge-w`, mũi tên 7 → 5, dây đi dưới cầu được che bằng mask (vùng bấm vẫn liền). PNG: bounds theo `route.bounds`, chỗ giao dưới cầu khoét bằng clip evenodd, nét 1.2.

## File chính

- Mới: `client/src/lib/edge-soft-batch.js`, `edge-routing-visibility.js` và test của chúng; `png-export.test.js`.
- Sửa: `edge-soft-candidates.js` (`proposeSoftRoutes`, vùng nút), `edge-soft-ports.js` (đầu phụ dùng khe giữa khi cạnh có nút đã kín), `edge-routing.js`, `useBoardDerived.js`, `IdeaMap.jsx`, `EdgeLayer.jsx`, `canvas.css`, `png-export.js`, smoke `board.jsx`.

## Bằng chứng

- `node --test` các file định tuyến (lần cuối): 77/77 gồm batch, visibility, PNG; trước đó 67/67 (bỏ cờ todo ở 3 test nghiệm thu). `edge-routing-visibility.test.js` 5/5, `png-export.test.js` 2/2.
- `npm run verify` exit 0 (lần cuối sau sửa chấm tuyến): 1077 test client, 287 test server, mọi kịch bản smoke đạt. Smoke `board` thêm: ba đầu dây Review tách nhau (y 133/155/177) và đúng thứ tự, tay kéo trùng đầu tuyến, không có vùng bấm cho dây ẩn.
- Benchmark cùng máy, 20 lượt, p95 full (legacy → soft): grid-240 137.8 → 192.8 ms (ngưỡng 214.7), grid-1000 1182 → 1577 ms (ngưỡng 1798), dense-80 6/150 dây dùng fallback (ngưỡng 30), REVIEW 0 fallback. Kéo p95: grid-240 140 → 173 ms, grid-1000 1121 → 1419 ms.
- Lỗi `Element is not defined` trong log smoke có sẵn trên `main` (6 lần ở cả hai), không do thay đổi này.

## Khác với plan

- Task 15: chưa viết `client/scripts/edge-routing-playwright.mjs`. Đã xem hình bằng trang dựng từ chính `buildEdgeRoutes` (REVIEW và ca cắt nhau, trước/sau); chưa kiểm trên board thật vì cần đăng nhập, chưa kiểm zoom 80/150%, viewport 375×667, viewer, skin vẽ tay.
- Thẻ bầu dục: kiểm thân đầu dây dùng hình chữ nhật nội tiếp elip (cổng lệch tâm nằm trong hình chữ nhật bao).
- Chấm tuyến (Task 08) không dùng tuple ưu tiên tuyệt đối [chạm nút, chồng, cắt, độ dài] như plan. Trên board thật (2026-12-07), thẻ cao 57px có nút thu gọn không đủ chỗ cho cổng ≥22px, nên lối trực tiếp "sượt nút" thua một đường vòng 407px qua cạnh trái. Nay dùng một chi phí: độ dài + 18/đoạn + 60/lần chạm nút + 150/chỗ cắt + 4/px chồng + 120 cho mỗi dây khác lấy cạnh đó làm cạnh chính (đường vòng đi qua chùm dây ra/vào). Lane cạnh phải của thẻ có nút thu gọn cách thêm 20px (phần nút nhô ra) để cầu vượt đặt được. Có test hồi quy theo bố cục board đó trong `edge-soft-batch.test.js`.
- Hình dáng (2026-12-07, sau góp ý "chưa mềm như Graphviz"): cầu vượt là nửa vòng tròn bán kính 5 (plan: cao 4, rộng 14); lane cách thẻ 32px (plan 20), bán kính rẽ tối đa 100 (plan 60), tay nắm pháp tuyến min(80, 0.85·khoảng cách) (plan min(44, 0.66·)), tay nắm dọc lane 0.8·r (plan 0.7·r).
- Lane không còn cách biên ngoài một khoảng cố định: nếu ngay bên ngoài có thẻ khác cùng dải, lane lùi về giữa hành lang (vẫn cách cụm nút ≥ 8px). Lý do: trên board thật, lane chạy cách cột "New idea" ~22px, cắt dây vào cột đó ngay trước mũi tên nên không đặt được cầu. Test `the READY lane runs down the middle of the corridor`.
- Chấm ứng viên bỏ qua bước so giao cắt khi phần chi phí riêng (độ dài, đoạn, nút, cạnh bận) đã không thắng nổi ứng viên tốt nhất; kết quả giống hệt chấm đủ.
- Benchmark cuối, 40 lượt, p95 full (legacy 20 lượt → soft): grid-240 138 → 153 ms (ngưỡng 215), grid-1000 1182 → 1509 ms (ngưỡng 1798), dense-80 13 → 20 ms (ngưỡng 28), 6/150 fallback, REVIEW 0 fallback.
- "Phía thoáng nhất" của ứng viên lane nới rộng: phía có ít thẻ nhất trong dải 64px ngoài lane; hòa theo thứ tự phải, dưới, trái, trên.

## Còn dở / cần lưu ý

- Cầu chỉ đặt trên đoạn thẳng (L) của một trong hai dây; hai đường cong cắt nhau không có cầu.
- Bảng rất lớn (1000 thẻ) vốn đã chậm với router cũ (~1.2 s mỗi lần định tuyến); router mới chậm hơn ~33%, vẫn trong ngưỡng plan.
- Task 15 phần còn lại và Task 16 (nghiệm thu cuối trên trình duyệt) còn mở.
- Benchmark sau khi đặt lane giữa hành lang (40 lượt): grid-240 p95 163 ms, grid-1000 1485 ms, dense-80 27 ms (ngưỡng 28, sát; các lần đo trước 20–35 ms, nhiễu lớn).
- Kiểm bằng 6 bảng rối (2026-12-07; mạng nhện 4×4, hai chiều + vòng, hàng rào, lưới ngẫu nhiên 30 thẻ/55 dây, cây có dây tắt, thẻ sát nhau 22–26px). Lỗi tìm ra và đã sửa:
  - Tay nắm lối thẳng dài hơn khe giữa hai cột làm đường cong phình vào cột bên cạnh → giới hạn 60% khe.
  - Dây nhảy cột trên lưới kín không có ứng viên nào → rơi về router cũ (gấp khúc sát mép). Thêm `edge-soft-maze.js`: tìm đường trên lưới các đường giữa khe (thêm làn ±12px), phạt mỗi lần rẽ 60px và phạt chạy chung làn với dây đã chọn, bo góc cung tròn (bán kính 28 → 16 → 8 → 4 khi khe hẹp), thử lại với khoảng hở 4px khi khe hẹp và thêm thẻ bị đâm vào lưới rồi tìm lại. Dùng khi không có ứng viên, và làm ứng viên thêm khi lối thẳng bị chặn mà lane vòng ngoài còn đắt hơn cận dưới Manhattan.
  - Dây tự nối là móc nhỏ dưới đáy thẻ → vòng ở góc phải trên.
  - Kết quả: cả 6 bảng 0 dây dùng router cũ (trước: 8/21, 26/55, 7/12...). Test `edge-soft-maze.test.js`.
  - `routeIntersectsRect` kiểm theo cụm 16 điểm có khung bao; hộp va chạm của job dựng một lần.
- Benchmark cuối (40 lượt, legacy và soft đo liền nhau, máy chung đang tải 15–19 nên nhiễu ±30%): p95 grid-240 115 → 144 ms (ngưỡng 180), grid-1000 936 → 886 ms, dense-80 12 → 25 ms (ngưỡng 26, sát), REVIEW 2 → 4 ms; 0 fallback. Các lần đo trước trong cùng ngày có lần vượt ngưỡng (dense-80 33–36 ms, grid-240 181–254 ms); cần đo lại trên máy rảnh trước khi kết luận.
- Cầu vượt đổi sang **người dùng chọn** (2026-12-07, theo chủ dự án: cầu tự động ở cụm dày nhìn rối và không nhất quán — 14/60 chỗ cắt có cầu). Bỏ `edge-soft-bridges.js` (cầu tự động, Task 09). Mặc định mọi chỗ cắt để thẳng. Ở chế độ sửa, rê chuột vào một dây thì các giao điểm của nó hiện chấm; bấm chấm mở menu chọn dây nào vượt lên hoặc bỏ cầu. Lưu vào board theo cặp dây: `edge.bridgeOver = [id dây bị vượt]` (cầu đi theo khi kéo thẻ, tự mất khi hai dây thôi cắt nhau; id dây đã xóa bị bỏ qua; nhân bản thẻ thì bỏ trường này). Vòm nửa tròn bán kính 5 vẽ được trên cả đường cong, nhô lên trên (dây dọc: sang trái); nét dây trên bị khoét quanh giao điểm, vùng bấm giữ liền. PNG vẽ như SVG. Server kiểm `bridgeOver`: mảng số, tối đa 200. File: `edge-crossings.js`, `CrossingMenu.jsx`, `server/validation/board.js`; test `edge-crossings.test.js`, `png-export.test.js`, `board-payload.test.js`, smoke `board` (9 bước). `npm run verify` exit 0 (1075 client, 289 server, smoke đạt). Chưa kiểm tay trên board thật (cần đăng nhập). Giới hạn: giao điểm sát nhau (< 10px) thì các chấm đè lên nhau, khó bấm đúng chấm.
- Kiểu cầu chọn theo từng cặp dây (2026-12-07): `edge.bridgeOver = [{ id, style }]`, `style` là `"cut"` (viền nền, mặc định: dây dưới đứt một dải 7px dọc theo dây trên trong bán kính 14px quanh giao điểm; đẹp ở mọi góc cắt, kể cả đường cong) hoặc `"arc"` (vòm nửa tròn trên dây trên; hợp với hai đoạn thẳng cắt vuông góc). Mục dạng số của bản thử trước vẫn đọc được (= vòm). Menu giao điểm có hàng "Kiểu cầu: Viền nền / Vòm" khi đã có cầu; đổi kiểu không đóng menu để so ngay. Rê chuột/Tab vào lựa chọn dây trong menu thì dây đó sáng lên; bấm chấm giao điểm bỏ trạng thái hover của dây cũ. Dây đang chọn giữ kiểu như hover (bỏ nét đứt 5-3). Chấm giao điểm bán kính 3 (rê chuột: 4). Server: mỗi mục là số hoặc `{ id số, style cut|arc }`, không khóa lạ. `npm run verify` exit 0 (1077 client, 289 server, smoke đạt).
- Dọn code (2026-12-07, rà bằng 4 góc: tái sử dụng, đơn giản hóa, hiệu năng, đúng tầng). Kết quả định tuyến giữ nguyên: so hash chuỗi `d`/nhãn/góc/độ dài và cầu trên 30 trường hợp (bộ mẫu + 6 bảng rối, có/không chừa nút) trước và sau, giống hệt. Đã làm: `shared/edge-bridges.js` (kiểu cầu, giới hạn, `isBridgeEntry`) dùng chung client/server; `edge-soft-geometry.js` gom cạnh/pháp tuyến, hộp va chạm (dựng một lần mỗi thẻ thay vì mỗi dây × mỗi thẻ), thân thẻ bầu dục, cụm nút thu gọn và kiểm "xuyên thẻ" cho cả ứng viên lẫn đường xuyên khe; `jobSides` tính cặp cạnh một lần; batch: `tryMaze` một chỗ, so chi phí bằng `{ key, index }`, danh sách nút tính một lần mỗi dây; đường xuyên khe nhớ độ dài chạy chung làn theo cạnh lưới; `bridgePartnersOf` cho chấm giao điểm; helper `withoutEntry`, `commitEdges`, `applyEdgeStroke`. Benchmark sau dọn (30 lượt, máy tải ~15): p95 grid-240 136 ms (legacy 138), grid-1000 806 ms (legacy 1475), dense-80 22 ms (ngưỡng 27). Chưa làm (thay đổi cấu trúc hoặc hành vi): chỉ định tuyến lại dây quanh thẻ đang kéo; bỏ mảng vật cản riêng cho từng dây; vẽ cầu bằng hình học thuần thay cho mask/clip; bỏ cơ chế thử lại trong đường xuyên khe; giữ cầu khi nhân bản cả hai dây; bỏ dạng `bridgeOver` số (có thể đã nằm trong board thật).
