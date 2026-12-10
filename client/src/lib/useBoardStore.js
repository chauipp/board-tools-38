import { useCallback, useEffect, useRef, useState } from "react";
import { createBoardSnapshot, getBoard, restoreBoardSnapshot, saveBoard } from "./api.js";
import { normalizeBoard } from "./normalize-board.js";
import { arrangeLockedTrees } from "./locked-tree.js";
import { repairLayers, stampNewItems } from "./board-layers.js";
import { DEFAULT_LAYER } from "../../../shared/board-layers.js";
import { mergeRemoteBoard } from "./useLiveSync.js";
import { rebaseBoardDetailed, hasRemap } from "./rebase.js";
import { createSaveQueue } from "./save-queue.js";
import { createRemoteMirror } from "./remote-mirror.js";
import { emptyHistory, record as recordStep, undo as undoStep, redo as redoStep, beginNudge as beginNudgeStep, flushNudge, seal as sealStep, remapHistory, historyIds } from "./history.js";

// Một cửa ghi board cho IdeaMap: tải board, giữ `board` + `boardRef` khớp nhau,
// hàng đợi lưu (save-queue.js), lịch sử hoàn tác (history.js), áp board:update
// của người khác và khôi phục snapshot.
//
// API ghi:
// - preview(next)                     đặt board + boardRef cùng lúc; không lưu,
//                                     không ghi lịch sử (dùng trong lúc kéo).
// - commit(next, { historical, from }) ghi lịch sử (bản trước = `from`, mặc định
//                                     là `board` của lượt render này), gắn lớp
//                                     cho thứ vừa tạo, xếp lại cây khoá, đặt
//                                     board + boardRef, lưu.
// - undo(), redo().
//
// Những thứ của IdeaMap mà store cần nhưng được khai báo SAU board (inkLive,
// treeSizeRef, socketRef…) được gắn qua `bind()` ở mỗi lượt
// render. Chúng chỉ được đọc trong handler/effect/callback, tức là sau khi
// render xong, nên lúc đó luôn đã có.
export function useBoardStore(boardId) {
  const [board, setBoard] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [role, setRole] = useState(null);
  const [boardName, setBoardName] = useState("");

  const depsRef = useRef({});
  const deps = () => depsRef.current;

  // Chế độ Làm / Chơi đang chọn (riêng từng người, lib/useBoardLayers.js gán ở
  // mỗi lượt render). commit đọc nó để gắn lớp cho thẻ và dây vừa tạo.
  const layerModeRef = useRef(DEFAULT_LAYER);
  const boardRef = useRef(null);
  // Gán ngay trong lúc render, không qua useEffect: các handler kéo đọc
  // boardRef.current để biết trạng thái MỚI NHẤT, mà effect thì chạy sau khi
  // render xong — có một khoảng ref còn giữ board của lượt trước, đủ để một
  // phép tính kéo hoặc một gói realtime lấy nhầm toạ độ cũ.
  boardRef.current = board;
  // Listener "paste" gắn-một-lần (deps: []) đóng gói `role` lúc mount, khi đó
  // board chưa tải xong nên role vẫn là null — phải đọc qua ref mới đúng.
  const roleRef = useRef(null);
  useEffect(() => { roleRef.current = role; }, [role]);
  // updatedAt của lần lưu/nhận gần nhất để so sánh gói đến sau có mới hơn
  // không (useLiveSync.js: isStaleUpdate).
  const lastUpdatedAtRef = useRef(null);
  // Bản board mà ta TIN là server đang giữ. Không phải `board`: board còn chứa
  // những thay đổi mình vừa làm và chưa chắc đã lưu xong. Khi server từ chối một
  // lần lưu vì có người chen vào, đây là mốc để tính "từ lần đồng bộ cuối tới
  // giờ mình đã đổi những gì" rồi đắp đúng chừng ấy lên bản của họ
  // (lib/rebase.js). Cập nhật ở ba chỗ: lúc tải xong, lúc lưu thành công, và
  // lúc áp một board:update của người khác.
  const serverBaseRef = useRef(null);
  // Bản gương của server để dựng lại board từ gói board:update dạng phần chênh
  // (lib/remote-mirror.js). useLiveSync đưa gói socket vào đây; gương tự tải lại
  // cả board khi lệch mốc.
  const remoteMirrorRef = useRef(null);
  if (!remoteMirrorRef.current) {
    remoteMirrorRef.current = createRemoteMirror({ fetchFull: () => getBoard(boardId) });
  }

  // ── Tải board ──────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    // Không reset state ở đây: IdeaMapRoute (main.jsx) truyền key={boardId} nên
    // đổi board là remount hẳn — board/role/past/future/selectedIds đều mới.
    // Reset thủ công chỉ xoá được vài ô state và bỏ sót lịch sử undo.
    getBoard(boardId)
      .then((data) => {
        if (cancelled) return;
        deps().onLoaded?.(data);
        // `view` (nếu server còn giữ) bị bỏ: camera nằm ngoài board, ở
        // lib/useCamera.js, và là riêng từng người.
        const { id, name, role: r, updatedAt, view: _savedView, ...boardData } = data;
        setRole(r);
        setBoardName(name);
        lastUpdatedAtRef.current = updatedAt;
        // Board cũ chưa có palette → mặc định rỗng, để mọi chỗ đọc board.palette
        // không phải ?? [] khắp nơi.
        const loaded = normalizeBoard({ kind: "idea", palette: [], nextPaletteId: 1, cardTypes: [], nextCardTypeId: 1, drawings: [], nextDrawingId: 1, bg: null, grid: null, pack: null, playStartId: null, ...boardData });
        setBoard(loaded);
        // Gán ngay (như preview): gói phần chênh tới trước lúc tải xong được
        // gương đắp ngay dưới đây, và handleBoardUpdate bỏ gói khi boardRef rỗng.
        boardRef.current = loaded;
        serverBaseRef.current = loaded;
        remoteMirrorRef.current.loaded(data);
      })
      .catch((e) => { if (!cancelled) setLoadError(e.code || "UNKNOWN"); });
    return () => { cancelled = true; };
  }, [boardId]);

  // ── Hàng đợi lưu (lib/save-queue.js) ───────────────────────────────────────
  // Một cú PUT bay tại một thời điểm, 409 thì ghép lại. Tạo MỘT lần; các
  // callback đọc saveHooksRef — gán lại mỗi lượt render ngay dưới — nên luôn
  // thấy closure mới nhất.
  const saveHooksRef = useRef(null);
  const saveQueueRef = useRef(null);
  if (!saveQueueRef.current) {
    const hook = (name) => (...args) => saveHooksRef.current[name](...args);
    saveQueueRef.current = createSaveQueue({
      canSave: hook("canSave"),
      prepare: hook("prepare"),
      save: hook("save"),
      rebaseDetailed: rebaseBoardDetailed,
      merge: hook("merge"),
      adopt: hook("adopt"),
      getBase: () => serverBaseRef.current,
      setBase: (b) => { serverBaseRef.current = b; },
      getStamp: () => lastUpdatedAtRef.current,
      setStamp: (t) => { lastUpdatedAtRef.current = t; },
      onState: ({ error }) => setSaveError(error),
      // Lịch sử nhớ thứ mình tạo rồi xoá trước khi kịp lưu, và server cấp id đó
      // cho thứ khác: dời id trong lịch sử (R12-10, lib/save-queue.js: takenScan).
      localIds: () => historyIds(historyRef.current),
      onLocalIdsTaken: (plan) => setHistory(remapHistory(historyRef.current, plan))
    });
  }
  // Đọc roleRef chứ không đọc `role`: saveNow là chốt chặn cuối, nó phải đúng kể
  // cả khi được gọi từ một closure cũ. Handler nào gắn với deps [] (listener
  // paste, phần chạy sau cú tải ảnh lên…) đóng gói `role` lúc mount — khi đó board
  // chưa tải xong nên role vẫn null và chốt chặn sẽ hở. Ref thì luôn mới.
  saveHooksRef.current = {
    canSave: () => roleRef.current !== "viewer",
    prepare: (next) => {
      const arranged = arrangeLockedTrees(next, deps().treeSizeRef.current);
      if (arranged !== next) {
        next = arranged;
        setBoard(next);
        boardRef.current = next;
      }
      return next;
    },
    // Gương theo dõi từng cú PUT (lib/remote-mirror.js): thành công thì server
    // giữ đúng bản mình gửi ở mốc phản hồi, 409 mang bản server. Báo cho gương
    // SAU khi hàng đợi đã xử phản hồi (setTimeout 0): gói phần chênh đang chờ cú
    // này về rồi mới đi đường thường như một gói socket đến ngay sau phản hồi.
    save: (next, baseUpdatedAt, saveId) => {
      const mirror = remoteMirrorRef.current;
      const token = mirror.beginSave(baseUpdatedAt);
      return saveBoard(boardId, next, deps().socketRef.current?.id, baseUpdatedAt, saveId).then(
        (res) => { setTimeout(() => mirror.endSave(token, next, res, null), 0); return res; },
        (error) => { setTimeout(() => mirror.endSave(token, next, null, error), 0); throw error; }
      );
    },
    // Giữ nguyên camera của mình — cùng luật với lúc áp một board:update, nên
    // không có hai cách trộn khác nhau để lệch nhau. Thẻ đang gõ dở không cần
    // giữ riêng: chữ nằm trong state của IdeaCard (xem mergeRemoteBoard).
    merge: (rebased) => {
      const local = boardRef.current;
      if (!local) return normalizeBoard(rebased);
      return normalizeBoard(mergeRemoteBoard(local, rebased));
    },
    adopt: (merged, plan) => {
      // Bản local ngay trước khi nhận phần của người khác: đó là bản "ngay sau"
      // thao tác mới nhất của mình (lib/history.js), chốt trước khi thay.
      sealHistory();
      setBoard(merged);
      boardRef.current = merged;
      deps().inkLive.reconcile(merged);
      // Id của thứ mình vừa tạo đã đổi: mọi thứ còn cầm id cũ (thẻ đang sửa,
      // vùng chọn) phải dời theo, nếu không thao tác kế tiếp sẽ rơi vào thẻ của
      // người kia.
      if (hasRemap(plan)) {
        // Lịch sử hoàn tác cũng vậy (R5-3): bản chụp của nó còn mang id cũ.
        setHistory(remapHistory(historyRef.current, plan));
        deps().onIdsRemapped?.(plan);
      }
    }
  };

  function saveNow(next, opts) {
    saveQueueRef.current.saveNow(next, opts);
  }

  function saveDebounced(next) {
    saveQueueRef.current.saveDebounced(next, 500);
  }

  // ── Lịch sử hoàn tác (lib/history.js) ──────────────────────────────────────
  // Giữ trong ref để mọi handler — kể cả closure cũ — đọc được bản mới nhất ngay
  // lập tức; setHistoryVersion chỉ để render lại nút Hoàn tác/Làm lại.
  // `past`/`future` là mảng mới mỗi lần đổi, nên dùng làm deps của effect vẫn
  // đúng như khi chúng còn là state.
  const historyRef = useRef(null);
  if (!historyRef.current) historyRef.current = emptyHistory();
  const [, setHistoryVersion] = useState(0);
  const { past, future } = historyRef.current;
  // Đồng hồ chốt loạt nhích phím mũi tên. IdeaMap (nudgeSelection) đặt nó; ở
  // đây chỉ huỷ khi loạt bị chốt sớm.
  const nudgeTimerRef = useRef(null);

  function setHistory(next) {
    if (next === historyRef.current) return;
    historyRef.current = next;
    setHistoryVersion((v) => v + 1);
  }

  function clearNudgeTimer() {
    if (nudgeTimerRef.current) { clearTimeout(nudgeTimerRef.current); nudgeTimerRef.current = null; }
  }

  function flushNudgeBurst() {
    if (historyRef.current.nudgeBase == null) return;
    clearNudgeTimer();
    setHistory(flushNudge(historyRef.current));
  }

  // Chốt bước lịch sử mới nhất bằng bản local hiện tại (lib/history.js: seal).
  function sealHistory() {
    if (boardRef.current) setHistory(sealStep(historyRef.current, boardRef.current));
  }

  function recordHistory(prevBoard) {
    if (historyRef.current.nudgeBase != null) clearNudgeTimer();
    setHistory(recordStep(historyRef.current, prevBoard));
  }

  function beginNudge(current) {
    if (historyRef.current.nudgeBase != null) return false;
    setHistory(beginNudgeStep(historyRef.current, current));
    return true;
  }

  // ── Cửa ghi ────────────────────────────────────────────────────────────────
  function preview(next) {
    setBoard(next);
    boardRef.current = next;
  }

  function commit(next, opts) {
    const from = opts && "from" in opts ? opts.from : board;
    if (!opts || opts.historical !== false) recordHistory(from);
    // Lớp Làm / Chơi (lib/board-layers.js): thẻ và dây vừa tạo ở chế độ Chơi chỉ
    // thuộc lớp Chơi — gắn ở đây một lần cho MỌI đường tạo (đặt thẻ, dán, thẻ nối
    // tiếp, kéo dây…) thay vì sửa từng chỗ. `layers: "keep"`: bản thay cả board
    // (nhập JSON) giữ lớp của chính nó. Hoàn tác/làm lại không đi qua commit.
    // Sau đó giữ dữ liệu lớp nhất quán: thẻ rời lớp Chơi thì dây chơi của nó và
    // điểm bắt đầu rời theo.
    if (!opts || opts.layers !== "keep") next = stampNewItems(next, from, layerModeRef.current);
    next = repairLayers(next);
    next = arrangeLockedTrees(next, deps().treeSizeRef.current);
    setBoard(next);
    boardRef.current = next;
    saveNow(next);
  }

  // Hoàn tác / làm lại chỉ trả lại NỘI DUNG bảng, KHÔNG trả lại chỗ đang xem:
  // camera không nằm trong board (lib/useCamera.js), nên các bản trong lịch sử
  // vốn không mang nó. Trả lại chỗ đứng nhìn cùng với nội dung thì lùi một bước
  // là màn hình nhảy về chỗ đứng lúc làm việc đó, và người dùng mất phương
  // hướng đúng vào lúc cần nhìn rõ nhất cái vừa bị lùi.

  // Hoàn tác / làm lại áp phần chênh của bước đó lên BẢN HIỆN TẠI — gồm cả việc
  // người khác vừa làm — chứ không thay cả board bằng bản chụp (R5-3).
  function undo() {
    const hadNudge = historyRef.current.nudgeBase != null;
    const current = boardRef.current ?? board;
    const step = undoStep(historyRef.current, current);
    if (!step) return;
    if (hadNudge) clearNudgeTimer();
    applyHistoryStep(step, current);
  }

  function redo() {
    if (historyRef.current.nudgeBase != null) { flushNudgeBurst(); return; }
    const current = boardRef.current ?? board;
    const step = redoStep(historyRef.current, current);
    if (!step) return;
    applyHistoryStep(step, current);
  }

  // Phần chung của undo/redo. `preview` thay vì setBoard trần: boardRef phải
  // theo ngay (CQ-33), không thì Ctrl+Z bấm hai lần trước lần render kế tiếp
  // tính bước thứ hai trên bản cũ.
  function applyHistoryStep(step, current) {
    setHistory(step.history);
    deps().onHistoryJump?.();
    preview(step.board);
    // Màn hình có thể chưa có bản mới nhất của người kia: hàng đợi xét lại
    // bước này trên bản server khi ghép (R12-1, lib/save-queue.js: guards).
    saveNow(step.board, { guard: { from: current, to: step.board, fx: step.fx } });
  }

  // Rời board (đổi board là remount, xem effect tải board) thì thôi tự gửi lại bản nháp
  // gác sau lỗi mạng (R4-5 c); bật lại ở lần gắn kế tiếp (StrictMode gắn hai lần).
  useEffect(() => {
    saveQueueRef.current.setAutoRetry(true);
    return () => saveQueueRef.current.setAutoRetry(false);
  }, []);

  // ── Bản của người khác, snapshot ──────────────────────────────────────────
  // Overlay nào đã được board thật bắt kịp phải bỏ NGAY. Giữ lại nghĩa là tiếp
  // tục vẽ một bản tạm đè lên dữ liệu thật vừa nhận — nét nhấp nháy.
  const applyRemoteBoard = useCallback((next) => {
    const normalized = normalizeBoard(next);
    // Đang có PUT bay: chưa biết bản này đã gồm cú đó chưa, nên hàng đợi giữ nó
    // lại và tự đưa lên màn hình khi PUT có kết quả (R3-1, Codex vòng 3).
    if (saveQueueRef.current.deferRemote(normalized)) return;
    // Những gì mình đã làm mà CHƯA lưu (cú nhích đang hẹn giờ, cú lưu đang xếp
    // hàng) được đắp lại lên bản vừa nhận — cả trong hàng đợi lẫn trên màn hình.
    // Thiếu bước này thì bản chờ là một board cũ được gửi kèm mốc mới: server
    // chấp nhận và thay đổi của người kia bị xoá (review PR #7, vòng 2 — ca hai
    // người nhích hai thẻ gần như đồng thời).
    let plan = null;
    const queued = saveQueueRef.current.rebaseQueued(normalized, (p) => { plan = p; });
    const shown = queued ? normalizeBoard(queued) : normalized;
    // Chốt bước lịch sử mới nhất bằng bản local trước khi nhận bản của người
    // khác (R5-3): sau lúc này bản local không còn chỉ là việc của mình.
    sealHistory();
    setBoard(shown);
    boardRef.current = shown;
    // Vừa áp bản của người khác → đó là bản mới nhất ta biết server đang giữ.
    // Thiếu dòng này thì lần va chạm sau sẽ tính delta từ một mốc quá cũ và đắp
    // lại cả những thay đổi đã được lưu từ lâu.
    serverBaseRef.current = normalized;
    deps().inkLive.reconcile(shown);
    // Bản chờ của mình vừa bị cấp lại id (trùng với thứ người kia tạo): dời thẻ
    // đang sửa, vùng chọn (R5-4) và lịch sử hoàn tác (R5-3) theo — cùng việc
    // adopt làm ở nhánh 409.
    if (hasRemap(plan)) {
      setHistory(remapHistory(historyRef.current, plan));
      deps().onIdsRemapped?.(plan);
    }
    // Deps rỗng có chủ ý: applyRemoteBoard là deps của effect gắn socket trong
    // useLiveSync, đổi định danh là gắn lại socket ở mọi lượt render.
    // sealHistory/setHistory chỉ đọc ref (historyRef, boardRef) và setter ổn
    // định của useState, nên bản ở lượt render đầu vẫn luôn đúng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createSnapshot(label) {
    try {
      const result = await createBoardSnapshot(boardId, label);
      setSaveError(null);
      return result.snapshot;
    } catch (error) {
      setSaveError(true);
      throw error;
    }
  }

  async function restoreSnapshot(snapshotId) {
    try {
      const result = await restoreBoardSnapshot(boardId, snapshotId);
      const { view: _savedView, ...content } = result.board;
      const restored = normalizeBoard(content);
      // Board bị thay hẳn: bản đang chờ lưu dựng trên board cũ, bỏ đi.
      saveQueueRef.current.discardQueued();
      setBoard(restored);
      boardRef.current = restored;
      serverBaseRef.current = restored;
      lastUpdatedAtRef.current = restored.updatedAt;
      remoteMirrorRef.current.replaced(result.board);
      setHistory({ ...historyRef.current, past: [], future: [] });
      deps().inkLive.reconcile(restored);
      setSaveError(null);
    } catch (error) {
      setSaveError(true);
      throw error;
    }
  }

  return {
    board, setBoard, boardRef,
    role, roleRef, boardName, setBoardName,
    loadError, saveError, setSaveError,
    serverBaseRef, lastUpdatedAtRef, remoteMirror: remoteMirrorRef.current,
    past, future, nudgeTimerRef,
    bind: (d) => { depsRef.current = d; },
    preview, commit, undo, redo, layerModeRef,
    saveNow, saveDebounced, recordHistory, flushNudgeBurst, beginNudge,
    applyRemoteBoard, createSnapshot, restoreSnapshot
  };
}
