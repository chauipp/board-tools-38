# Kết quả định tuyến dây thích ứng

[Thiết kế](../specs/2026-12-11-adaptive-edge-routing-design.md) · [Kế hoạch](../plans/2026-12-11-adaptive-edge-routing.md)

## Đã làm gì

- Router dùng khoảng hở giữa biên thẻ để xếp các cặp neo ngang, dọc và hỗn hợp. Khi đường trực tiếp bị chắn, mỗi cặp neo đối diện thử tối đa ba hành lang trống.
- Router đếm góc trên đường trục trước khi bo và chấm cả chiều dài, giao cắt, đoạn chạy chồng, cạnh đông và vùng nút điều khiển.
- Trên bản mô phỏng DeepC, dây Playtest → Greybox đổi từ neo phải–trái với bốn góc sang neo trên–dưới với hai góc. Khi một thẻ chặn hành lang, dây chuyển sang khe trống khác.
- Chromium xác nhận chế độ Làm và Chơi dùng cùng tuyến, mũi tên và chấm theo tuyến, vòng số hiện trong Chơi, zoom giữ tọa độ đường đi, kéo thẻ tính lại tuyến. Kiểm thêm ở 375 × 667. Console và phản hồi HTTP sạch trong kịch bản.

### Số đo

Node 24.7.0, Windows, i5-12400F. Hai router chạy luân phiên trong cùng tiến trình, 12 lượt làm nóng và 30 lượt đo cho mỗi chế độ. Kéo thẻ mô phỏng bằng dịch 8 đơn vị canvas.

| Corpus | Dựng toàn bộ median / p95, ms | Kéo thẻ median / p95, ms |
| --- | --- | --- |
| Review | 1,35 / 1,92 → 1,23 / 2,24 | 0,99 / 1,89 → 1,01 / 1,72 |
| Grid 240 | 37,89 / 58,43 → 37,77 / 90,08 | 48,10 / 74,36 → 46,34 / 77,57 |
| Grid 1.000 | 221,76 / 462,72 → 233,25 / 393,81 | 406,58 / 862,49 → 374,75 / 842,07 |
| Dense 80 | 8,47 / 13,15 → 7,81 / 12,02 | 8,50 / 12,43 → 8,24 / 12,13 |

Grid 240 có p95 dựng toàn bộ vượt mốc trong lượt 30 mẫu. Đo lại 100 mẫu, dựng toàn bộ có median/p95 52,46/90,14 → 52,14/91,03 ms và kéo thẻ 59,94/95,83 → 64,78/98,59 ms, đều trong mốc. Grid 240 giữ 181 giao cắt và 0 đơn vị chồng. Dense 80 giữ 51 giao cắt và 42 đơn vị chồng. Ca DeepC thoáng giảm từ 4 xuống 2 góc, chiều dài từ 2.767 lên 2.876 đơn vị, không cắt hoặc chồng dây. Ca bị chặn cũng giảm từ 4 xuống 2 góc bằng cách đổi hành lang.

## File chính

- `edge-soft-ports.js` xếp cặp neo theo khoảng hở giữa hai biên.
- `edge-soft-candidates.js` sinh tuyến chữ L và tuyến qua các khe trống.
- `edge-soft-maze.js` gộp điểm trùng, đếm góc khi bo và hỗ trợ cặp neo dự phòng.
- `edge-soft-batch.js` chấm số góc và giữ ngân sách tìm đường xuyên khe.

## Khác với plan

- Phạt 90 đơn vị canvas mỗi góc. Hai góc tiết kiệm đủ để chọn tuyến DeepC dù dài hơn 109 đơn vị. Điểm cắt vẫn là 150 mỗi lần và điểm chồng là 4 mỗi đơn vị, nên tuyến có thêm góc có thể thắng khi giảm xung đột.
- Tuyến mới chỉ được sinh khi đường trực tiếp bị chắn. Giữ một lượt định tuyến vì corpus chính giữ nguyên số giao cắt và chiều dài chồng, còn test hành lang đông tiếp tục tách làn.
- Các ca DeepC và đếm góc được đặt trong bộ test ứng viên và batch. Phần tích hợp dùng app thật với dữ liệu mô phỏng từ ảnh.

## Còn dở / cần lưu ý

- `npm run verify` gặp lỗi gọi `npx` trên Windows. Chạy lại với bộ nạp tạm xác nhận catalog Lingui đang lệch. Chạy typecheck riêng còn gặp hai lỗi kiểu tại `board-layers.js`. Cả hai lỗi tái hiện trên main gốc.
- Kịch bản Playwright sử dụng bản mô phỏng DeepC với lưu dữ liệu được giả lập.
