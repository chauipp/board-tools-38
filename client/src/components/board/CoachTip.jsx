import { Trans } from "@lingui/react/macro";
import { useCoarsePointer } from "../../lib/useCoarsePointer.js";

// Khung mẹo theo ngữ cảnh: một mẹo ngắn, đúng lúc người dùng vừa làm tới bước
// mà mẹo nói tiếp (lib/useCoachTips.js quyết định mẹo nào, lúc nào). Đứng ở chỗ
// của dòng trạng thái công cụ (ModeHint.jsx) — hai thứ không bao giờ hiện cùng
// lúc: đang cầm một công cụ thì mẹo đợi.
// Hai lối thoát: "Đã hiểu" (mẹo này thôi) và "Tắt mẹo" (thôi hết; bật lại ở
// bảng trợ giúp, mục "Xem lại hướng dẫn nhanh").
export default function CoachTip({ tip, step, total, dismiss, turnOff }) {
  const coarse = useCoarsePointer();
  if (!tip) return null;
  let text = null;
  if (tip === "edit") {
    text = coarse
      ? <Trans>Chạm vào thẻ để chọn nó: các nút Sửa, Nối, Màu và Trạng thái hiện ngay phía trên thẻ.</Trans>
      : <Trans>Nhấp đúp vào thẻ để sửa tên và mô tả. Bấm một lần để chọn thẻ: các nút Sửa, Nối, Màu và Trạng thái hiện ngay phía trên thẻ.</Trans>;
  } else if (tip === "connect") {
    text = coarse
      ? <Trans>Nối hai thẻ: chạm vào một thẻ, bấm Nối ở thanh phía trên thẻ, rồi chạm vào thẻ kia.</Trans>
      : <Trans>Nối hai thẻ: rê chuột lên một thẻ rồi kéo dấu + ở cạnh thẻ sang thẻ kia. Bấm dấu + thì tạo luôn một thẻ nối tiếp.</Trans>;
  } else if (tip === "status") {
    text = <Trans>Kéo một chip trạng thái ở thanh đáy thả vào thẻ để gán trạng thái cho thẻ. Bấm vào chip thì chỉ các thẻ có trạng thái đó còn sáng.</Trans>;
  } else if (tip === "help") {
    text = coarse
      ? <Trans>Bấm nút ? ở góc dưới phải để xem cách đi lại trên bảng và các thao tác khác.</Trans>
      : <Trans>Bấm nút ? ở góc dưới phải (hoặc phím ?) để xem mọi phím tắt và cách đi lại trên bảng.</Trans>;
  }
  if (!text) return null;
  return (
    // Bấm vào khung mẹo không được lọt xuống bảng thành một cú bỏ chọn.
    <div className="coach-tip" role="status" data-tip={tip} onPointerDown={(e) => e.stopPropagation()}>
      <span className="ct-tag"><Trans>Mẹo</Trans>{total > 0 && <> {step}/{total}</>}</span>
      <p>{text}</p>
      <div className="ct-actions">
        <button type="button" className="ct-off" onClick={turnOff}><Trans>Tắt mẹo</Trans></button>
        <button type="button" className="ct-ok" onClick={dismiss}>{total > 0 && step < total ? <Trans>Tiếp</Trans> : <Trans>Đã hiểu</Trans>}</button>
      </div>
    </div>
  );
}
