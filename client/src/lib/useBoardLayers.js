import { useEffect, useMemo, useRef, useState } from "react";
import { BOARD_LAYERS, LAYER_PLAY, inLayer } from "../../../shared/board-layers.js";
import {
  addEdgeToLayer, addNodeToLayer, canAddEdgeToLayer, removeEdgeFromLayer, removeNodeFromLayer, setEdgePlayBack, setPlayStart
} from "./board-layers.js";
import { EMPTY_PLAY_FLOW, computePlayFlow, playInputOf, playSignature } from "./play-flow.js";
import { clampLayerDim, loadLayerDim, loadLayerMode, saveLayerDim, saveLayerMode } from "./layer-prefs.js";

// Hai lớp Làm / Chơi của board (shared/board-layers.js), phần giao diện:
// - chế độ đang xem và độ mờ của lớp còn lại — riêng từng người (localStorage,
//   lib/layer-prefs.js), không đồng bộ lên board;
// - số trên dây chơi (lib/play-flow.js), tính lại khi CẤU TRÚC lớp Chơi đổi;
// - thao tác thêm/bỏ lớp, điểm bắt đầu, dây quay lại — mỗi thao tác là một lần
//   commit như mọi lần sửa board (lưu, đồng bộ, hoàn tác được);
// - thẻ/dây mờ đang được "nhắm" trên màn cảm ứng (`pick`): chạm lần đầu để xem
//   trước, chạm lần nữa để thêm.
//
// `onModeChange` chạy khi đổi chế độ (bỏ vùng chọn, đóng ô sửa…): thứ đang chọn
// có thể vừa thành mờ ở chế độ mới.
export function useBoardLayers({ store, board, role, onModeChange }) {
  const [mode, setModeState] = useState(() => loadLayerMode(window.localStorage));
  const [dim, setDimState] = useState(() => loadLayerDim(window.localStorage));
  const [pick, setPick] = useState(null); // { kind: "node" | "edge", id } | null
  // Gán ngay trong lúc render (như boardRef): commit đọc ref này để gắn lớp
  // cho thẻ và dây vừa tạo.
  store.layerModeRef.current = mode;
  useEffect(() => { saveLayerMode(window.localStorage, mode); }, [mode]);
  useEffect(() => { saveLayerDim(window.localStorage, dim); }, [dim]);

  const onModeChangeRef = useRef(onModeChange);
  onModeChangeRef.current = onModeChange;
  function setMode(next) {
    if (!BOARD_LAYERS.includes(next) || next === mode) return;
    setPick(null);
    onModeChangeRef.current?.(next);
    setModeState(next);
  }
  const setDim = (value) => setDimState(clampLayerDim(value));

  // Số trên dây chơi. Kéo thẻ hay gõ tiêu đề đổi `board.nodes` ở mỗi khung
  // hình nhưng không đổi chữ ký cấu trúc, nên kết quả (và lớp dây nhận nó) giữ
  // nguyên định danh.
  const nodes = board?.nodes, edges = board?.edges, startId = board?.playStartId ?? null;
  const playInput = useMemo(() => playInputOf({ nodes, edges, playStartId: startId }), [nodes, edges, startId]);
  const signature = playSignature(playInput);
  const playInputRef = useRef(playInput);
  playInputRef.current = playInput;
  const playFlow = useMemo(
    () => (signature ? computePlayFlow(playInputRef.current) : EMPTY_PLAY_FLOW),
    [signature]
  );

  // Có thẻ hay dây nào đang bị làm mờ ở chế độ này không. Thanh độ mờ ở thanh
  // trên chỉ có việc để làm khi câu trả lời là có (BoardTopBar).
  const hasDimmed = useMemo(
    () => !!(nodes?.some((node) => !inLayer(node, mode)) || edges?.some((edge) => !inLayer(edge, mode))),
    [nodes, edges, mode]
  );

  const canEdit = role !== "viewer";
  // Đọc board MỚI NHẤT (boardRef), như mọi handler khác: `board` đóng gói có
  // thể đã cũ khi bản của người khác về giữa hai lượt render.
  function change(fn) {
    const current = store.boardRef.current;
    if (!canEdit || !current) return false;
    const next = fn(current);
    if (next === current) return false;
    store.commit(next, { from: current });
    return true;
  }

  const addNode = (id, layer = mode) => { setPick(null); return change((b) => addNodeToLayer(b, id, layer)); };
  const addEdge = (id, layer = mode) => { setPick(null); return change((b) => addEdgeToLayer(b, id, layer)); };
  const removeNode = (id, layer = mode) => change((b) => removeNodeFromLayer(b, id, layer));
  const removeEdge = (id, layer = mode) => change((b) => removeEdgeFromLayer(b, id, layer));
  const setStart = (id) => change((b) => setPlayStart(b, id));
  const setEdgeBack = (id, back) => change((b) => setEdgePlayBack(b, id, back));

  return {
    mode, setMode, dim, setDim, isPlay: mode === LAYER_PLAY, hasDimmed,
    playFlow, startId,
    pick, setPick,
    addNode, addEdge, removeNode, removeEdge, setStart, setEdgeBack,
    // Tra nhanh cho component: thẻ/dây có thuộc lớp đang xem không.
    inMode: (item) => inLayer(item, mode),
    canAddEdge: (edge) => canEdit && canAddEdgeToLayer(edge, mode)
  };
}
