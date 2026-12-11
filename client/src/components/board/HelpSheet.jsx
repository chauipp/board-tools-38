import { useEffect, useRef } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { useFocusTrap } from "../../lib/useFocusTrap.js";
import { useCoarsePointer } from "../../lib/useCoarsePointer.js";
import { Gestures } from "./BoardHints.jsx";

// Bảng trợ giúp của bảng: các việc đầu tiên phải biết, cách đi lại trên bảng và
// danh sách phím tắt. Mở bằng nút "?" cạnh nút zoom hoặc phím `?`. Trước đây app
// có khoảng 20 phím tắt và nhiều cử chỉ ẩn (nhấp đúp, rê chuột, chuột phải, kéo
// chip) mà không chỗ nào liệt kê.
//
// Danh sách phím ở đây chép tay theo lib/useBoardKeyboard.js và ô sửa thẻ
// (IdeaCard.jsx): thêm hay đổi một phím tắt ở đó thì sửa cả ở đây.
// `canEdit` false (người chỉ xem): bỏ mọi dòng nói về việc sửa board.
export default function HelpSheet({ canEdit, onClose, onReplayTips, tipsOff, wheelMode }) {
  const { t } = useLingui();
  const coarse = useCoarsePointer();
  const dialogRef = useRef(null);
  useFocusTrap(dialogRef);
  // Đọc onClose qua ref để listener chỉ gắn một lần.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); closeRef.current(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // [phím, việc, có ghi vào board không]
  const tools = [
    [["V"], t`Chọn và di chuyển`, false],
    [["N"], t`Thêm thẻ (Shift+N: thẻ gốc)`, true],
    [["L"], t`Nối thẻ`, true],
    [["P"], t`Bút`, true],
    [["E"], t`Cục gôm`, true],
    [["S"], t`Hình khối`, true],
    [["T"], t`Chữ`, true],
    [["K"], t`Laser`, false],
    [["Esc"], t`Thoát công cụ, đóng menu, bỏ chọn`, false]
  ];
  const cards = [
    [[t`Nhấp đúp`], t`Sửa thẻ`, true],
    [["Enter"], t`Lưu thẻ đang sửa (ở ô tên)`, true],
    [["Ctrl", "Enter"], t`Lưu rồi tạo thẻ nối tiếp`, true],
    [["Enter"], t`Tạo thẻ con bên phải thẻ đang chọn`, true],
    [["Shift", "Enter"], t`Tạo thẻ cùng cấp bên dưới`, true],
    [["Ctrl", t`bấm`], t`Thêm hoặc bớt thẻ khỏi vùng chọn`, true],
    [["Ctrl", "D"], t`Nhân bản thứ đang chọn`, true],
    [["Alt", t`kéo`], t`Kéo ra một bản sao`, true],
    [["↑", "↓", "←", "→"], t`Nhích thứ đang chọn (giữ Shift: 10px)`, true],
    [["Delete"], t`Xoá thứ đang chọn`, true]
  ];
  const board = [
    [["Ctrl", "Z"], t`Hoàn tác`, true],
    [["Ctrl", "Shift", "Z"], t`Làm lại`, true],
    [["Ctrl", "F"], t`Tìm thẻ`, false],
    [["F"], t`Phóng vừa vùng đang chọn, hoặc cả bảng`, false],
    [["Space", t`kéo`], t`Di chuyển bảng`, false],
    [["?"], t`Mở bảng trợ giúp này`, false]
  ];
  const visible = (rows) => rows.filter(([, , edits]) => canEdit || !edits);
  // Phím mũi tên là bốn phím rời; các tổ hợp khác nối bằng dấu +.
  const keys = (combo) => combo.map((k, i) => (
    <span key={i}>{i > 0 && combo[0] !== "↑" && <span className="hs-plus">+</span>}<kbd>{k}</kbd></span>
  ));
  const table = (title, rows) => visible(rows).length > 0 && (
    <section>
      <h3>{title}</h3>
      <dl className="hs-keys">
        {visible(rows).map(([combo, label], i) => <div key={i}><dt>{keys(combo)}</dt><dd>{label}</dd></div>)}
      </dl>
    </section>
  );

  return (
    <div className="help-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="help-sheet" role="dialog" aria-modal="true" aria-label={t`Trợ giúp và phím tắt`}>
        <div className="hs-head">
          <h2><Trans>Trợ giúp</Trans></h2>
          <button type="button" className="btn ghost icon" aria-label={t`Đóng trợ giúp`} onClick={onClose}>×</button>
        </div>
        <div className="hs-cols">
          <div className="hs-col">
            {canEdit && (
              <section>
                <h3><Trans>Bắt đầu nhanh</Trans></h3>
                <dl className="hs-steps">
                  <div><dt><Trans>Thêm thẻ</Trans></dt><dd><Trans>Bấm Thêm thẻ ở thanh công cụ bên trái rồi bấm lên bảng.</Trans></dd></div>
                  <div><dt><Trans>Sửa thẻ</Trans></dt><dd><Trans>Nhấp đúp vào thẻ, hoặc chọn thẻ rồi bấm Sửa ở thanh phía trên thẻ. Gõ tên và mô tả, rồi bấm Xong.</Trans></dd></div>
                  <div>
                    <dt><Trans>Nối hai thẻ</Trans></dt>
                    <dd>
                      {coarse
                        ? <Trans>Chạm vào một thẻ, bấm Nối ở thanh phía trên thẻ, rồi chạm vào thẻ kia.</Trans>
                        : <Trans>Rê chuột lên thẻ để thấy dấu + ở bốn cạnh. Kéo dấu + sang thẻ kia để nối; bấm dấu + để tạo luôn một thẻ nối tiếp.</Trans>}
                    </dd>
                  </div>
                  <div><dt><Trans>Trạng thái, nhãn, màu</Trans></dt><dd><Trans>Chọn thẻ rồi bấm Màu hoặc Trạng thái ở thanh phía trên thẻ. Nhãn: kéo một chip ở thanh đáy thả vào thẻ.</Trans></dd></div>
                  <div><dt><Trans>Lọc thẻ</Trans></dt><dd><Trans>Bấm một chip ở thanh đáy: thẻ không khớp mờ đi. Bấm lại để bỏ lọc.</Trans></dd></div>
                  <div>
                    <dt><Trans>Việc khác</Trans></dt>
                    <dd>
                      {coarse
                        ? <Trans>Chọn thẻ rồi bấm ⋯ ở thanh phía trên thẻ để đổi bậc, hình dạng, khoá, nhân bản, xoá.</Trans>
                        : <Trans>Chuột phải vào thẻ, khung hoặc dây nối (hoặc bấm ⋯ trên thẻ đang chọn) để đổi bậc, hình dạng, khoá, xếp cây.</Trans>}
                    </dd>
                  </div>
                </dl>
              </section>
            )}
            <section>
              <h3><Trans>Đi lại trên bảng</Trans></h3>
              <Gestures coarse={coarse} wheelMode={wheelMode} />
            </section>
            {/* Mẹo theo ngữ cảnh (CoachTip.jsx) chỉ hiện một lần; đây là chỗ xem
                lại cả loạt, và cũng là chỗ bật lại sau khi đã bấm "Tắt mẹo". */}
            {canEdit && onReplayTips && (
              <section className="hs-replay">
                <button type="button" className="btn" onClick={onReplayTips}><Trans>Xem lại hướng dẫn nhanh</Trans></button>
                <p className="hs-note">
                  {tipsOff
                    ? <Trans>Mẹo đang tắt. Bấm nút này để bật lại và xem lần lượt các mẹo cho người mới.</Trans>
                    : <Trans>Hiện lại lần lượt các mẹo cho người mới ngay trên bảng.</Trans>}
                </p>
              </section>
            )}
          </div>
          <div className="hs-col">
            {table(t`Phím tắt: công cụ`, tools)}
            {table(t`Phím tắt: thẻ`, cards)}
            {table(t`Phím tắt: bảng`, board)}
            <p className="hs-note"><Trans>Trên máy Mac, dùng ⌘ thay cho Ctrl.</Trans></p>
          </div>
        </div>
      </div>
    </div>
  );
}
