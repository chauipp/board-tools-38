import { Trans, useLingui } from "@lingui/react/macro";

// Icon là inline SVG, không phải emoji: nó theo được currentColor nên tự đúng ở
// nền sáng và nền tối, cùng cách ColorMenu.jsx đang làm.
function IconCursor() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><path d="M4 3 L4 15 L7.5 11.8 L10 17 L12.2 16 L9.7 11 L14 10.6 Z" fill="currentColor" /></svg>;
}
function IconEdit() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><path d="M3 17 L4 13 L13.5 3.5 L16.5 6.5 L7 16 Z M12.5 4.5 L15.5 7.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function IconPen() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><path d="M3 16 C6 16 6 11 9 11 C12 11 12 15 15 15 C16.5 15 17 14 17 13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
}
function IconEraser() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><path d="M7 16 L3.5 12.5 L11 5 L16.5 10.5 L11 16 Z M8 16 L16.5 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function IconCard() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><rect x="2.5" y="5" width="11" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M16 6.5 L16 12 M13.3 9.2 L18.7 9.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}
// Thẻ có tờ vẽ: khung thẻ + một nét vẽ bên trong.
function IconSketchCard() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
      <path d="M5.5 13c1.5-3 3-4 4.2-2.2 1 1.6 2.3.5 4.8-3.3" />
    </svg>
  );
}

function IconFrame() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><rect x="2.5" y="3.5" width="15" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.4" /></svg>;
}
function IconLink() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><circle cx="5" cy="5" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="15" cy="15" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M6.9 6.9 L13.1 13.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}
function IconCapture() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><path d="M4 5.5 L16 5.5 M4 10 L16 10 M4 14.5 L11 14.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}
// Chữ "T" vẽ bằng path, KHÔNG dùng ký tự thật: ký tự sẽ đổi hình theo font, và
// ở skin vẽ tay thì nó thành chữ T viết tay — nút công cụ phải đứng yên.
function IconText() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><path d="M4 4.5 L16 4.5 M10 4.5 L10 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
}
function IconShape() {
  return <svg viewBox="0 0 20 20" width="18" height="18"><rect x="2.5" y="2.5" width="10" height="10" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="13" cy="13" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>;
}
// Chấm sáng toả tia — cùng hình người ta quen thấy trên nút laser của máy chiếu.
function IconLaser() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18">
      <circle cx="10" cy="10" r="2.8" fill="currentColor" />
      <path
        d="M10 1.6 L10 4.2 M10 15.8 L10 18.4 M1.6 10 L4.2 10 M15.8 10 L18.4 10 M4.2 4.2 L6 6 M14 14 L15.8 15.8 M15.8 4.2 L14 6 M6 14 L4.2 15.8"
        fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
      />
    </svg>
  );
}

