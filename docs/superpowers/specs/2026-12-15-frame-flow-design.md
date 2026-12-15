# Kéo khung và nhận biết ranh giới
Sáu thẻ Area đang nằm ngang bị bỏ lại khi thu khung vì resize chỉ cập nhật w/h. Chọn bố cục tự xuống hàng thay cho co chữ hoặc chỉ chặn kéo ở độ rộng hiện tại. Mục tiêu là giữ được kích thước đọc, thứ tự và các liên kết.
- Chọn frame để hiện bốn cạnh và góc theo hướng, giữ nút nối, tiêu đề, Xếp gọn và xóa. Khung khóa hoặc chỉ xem không được chỉnh.
- Chụp thành viên theo tâm lúc nhấn. Co ngang thì xuống dòng, tăng cao vừa đủ. Kéo dọc thì tận dụng chiều ngang, giới hạn khi hết chỗ. Neo cạnh đối diện, không tuyển thêm thẻ ngoài giữa lúc kéo. Thẻ khóa và cây khóa giữ tọa độ. Hình vẽ, chữ dịch theo vùng khung, giữ hình dạng. Liên kết đi theo điểm đầu cuối. Frame chồng nhau không tạo quan hệ cha con mới.
- Chuyển qua biên theo tâm khi kéo thẻ, nhóm hoặc nét vẽ cho phản hồi hai chiều. Dùng khoảng cản ngắn tính bằng pixel màn hình và viền phân biệt vào/ra, không khóa chuột theo thời gian. Dọn hiệu ứng khi kết thúc, hỗ trợ giảm chuyển động.
- Không đổi schema. Một thao tác một lần hoàn tác. Test trực tiếp bằng board mẫu, không ghi dữ liệu thật.
## Plan thực thi
[Kế hoạch](../plans/2026-12-15-frame-flow.md) · [Kết quả](../summaries/2026-12-15-frame-flow-summary.md)
