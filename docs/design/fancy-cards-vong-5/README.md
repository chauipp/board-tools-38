# Fancy cards vòng 5: hai kiểu chờ duyệt

Bản mẫu thiết kế cho 13 loại card (7 loại cũ vẽ lại, 6 loại mới: Gameplay Level, Mission, Mechanic / System, Area, Room / Space, Item / Tool). Chưa có gì được đưa vào code app.

Mở trực tiếp bằng trình duyệt (cần mạng để tải font):

- [kieu-g-muc-dam.html](kieu-g-muc-dam.html): Kiểu G, viền mực 2px, dải tên màu đặc, bóng cứng lệch 4px.
- [kieu-h-net-hud.html](kieu-h-net-hud.html): Kiểu H, nét màu mảnh trên nền trung tính, không bóng.
- [bang-tom-tat.html](bang-tom-tat.html): màu nhấn, icon, dáng cắt và lý do của từng loại.

Hai kiểu dùng chung 13 dáng cắt và cùng HTML; chỉ khác lớp CSS `skA` (G) và `skB` (H). Mỗi trang có board nền sáng và board nền tối.

Cần biết khi duyệt:

- Dữ liệu trên card là dữ liệu mẫu tự đặt cho hai game, không phải dữ liệu thật.
- Viền và bóng bám theo dáng cắt đang vẽ bằng chuỗi `drop-shadow`. Chưa đo hiệu năng trên board nhiều card.
- Bản xem trên canvas, kèm các vòng trước: https://claude.ai/artifact/RqeuZ3Zqq1R57KfvPcfQ32#page-v5 (chỉ chủ artifact mở được).
