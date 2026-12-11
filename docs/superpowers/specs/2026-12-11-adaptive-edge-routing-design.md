# Chọn cạnh neo và số góc rẽ của dây

Router chọn đồng thời cạnh bám ở hai đầu và tuyến đi giữa chúng. Dùng khoảng hở giữa các cạnh thẻ để xếp thứ tự thử. Khi hai thẻ lệch chéo, cho phép cả cặp trên–dưới, trái–phải và cặp hỗn hợp khả thi.

Thử các tuyến đơn giản theo hành lang trống trước. Đếm lần đổi hướng trên đường trục sau khi gộp đoạn thẳng hàng và trước khi bo góc. Tuyến thẳng có 0 góc, chữ L có 1 góc, tuyến dọc–ngang–dọc có 2 góc. Tính số góc cùng độ dài, giao cắt, chạy chồng và mức độ chen chúc ở đầu dây. Có thể thêm góc khi cần tránh vật cản hoặc giảm xung đột đủ để tuyến dễ đọc hơn.

Ca chuẩn là dây giữa **Playtest co-op hai người** và **Greybox tuyến men vách**. Khi hành lang như trong ảnh còn trống, router phải tìm được tuyến 3 đoạn, 2 góc, bám cạnh trên của Playtest và cạnh dưới của Greybox. Khi hành lang bị chặn, tuyến được phép thêm góc để tránh xuyên thẻ. Các ca khác gồm hai thẻ thẳng hàng ngang, thẳng hàng dọc, lệch chéo, đầu dây đông và hành lang nhiều dây.

Đường đi vẫn được tính từ hình học canvas. Kéo đoạn dây và lưu tuyến thủ công là tính năng riêng. Work và Play dùng chung router.

## Plan thực thi

[Kế hoạch triển khai](../plans/2026-12-11-adaptive-edge-routing.md) · [Kết quả thực thi](../summaries/2026-12-11-adaptive-edge-routing-summary.md)
