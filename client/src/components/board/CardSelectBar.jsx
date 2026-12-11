import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trans, useLingui } from "@lingui/react/macro";
import { BADGE_PALETTE, colorVar } from "../../lib/badges.js";
import { IconStatus } from "./icons.jsx";
import { QePop } from "./QuickEditBar.jsx";
import { useFollowCard } from "../../lib/useFollowCard.js";

// Thanh thao tác của MỘT thẻ đang chọn: Sửa, Nối, Màu, Trạng thái và "⋯" (mở
// menu chuột phải). Trước đây mọi việc này đều nằm sau một cử chỉ không nhìn
// thấy — nhấp đúp để sửa, rê chuột để thấy dấu + nối thẻ, chuột phải để đổi màu
// — nên người mới chọn được thẻ rồi không biết làm gì tiếp, và màn cảm ứng thì
// không có rê chuột lẫn chuột phải.
//
// Ở lớp nổi của trang và bám theo thẻ như thanh sửa nhanh (QuickEditBar.jsx,
// lib/useFollowCard.js); mượn nút, bảng chọn và ô màu của thanh đó (.qe-*).
// Chỉ hiện khi đúng một thẻ được chọn (BoardCanvas.jsx quyết định qua prop
// `solo` của IdeaCard). Màu và trạng thái có hiệu lực ngay.

// Khe tới thẻ: bốn dấu + nối thẻ chiếm 20px sát viền (connectors.css), và chúng
// luôn hiện trên thẻ đang chọn một mình.
const GAP = 28;

const svg = (children) => <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const I = {
  edit: svg(<path d="M4 16l.6-3.2L13.4 4a1.4 1.4 0 0 1 2 0l.6.6a1.4 1.4 0 0 1 0 2L7.2 15.4 4 16Z" />),
  link: svg(<><circle cx="5.5" cy="5.5" r="2.2" /><circle cx="14.5" cy="14.5" r="2.2" /><path d="M7.2 7.2l5.6 5.6" /></>),
  color: svg(<><path d="M10 3.5a6.5 6.5 0 1 0 0 13c1 0 1.5-.7 1.5-1.4 0-1.2-1-1.3-1-2.3 0-.8.6-1.3 1.4-1.3H14a2.5 2.5 0 0 0 2.5-2.5C16.5 6 13.6 3.5 10 3.5Z" /><circle cx="6.8" cy="9" r="1" fill="currentColor" /><circle cx="9" cy="6.5" r="1" fill="currentColor" /></>),
  more: svg(<><circle cx="5" cy="10" r="1" fill="currentColor" /><circle cx="10" cy="10" r="1" fill="currentColor" /><circle cx="15" cy="10" r="1" fill="currentColor" /></>)
};

export default function CardSelectBar({ node, cardEl, statuses, palette, h }) {
  const { t } = useLingui();
  const [open, setOpen] = useState(null);
  const barRef = useRef(null);
  useFollowCard(barRef, cardEl, GAP);

  // Bảng chọn đang mở thì bấm ra ngoài thanh là đóng. Pha capture: thẻ và bảng
  // gọi stopPropagation trên pointerdown.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!barRef.current?.contains(e.target)) setOpen(null); };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);

  const status = statuses.find((s) => s.id === node.statusId);
  const colors = [...BADGE_PALETTE, ...palette.map((p) => `pal-${p.id}`)];
  const toggle = (name) => setOpen((cur) => (cur === name ? null : name));
  const stop = (e) => e.stopPropagation();
  const setStatus = (id) => { h.applyStatus(node.id, id); setOpen(null); };
  const setColor = (color) => { h.applyColor(node.id, color); setOpen(null); };

  return createPortal(
    // Thanh là con (React) của thẻ: cú bấm lên nó không được nổi lên thành cú
    // kéo thẻ, cú chọn lại thẻ hay cú nhấp đúp mở ô sửa.
    <div className="sel-bar float-bar" role="toolbar" aria-label={t`Thao tác với thẻ đang chọn`} data-tip-side="top" ref={barRef} onPointerDown={stop} onDoubleClick={stop} onClick={stop} onContextMenu={stop}>
      {!node.locked && (
        <button type="button" className="qe-btn" title={t`Sửa tên và mô tả (nhấp đúp vào thẻ)`} onClick={() => h.edit(node.id)}>{I.edit}<Trans>Sửa</Trans></button>
      )}
      <button type="button" className="qe-btn" title={t`Nối thẻ này với một thẻ khác: bấm rồi chọn thẻ muốn nối tới`} onClick={() => h.linkFrom(node.id)}>{I.link}<Trans>Nối</Trans></button>
      <span className="float-sep" />
      <span className="qe-anchor">
        <button type="button" className={"qe-btn" + (open === "color" ? " open" : "")} aria-expanded={open === "color"} onClick={() => toggle("color")}>
          {node.color ? <span className="dot big" style={{ background: colorVar(node.color) }} /> : I.color}<Trans>Màu</Trans>
          <span className="qe-caret">▾</span>
        </button>
        {open === "color" && (
          <QePop>
            <div className="qe-sws">
              <button type="button" className={"qe-sw none" + (!node.color ? " on" : "")} title={t`Không màu`} aria-label={t`Không màu`} onClick={() => setColor(null)} />
              {colors.map((c) => (
                <button key={c} type="button" className={"qe-sw" + (node.color === c ? " on" : "")} style={{ background: colorVar(c) }} aria-label={c} onClick={() => setColor(c)} />
              ))}
            </div>
          </QePop>
        )}
      </span>
      <span className="qe-anchor">
        <button type="button" className={"qe-btn" + (open === "status" ? " open" : "")} aria-expanded={open === "status"} onClick={() => toggle("status")}>
          {status ? <><span className="dot" style={{ background: colorVar(status.color) }} />{status.name}</> : <><IconStatus /><Trans>Trạng thái</Trans></>}
          <span className="qe-caret">▾</span>
        </button>
        {open === "status" && (
          <QePop>
            <div className="qe-chips">
              {statuses.map((s) => (
                <button key={s.id} type="button" className={"qe-opt" + (node.statusId === s.id ? " on" : "")} onClick={() => setStatus(s.id)}>
                  <span className="dot" style={{ background: colorVar(s.color) }} />{s.name}
                </button>
              ))}
              <button type="button" className={"qe-opt" + (node.statusId == null ? " on" : "")} onClick={() => setStatus(null)}><Trans>Không trạng thái</Trans></button>
            </div>
          </QePop>
        )}
      </span>
      <span className="float-sep" />
      {/* Menu chuột phải của thẻ (bậc, hình dạng, khoá, nhân bản, xoá…), mở ngay
          dưới nút này. Màn cảm ứng không có chuột phải nên đây là lối duy nhất. */}
      <button type="button" className="qe-btn" title={t`Thao tác khác: bậc, hình dạng, khoá, nhân bản, xoá`} aria-label={t`Thao tác khác`}
        onClick={(e) => { setOpen(null); h.contextMenu(e, node.id); }}>{I.more}</button>
    </div>,
    document.body
  );
}
