import { useCallback, useEffect, useRef, useState } from "react";
import { COACH_TIP_IDS, boardFacts, crossedTips, learnedTips, loadCoachTips, nextQueue, saveCoachTips } from "./coach-tips.js";

// Mẹo theo ngữ cảnh của board (luật ở lib/coach-tips.js, khung mẹo ở
// components/board/CoachTip.jsx). Theo dõi board qua từng lượt lưu: vừa vượt
// một mốc (thẻ đầu tiên, thẻ thứ hai, dây đầu tiên…) thì mẹo của mốc đó vào
// hàng đợi; người dùng tự làm được việc thì mẹo của việc đó bị gỡ.
//
// `busy`: đang ở một công cụ, đang sửa thẻ, đang mở hộp thoại… — mẹo đợi tới
// khi rảnh mới hiện, không chen vào giữa một việc đang làm.
// Trả về: `tip` id mẹo đang hiện (null nếu không), `step`/`total` khi đang xem
// lại cả loạt, `dismiss()` đã hiểu, `turnOff()` tắt hết, `replay()` xem lại.
export function useCoachTips({ board, canEdit, statusPanelOpen, editingId, busy }) {
  const [state, setState] = useState(() => loadCoachTips(window.localStorage));
  const [queue, setQueue] = useState([]);
  // Đang xem lại cả loạt: tổng số mẹo của loạt đó, để ghi "2/4" trên khung mẹo.
  const [replayTotal, setReplayTotal] = useState(0);
  const factsRef = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => { saveCoachTips(window.localStorage, state); }, [state]);

  const markSeen = useCallback((ids) => {
    setState((cur) => {
      const add = ids.filter((id) => !cur.seen.includes(id));
      return add.length ? { ...cur, seen: COACH_TIP_IDS.filter((id) => cur.seen.includes(id) || add.includes(id)) } : cur;
    });
  }, []);

  useEffect(() => {
    // Chưa tải xong, hoặc vừa chuyển board: bỏ mốc cũ, lượt tới chỉ ghi mốc mới.
    if (!board) { factsRef.current = null; return; }
    const now = boardFacts(board, statusPanelOpen);
    const prev = factsRef.current;
    factsRef.current = now;
    if (!prev || !canEdit || stateRef.current.off) return;
    const learned = learnedTips(prev, now);
    const crossed = crossedTips(prev, now).filter((id) => !learned.includes(id));
    if (learned.length) markSeen(learned);
    if (learned.length || crossed.length) setQueue((q) => nextQueue(q, crossed, learned, stateRef.current.seen));
  }, [board, canEdit, statusPanelOpen, markSeen]);

  const tip = !state.off && !busy && canEdit ? (queue[0] ?? null) : null;

  // Hiện lên là tính đã xem, kể cả khi người dùng tải lại trang trước khi bấm
  // "Đã hiểu": mẹo chỉ hiện một lần.
  useEffect(() => { if (tip) markSeen([tip]); }, [tip, markSeen]);

  // Mẹo "nhấp đúp để sửa" đang chờ mà người dùng đã mở ô sửa một thẻ: xong việc.
  useEffect(() => {
    if (editingId != null) setQueue((q) => (q[0] === "edit" && stateRef.current.seen.includes("edit") ? q.slice(1) : q));
  }, [editingId]);

  const dismiss = useCallback(() => setQueue((q) => q.slice(1)), []);
  const turnOff = useCallback(() => {
    setState((cur) => ({ ...cur, off: true }));
    setQueue([]);
    setReplayTotal(0);
  }, []);
  // "Xem lại hướng dẫn nhanh" (bảng trợ giúp): bật lại mẹo, quên những gì đã
  // xem, và cho cả loạt hiện lần lượt ngay bây giờ.
  const replay = useCallback(() => {
    setState({ seen: [], off: false });
    setQueue([...COACH_TIP_IDS]);
    setReplayTotal(COACH_TIP_IDS.length);
  }, []);
  useEffect(() => { if (queue.length === 0 && replayTotal) setReplayTotal(0); }, [queue, replayTotal]);

  return {
    tip,
    step: replayTotal ? replayTotal - queue.length + 1 : 0,
    total: replayTotal,
    off: state.off,
    dismiss, turnOff, replay
  };
}
