import { useLingui } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { ItemFields, ListEditor } from "./ListEditor.jsx";
import { newId } from "../../../lib/new-id.js";
import { GAME_DESIGN_DETAIL_LIMITS } from "../../../../../shared/game-design-limits.js";

export const DETAIL_SECTIONS = [
  {
    key: "examples", title: msg`Examples`, addLabel: msg`Thêm ví dụ`, itemLabel: msg`Ví dụ`, emptyText: msg`Chưa có ví dụ.`, identity: "title", limit: GAME_DESIGN_DETAIL_LIMITS.examples,
    fields: [["title", msg`Tên ví dụ`, "input"], ["scenario", msg`Tình huống`, "textarea"], ["expectedResult", msg`Kết quả mong đợi`, "textarea"]]
  },
  {
    key: "failureStates", title: msg`Failure States`, addLabel: msg`Thêm failure state`, itemLabel: msg`Failure state`, emptyText: msg`Chưa có failure state.`, identity: "condition", limit: GAME_DESIGN_DETAIL_LIMITS.failureStates,
    fields: [
      ["condition", msg`Điều kiện thất bại`, "input"],
      ["playerFeedback", msg`Phản hồi cho người chơi`, "textarea"],
      ["recovery", msg`Cách phục hồi`, "textarea"]
    ]
  },
  {
    key: "tuningParameters", title: msg`Tuning Parameters`, addLabel: msg`Thêm parameter`, itemLabel: msg`Parameter`, emptyText: msg`Chưa có parameter.`, identity: "name", limit: GAME_DESIGN_DETAIL_LIMITS.tuningParameters,
    fields: [
      ["name", msg`Tên parameter`, "input"],
      ["defaultValue", msg`Giá trị mặc định`, "input"],
      ["min", msg`Tối thiểu`, "input"],
      ["max", msg`Tối đa`, "input"],
      ["unit", msg`Đơn vị`, "input"],
      ["note", msg`Ghi chú`, "textarea"]
    ]
  }
];

function newDetailItem(section) {
  const id = newId("detail");
  return { id, ...Object.fromEntries(section.fields.map(([key]) => [key, ""])) };
}

export function DetailSection({ section, items, canEdit, collapsed, onToggle, onAdd, onChange }) {
  const { i18n } = useLingui();
  return (
    <ListEditor
      title={i18n._(section.title)}
      items={items}
      itemLabel={i18n._(section.itemLabel)}
      emptyText={i18n._(section.emptyText)}
      addLabel={i18n._(section.addLabel)}
      limit={section.limit}
      newItem={() => newDetailItem(section)}
      identity={section.identity}
      identityLabel={i18n._(section.fields.find(([key]) => key === section.identity)[1])}
      canEdit={canEdit}
      collapsed={collapsed}
      onToggle={onToggle}
      onAdd={onAdd}
      onChange={onChange}
      renderItem={(item, patch) => <ItemFields fields={section.fields} item={item} canEdit={canEdit} maxLength={GAME_DESIGN_DETAIL_LIMITS.text} onPatch={patch} />}
    />
  );
}
