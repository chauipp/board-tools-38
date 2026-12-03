import { useEffect, useRef, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { normalizeGameDesignFlow } from "../../lib/game-design.js";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { mergeEditedKeys } from "../../lib/game-design-form.js";
import { DropWarning } from "./sections/ListEditor.jsx";
import { GAME_DESIGN_FLOW_LIMITS } from "../../../../shared/game-design-limits.js";
import { newId } from "../../lib/new-id.js";

const LOOP_FIELDS = [["title", msg`Tên bước`], ["action", msg`Hành động người chơi`], ["outcome", msg`Kết quả / reward`], ["note", msg`Ghi chú`]];
const PROGRESSION_FIELDS = [["title", msg`Tên mốc`], ["objective", msg`Mục tiêu`], ["unlocks", msg`Mở khóa`], ["description", msg`Mô tả`], ["emotion", msg`Cảm xúc mong muốn`]];

function newItem(kind) {
  return kind === "loop"
    ? { id: newId(kind), title: "", action: "", outcome: "", note: "", cardIds: [] }
    : { id: newId(kind), title: "", objective: "", unlocks: "", description: "", emotion: "", cardIds: [] };
}

function ReferenceCards({ item, nodes, canEdit, onChange }) {
  const { t } = useLingui();
  return <label><Trans>Thẻ liên quan</Trans>
    <select multiple value={item.cardIds} disabled={!canEdit} onChange={(event) => onChange({ cardIds: Array.from(event.target.selectedOptions, (option) => option.value) })}>
      {nodes.map((node) => <option key={node.id} value={String(node.id)}>{node.title || t`Thẻ ${node.id}`}</option>)}
    </select>
    {nodes.length > 0 && <span className="gd-flow-reference-help"><Trans>Giữ Ctrl/Cmd để chọn nhiều thẻ.</Trans></span>}
  </label>;
}

function FlowSection({ title, kind, items, fields, nodes, canEdit, collapsed, onToggle, onChange }) {
  const { t, i18n } = useLingui();
  const replaceItem = (id, patch) => onChange(items.map((item) => item.id === id ? { ...item, ...patch } : item));
  // Cùng trần với normalizer và server (shared/game-design-limits.js). Thiếu
  // chốt này thì người dùng nhập được mục thứ 21/31 rồi mất nó lúc lưu
  // (review PR #8/#9) — chặn ngay từ nút thêm, trước khi kịp nhập gì.
  const limit = kind === "loop" ? GAME_DESIGN_FLOW_LIMITS.playerLoop : GAME_DESIGN_FLOW_LIMITS.progressionMap;
  return <section className="gd-flow-section">
    <div className="gd-flow-section-head">
      <button type="button" className="gd-flow-collapse" onClick={onToggle} aria-expanded={!collapsed}>{collapsed ? "▸" : "▾"} {title} <span>{items.length}</span></button>
      {canEdit && <button className="btn ghost gd-flow-add" type="button" disabled={items.length >= limit} onClick={() => onChange([...items, newItem(kind)])}>+ {kind === "loop" ? t`Thêm bước` : t`Thêm mốc`}</button>}
    </div>
    {!collapsed && <div className="gd-flow-list">
      {items.length === 0 && <p className="gd-flow-empty">{kind === "loop" ? t`Chưa có bước loop.` : t`Chưa có mốc progression.`}</p>}
      {items.map((item, index) => <article className="gd-flow-item" key={item.id}>
        <div className="gd-flow-item-head"><strong>{kind === "loop" ? t`Bước ${index + 1}` : t`Mốc ${index + 1}`}</strong>{canEdit && <button className="gd-journey-remove danger" type="button" onClick={() => onChange(items.filter((entry) => entry.id !== item.id))}><Trans>Xóa</Trans></button>}</div>
        {canEdit && <DropWarning item={item} identity="title" identityLabel={i18n._(fields[0][1])} blank={newItem(kind)} />}
        {fields.map(([field, label]) => <label key={field}>{i18n._(label)}
          {field === "action" || field === "outcome" || field === "note" || field === "description" ? <textarea rows={2} maxLength={GAME_DESIGN_FLOW_LIMITS.text} value={item[field]} disabled={!canEdit} onChange={(event) => replaceItem(item.id, { [field]: event.target.value })} /> : <input maxLength={GAME_DESIGN_FLOW_LIMITS.text} value={item[field]} disabled={!canEdit} onChange={(event) => replaceItem(item.id, { [field]: event.target.value })} />}
        </label>)}
        <ReferenceCards item={item} nodes={nodes} canEdit={canEdit} onChange={(patch) => replaceItem(item.id, patch)} />
      </article>)}
    </div>}
  </section>;
}

export default function GameDesignFlowPanel({ flow, nodes = [], canEdit, onSave, onClose, outsideRef }) {
  const { t } = useLingui();
  const [localFlow, setLocalFlow] = useState(() => normalizeGameDesignFlow(flow, nodes));
  const [dirty, setDirty] = useState(false);
  const [collapsed, setCollapsed] = useState({ loop: false, progression: false });
  const panelRef = useRef(null);
  const normalizedNodes = Array.isArray(nodes) ? nodes : [];

  // Đang sửa dở thì không nạp lại: `flow`/`nodes` đổi sau mỗi lần board đổi,
  // kể cả gói board:update của người khác, nạp lại là mất phần đang sửa (R21-5).
  // Lưu chỉ ghi phần mình đã sửa so với bản nạp (loadedRef), phần còn lại lấy
  // từ bản hiện hành — lib/game-design-form.js.
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const loadedRef = useRef(flow);
  useEffect(() => {
    if (dirtyRef.current) return;
    loadedRef.current = flow;
    setLocalFlow(normalizeGameDesignFlow(flow, Array.isArray(nodes) ? nodes : []));
    setDirty(false);
  }, [flow, nodes]);
  const change = (patch) => { setLocalFlow((current) => ({ ...current, ...patch })); setDirty(true); };
  const save = () => {
    const norm = (value) => normalizeGameDesignFlow(value, normalizedNodes);
    onSave(mergeEditedKeys({ mine: norm(localFlow), loaded: norm(loadedRef.current), current: norm(flow) }));
    setDirty(false);
  };
  const closeFromOutside = () => { if (dirty && canEdit) save(); onClose(); };
  useCloseOnOutside(outsideRef || panelRef, closeFromOutside);

  return <div className="gd-flow-panel" ref={panelRef} onPointerDown={(event) => event.stopPropagation()}>
    <div className="gd-panel-head"><div><span className="gd-kicker"><Trans>Game structure</Trans></span><h2><Trans>Game flow</Trans></h2></div><button className="btn ghost icon" type="button" onClick={onClose} aria-label={t`Đóng Game flow`}>×</button></div>
    <FlowSection title={t`Player Loop`} kind="loop" items={localFlow.playerLoop} fields={LOOP_FIELDS} nodes={normalizedNodes} canEdit={canEdit} collapsed={collapsed.loop} onToggle={() => setCollapsed((value) => ({ ...value, loop: !value.loop }))} onChange={(playerLoop) => change({ playerLoop })} />
    <FlowSection title={t`Progression Map`} kind="progression" items={localFlow.progressionMap} fields={PROGRESSION_FIELDS} nodes={normalizedNodes} canEdit={canEdit} collapsed={collapsed.progression} onToggle={() => setCollapsed((value) => ({ ...value, progression: !value.progression }))} onChange={(progressionMap) => change({ progressionMap })} />
    {canEdit && <button className="btn gd-save" type="button" onClick={save}><Trans>Lưu Game flow</Trans></button>}
  </div>;
}
