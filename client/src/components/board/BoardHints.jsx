import { Trans, useLingui } from "@lingui/react/macro";
import { useCoarsePointer } from "../../lib/useCoarsePointer.js";

// Ba cử chỉ đầu tiên phải biết trên bảng, viết theo thiết bị đang dùng. Trước
// đây chỉ có một câu cho chuột ("chuột phải kéo", "Ctrl + cuộn"), sai với người
// dùng cảm ứng và với ai đã đổi "Cuộn hai ngón" trong menu Giao diện.
// Luật cuộn nằm ở lib/pointer-input.js: Ctrl/⌘ + cuộn luôn là thu phóng,
// Shift + cuộn luôn là lia; phần còn lại theo `wheelMode`.
// Màn cảm ứng chưa có lia/chụm bằng ngón tay (bảng chỉ nhận một con trỏ, xem
// lib/useViewportInput.js), nên ở đó chỉ nói tới bản đồ thu nhỏ và nút − / +.
export function Gestures({ coarse, wheelMode }) {
  const move = coarse ? <Trans>Bật bản đồ thu nhỏ ở góc dưới phải rồi chạm vào chỗ muốn tới</Trans>
    : wheelMode === "zoom" ? <Trans>Kéo chuột phải, hoặc giữ Shift rồi cuộn</Trans>
    : wheelMode === "pan" ? <Trans>Kéo chuột phải, hoặc cuộn</Trans>
    : <Trans>Kéo chuột phải, hoặc cuộn hai ngón trên touchpad</Trans>;
  const zoom = coarse ? <Trans>Nút − và + ở góc dưới phải</Trans>
    : wheelMode === "zoom" ? <Trans>Cuộn</Trans>
    : wheelMode === "pan" ? <Trans>Giữ Ctrl/⌘ rồi cuộn, hoặc chụm hai ngón trên touchpad</Trans>
    : <Trans>Lăn nút cuộn của chuột, hoặc giữ Ctrl/⌘ rồi cuộn</Trans>;
  const select = coarse ? <Trans>Kéo một ngón trên nền bảng</Trans> : <Trans>Kéo chuột trái trên nền bảng</Trans>;
  return (
    <dl className="eh-gestures">
      <div><dt><Trans>Di chuyển bảng</Trans></dt><dd>{move}</dd></div>
      <div><dt><Trans>Thu phóng</Trans></dt><dd>{zoom}</dd></div>
      <div><dt><Trans>Chọn nhiều thẻ</Trans></dt><dd>{select}</dd></div>
    </dl>
  );
}

// Khối chào của board trống, băng báo của lớp Chơi và băng báo đang ở chế độ
// tập trung.
// `quiet`: đang bật một công cụ (Thêm, Nối, Vẽ, Laser). Khi đó khối chào nhường
// chỗ cho thao tác trên bảng; việc phải làm tiếp do ModeHint.jsx nói.
export default function BoardHints({ board, canEdit, focusSet, layers, onAddFirstCard, quiet, setFocusId, wheelMode }) {
  const { t } = useLingui();
  const coarse = useCoarsePointer();
  // Cảnh báo của lớp Chơi (lib/play-flow.js), chỉ hiện ở chế độ Chơi.
  const playWarning = layers?.isPlay ? layers.playFlow.warnings[0]?.code : null;
  // Trống thật sự: chưa có thẻ, khung hay nét vẽ nào. Đã vẽ khung hay nét rồi thì
  // người dùng đang làm việc, một khối chữ giữa bảng chỉ che mất thứ họ vừa vẽ.
  const empty = board.nodes.length === 0 && !board.groups?.length && !board.drawings?.length;
  return (
    <>
      {/* Khối không nhận chuột (CSS): kéo ngang qua nó vẫn là quét chọn hay lia
          bảng. Chỉ nút là bấm được. */}
      {empty && !quiet && (
        <div className="empty-hint">
          <strong className="eh-title"><Trans>Bảng này đang trống</Trans></strong>
          {canEdit ? (
            <>
              <p><Trans>Mỗi ý tưởng là một thẻ. Tạo vài thẻ rồi nối chúng lại với nhau.</Trans></p>
              {/* Tạo thẻ ngay giữa màn hình và mở luôn ô gõ tên: người mới không
                  phải tìm nút trên thanh công cụ rồi đoán bước tiếp theo. */}
              <button type="button" className="btn eh-add" onClick={onAddFirstCard}><Trans>+ Thêm thẻ đầu tiên</Trans></button>
              <p className="eh-alt">
                {coarse
                  ? <Trans>Các thẻ sau: bấm nút Thêm thẻ ở thanh công cụ bên trái rồi chạm lên bảng.</Trans>
                  : <Trans>Các thẻ sau: bấm nút Thêm thẻ (phím N) ở thanh công cụ bên trái rồi bấm lên bảng.</Trans>}
              </p>
            </>
          ) : (
            <p><Trans>Chưa có thẻ nào để xem.</Trans></p>
          )}
          <Gestures coarse={coarse} wheelMode={wheelMode} />
        </div>
      )}

      {/* Số trên dây chơi tính từ điểm bắt đầu: chưa có thì mọi dây là "?", và
          không nói vì sao thì người dùng tưởng phép đánh số hỏng. */}
      {playWarning && (
        <div className="layer-banner" role="status">
          {playWarning === "no-start" && <Trans>Lớp Chơi chưa có điểm bắt đầu — nhấp đúp một thẻ rồi bấm “Đặt làm điểm bắt đầu” để đánh số dây nối.</Trans>}
          {playWarning === "cycle" && <Trans>Luồng chơi còn vòng lặp chưa gỡ — đổi một dây nối trong vòng thành “quay lại” để đánh số.</Trans>}
          {playWarning === "unreachable" && <Trans>Dây nối “?” chưa vào luồng: không đi tới được từ điểm bắt đầu.</Trans>}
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
