import { useLingui } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { ItemFields, ListEditor } from "./ListEditor.jsx";
import { newId } from "../../../lib/new-id.js";

const ANALYTICS_FIELDS = [
  ["eventName", msg`Event name`, "input"],
  ["trigger", msg`Trigger`, "input"],
  ["properties", msg`Properties`, "textarea"],
  ["kpi", msg`KPI liên quan`, "input"],
  ["owner", msg`Owner`, "input"]
];

function newAnalyticsEvent() {
  return { id: newId("analytics"), eventName: "", trigger: "", properties: "", kpi: "", owner: "" };
}

export function AnalyticsSection({ events, canEdit, collapsed, onToggle, onChange }) {
  const { t } = useLingui();
  return (
    <ListEditor
      className="gd-analytics-section"
      title={t`Analytics events`}
      items={events}
      itemLabel={t`Event`}
      emptyText={t`Chưa có event cần tracking.`}
      addLabel={t`Thêm event`}
      limit={20}
      newItem={newAnalyticsEvent}
      identity="eventName"
      identityLabel={t`Event name`}
      canEdit={canEdit}
      collapsed={collapsed}
      onToggle={onToggle}
      onChange={onChange}
      renderItem={(item, patch) => <ItemFields fields={ANALYTICS_FIELDS} item={item} canEdit={canEdit} onPatch={patch} />}
    />
  );
}
