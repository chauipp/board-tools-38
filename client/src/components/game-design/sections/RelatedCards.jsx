import { Trans, useLingui } from "@lingui/react/macro";

export function RelatedCards({ value, nodes, canEdit, onChange, label }) {
  const { t } = useLingui();
  return (
    <label>
      {label ?? t`Thẻ liên quan`}
      <select multiple value={value} disabled={!canEdit} onChange={(event) => onChange(Array.from(event.target.selectedOptions, (option) => option.value))}>
        {nodes.map((item) => <option key={item.id} value={String(item.id)}>{item.title || t`Thẻ ${item.id}`}</option>)}
      </select>
      <span className="gd-field-help"><Trans>Giữ Ctrl/Cmd để chọn nhiều thẻ.</Trans></span>
    </label>
  );
}
