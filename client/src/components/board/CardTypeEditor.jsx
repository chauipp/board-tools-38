import { useRef, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { BADGE_PALETTE, colorVar } from "../../lib/badges.js";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { usePopoverPosition } from "../../lib/usePopoverPosition.js";
import { CUSTOM_CARD_TYPE_ICONS, CUSTOM_CARD_TYPE_LIMITS } from "../../../../shared/card-types.js";
import { CardTypeIcon } from "./card-type-ui.jsx";

// Popover tạo/sửa một loại thẻ tự tạo: tên, icon (bộ cố định) và màu (cùng bảng
// màu với trạng thái/nhãn). Cùng mặt kính và cách đóng với BadgeEditor.
export default function CardTypeEditor({ x, y, initial, submitLabel, onSubmit, onClose, onDelete }) {
  const { t } = useLingui();
  const [name, setName] = useState(initial?.name || "");
  const [icon, setIcon] = useState(initial?.icon || CUSTOM_CARD_TYPE_ICONS[0]);
  const [color, setColor] = useState(initial?.color || BADGE_PALETTE[5]);
  const ref = useRef(null);
  const pos = usePopoverPosition(ref, x, y);
  useCloseOnOutside(ref, onClose, { capture: true });

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit({ name: trimmed, icon, color });
  }

  return (
    <div className="badge-editor ct-type-editor" ref={ref} style={pos} onPointerDown={(e) => e.stopPropagation()}>
      <div className="ct-type-preview" style={{ "--ct-color": colorVar(color) }}>
        <span className="ct-chip"><CardTypeIcon icon={icon} size={12} />{name.trim() || t`Loại thẻ mới`}</span>
      </div>
      <input
        className="be-name"
        type="text"
        autoFocus
        maxLength={CUSTOM_CARD_TYPE_LIMITS.nameLen}
        value={name}
        placeholder={t`Tên loại thẻ`}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
      />
      <div className="ct-icon-grid" role="radiogroup" aria-label={t`Icon`}>
        {CUSTOM_CARD_TYPE_ICONS.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === icon}
            aria-label={id}
            className={"ct-icon-pick" + (id === icon ? " on" : "")}
            style={{ color: colorVar(color) }}
            onClick={() => setIcon(id)}
          >
            <CardTypeIcon icon={id} size={16} />
          </button>
        ))}
      </div>
      <div className="be-swatches">
        {BADGE_PALETTE.map((token, index) => (
          <button
            key={token}
            type="button"
            className={"be-swatch" + (token === color ? " on" : "")}
            style={{ background: colorVar(token) }}
            onClick={() => setColor(token)}
            title={t`Màu ${index + 1}`} aria-label={t`Màu ${index + 1}`}
          />
        ))}
      </div>
      <div className="be-actions">
        {onDelete && <button type="button" className="be-delete" onClick={onDelete} title={t`Xoá loại thẻ`}>🗑</button>}
        <button type="button" className="save-btn" onClick={submit}>{submitLabel}</button>
        <button type="button" className="cancel-btn" onClick={onClose}><Trans>Hủy</Trans></button>
      </div>
    </div>
  );
}
