import { Trans, useLingui } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { ItemFields, ListEditor } from "./ListEditor.jsx";
import { RelatedCards } from "./RelatedCards.jsx";
import { newId } from "../../../lib/new-id.js";
import { GAME_DESIGN_DECISION_LIMITS } from "../../../../../shared/game-design-limits.js";

const DECISION_FIELDS = [
  ["decision", msg`Quyết định`, "textarea"],
  ["rationale", msg`Lý do`, "textarea"],
  ["evidence", msg`Evidence / Playtest`, "textarea"],
  ["alternatives", msg`Phương án đã cân nhắc`, "textarea"],
  ["owner", msg`Người quyết định`, "textarea"],
  ["date", msg`Ngày quyết định`, "textarea"]
];

function newDecision() {
  return {
    id: newId("decision"),
    decision: "", rationale: "", evidence: "", alternatives: "", owner: "", date: "", status: "active", cardIds: []
  };
}

export function DecisionLogSection({ decisions, nodes, canEdit, collapsed, onToggle, onChange }) {
  const { t } = useLingui();
  return (
    <ListEditor
      title={t`Decision log`}
      items={decisions}
      itemLabel={t`Quyết định`}
      emptyText={t`Chưa có quyết định được ghi lại.`}
      addLabel={t`Thêm quyết định`}
      limit={GAME_DESIGN_DECISION_LIMITS.entries}
      newItem={newDecision}
      identity="decision"
      identityLabel={t`Quyết định`}
      canEdit={canEdit}
      collapsed={collapsed}
      onToggle={onToggle}
      onChange={onChange}
      renderItem={(item, patch) => <>
        <ItemFields fields={DECISION_FIELDS} item={item} canEdit={canEdit} maxLength={GAME_DESIGN_DECISION_LIMITS.text} onPatch={patch} />
        <label>
          <Trans>Trạng thái</Trans>
          <select value={item.status} disabled={!canEdit} onChange={(event) => patch({ status: event.target.value })}>
            <option value="active">{t`Đang áp dụng`}</option>
            <option value="replaced">{t`Đã thay thế`}</option>
          </select>
        </label>
        <RelatedCards value={item.cardIds} nodes={nodes} canEdit={canEdit} onChange={(cardIds) => patch({ cardIds })} />
      </>}
    />
  );
}
