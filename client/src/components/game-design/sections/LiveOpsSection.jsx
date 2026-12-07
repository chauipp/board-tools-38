import { Trans, useLingui } from "@lingui/react/macro";
import { CollapsibleSection } from "./ListEditor.jsx";
import { GAME_DESIGN_LIVE_OPS_LIMITS } from "../../../../../shared/game-design-limits.js";

export function LiveOpsSection({ liveOps, canEdit, collapsed, onToggle, onChange }) {
  const { t } = useLingui();
  const change = (patch) => onChange({ ...liveOps, ...patch });
  return (
    <CollapsibleSection className="gd-live-ops-section" title={t`Live tuning & rollout`} collapsed={collapsed} onToggle={onToggle}>
      <label>
        <Trans>Tuning notes</Trans>
        <textarea
          rows={3}
          maxLength={GAME_DESIGN_LIVE_OPS_LIMITS.text}
          value={liveOps.tuningNotes}
          disabled={!canEdit}
          placeholder={t`Thay đổi cân bằng hoặc vận hành sẽ lên live…`}
          onChange={(event) => change({ tuningNotes: event.target.value })}
        />
      </label>
      <label>
        <Trans>Version / build</Trans>
        <input maxLength={GAME_DESIGN_LIVE_OPS_LIMITS.text} value={liveOps.version} disabled={!canEdit} placeholder={t`Ví dụ: 1.4.0`} onChange={(event) => change({ version: event.target.value })} />
      </label>
      <label>
        <Trans>Feature flag</Trans>
        <input
          maxLength={GAME_DESIGN_LIVE_OPS_LIMITS.text}
          value={liveOps.featureFlag}
          disabled={!canEdit}
          placeholder={t`Ví dụ: dash_cooldown_v2`}
          onChange={(event) => change({ featureFlag: event.target.value })}
        />
      </label>
      <label>
        <Trans>Rollout (%)</Trans>
        <input
          inputMode="numeric"
          maxLength={3}
          value={liveOps.rolloutPercent}
          disabled={!canEdit}
          placeholder="0–100"
          onChange={(event) => change({ rolloutPercent: event.target.value })}
        />
      </label>
      <label>
        <Trans>Audience / segment</Trans>
        <input
          maxLength={GAME_DESIGN_LIVE_OPS_LIMITS.text}
          value={liveOps.audience}
          disabled={!canEdit}
          placeholder={t`Ví dụ: Người chơi mới`}
          onChange={(event) => change({ audience: event.target.value })}
        />
      </label>
      <label>
        <Trans>Trạng thái</Trans>
        <select value={liveOps.status} disabled={!canEdit} onChange={(event) => change({ status: event.target.value })}>
          <option value="planned">{t`Planned`}</option>
          <option value="running">{t`Running`}</option>
          <option value="paused">{t`Paused`}</option>
          <option value="full">{t`Full rollout`}</option>
          <option value="rolled-back">{t`Rolled back`}</option>
        </select>
      </label>
      <label>
        <Trans>Rollback plan</Trans>
        <textarea
          rows={2}
          maxLength={GAME_DESIGN_LIVE_OPS_LIMITS.text}
          value={liveOps.rollbackPlan}
          disabled={!canEdit}
          placeholder={t`Điều kiện dừng và cách quay lại an toàn…`}
          onChange={(event) => change({ rollbackPlan: event.target.value })}
        />
      </label>
    </CollapsibleSection>
  );
}
