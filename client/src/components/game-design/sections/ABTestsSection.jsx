import { Trans, useLingui } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { ItemFields, ListEditor } from "./ListEditor.jsx";
import { newId } from "../../../lib/new-id.js";
import { GAME_DESIGN_AB_TEST_LIMITS } from "../../../../../shared/game-design-limits.js";

const AB_TEST_FIELDS = [
  ["hypothesis", msg`Giả thuyết`, "textarea"],
  ["control", msg`Control`, "input"],
  ["variant", msg`Variant`, "input"],
  ["primaryMetric", msg`Primary metric`, "input"],
  ["successCriteria", msg`Tiêu chí thành công`, "textarea"],
  ["segment", msg`Phân khúc người chơi`, "input"]
];

function newABTest() {
  return {
    id: newId("ab-test"),
    hypothesis: "", control: "", variant: "", primaryMetric: "", successCriteria: "", segment: "", status: "draft"
  };
}

export function ABTestsSection({ tests, canEdit, collapsed, onToggle, onChange }) {
  const { t } = useLingui();
  return (
    <ListEditor
      className="gd-ab-tests-section"
      title={t`A/B test hypotheses`}
      items={tests}
      itemLabel={t`A/B test`}
      emptyText={t`Chưa có giả thuyết A/B test.`}
      addLabel={t`Thêm hypothesis`}
      limit={GAME_DESIGN_AB_TEST_LIMITS.tests}
      newItem={newABTest}
      identity="hypothesis"
      identityLabel={t`Giả thuyết`}
      canEdit={canEdit}
      collapsed={collapsed}
      onToggle={onToggle}
      onChange={onChange}
      renderItem={(item, patch) => <>
        <ItemFields fields={AB_TEST_FIELDS} item={item} canEdit={canEdit} maxLength={GAME_DESIGN_AB_TEST_LIMITS.text} onPatch={patch} />
        <label>
          <Trans>Trạng thái</Trans>
          <select value={item.status} disabled={!canEdit} onChange={(event) => patch({ status: event.target.value })}>
            <option value="draft">{t`Draft`}</option>
            <option value="running">{t`Running`}</option>
            <option value="concluded">{t`Concluded`}</option>
            <option value="rejected">{t`Rejected`}</option>
          </select>
        </label>
      </>}
    />
  );
}
