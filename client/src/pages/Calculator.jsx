import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Trans, useLingui } from "@lingui/react/macro";
import { getCalculator, saveCalculator } from "../lib/api.js";
import { useTheme } from "../lib/useTheme.js";
import LoadError from "../components/LoadError.jsx";
import LocaleToggle from "../components/LocaleToggle.jsx";
import { CALC_LIMITS, calcNumberFromInput } from "../../../shared/calculator-limits.js";
import { emptyCalcHistory, recordCalc, undoCalc, redoCalc, revertTyping, duelPreview, simulateDuel } from "../lib/calculator.js";
import "../styles/calculator.css";

export default function Calculator() {
  const { toggle: toggleTheme } = useTheme();
  const { t } = useLingui();
  const [calc, setCalc] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [duelResult, setDuelResult] = useState(null);
  const [history, setHistory] = useState(emptyCalcHistory);
  const fieldSnapshotRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    getCalculator()
      .then((data) => { if (!cancelled) setCalc(data); })
      .catch((e) => setLoadError(e.code || "UNKNOWN"));
    return () => { cancelled = true; };
  }, []);

  // Gõ một ký tự là một cú PUT. Gõ "1500" vào ô ngân sách trước đây bắn bốn
  // request chồng nhau, và không gì bảo đảm chúng về đúng thứ tự gửi đi — cú cũ
  // về sau sẽ ghi đè cú mới và con số tự lùi lại trước mắt người đang gõ.
  //
  // Gộp lại thành một cú sau 400ms không gõ nữa. Mốc thời gian gửi kèm là lúc
  // SỬA, không phải lúc gửi, để server bỏ được cú đã lỗi thời (xem
  // isStaleWrite trong server/calculator.js).
  const SAVE_DELAY_MS = 400;
  const saveTimerRef = useRef(null);
  const pendingRef = useRef(null);
  const saveSeqRef = useRef(0);

  const flushSaveRef = useRef(() => {});
  flushSaveRef.current = () => {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    const seq = ++saveSeqRef.current;
    saveCalculator(pending.state, pending.savedAt)
      // Chỉ cú mới nhất được quyền đổi đèn báo lỗi: một cú cũ về muộn và hỏng
      // không nên bật báo đỏ khi cú mới sau đó đã lưu xong xuôi.
      .then(() => { if (seq === saveSeqRef.current) setSaveError(null); })
      .catch(() => { if (seq === saveSeqRef.current) setSaveError(true); });
  };

  function saveNow(next) {
    pendingRef.current = { state: next, savedAt: Date.now() };
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => flushSaveRef.current(), SAVE_DELAY_MS);
  }

  // Rời trang trong lúc còn cú chờ thì gửi ngay, đừng nuốt mất thay đổi cuối.
  useEffect(() => () => {
    clearTimeout(saveTimerRef.current);
    flushSaveRef.current();
  }, []);

  function applyFieldChange(next) {
    setCalc(next);
    setDuelResult(null);
    saveNow(next);
  }

  function recordHistory(prevCalc) {
    setHistory((h) => recordCalc(h, prevCalc));
  }

  function commitAndSave(next) {
    recordHistory(calc);
    applyFieldChange(next);
  }

  function beginFieldEdit() {
    if (fieldSnapshotRef.current === null) fieldSnapshotRef.current = calc;
  }
  function endFieldEdit() {
    const snap = fieldSnapshotRef.current;
    fieldSnapshotRef.current = null;
    if (snap && JSON.stringify(snap) !== JSON.stringify(calc)) recordHistory(snap);
  }

  function applyHistoryStep(step) {
    if (!step) return;
    setHistory(step.history);
    applyFieldChange(step.state);
  }
  const undo = () => applyHistoryStep(undoCalc(history, calc));
  const redo = () => applyHistoryStep(redoCalc(history, calc));

  // Listener gắn một lần, gọi undo/redo của lượt render mới nhất qua ref.
  const onKeyDownRef = useRef(null);
  useEffect(() => {
    onKeyDownRef.current = function onKeyDown(e) {
      if (!e.ctrlKey && !e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      e.preventDefault();
      const isRedo = key === "y" || (key === "z" && e.shiftKey);
      // Đang gõ dở trong một ô (U-25): phần vừa gõ CHƯA thành một bước lịch sử
      // (chỉ thành khi rời ô), nên Ctrl+Z trước đây lùi bước TRƯỚC đó — xoá cả
      // dòng vừa thêm — hoặc không làm gì khi lịch sử trống. Giờ nó trả ô về
      // giá trị lúc bắt đầu gõ; phần vừa gõ vào hàng redo.
      const snap = fieldSnapshotRef.current;
      if (!isRedo && snap && JSON.stringify(snap) !== JSON.stringify(calc)) {
        setHistory((h) => revertTyping(h, calc));
        applyFieldChange(snap);
        return;
      }
      if (isRedo) redo(); else undo();
    };
  });
  useEffect(() => {
    const onKeyDown = (e) => onKeyDownRef.current?.(e);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (loadError) {
    return <LoadError code={loadError} />;
  }
  if (!calc) {
    return <div style={{ padding: 40, color: "var(--ink-dim)" }}><Trans>Đang tải…</Trans></div>;
  }

  const { stats } = calc;
  let spentA = 0, spentB = 0;
  stats.forEach((s) => { spentA += s.a * s.cost; spentB += s.b * s.cost; });
  const remA = calc.budget - spentA;
  const remB = calc.budget - spentB;

  const { canSimulate, dmgToA, dmgToB } = duelPreview(stats);

  function updateStat(id, field, value) {
    applyFieldChange({ ...calc, stats: calc.stats.map((s) => (s.id === id ? { ...s, [field]: value } : s)) });
  }
  function addStat() {
    // Quá trần thì server từ chối cả bàn tính, mọi cú lưu sau hỏng theo (U-2).
    if (calc.stats.length >= CALC_LIMITS.maxStats) return;
    commitAndSave({
      ...calc,
      stats: [...calc.stats, { id: calc.nextStatId, name: t`Chỉ số mới`, cost: 1, a: 0, b: 0 }],
      nextStatId: calc.nextStatId + 1
    });
  }
  function removeStat(id) {
    commitAndSave({ ...calc, stats: calc.stats.filter((s) => s.id !== id) });
  }

  function runDuel() {
    setDuelResult(simulateDuel(stats));
  }

  return (
    <div className="calc-shell">
      <div className="calc-top">
        <div>
          <div className="eyebrow"><Trans>Sa bàn thiết kế</Trans></div>
          <h1 className="display"><Trans>Bàn Tính Đối Đầu</Trans></h1>
          <div className="sub"><Trans>Chia ngân sách điểm vào chỉ số chiến đấu cho hai build, rồi mô phỏng xem ai thắng.</Trans></div>
        </div>
        <div className="calc-actions">
          <Link to="/" className="btn ghost"><Trans>← Trang chủ</Trans></Link>
          <button className="btn ghost icon" onClick={undo} disabled={history.past.length === 0} title={t`Hoàn tác (Ctrl+Z)`}>↶</button>
          <button className="btn ghost icon" onClick={redo} disabled={history.future.length === 0} title={t`Làm lại (Ctrl+Shift+Z)`}>↷</button>
          <LocaleToggle />
          <button className="btn ghost icon" onClick={toggleTheme} title={t`Đổi giao diện sáng/tối`}>◐</button>
        </div>
      </div>

      {saveError && <div style={{ fontSize: 12, color: "var(--danger)", marginBottom: 10 }}><Trans>Không lưu được lên server.</Trans></div>}

      <div className="budget-row">
        <label htmlFor="budgetInput"><Trans>Ngân sách điểm</Trans></label>
        <input
          id="budgetInput" type="number" className="mono" min="0" max={CALC_LIMITS.maxNumber} step="10"
          value={calc.budget}
          onFocus={beginFieldEdit}
          onBlur={endFieldEdit}
          onChange={(e) => applyFieldChange({ ...calc, budget: calcNumberFromInput(e.target.value) })}
        />
      </div>

      <div className="ledger-wrap">
        <table className="ledger">
          <thead>
            <tr>
              <th><Trans>Chỉ số</Trans></th>
              <th><Trans>Giá / điểm</Trans></th>
              <th><Trans>Build A</Trans></th>
              <th><Trans>Build B</Trans></th>
              <th aria-label={t`Xoá chỉ số`}></th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.id}>
                <td className="col-name"><input type="text" aria-label={t`Chỉ số`} maxLength={CALC_LIMITS.maxNameLen} value={s.name} onFocus={beginFieldEdit} onBlur={endFieldEdit} onChange={(e) => updateStat(s.id, "name", e.target.value)} /></td>
                <td data-label={t`Giá / điểm`}><input type="number" inputMode="numeric" aria-label={t`Giá / điểm`} className="mono num" min="0" max={CALC_LIMITS.maxNumber} step="1" value={s.cost} onFocus={beginFieldEdit} onBlur={endFieldEdit} onChange={(e) => updateStat(s.id, "cost", calcNumberFromInput(e.target.value))} /></td>
                <td data-label={t`Build A`}><input type="number" inputMode="numeric" aria-label={t`Build A`} className="mono num" min="0" max={CALC_LIMITS.maxNumber} step="1" value={s.a} onFocus={beginFieldEdit} onBlur={endFieldEdit} onChange={(e) => updateStat(s.id, "a", calcNumberFromInput(e.target.value))} /></td>
                <td data-label={t`Build B`}><input type="number" inputMode="numeric" aria-label={t`Build B`} className="mono num" min="0" max={CALC_LIMITS.maxNumber} step="1" value={s.b} onFocus={beginFieldEdit} onBlur={endFieldEdit} onChange={(e) => updateStat(s.id, "b", calcNumberFromInput(e.target.value))} /></td>
                <td className="col-remove">
                  <button type="button" className="ledger-remove" title={t`Xoá chỉ số`} onClick={() => removeStat(s.id)}>×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row-actions">
        <button type="button" className="btn ghost ledger-add" disabled={stats.length >= CALC_LIMITS.maxStats} onClick={addStat}><Trans>+ Thêm chỉ số</Trans></button>
      </div>

      <div className="remaining-row">
        <div className="remaining-card">
          <div className="label"><Trans>Còn lại — Build A</Trans></div>
          <div className={"value mono" + (remA < 0 ? " over" : "")}>{remA}</div>
        </div>
        <div className="remaining-card">
          <div className="label"><Trans>Còn lại — Build B</Trans></div>
          <div className={"value mono" + (remB < 0 ? " over" : "")}>{remB}</div>
        </div>
      </div>

      <div className="duel-box">
        <h3><Trans>Đối đầu thử</Trans></h3>
        <div className="duel-preview">
          {canSimulate
            ? <Trans>A gây <strong>{dmgToB}</strong> sát thương/lượt lên B &nbsp;·&nbsp; B gây <strong>{dmgToA}</strong> sát thương/lượt lên A</Trans>
            : <Trans>Cần có ít nhất Máu, Giáp và Tấn công trong bảng để xem trước đối đầu.</Trans>}
        </div>
        <button className="btn" onClick={runDuel}><Trans>Mô phỏng đối đầu</Trans></button>
        {duelResult && <div className="duel-result"><DuelMessage result={duelResult} /></div>}
      </div>
    </div>
  );
}

function DuelMessage({ result }) {
  const rounds = result.rounds;
  const hp = result.hp;
  switch (result.kind) {
    case "cannotSimulate":
      return <Trans>Thiếu chỉ số Máu / Giáp / Tấn công — không mô phỏng được.</Trans>;
    case "stalemate":
      return <Trans>Bế tắc: không bên nào đủ tấn công xuyên phá giáp đối phương. Đây là dấu hiệu nên xem lại cách quy đổi điểm.</Trans>;
    case "draw":
      return <Trans>Cả hai cùng gục ở lượt {rounds} — hoà.</Trans>;
    case "aWins":
      return <Trans>Build A thắng ở lượt {rounds}, còn lại {hp} máu.</Trans>;
    case "bWins":
      return <Trans>Build B thắng ở lượt {rounds}, còn lại {hp} máu.</Trans>;
    case "timeout":
      return <Trans>Chưa phân thắng bại sau {rounds} lượt — trận kéo dài, có thể cần xem lại tỉ lệ sát thương/máu.</Trans>;
    default:
      return null;
  }
}
