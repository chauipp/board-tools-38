import { useEffect, useRef, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { emptyGameDesignBrief, normalizeGameDesignBrief } from "../../lib/game-design.js";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { mergeEditedKeys } from "../../lib/game-design-form.js";
import { DropWarning } from "./sections/ListEditor.jsx";
import { GAME_DESIGN_BRIEF_LIMITS } from "../../../../shared/game-design-limits.js";
import { newId } from "../../lib/new-id.js";

function newStage() {
  return { id: newId("brief"), title: "", experience: "", emotion: "" };
}

export default function GameDesignBriefPanel({ brief, canEdit, onSave, onClose, outsideRef }) {
  const { t } = useLingui();
  const [localBrief, setLocalBrief] = useState(() => normalizeGameDesignBrief(brief));
  const [dirty, setDirty] = useState(false);
  const panelRef = useRef(null);

  // Đang sửa dở thì không nạp lại (U-4, cùng mẫu R21-5): `brief` là object mới
  // sau mỗi lần board đổi, kể cả gói board:update của người khác. Lưu chỉ ghi
  // khoá mình đã sửa so với bản nạp, khoá còn lại lấy từ bản hiện hành.
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const loadedRef = useRef(brief);
  useEffect(() => {
    if (dirtyRef.current) return;
    loadedRef.current = brief;
    setLocalBrief(normalizeGameDesignBrief(brief));
    setDirty(false);
  }, [brief]);
  const change = (patch) => { setLocalBrief((current) => ({ ...current, ...patch })); setDirty(true); };
  const save = () => {
    const norm = normalizeGameDesignBrief;
    onSave(mergeEditedKeys({ mine: norm(localBrief), loaded: norm(loadedRef.current), current: norm(brief) }));
    setDirty(false);
  };
  // Trần của server (U-1): vượt là cả board không lưu được.
  const { text: textMax, stageText: stageMax, stages: stagesMax } = GAME_DESIGN_BRIEF_LIMITS;
  const closeFromOutside = () => { if (dirty && canEdit) save(); onClose(); };
  useCloseOnOutside(outsideRef || panelRef, closeFromOutside);

  return <div className="gd-brief-panel" ref={panelRef} onPointerDown={(event) => event.stopPropagation()}>
    <div className="gd-panel-head">
      <div><span className="gd-kicker"><Trans>Game context</Trans></span><h2><Trans>Game brief</Trans></h2></div>
      <button className="btn ghost icon" type="button" onClick={onClose} aria-label={t`Đóng Game brief`}>×</button>
    </div>
    <label><Trans>Genre</Trans>
      <input maxLength={textMax} value={localBrief.genre} disabled={!canEdit} onChange={(event) => change({ genre: event.target.value })} />
    </label>
    <label><Trans>Target audience</Trans>
      <textarea rows={2} maxLength={textMax} value={localBrief.targetAudience} disabled={!canEdit} onChange={(event) => change({ targetAudience: event.target.value })} />
    </label>
    <label><Trans>Player fantasy</Trans>
      <textarea rows={2} maxLength={textMax} value={localBrief.playerFantasy} disabled={!canEdit} onChange={(event) => change({ playerFantasy: event.target.value })} />
    </label>
    <div className="gd-journey-head"><span><Trans>Player journey</Trans></span>{canEdit && <button className="btn ghost gd-add-journey" type="button" disabled={localBrief.playerJourney.length >= stagesMax} onClick={() => change({ playerJourney: [...localBrief.playerJourney, newStage()] })}><Trans>+ Thêm giai đoạn</Trans></button>}</div>
    <div className="gd-journey-list">
      {localBrief.playerJourney.map((stage, index) => <section className="gd-journey-stage" key={stage.id}>
        <div className="gd-journey-stage-head"><strong><Trans>Giai đoạn {index + 1}</Trans></strong>{canEdit && <button className="gd-journey-remove danger" type="button" onClick={() => change({ playerJourney: localBrief.playerJourney.filter((item) => item.id !== stage.id) })}><Trans>Xóa</Trans></button>}</div>
        {canEdit && <DropWarning item={stage} identity="title" identityLabel={t`Title`} blank={newStage()} />}
        <label><Trans>Title</Trans><input maxLength={stageMax} value={stage.title} disabled={!canEdit} onChange={(event) => change({ playerJourney: localBrief.playerJourney.map((item) => item.id === stage.id ? { ...item, title: event.target.value } : item) })} /></label>
        <label><Trans>Experience</Trans><textarea rows={2} maxLength={stageMax} value={stage.experience} disabled={!canEdit} onChange={(event) => change({ playerJourney: localBrief.playerJourney.map((item) => item.id === stage.id ? { ...item, experience: event.target.value } : item) })} /></label>
        <label><Trans>Emotion</Trans><input maxLength={stageMax} value={stage.emotion} disabled={!canEdit} onChange={(event) => change({ playerJourney: localBrief.playerJourney.map((item) => item.id === stage.id ? { ...item, emotion: event.target.value } : item) })} /></label>
      </section>)}
    </div>
    {canEdit && <button className="btn gd-save" type="button" onClick={save}><Trans>Lưu Game brief</Trans></button>}
  </div>;
}
