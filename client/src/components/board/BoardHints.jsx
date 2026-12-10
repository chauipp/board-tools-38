import { Trans, useLingui } from "@lingui/react/macro";

// Gợi ý khi board trống và băng báo đang ở chế độ tập trung. Trước là một khối
// JSX trong IdeaMap.jsx; cây DOM và class giữ nguyên.
export default function BoardHints({ board, focusSet, layers, setFocusId }) {
  const { t } = useLingui();
  // Cảnh báo của lớp Chơi (lib/play-flow.js), chỉ hiện ở chế độ Chơi.
  const playWarning = layers?.isPlay ? layers.playFlow.warnings[0]?.code : null;
  return (
    <>
      {board.nodes.length === 0 && (
        <div className="empty-hint">
          <Trans>Bấm nút Thêm ý tưởng (phím N) rồi bấm lên bảng để tạo ý tưởng đầu tiên.</Trans><br />
          <Trans>Chuột trái kéo để bôi đen chọn thẻ, chuột phải kéo để lia sa bàn, cuộn để lia, giữ Ctrl/⌘ + cuộn để phóng to.</Trans>
        </div>
      )}

      {/* Số trên dây chơi tính từ điểm bắt đầu: chưa có thì mọi dây là "?", và
          không nói vì sao thì người dùng tưởng phép đánh số hỏng. */}
      {playWarning && (
        <div className="layer-banner" role="status">
          {playWarning === "no-start" && <Trans>Lớp Chơi chưa có điểm bắt đầu — nhấp đúp một thẻ rồi bấm “Đặt làm điểm bắt đầu” để đánh số dây.</Trans>}
          {playWarning === "cycle" && <Trans>Luồng chơi còn vòng lặp chưa gỡ — đổi một dây trong vòng thành “quay lại” để đánh số.</Trans>}
          {playWarning === "unreachable" && <Trans>Dây “?” chưa nối vào luồng: không đi tới được từ điểm bắt đầu.</Trans>}
        </div>
      )}

      {focusSet != null && (
        <div className="focus-banner">
          <Trans>Đang tập trung — Esc để thoát</Trans>
          <button aria-label={t`Thoát chế độ tập trung`} onClick={() => setFocusId(null)}>×</button>
        </div>
      )}
    </>
  );
}
