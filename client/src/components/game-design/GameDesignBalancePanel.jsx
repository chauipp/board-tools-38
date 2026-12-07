import { useEffect, useRef, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { BALANCE_TEMPLATES, appendBalanceTemplate, balanceCurveTable, balanceHealth, balanceResult, balanceVariables, balanceWarnings, normalizeGameDesignBalance } from "../../lib/game-design.js";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { mergeEditedKeys } from "../../lib/game-design-form.js";
import { DropWarning } from "./sections/ListEditor.jsx";
import { BALANCE_TEMPLATE_LABELS, balanceText, label } from "./labels.js";
import { newId } from "../../lib/new-id.js";
import { GAME_DESIGN_BALANCE_LIMITS } from "../../../../shared/game-design-limits.js";

function newMetric() { return { id: newId("metric"), key: "", name: "", value: "", min: "", max: "", unit: "", formula: "", cardIds: [] }; }
function newCurve(metrics) { return { id: newId("curve"), name: "Level progression", metricKey: metrics[0]?.key || "", start: "1", end: "10", steps: 10, mode: "linear" }; }

export default function GameDesignBalancePanel({ balance, nodes, canEdit, onSave, onClose, outsideRef }) {
  const { t, i18n } = useLingui();
  const [local, setLocal] = useState(() => normalizeGameDesignBalance(balance, nodes));
  const [dirty, setDirty] = useState(false); const panelRef = useRef(null);
  // Đang sửa dở thì không nạp lại khi board đổi (R21-5); Lưu chỉ ghi phần mình
  // đã sửa so với bản nạp — xem GameDesignFlowPanel, lib/game-design-form.js.
  const dirtyRef = useRef(false); dirtyRef.current = dirty;
  const loadedRef = useRef(balance);
  useEffect(() => {
    if (dirtyRef.current) return;
    loadedRef.current = balance;
    setLocal(normalizeGameDesignBalance(balance, nodes));
    setDirty(false);
  }, [balance, nodes]);
  // Kết quả của chỉ số công thức, không phải ô Giá trị thô (U-24).
  const vars = balanceVariables(local.metrics);
  const health = balanceHealth(local, nodes);
  const change = (id, patch) => { setLocal((current) => ({ ...current, metrics: current.metrics.map((item) => item.id === id ? { ...item, ...patch } : item) })); setDirty(true); };
  const changeCurve = (id, patch) => { setLocal((current) => ({ ...current, curves: current.curves.map((item) => item.id === id ? { ...item, ...patch } : item) })); setDirty(true); };
  const save = () => {
    const norm = (value) => normalizeGameDesignBalance(value, nodes);
    onSave(mergeEditedKeys({ mine: norm(local), loaded: norm(loadedRef.current), current: norm(balance) }));
    setDirty(false);
  };
  const close = () => { if (dirty && canEdit) save(); onClose(); };
  useCloseOnOutside(outsideRef || panelRef, close);
  return <section className="gd-balance-panel" ref={panelRef} onPointerDown={(event) => event.stopPropagation()}>
    <div className="gd-panel-head"><div><span className="gd-kicker"><Trans>Balance & progression</Trans></span><h2><Trans>Balance sheet</Trans></h2></div><button aria-label={t`Đóng Balance sheet`} className="btn ghost icon" type="button" onClick={onClose}>×</button></div>
    <p className="gd-handoff-help"><Trans>Công thức nhận số, key và + − × ÷. Ví dụ: <code>damage * 1.2</code>.</Trans></p>
    {health.length > 0 && <section className="gd-balance-health"><strong><Trans>Balance health</Trans></strong>{health.map((warning) => <p className="gd-balance-warning" key={warning}>⚠ {balanceText(i18n, warning)}</p>)}</section>}
    {canEdit && <div className="gd-balance-templates"><span><Trans>Template nhanh</Trans></span>{BALANCE_TEMPLATES.map((template) => <button className="btn ghost" type="button" key={template.id} onClick={() => { setLocal((current) => appendBalanceTemplate(current, template.id, nodes)); setDirty(true); }}>+ {label(i18n, BALANCE_TEMPLATE_LABELS, template.id, template.label)}</button>)}</div>}
    {local.metrics.map((item, index) => { const result = balanceResult(item, vars); const warnings = balanceWarnings(item, vars); return <article className="gd-detail-item" key={item.id}><div className="gd-detail-item-head"><strong><Trans>Chỉ số {index + 1}</Trans></strong>{canEdit && <button className="gd-detail-remove danger" onClick={() => { setLocal((current) => ({ ...current, metrics: current.metrics.filter((entry) => entry.id !== item.id), curves: current.curves.filter((curve) => curve.metricKey !== item.key) })); setDirty(true); }}><Trans>Xóa</Trans></button>}</div>
      {canEdit && <DropWarning item={item} identity="key" identityLabel={t`Key công thức`} blank={newMetric()} />}
      {canEdit && item.key && <DropWarning item={item} identity="name" identityLabel={t`Tên chỉ số`} blank={newMetric()} />}
      {[['key',t`Key công thức`],['name',t`Tên chỉ số`],['value',t`Giá trị`],['min',t`Tối thiểu`],['max',t`Tối đa`],['unit',t`Đơn vị`],['formula',t`Công thức`]].map(([key,label]) => <label key={key}>{label}<input maxLength={GAME_DESIGN_BALANCE_LIMITS.text} value={item[key]} disabled={!canEdit} onChange={(event) => change(item.id, { [key]: key === 'key' ? event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') : event.target.value })} /></label>)}
      <p className={result.error ? "gd-balance-error" : "gd-balance-result"}>{result.error ? balanceText(i18n, result.error) : t`Kết quả: ${typeof result.value === "number" ? Number(result.value.toFixed(4)) : result.value ?? "—"} ${item.unit}`}</p>
      {warnings.map((warning) => <p className="gd-balance-warning" key={warning}>⚠ {balanceText(i18n, warning)}</p>)}
      <label><Trans>Thẻ liên quan</Trans><select multiple value={item.cardIds} disabled={!canEdit} onChange={(event) => change(item.id, { cardIds: Array.from(event.target.selectedOptions, (option) => option.value) })}>{nodes.map((node) => <option key={node.id} value={String(node.id)}>{node.title || t`Thẻ ${node.id}`}</option>)}</select><span className="gd-field-help"><Trans>Giữ Ctrl/Cmd để chọn nhiều thẻ.</Trans></span></label>
    </article>; })}
    <section className="gd-balance-curves"><div className="gd-detail-section-head"><div><span className="gd-kicker"><Trans>Progression simulator</Trans></span><h3><Trans>Curve level & economy</Trans></h3></div></div><p className="gd-field-help"><Trans>Tạo bảng tăng trưởng theo level, wave hoặc mốc economy. Curve được lưu cùng Balance sheet.</Trans></p>
      {local.curves.length === 0 && <p className="gd-detail-empty"><Trans>Chưa có curve. Thêm một metric trước, rồi tạo curve để mô phỏng progression.</Trans></p>}
      {local.curves.map((curve) => { const table = balanceCurveTable(curve); const metric = local.metrics.find((item) => item.key === curve.metricKey); return <article className="gd-detail-item gd-balance-curve" key={curve.id}><div className="gd-detail-item-head"><strong>{curve.name || t`Curve mới`}</strong>{canEdit && <button className="gd-detail-remove danger" type="button" onClick={() => { setLocal((current) => ({ ...current, curves: current.curves.filter((item) => item.id !== curve.id) })); setDirty(true); }}><Trans>Xóa</Trans></button>}</div>
        <label><Trans>Tên curve</Trans><input maxLength={GAME_DESIGN_BALANCE_LIMITS.text} value={curve.name} disabled={!canEdit} onChange={(event) => changeCurve(curve.id, { name: event.target.value })} /></label>
        <label><Trans>Metric</Trans><select value={curve.metricKey} disabled={!canEdit} onChange={(event) => changeCurve(curve.id, { metricKey: event.target.value })}>{local.metrics.map((item) => <option key={item.key} value={item.key}>{item.name} ({item.key})</option>)}</select></label>
        <div className="gd-curve-fields"><label><Trans>Điểm đầu</Trans><input inputMode="decimal" value={curve.start} disabled={!canEdit} onChange={(event) => changeCurve(curve.id, { start: event.target.value })} /></label><label><Trans>Điểm cuối</Trans><input inputMode="decimal" value={curve.end} disabled={!canEdit} onChange={(event) => changeCurve(curve.id, { end: event.target.value })} /></label><label><Trans>Số mốc</Trans><input type="number" min="2" max="200" value={curve.steps} disabled={!canEdit} onChange={(event) => changeCurve(curve.id, { steps: event.target.value })} /></label><label><Trans>Kiểu</Trans><select value={curve.mode} disabled={!canEdit} onChange={(event) => changeCurve(curve.id, { mode: event.target.value })}><option value="linear">{t`Linear`}</option><option value="exponential">{t`Exponential`}</option></select></label></div>
        {table.error ? <p className="gd-balance-error">{balanceText(i18n, table.error)}</p> : <div className="gd-curve-table-wrap"><table className="gd-curve-table"><thead><tr><th><Trans>Mốc</Trans></th><th>{metric?.name || curve.metricKey}{metric?.unit ? ` (${metric.unit})` : ""}</th></tr></thead><tbody>{table.rows.map((row) => <tr key={row.step}><td>{row.step}</td><td>{row.value}</td></tr>)}</tbody></table></div>}
      </article>; })}
      {canEdit && <button className="btn ghost gd-balance-add" type="button" disabled={!local.metrics.length || local.curves.length >= GAME_DESIGN_BALANCE_LIMITS.curves} onClick={() => { setLocal((current) => ({ ...current, curves: [...current.curves, newCurve(current.metrics)] })); setDirty(true); }}><Trans>+ Thêm progression curve</Trans></button>}
    </section>
    {canEdit && <><button className="btn ghost gd-balance-add" type="button" disabled={local.metrics.length >= GAME_DESIGN_BALANCE_LIMITS.metrics} onClick={() => { setLocal((current) => ({ ...current, metrics: [...current.metrics, newMetric()] })); setDirty(true); }}><Trans>+ Thêm chỉ số</Trans></button><button className="btn gd-save" type="button" onClick={save}><Trans>Lưu Balance sheet</Trans></button></>}
  </section>;
}
