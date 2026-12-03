import { Trans, useLingui } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { TEAM_HANDOFF_TEAMS } from "../../../lib/game-design.js";
import { TEAM_LABELS, label } from "../labels.js";
import { CollapsibleSection } from "./ListEditor.jsx";
import { GAME_DESIGN_HANDOFF_LIMITS } from "../../../../../shared/game-design-limits.js";

const HANDOFF_STATUS_LABELS = { draft: msg`Bản nháp`, ready: msg`Sẵn sàng bàn giao`, "handed-off": msg`Đã bàn giao` };
const ASSET_HANDOFF_FIELDS = [
  ["brief", msg`Brief`],
  ["requirements", msg`Asset requirements`],
  ["references", msg`Reference`],
  ["format", msg`Format`],
  ["naming", msg`Naming convention`]
];

export function TeamHandoffSection({ handoff, canEdit, collapsed, onToggle, onChange }) {
  const { t, i18n } = useLingui();
  const DEV_FIELDS = [["notes", t`Ghi chú bàn giao`]];
  function replace(team, patch) { onChange({ ...handoff, [team.id]: { ...handoff[team.id], ...patch } }); }
  return (
    <CollapsibleSection className="gd-team-handoff" bodyClassName="gd-team-handoff-list" title={t`Team handoff`} collapsed={collapsed} onToggle={onToggle}>
      <p className="gd-detail-empty"><Trans>Brief riêng cho từng team. Chọn “Đã bàn giao” sau khi bạn đã gửi tài liệu.</Trans></p>
      {TEAM_HANDOFF_TEAMS.map((team) => {
        const item = handoff[team.id];
        const fields = team.id === "dev" ? DEV_FIELDS : ASSET_HANDOFF_FIELDS.map(([field, text]) => [field, i18n._(text)]);
        return (
          <article className="gd-team-handoff-item" key={team.id}>
            <div className="gd-team-handoff-head">
              <strong>{label(i18n, TEAM_LABELS, team.id, team.label)}</strong>
              <span className={`gd-handoff-status status-${item.status}`}>{HANDOFF_STATUS_LABELS[item.status] && i18n._(HANDOFF_STATUS_LABELS[item.status])}</span>
            </div>
            <label>
              <Trans>Trạng thái</Trans>
              <select value={item.status} disabled={!canEdit} onChange={(event) => replace(team, { status: event.target.value })}>
                <option value="draft">{t`Bản nháp`}</option>
                <option value="ready">{t`Sẵn sàng bàn giao`}</option>
                <option value="handed-off">{t`Đã bàn giao`}</option>
              </select>
            </label>
            <label>
              <Trans>Người nhận</Trans>
              <input maxLength={GAME_DESIGN_HANDOFF_LIMITS.text} value={item.owner} disabled={!canEdit} onChange={(event) => replace(team, { owner: event.target.value })} />
            </label>
            <label>
              <Trans>Ngày bàn giao</Trans>
              <input
                maxLength={GAME_DESIGN_HANDOFF_LIMITS.text}
                value={item.handedOffAt}
                placeholder="YYYY-MM-DD"
                disabled={!canEdit}
                onChange={(event) => replace(team, { handedOffAt: event.target.value })}
              />
            </label>
            {fields.map(([field, fieldLabel]) => (
              <label key={field}>
                {fieldLabel}
                <textarea rows={2} maxLength={GAME_DESIGN_HANDOFF_LIMITS.text} value={item[field]} disabled={!canEdit} onChange={(event) => replace(team, { [field]: event.target.value })} />
              </label>
            ))}
          </article>
        );
      })}
    </CollapsibleSection>
  );
}
