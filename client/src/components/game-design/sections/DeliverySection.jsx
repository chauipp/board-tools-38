import { Trans, useLingui } from "@lingui/react/macro";
import { CollapsibleSection } from "./ListEditor.jsx";
import { GAME_DESIGN_DELIVERY_LIMITS } from "../../../../../shared/game-design-limits.js";

export function DeliverySection({ delivery, canEdit, collapsed, onToggle, onChange }) {
  const { t } = useLingui();
  const change = (patch) => onChange({ ...delivery, ...patch });
  return (
    <CollapsibleSection className="gd-delivery-section" title={t`Delivery`} collapsed={collapsed} onToggle={onToggle}>
      <label>
        <Trans>Milestone</Trans>
        <input
          maxLength={GAME_DESIGN_DELIVERY_LIMITS.text}
          value={delivery.milestone}
          disabled={!canEdit}
          placeholder={t`Ví dụ: Vertical slice`}
          onChange={(event) => change({ milestone: event.target.value })}
        />
      </label>
      <label>
        <Trans>Assignee</Trans>
        <input
          maxLength={GAME_DESIGN_DELIVERY_LIMITS.text}
          value={delivery.assignee}
          disabled={!canEdit}
          placeholder={t`Người phụ trách triển khai`}
          onChange={(event) => change({ assignee: event.target.value })}
        />
      </label>
      <label>
        <Trans>Deadline</Trans>
        <input type="date" value={delivery.deadline} disabled={!canEdit} onChange={(event) => change({ deadline: event.target.value })} />
      </label>
      <label>
        <Trans>Mức blocker</Trans>
        <select value={delivery.blockerLevel} disabled={!canEdit} onChange={(event) => change({ blockerLevel: event.target.value })}>
          <option value="none">{t`Không có`}</option>
          <option value="risk">{t`Có rủi ro`}</option>
          <option value="blocked">{t`Đang bị chặn`}</option>
        </select>
      </label>
      <label>
        <Trans>Blocker / rủi ro</Trans>
        <textarea
          rows={2}
          maxLength={GAME_DESIGN_DELIVERY_LIMITS.text}
          value={delivery.blocker}
          disabled={!canEdit}
          placeholder={t`Điều gì đang chặn hoặc có thể làm trễ card?`}
          onChange={(event) => change({ blocker: event.target.value })}
        />
      </label>
    </CollapsibleSection>
  );
}
