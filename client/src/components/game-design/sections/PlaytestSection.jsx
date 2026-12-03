import { Trans, useLingui } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { CollapsibleSection, ItemFields } from "./ListEditor.jsx";
import { RelatedCards } from "./RelatedCards.jsx";
import { GAME_DESIGN_PLAYTEST_LIMITS } from "../../../../../shared/game-design-limits.js";

const PLAYTEST_FIELDS = [
  ["objective", msg`Mục tiêu test`, "textarea"],
  ["hypothesis", msg`Giả thuyết`, "textarea"],
  ["buildVersion", msg`Build / version`, "input"],
  ["playerGroup", msg`Nhóm người chơi`, "input"],
  ["testDate", msg`Ngày test`, "input"],
  ["observations", msg`Quan sát`, "textarea"],
  ["metrics", msg`Metrics`, "textarea"],
  ["playerFeedback", msg`Player feedback`, "textarea"],
  ["problemsFound", msg`Problems found`, "textarea"]
];

export function PlaytestSection({ session, nodes, canEdit, collapsed, onToggle, onChange }) {
  const { t } = useLingui();
  return (
    <CollapsibleSection title={t`Playtest session`} collapsed={collapsed} onToggle={onToggle}>
      <p className="gd-detail-empty"><Trans>Một thẻ Playtest tương ứng với một lần test.</Trans></p>
      <ItemFields fields={PLAYTEST_FIELDS} item={session} canEdit={canEdit} maxLength={GAME_DESIGN_PLAYTEST_LIMITS.text} onPatch={(patch) => onChange({ ...session, ...patch })} />
      <RelatedCards value={session.cardIds} nodes={nodes} canEdit={canEdit} onChange={(cardIds) => onChange({ ...session, cardIds })} />
    </CollapsibleSection>
  );
}
