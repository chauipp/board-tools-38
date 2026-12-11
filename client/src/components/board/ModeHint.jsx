import { Trans } from "@lingui/react/macro";

// Dòng trạng thái của công cụ đang bật: việc phải làm tiếp trên bảng, và một
// nút để thoát. Trước đây bật "Thêm ý tưởng" hay "Nối ý tưởng" xong thì không có
// gì trên màn hình nói bước tiếp theo, và lối thoát duy nhất là phím Esc — người
// mới không biết, màn cảm ứng không có.
// Nút làm đúng việc của Esc ở từng mode (lib/useBoardKeyboard.js): mode Thêm,
// Vẽ, Laser về mode Chuột; Nối ý tưởng thì tắt nối.
export default function ModeHint({ enterMode, linkMode, mode, pendingSource, placeTool, toggleLinkMode, tool }) {
  let text = null;
  // Mode Thêm tự thoát sau một lần đặt, nên thoát sớm là "Hủy". Vẽ, Laser và
  // Nối ở lại cho tới khi người dùng thoát, nên nút là "Xong".
  let sticky = true;
  if (mode === "place") {
    sticky = false;
    text = placeTool === "group" ? <Trans>Kéo trên bảng để vẽ khung.</Trans>
      : placeTool === "sketch" ? <Trans>Bấm lên bảng để đặt thẻ bản vẽ.</Trans>
      : <Trans>Bấm lên bảng để đặt thẻ mới.</Trans>;
  } else if (mode === "draw") {
    text = tool === "eraser" ? <Trans>Đang tẩy: kéo qua nét vẽ để xoá.</Trans>
      : tool === "shape" ? <Trans>Đang vẽ: kéo trên bảng để vẽ hình khối.</Trans>
      : tool === "text" ? <Trans>Đang vẽ: bấm lên bảng để gõ chữ.</Trans>
      : <Trans>Đang vẽ: kéo trên bảng để vẽ nét.</Trans>;
  } else if (mode === "laser") {
    text = <Trans>Laser: giữ và di trên bảng để chỉ, vệt tự tan.</Trans>;
  } else if (linkMode) {
    text = pendingSource == null
      ? <Trans>Nối thẻ: bấm vào thẻ bắt đầu.</Trans>
      : <Trans>Nối thẻ: bấm vào thẻ muốn nối tới.</Trans>;
  }
  if (!text) return null;
  // Bật Nối luôn đưa về mode Chuột (useEdgeInteractions.toggleLinkMode), nên
  // tới đây mà mode là Chuột thì thứ đang bật chính là Nối.
  const exit = () => { if (mode === "select") toggleLinkMode(); else enterMode("select"); };
  return (
    // Bấm vào dòng này không được lọt xuống bảng thành một cú đặt thẻ hay một
    // nét vẽ — cùng lý do với .tool-rail.
    <div className="mode-hint" role="status" onPointerDown={(e) => e.stopPropagation()}>
      <span>{text}</span>
      <button type="button" onClick={exit}>
        {sticky ? <Trans>Xong</Trans> : <Trans>Hủy</Trans>}
        <kbd>Esc</kbd>
      </button>
    </div>
  );
}
