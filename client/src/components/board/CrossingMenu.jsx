import { useRef } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { usePopoverPosition } from "../../lib/usePopoverPosition.js";

// Hai hình nhỏ minh họa kiểu cầu: dây ngang vượt qua dây dọc.
function CutIcon() {
  return (
    <svg width="28" height="16" viewBox="0 0 28 16" aria-hidden="true">
      <path d="M14 1 V5.5 M14 10.5 V15" stroke="currentColor" strokeWidth="1.4" fill="none" />
      <path d="M2 8 H26" stroke="currentColor" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

function ArcIcon() {
  return (
    <svg width="28" height="16" viewBox="0 0 28 16" aria-hidden="true">
      <path d="M14 1 V15" stroke="currentColor" strokeWidth="1.4" fill="none" />
      <path d="M2 10 H9 A5 5 0 0 1 19 10 H26" stroke="currentColor" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

// Menu ở giao điểm hai dây: chọn dây nào vượt lên (vẽ cầu), kiểu cầu, hoặc bỏ
// cầu. `bridge` là { owner, style } của cặp, hoặc null khi chưa có cầu.
// `onPreview(id | null)`: lựa chọn đang được rê chuột/focus, để bảng làm sáng
// đúng dây đó trước khi bấm.
export default function CrossingMenu({ x, y, edges, labelOf, bridge, onBridge, onStyle, onClear, onClose, onPreview }) {
  const { t } = useLingui();
  const ref = useRef(null);
  const pos = usePopoverPosition(ref, x, y);
  useCloseOnOutside(ref, onClose, { capture: true });
  const owner = bridge?.owner ?? null;

  return (
    <div className="badge-editor crossing-menu" ref={ref} style={pos} onPointerDown={(e) => e.stopPropagation()} role="menu" aria-label={t`Cầu vượt`}>
      <div className="eyebrow"><Trans>Dây nào vượt lên?</Trans></div>
      {edges.map((edge) => {
        const on = owner != null && String(owner) === String(edge.id);
        return (
          <button
            key={edge.id}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            className={"cm-option" + (on ? " on" : "")}
            onClick={() => (on ? onClose() : onBridge(edge.id))}
            onMouseEnter={() => onPreview(edge.id)}
            onMouseLeave={() => onPreview(null)}
            onFocus={() => onPreview(edge.id)}
            onBlur={() => onPreview(null)}
          >
            {labelOf(edge)}
          </button>
        );
      })}
      {bridge && (
        <>
          <div className="eyebrow cm-eyebrow-gap"><Trans>Kiểu cầu</Trans></div>
          <div className="em-toggle-group" role="radiogroup" aria-label={t`Kiểu cầu`}>
            <button
              type="button" role="radio" aria-checked={bridge.style === "cut"}
              className={"em-icon-btn cm-style" + (bridge.style === "cut" ? " on" : "")}
              data-bridge-style="cut"
              title={t`Viền nền: dây dưới đứt quanh dây trên, đẹp ở mọi góc cắt`}
              onClick={() => onStyle("cut")}
            >
              <CutIcon /><span><Trans>Viền nền</Trans></span>
            </button>
            <button
              type="button" role="radio" aria-checked={bridge.style === "arc"}
              className={"em-icon-btn cm-style" + (bridge.style === "arc" ? " on" : "")}
              data-bridge-style="arc"
              title={t`Vòm: dây trên nhảy qua, hợp với hai đoạn thẳng cắt vuông góc`}
              onClick={() => onStyle("arc")}
            >
              <ArcIcon /><span><Trans>Vòm</Trans></span>
            </button>
          </div>
          <button type="button" role="menuitem" className="cm-option cm-clear" onClick={onClear}>
            <Trans>Bỏ cầu, để hai dây cắt thẳng</Trans>
          </button>
        </>
      )}
    </div>
  );
}