// Mũi tên của nút thu gọn / mở rộng thanh: chỉ sang trái khi đang hiện tên (bấm
// là thu lại), sang phải khi chỉ còn icon.
function IconChevron({ left }) {
  return <svg viewBox="0 0 12 12" width="10" height="10"><path d={left ? "M7.5 2.5 L4 6 L7.5 9.5" : "M4.5 2.5 L8 6 L4.5 9.5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

// `labels`: hiện tên công cụ và phím tắt cạnh icon (lib/rail-prefs.js, mặc định
// bật). Tên dài hơn — việc nút làm và phím tắt — vẫn nằm ở `title`, do tooltip
// chung (TipLayer.jsx) hiện ra. Màn hẹp thì CSS ẩn tên đi dù `labels` đang bật:
// thanh rộng 164px là gần nửa bề ngang của điện thoại.
export default function ToolRail({
  mode, tool, placeTool, canEdit, linkMode, labels, onToggleLabels,
  onMode, onTool, onPlace, onToggleLink, onCapture
}) {
  const { t } = useLingui();
  const lab = (text, key) => labels && (
    <>
      <span className="tool-label">{text}</span>
      {key && <kbd className="tool-key">{key}</kbd>}
    </>
  );
  return (
    // Bấm vào thanh không được lọt xuống canvas thành một cú quét chọn. Handler
    // đặt ở đây chứ không ở từng khung: sự kiện từ nút vẫn nổi bọt qua bao ngoài
    // dù bao ngoài trong suốt và không nhận chuột (xem .tool-rail trong CSS).
    <div className={"tool-rail" + (labels ? " labeled" : "")} data-tip-side="right" onPointerDown={(e) => e.stopPropagation()}>
      {/* Nút nhỏ ở góc thanh, không phải một nút công cụ: nó không thêm chiều cao
          cho thanh (mode Vẽ đã có 12 nút, màn laptop thấp không còn chỗ). */}
      {onToggleLabels && (
        <button
          type="button"
          className="rail-toggle"
          aria-pressed={!!labels}
          title={labels ? t`Thu gọn thanh công cụ, chỉ hiện icon` : t`Hiện tên công cụ`}
          onClick={onToggleLabels}
        ><IconChevron left={!!labels} /></button>
      )}
      {/* Ba khung rời, không phải một dải dài có kẻ ngăn: chọn mode, tool vẽ, và
          các nút thêm là ba việc khác nhau, nhìn ra ngay đâu là đâu. */}
      {/* Khu 1 — mode */}
      <div className="tool-group">
        <button
          type="button"
          className={"tool-btn" + (mode === "select" ? " on" : "")}
          title={t`Chọn và di chuyển (V)`}
          onClick={() => onMode("select")}
        ><IconCursor />{lab(t`Chọn`, "V")}</button>
        <button
          type="button"
          className={"tool-btn" + (mode === "draw" ? " on" : "")}
          // Tên là "Vẽ", không phải "Sửa": "Sửa" đã là tên nút ✎ trên thẻ (sửa
          // nội dung thẻ), hai việc khác nhau không được chung một chữ.
          title={t`Vẽ — bút, tẩy, hình khối, chữ (P)`}
          disabled={!canEdit}
          onClick={() => onMode("draw")}
        ><IconEdit />{lab(t`Vẽ`, "P")}</button>
        {/* KHÔNG có `disabled={!canEdit}`, khác hai nút vẽ ở khu 2 và mọi nút ở
            khu 3: laser không ghi một chữ nào vào board, nó chỉ là cái que chỉ.
            Người được mời vào chỉ để xem vẫn phải chỉ trỏ được khi họp. */}
        <button
          type="button"
          className={"tool-btn" + (mode === "laser" ? " on" : "")}
          title={t`Laser — chỉ trỏ khi thuyết trình (K)`}
          onClick={() => onMode(mode === "laser" ? "select" : "laser")}
        ><IconLaser />{lab(t`Laser`, "K")}</button>
      </div>

      {/* Khu 2 — tool của mode Vẽ. Mode Chuột thì ẩn hẳn, không phải làm mờ:
          mọi thao tác trên bảng khi đó giữ nguyên như trước khi có thanh này. */}
      {mode === "draw" && (
        <div className="tool-group">
          <button
            type="button"
            className={"tool-btn" + (tool === "pen" ? " on" : "")}
            title={t`Bút (P)`}
            disabled={!canEdit}
            onClick={() => onTool("pen")}
          ><IconPen />{lab(t`Bút`, "P")}</button>
          <button
            type="button"
            className={"tool-btn" + (tool === "eraser" ? " on" : "")}
            title={t`Cục gôm (E)`}
            disabled={!canEdit}
            onClick={() => onTool("eraser")}
          ><IconEraser />{lab(t`Cục gôm`, "E")}</button>
          <button
            type="button"
            className={"tool-btn" + (tool === "shape" ? " on" : "")}
            title={t`Hình khối (S)`}
            disabled={!canEdit}
            onClick={() => onTool("shape")}
          ><IconShape />{lab(t`Hình khối`, "S")}</button>
          <button
            type="button"
            className={"tool-btn" + (tool === "text" ? " on" : "")}
            title={t`Chữ (T)`}
            disabled={!canEdit}
            onClick={() => onTool("text")}
          ><IconText />{lab(t`Chữ`, "T")}</button>
        </div>
      )}

      {/* Khu 3 — thêm. Luôn hiện, kể cả ở mode Vẽ.
          Hai nút đầu KHÔNG tạo gì ngay lúc bấm: chúng lên nòng một việc rồi
          chờ người dùng chỉ chỗ trên bảng (bấm để đặt thẻ, tô để vẽ khung). Nên
          chúng có trạng thái sáng như nút tool ở khu 2 — khác ở chỗ làm xong
          MỘT lần là tự hạ nòng về mode Chuột, do IdeaMap lo. */}
      <div className="tool-group">
        <button
          type="button"
          className={"tool-btn" + (placeTool === "node" ? " on" : "")}
          title={t`Thêm thẻ — bấm lên bảng để chọn chỗ (N)`}
          disabled={!canEdit}
          onClick={() => onPlace("node")}
        ><IconCard />{lab(t`Thêm thẻ`, "N")}</button>
        <button
          type="button"
          className={"tool-btn" + (placeTool === "sketch" ? " on" : "")}
          title={t`Thêm bản vẽ — bấm lên bảng để đặt một thẻ có tờ vẽ`}
          disabled={!canEdit}
          onClick={() => onPlace("sketch")}
        ><IconSketchCard />{lab(t`Thêm bản vẽ`)}</button>
        <button
          type="button"
          className={"tool-btn" + (placeTool === "group" ? " on" : "")}
          title={t`Thêm khung — tô một vùng trên bảng`}
          disabled={!canEdit}
          onClick={() => onPlace("group")}
        ><IconFrame />{lab(t`Thêm khung`)}</button>
        <button
          type="button"
          className={"tool-btn" + (linkMode ? " on" : "")}
          title={t`Nối thẻ (L)`}
          disabled={!canEdit}
          onClick={onToggleLink}
        ><IconLink />{lab(t`Nối thẻ`, "L")}</button>
        <button type="button" className="tool-btn" title={t`Nhập nhanh — gõ nhiều dòng, mỗi dòng thành một thẻ`} disabled={!canEdit} onClick={onCapture}><IconCapture />{lab(t`Nhập nhanh`)}</button>
      </div>
    </div>
  );
}
