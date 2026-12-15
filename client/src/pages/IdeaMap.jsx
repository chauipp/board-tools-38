import { useEffect, useMemo, useState } from "react";
import { useWorkspaceState } from "../lib/useWorkspaceState.js";
import { useParams } from "react-router-dom";
import { Trans } from "@lingui/react/macro";
import { useTheme } from "../lib/useTheme.js";
import { useSkin } from "../lib/useSkin.js";
import LoadError from "../components/LoadError.jsx";
import InviteModal from "../components/InviteModal.jsx";
import { treeLockOwners } from "../lib/locked-tree.js";
import { useAuth } from "../context/AuthContext.jsx";
import { usePresence } from "../lib/usePresence.js";
import { useLiveSync } from "../lib/useLiveSync.js";
import { useBoardStore } from "../lib/useBoardStore.js";
import { useWorkspaceInspectors } from "../lib/useWorkspaceInspectors.js";
import { useBoardUiState } from "../lib/useBoardUiState.js";
import { useBoardRefs } from "../lib/useBoardRefs.js";
import { useBoardDerived } from "../lib/useBoardDerived.js";
import { useBoardLayers } from "../lib/useBoardLayers.js";
import { useBoardSync } from "../lib/useBoardSync.js";
import { usePresenceSync } from "../lib/usePresenceSync.js";
import { useViewportGestures } from "../lib/useViewportGestures.js";
import { useEdgeLayerHandlers } from "../lib/useEdgeLayerHandlers.js";
import { useBoardImportExport } from "../lib/useBoardImportExport.js";
import { useBoardItemHandlers } from "../lib/useBoardItemHandlers.js";
import { remapId, remapIdSet } from "../lib/rebase.js";
import { remapCardKeys } from "../lib/card-keys.js";
import { useCardSizes } from "../lib/card-sizes.js";
import { useBoardSelection } from "../lib/useBoardSelection.js";
import { useBranchCollapse } from "../lib/useBranchCollapse.js";
import { useBoardFilters } from "../lib/useBoardFilters.js";
import { useBadgesAndPalette } from "../lib/useBadgesAndPalette.js";
import { useEdgeInteractions } from "../lib/useEdgeInteractions.js";
import { useGroupInteractions } from "../lib/useGroupInteractions.js";
import { useNodeInteractions } from "../lib/useNodeInteractions.js";
import { useNodeMedia } from "../lib/useNodeMedia.js";
import { useDrawingSelection } from "../lib/useDrawingSelection.js";
import { useTextTool } from "../lib/useTextTool.js";
import { useTreeLayout } from "../lib/useTreeLayout.js";
import { arrangeFrameCards } from "../lib/frame-layout.js";
import { usePresentation } from "../lib/usePresentation.js";
import { useBoardKeyboard } from "../lib/useBoardKeyboard.js";
import { usePageTitle } from "../lib/usePageTitle.js";
import { useCoachTips } from "../lib/useCoachTips.js";
import { bindAll } from "../lib/bind-all.js";
import { eraseCursorFor } from "../lib/erase-cursor.js";
import { BoardContext } from "../lib/board-context.js";
import { readEdgeMotionPrefs } from "../lib/edge-motion.js";
import { useSelectionActions } from "../lib/useSelectionActions.js";
import { useViewportInput } from "../lib/useViewportInput.js";
import { useCameraControls } from "../lib/useCameraControls.js";
import { useInkLive } from "../lib/useInkLive.js";
import { useLaser } from "../lib/useLaser.js";
import { EMPTY_ARRAY, PANEL_KEYS } from "../lib/board-constants.js";
import { isCardType } from "../../../shared/card-types.js";
import { useCamera } from "../lib/useCamera.js";
import BoardTopBar from "../components/board/BoardTopBar.jsx";
import BoardHudBottom from "../components/board/BoardHudBottom.jsx";
import CursorChat from "../components/CursorChat.jsx";
import PresenceIsland from "../components/board/PresenceIsland.jsx";
import HistoryIsland from "../components/board/HistoryIsland.jsx";
import BoardCanvas from "../components/board/BoardCanvas.jsx";
import ZoomControl from "../components/board/ZoomControl.jsx";
import EditDock from "../components/board/EditDock.jsx";
import IoDrawer from "../components/board/IoDrawer.jsx";
import PresentBar from "../components/board/PresentBar.jsx";
import BoardPopovers from "../components/board/BoardPopovers.jsx";
import CaptureOverlay from "../components/board/CaptureOverlay.jsx";
import TreeDock from "../components/board/TreeDock.jsx";
import OutlinePanel from "../components/board/OutlinePanel.jsx";
import MiniMapIsland from "../components/board/MiniMapIsland.jsx";
import BoardHints from "../components/board/BoardHints.jsx";
import ModeHint from "../components/board/ModeHint.jsx";
import HelpSheet from "../components/board/HelpSheet.jsx";
import CoachTip from "../components/board/CoachTip.jsx";
import ViewportOverlays from "../components/board/ViewportOverlays.jsx";
import "../styles/board/index.css";

export default function IdeaMap() {
  const { user, logout } = useAuth();
  const { boardId } = useParams();
  const workspace = useWorkspaceState(user?.email, boardId);
  const workspaceState = workspace.state;
  // Panel/inspector đang mở, lưu theo trạng thái làm việc riêng từng người — lib/useWorkspaceInspectors.js.
  const inspectors = useWorkspaceInspectors({ workspace, workspaceState });
  const {
    fancyCards, inspector, miniOpen, outlineOpen, panels, setMiniOpen, setOutlineOpen, setFancyCards, setPanels, setSnapshotsOpen, setTreeUI, snapshotsOpen, treeUI
  } = inspectors;
  // State giao diện của board (mode, tool, menu, popover, tuỳ chọn bút/laser/cuộn) — lib/useBoardUiState.js.
  const ui = useBoardUiState();
  const [edgeMotion, setEdgeMotion] = useState(() => window.localStorage.getItem("boardtools.edgeMotion") !== "off");
  const [edgeMotionPrefs, setEdgeMotionPrefs] = useState(() => readEdgeMotionPrefs(window.localStorage));
  useEffect(() => {
    window.localStorage.setItem("boardtools.edgeMotion", edgeMotion ? "on" : "off");
  }, [edgeMotion]);
  useEffect(() => {
    window.localStorage.setItem("boardtools.edgeMotionPrefs", JSON.stringify(edgeMotionPrefs));
  }, [edgeMotionPrefs]);
  const {
    editingId, setEditingId, ioOpen, setIoOpen, ioMode, setIoMode, ioText, setIoText, captureOpen, setCaptureOpen, captureText, setCaptureText, isPanning, setIsPanning, dropTargetId, setDropTargetId, mode, setMode, tool, setTool, placeTool, setPlaceTool, penPrefs, setPenPrefs, laserPrefs, setLaserPrefs, wheelMode, setWheelMode, cardLevelPref, setCardLevelPref, railLabels, setRailLabels, helpOpen, setHelpOpen, snapGuides, setSnapGuides, colorMenu, setColorMenu, hoveredEdgeId, setHoveredEdgeId, commentsFor, setCommentsFor, flashId, setFlashId, spotlightPeerId, setSpotlightPeerId, snapshots, setSnapshots, snapshotsLoading, setSnapshotsLoading, inviteOpen, setInviteOpen, initialCardParam, viewportSize, setViewportSize
  } = ui;
  const { theme, setTheme } = useTheme();
  const { skin, toggle: toggleSkin } = useSkin();
  // Board, role, hàng đợi lưu, lịch sử hoàn tác: lib/useBoardStore.js.
  const store = useBoardStore(boardId);
  const {
    board, setBoard, boardRef, role, roleRef, boardName, loadError, saveError, past, future, nudgeTimerRef,
    saveNow, saveDebounced, recordHistory, flushNudgeBurst, undo, redo,
    applyRemoteBoard, lastUpdatedAtRef
  } = store;
  usePageTitle(boardName);
  const branchCollapse = useBranchCollapse(boardId, board?.nodes ?? EMPTY_ARRAY, board?.edges ?? EMPTY_ARRAY, editingId);
  const { hiddenNodeIds, hiddenEdgeIds } = branchCollapse;
  // Camera (pan + zoom): state riêng, KHÔNG nằm trong board — lib/useCamera.js.
  const camera = useCamera();
  const { view, viewRef, setView } = camera;
  // Bộ lọc, tìm kiếm, chế độ tập trung: lib/useBoardFilters.js.
  const filters = useBoardFilters({ board });
  const {
    filterStatus, setFilterStatus, filterTags, setFilterTags, filterTypes, setFilterTypes, customTypeIds, filterFav, setFilterFav,
    search, setSearch, searchOpen, toggleSearch, setSearchOpen, focusId, setFocusId, matchIdx,
    passesFilter, focusSet, matches, activeFilterCount, matchCount, goToMatch, clearFilters
  } = filters;

  const { sendCursor, sendSelection, sendEdgeDraft, sendView, sendFollow, sendChat, socket } = usePresence(user, boardId);
  const inkLive = useInkLive(socket);
  const laser = useLaser(socket);
  // Kích thước thẻ đo bằng ResizeObserver thay cho querySelector + offsetWidth
  // tại chỗ (xem lib/card-sizes.js). `frameCardSize` giữ nguyên tên cũ vì nó là
  // tham số `sizeOf` của rất nhiều hàm hình học.
  const { cardSize: frameCardSize, observeCard } = useCardSizes();
  // Lựa chọn trên bảng (thẻ, dây, khung, nét vẽ), quét chọn, ?card= trên URL:
  // lib/useBoardSelection.js.
  const selection = useBoardSelection({ board, frameCardSize, hiddenNodeIds, hiddenEdgeIds });
  const {
    selectedIds, setSelectedIds, selectedEdgeIds, setSelectedEdgeIds,
    selectedGroupIds, setSelectedGroupIds, selectedDrawingIds, setSelectedDrawingIds,
    selectionSet, selBounds, clearSelection, selectionDragSet, handleMarqueeMouseDown
  } = selection;
  // Badge (trạng thái/nhãn), bảng màu, nền bảng; kéo chip/màu thả vào thẻ:
  // lib/useBadgesAndPalette.js.
  const badges = useBadgesAndPalette({
    store, board, role, boardRef, selBounds, setDropTargetId, setFilterStatus, setFilterTags
  });
  const {
    chipDrag, colorDrag, badgeUI, setBadgeUI, paletteUI, setPaletteUI,
    handleChipMouseDown, openBadgeMenu, openBadgeCreate, createBadge, updateBadge, deleteBadge,
    openPaletteEditor, setBoardBg, setBoardGrid, setBoardPack,
    createPaletteColor, updatePaletteColor, deletePaletteColor, handleColorMouseDown
  } = badges;
  // Ref dùng chung giữa các hook và component của board — lib/useBoardRefs.js.
  const refs = useBoardRefs({ frameCardSize, selectedIds, socket });
  const {
    treeSizeRef, viewportRef, canvasRef, editDockRef, searchInputRef, socketRef, selectedIdsRef, suppressContextMenuRef, spacePanRef, multiClickRef, cardDragClickGuardRef, clickAnchorRef, laserDownRef, pendingJumpRef, measureCtxRef, wheelReaderRef, workspaceCameraRef, cardKeysRef
  } = refs;
  // treeLockOwners chỉ đọc nodes/groups/edges (L-1).
  const lockNodes = board?.nodes, lockGroups = board?.groups, lockEdges = board?.edges;
  const layoutOwners = useMemo(
    () => lockNodes ? treeLockOwners({ nodes: lockNodes, groups: lockGroups, edges: lockEdges }, frameCardSize) : new Map(),
    [lockNodes, lockGroups, lockEdges, frameCardSize]
  );

  // Dây nối: chế độ nối, kéo từ connector/đầu dây, menu dây — lib/useEdgeInteractions.js.
  const edgeUI = useEdgeInteractions({ store, board, setSelectedEdgeIds, setDropTargetId, viewRef, viewportRef });
  const {
    linkMode, setLinkMode, pendingSource, setPendingSource, linkDraft, edgeMenu, setEdgeMenu, crossingMenu, setCrossingMenu, bridgeEdges, restyleBridge, unbridgeEdges, edgeDrag, toggleLinkMode, startLinkFrom, handleConnectorMouseDown, handleGroupConnectorMouseDown, handleEdgeEndpointMouseDown, toggleEdge, updateEdge, deleteEdge
  } = edgeUI;
  const branchButtonEnabled = editingId == null && edgeDrag == null && linkDraft == null;
  useEffect(() => {
    setHoveredEdgeId((id) => hiddenEdgeIds.has(String(id)) ? null : id);
    setEdgeMenu((menu) => menu && hiddenEdgeIds.has(String(menu.id)) ? null : menu);
    setCrossingMenu((menu) => menu && (hiddenEdgeIds.has(String(menu.a)) || hiddenEdgeIds.has(String(menu.b))) ? null : menu);
  }, [hiddenEdgeIds, setHoveredEdgeId, setEdgeMenu, setCrossingMenu]);
  useEffect(() => {
    setColorMenu((menu) => menu?.kind === "card" && hiddenNodeIds.has(String(menu.id)) ? null : menu);
    setCommentsFor((target) => target && hiddenNodeIds.has(String(target.id)) ? null : target);
  }, [hiddenNodeIds, setColorMenu, setCommentsFor]);
  // Khung (nhóm): tạo, kéo, co giãn, tiêu đề, màu, khoá — lib/useGroupInteractions.js.
  const groupUI = useGroupInteractions({
    store, board, boardRef, view, frameCardSize, layoutOwners, selectedIds, selectedGroupIds, selectionDragSet, setBoard, recordHistory, saveNow, setSelectedIds, setSelectedEdgeIds, setSelectedGroupIds, setSelectedDrawingIds, setSnapGuides, setColorMenu, spacePanRef
  });
  const {
    placeDraft, editingGroupTitleId, setEditingGroupTitleId, startPlaceGroup, groupSelectedCards, handleGroupMouseDown, handleGroupResizeMouseDown, saveGroupTitle, deleteGroup, applyGroupColor, toggleGroupLock
  } = groupUI;
  // Bảng Xếp cây, khoá cây, đổi chỗ nhánh trong cây khoá — lib/useTreeLayout.js.
  const treeLayout = useTreeLayout({
    store, board, boardRef, role, roleRef, workspace, treeUI, setTreeUI, frameCardSize, treeSizeRef, layoutOwners, cardDragClickGuardRef, recordHistory, saveNow, setColorMenu
  });
  const {
    treeOpts, treeSwap, treeSwapClickUntilRef, startLockedTreeSwap, treeSwapState, arrangeAsTree, openTreePanel, previewTree, toggleTreeLock, commitTree, closeTreePanel
  } = treeLayout;
  // Thẻ: tạo, nhân bản, kéo, sửa, xoá, màu/hình/bậc, yêu thích, bình luận — lib/useNodeInteractions.js.
  const nodeUI = useNodeInteractions({
    store, board, user, view, setView, viewRef, viewportRef, cardDragClickGuardRef, cardLevelPref, editingId, setEditingId, frameCardSize, layoutOwners, linkMode, pendingSource, setPendingSource, toggleEdge, recordHistory, saveNow, selectedIds, selectedGroupIds, selectedDrawingIds, selectionDragSet, setBoard, setColorMenu, setSelectedIds, setSelectedEdgeIds, setSelectedGroupIds, setSelectedDrawingIds, setSnapGuides, spacePanRef
  });
  const {
    placeNodeAt, duplicateNodes, createLinkedNode, createSiblingNode, deleteNode, saveNodeEdit, saveNodeEditAndNext, trackCardEdit, flushCardEdit, beginCardEdit, handleCardClick, handleNodeMouseDown, duplicateSelection, applyNodeColor, applyNodeStatus, toggleNodeLock, applyNodeShape, applyNodeDashed, applyNodeLevel, toggleFavorite, addComment, deleteComment
  } = nodeUI;
  // Ảnh và PDF trên thẻ: dán, thả, tải lên, co giãn — lib/useNodeMedia.js.
  const media = useNodeMedia({
    store, board, boardId, boardRef, role, roleRef, view, viewRef, viewportRef, selectedIdsRef, setBoard, setSelectedIds, recordHistory, saveNow
  });
  const {
    applyImageToNode, handleImageDrop, handleViewportImageDrop, handleImageResizeMouseDown, handlePdfResizeMouseDown, removeNodeImage
  } = media;
  // Trình chiếu theo khung — lib/usePresentation.js.
  const presentation = usePresentation({
    board, view, viewportRef, setBadgeUI, setCaptureOpen, setColorMenu, setCommentsFor, setEdgeMenu, setEditingId, flushCardEdit, setIoOpen
  });
  const {
    presentIndex, jumpToGroup, startPresentation, stepPresentation, exitPresentation
  } = presentation;
  // Tool chữ: ô nhập, kéo chữ, chốt chữ — lib/useTextTool.js.
  const textUI = useTextTool({ store, boardRef, inkLive, penPrefs, measureCtxRef });
  const {
    textEdit, setTextEdit, textDrag, measureTextWidth, handleTextMouseDown, startTextDrag, commitText
  } = textUI;

  // Điều khiển camera: zoom, vừa khung, nhảy tới thẻ/người, lia, đổi toạ độ — lib/useCameraControls.js.
  const cameraUI = useCameraControls({
    board, boardRef, view, setView, viewRef, viewportRef, frameCardSize, selectedIds, selectedGroupIds, selectedDrawingIds, setSelectedIds, setFlashId, setIsPanning, setSpotlightPeerId, suppressContextMenuRef, socket, sendFollow, viewportSize
  });
  const {
    followingId, pendingId, followError, watcherCount, follow, stopFollow,
    setCamera, zoomButton, goToPoint, fitToView, zoomToNodes, zoomToSelection, jumpToCard, jumpToPeer, startPan, clientToCanvas, eventToCanvas
  } = cameraUI;
  // Đo khung nhìn, bánh xe/touchpad, giữ Space để lia, chặn bôi đen, thuộc tính nền/bộ màu trên <html> — lib/useViewportGestures.js.
  useViewportGestures({
    board, boardRef, camera, viewportRef, wheelReaderRef, spacePanRef, searchInputRef, searchOpen, setViewportSize, stopFollow, wheelMode
  });
  // Phát lựa chọn, dây đang kéo và camera (khi có người ghim) cho người khác — lib/usePresenceSync.js.
  usePresenceSync({
    board, view, viewportSize, selectedIds, linkDraft, edgeDrag, watcherCount, sendSelection, sendEdgeDraft, sendView
  });
  // Đồng bộ board ↔ trạng thái làm việc riêng (camera, inspector), tải snapshot, nhảy tới ?card=, xếp lại cây khoá — lib/useBoardSync.js.
  useBoardSync({
    store, board, boardId, boardRef, roleRef, workspace, inspector, view, viewRef, setView, viewportSize, frameCardSize, saveNow, setSelectedIds, setFlashId, setSnapshots, setSnapshotsLoading, snapshotsOpen, pendingJumpRef, workspaceCameraRef, zoomToNodes
  });

  // Hai lớp Làm / Chơi: chế độ đang xem + độ mờ (riêng từng người), số trên dây
  // chơi, thêm/bỏ lớp — lib/useBoardLayers.js. Đổi chế độ thì lưu ô đang sửa và
  // bỏ vùng chọn: thứ đang chọn có thể vừa thành mờ ở chế độ mới.
  const layers = useBoardLayers({
    store, board, role,
    onModeChange: () => {
      flushCardEdit();
      setEditingId(null);
      clearSelection();
      setEdgeMenu(null);
      setColorMenu(null);
      setCommentsFor(null);
      setHoveredEdgeId(null);
    }
  });

  const { geomOverlay, textOverlay, sendLiveText, publishGeom, finishGeom } =
    useLiveSync(socket, boardRef, lastUpdatedAtRef, applyRemoteBoard, store.remoteMirror);
  // Giá trị dẫn xuất từ board để vẽ (vị trí tạm của người khác, tra cứu theo id, đường dây, nét vẽ, minimap) — lib/useBoardDerived.js.
  const derived = useBoardDerived({
    board, frameCardSize, geomOverlay, inkLive, textDrag, selectedIds, selectedGroupIds, selectedDrawingIds,
    hiddenNodeIds, hiddenEdgeIds,
    canCollapseIds: branchCollapse.canCollapseIds, collapsedIds: branchCollapse.collapsedIds
  });
  const {
    liveNodes, liveGroups, nodeById, groupById, edgeRoutes, edgeRoutesRef, edgeBridges, statusDefById, tagDefById, paletteStyle, inkDrawings, editShape, miniShapes, movingPayload
  } = derived;


  // Nét vẽ / hình / chữ: chốt nét, tẩy, chọn, kéo, tay cầm hình, co giãn vùng chọn, nét đứt — lib/useDrawingSelection.js.
  const drawUI = useDrawingSelection({
    store, board, boardRef, frameCardSize, role, mode, tool, setTool, penPrefs, viewRef, viewportRef, inkLive, editShape, layoutOwners, selBounds, selectionSet, selectedIds, selectedGroupIds, selectedDrawingIds, selectionDragSet, clearSelection, setSelectedIds, setSelectedEdgeIds, setSelectedGroupIds, setSelectedDrawingIds, setBoard, recordHistory, saveNow, spacePanRef, view
  });
  const {
    ink, canGrabShapeHandles, commitStroke, setDrawingsDashed, toggleDrawingDash, dashTargetAt, handleDrawingMouseDown, startSelectionDrag, handleShapeHandleMouseDown, handleSelectionResizeMouseDown, handleInkCaptureMouseDown, handleInkCaptureTextMouseDown
  } = drawUI;
  // Thao tác trên cả vùng chọn và menu màu — lib/useSelectionActions.js.
  const selectionUI = useSelectionActions({
    store, board, frameCardSize, layoutOwners, selectedIds, selectedEdgeIds, selectedGroupIds, selectedDrawingIds, clearSelection, chipDrag, colorDrag, dropTargetId, setColorMenu, setCommentsFor, setEdgeMenu, suppressContextMenuRef
  });
  const {
    dropIdsFor, isNodeDropTarget, deleteSelection, applyToSelection, applyColorToSelection, tidySelection, openColorMenu
  } = selectionUI;
  // Chuột trên khung nhìn: mode, Đặt, laser, con trỏ, bấm nhiều lần — lib/useViewportInput.js.
  const viewportInput = useViewportInput({
    board, boardRef, role, mode, setMode, placeTool, setPlaceTool, linkMode, setLinkMode, setPendingSource, view, viewRef, viewportRef, canvasRef, clickAnchorRef, multiClickRef, laserDownRef, spacePanRef, treeSwapClickUntilRef, laser, laserPrefs, selBounds, clearSelection, sendCursor, dashTargetAt, eventToCanvas, handleDrawingMouseDown, handleMarqueeMouseDown, placeNodeAt, startPan, startPlaceGroup, startSelectionDrag, toggleDrawingDash
  });
  const {
    handlePresenceMouseMove, entityAtPoint, armPlace, handlePlaceCaptureMouseDown, enterMode, handleSecondaryPointerDownCapture, handleViewportMouseDownCapture, handleViewportClickCapture, handlePageContextMenu, handleViewportMouseDown, handleLaserMouseDown, handleLaserMouseMove, handleLaserMouseUp
  } = viewportInput;
  // Vỏ handler định danh cố định cho thẻ và khung (React.memo) — lib/useBoardItemHandlers.js.
  // Thẻ bản vẽ đang ở chế độ vẽ (id), null khi không vẽ thẻ nào.
  const [sketchEditId, setSketchEditId] = useState(null);
  // Mỗi nét vẽ xong là một lần lưu: đọc board MỚI NHẤT, không phải `board` đóng
  // gói, kẻo cú lưu đè mất thay đổi người khác vừa gửi tới giữa lúc vẽ.
  const saveSketch = (id, sketch) => {
    const current = store.boardRef.current;
    if (!current || !current.nodes.some((n) => n.id === id)) return;
    store.commit({ ...current, nodes: current.nodes.map((n) => (n.id === id ? { ...n, sketch } : n)) }, { from: current });
  };
  function tidyFrame(id) {
    const current = boardRef.current;
    if (!current || roleRef.current === "viewer") return;
    const next = arrangeFrameCards(current, id, frameCardSize);
    if (next !== current) store.commit(next, { from: current });
  }

  const itemHandlers = useBoardItemHandlers({
    tidyFrame,
    applyImageToNode, applyNodeColor, applyNodeLevel, applyNodeStatus, beginCardEdit, cardDragClickGuardRef, saveSketch, setSketchEditId, deleteGroup, deleteNode, handleCardClick, handleConnectorMouseDown, handleGroupConnectorMouseDown, handleGroupMouseDown, handleGroupResizeMouseDown, handleImageDrop, handleImageResizeMouseDown, handleNodeMouseDown, handlePdfResizeMouseDown, openColorMenu, removeNodeImage, saveGroupTitle, saveNodeEdit, saveNodeEditAndNext, sendLiveText, setColorMenu, setCommentsFor, setEdgeMenu, setEditingGroupTitleId, setEditingId, startLinkFrom, toggleFavorite, trackCardEdit
  });
  const {
    cardHandlers, groupHandlers
  } = itemHandlers;

  // Handler định danh ổn định cho lớp dây (hover, bấm chọn, chuột phải mở menu) — lib/useEdgeLayerHandlers.js.
  const edgeLayer = useEdgeLayerHandlers({
    role, setHoveredEdgeId, setColorMenu, setCommentsFor, setEdgeMenu, setSelectedIds, setSelectedEdgeIds, setSelectedGroupIds, setSelectedDrawingIds
  });
  const {
    onEdgeEnter, onEdgeLeave, onEdgeContextMenu
  } = edgeLayer;

  // Ở chế độ Chơi, bấm vào một dây quay lại thì mở luôn menu của nó (có mục
  // "Đổi thành đi tiếp"); các dây khác vẫn bấm trái để chọn, bấm phải mở menu.
  const layersIsPlay = layers.isPlay, playBackIds = layers.playFlow.backIds, baseEdgeClick = edgeLayer.onEdgeClick;
  const onEdgeClick = useMemo(() => (e, id) => {
    baseEdgeClick(e, id);
    if (layersIsPlay && role !== "viewer" && playBackIds.has(id) && !(e.ctrlKey || e.metaKey)) {
      setEdgeMenu({ id, x: e.clientX, y: e.clientY });
    }
  }, [baseEdgeClick, layersIsPlay, playBackIds, role, setEdgeMenu]);

  // Những thứ store cần mà khai báo sau board (xem lib/useBoardStore.js).
  store.bind({
    inkLive, treeSizeRef, socketRef,
    onLoaded: (data) => {
      if (initialCardParam && data.nodes.some((n) => n.id === Number(initialCardParam))) {
        pendingJumpRef.current = Number(initialCardParam);
      }
    },
    onHistoryJump: () => setEditingId(null),
    // Ghép sau 409 đã đổi id của thứ mình vừa tạo (trùng id với người kia):
    // dời thẻ đang sửa và vùng chọn theo id mới.
    onIdsRemapped: (plan) => {
      remapCardKeys(cardKeysRef.current, plan);
      setEditingId((id) => (id == null ? id : remapId(plan, "nodes", id)));
      setSelectedIds((prev) => remapIdSet(prev, plan, "nodes"));
      setSelectedGroupIds((prev) => remapIdSet(prev, plan, "groups"));
      setSelectedEdgeIds((prev) => remapIdSet(prev, plan, "edges"));
      setSelectedDrawingIds((prev) => remapIdSet(prev, plan, "drawings"));
    }
  });
  // Xuất PNG, nhập JSON, nhập nhanh nhiều ý tưởng, tạo snapshot — lib/useBoardImportExport.js.
  const io = useBoardImportExport({
    store, board, boardName, view, setView, viewportRef, frameCardSize, ioText, setIoOpen, captureText, setCaptureText, setCaptureOpen, setFocusId, setPanels, setSnapshots, setSnapshotsOpen
  });
  const {
    openSnapshots, createSnapshot, exportPng, exportMarkdown, exportVersionedJson, handleImportConfirm, confirmCapture, togglePanel
  } = io;

  // Phím tắt toàn cục và nhích bằng phím mũi tên — lib/useBoardKeyboard.js.
  const keyboard = useBoardKeyboard({
    store, board, boardRef, role, mode, setTool, setPlaceTool, undo, redo, saveDebounced, flushNudgeBurst, nudgeTimerRef, setBoard, inkLive, editingId, selectedIds, selectedEdgeIds, selectedGroupIds, selectedDrawingIds, selectionDragSet, clearSelection, linkMode, setLinkMode, setPendingSource, toggleLinkMode, colorMenu, setColorMenu, badgeUI, setBadgeUI, edgeMenu, setEdgeMenu, commentsFor, setCommentsFor, focusId, setFocusId, helpOpen, setHelpOpen, setSearchOpen, searchInputRef, setCardLevelPref, presentIndex, stepPresentation, exitPresentation, createLinkedNode, createSiblingNode, duplicateSelection, publishGeom, finishGeom
  });
  // Hàm/ref mà các hook theo miền cần nhưng chỉ có sau khi gọi chúng (lib/bind-all.js).
  bindAll([filters, badges, edgeUI, groupUI, nodeUI, media, presentation, textUI, selection, drawUI, keyboard], {
    jumpToCard, dropIdsFor, clientToCanvas, applyColorToSelection, createLinkedNode, enterMode, entityAtPoint, commitStroke,
    finishGeom, publishGeom, handleNodeMouseDown, startLockedTreeSwap, startPan, setCamera, eventToCanvas,
    movingPayload, viewportRef, viewRef, boardRef, edgeRoutesRef, hiddenNodeIds, hiddenEdgeIds, handleViewportMouseDown, handleTextMouseDown, startTextDrag,
    layerModeRef: store.layerModeRef,
    armPlace, deleteSelection, zoomToSelection
  });

  // Mẹo theo ngữ cảnh cho người mới — lib/useCoachTips.js. Mẹo đợi khi đang cầm
  // một công cụ, đang nối, đang sửa thẻ, đang mở bảng trợ giúp hay đang trình chiếu.
  const coach = useCoachTips({
    board, canEdit: role !== "viewer", statusPanelOpen: !!panels.status, editingId,
    busy: mode !== "select" || linkMode || editingId != null || helpOpen || presentIndex != null
  });

  if (loadError) {
    return <LoadError code={loadError} />;
  }
  if (!board) {
    return <div style={{ padding: 40, color: "var(--ink-dim)" }}><Trans>Đang tải…</Trans></div>;
  }

  const currentUser = user.name;

  // Con trỏ của cục tẩy theo độ rộng — xem lib/erase-cursor.js.
  const eraseCursor = eraseCursorFor({ mode, tool, penPrefs, scale: view.scale });

  // Vùng chọn có ít nhất một thứ ĐỔI ĐƯỢC nét hay không. Không phải cứ
  // `selectedDrawingIds.size >= 1` là đủ: quét trúng đúng một đoạn chữ thì hai
  // nút nét liền/nét đứt hiện ra nhưng bấm vào không có gì xảy ra.
  const hasDashableSelected = (board.drawings || [])
    .some((d) => selectedDrawingIds.has(d.id) && d.kind !== "text");

  const hasNoStatus = board.nodes.some((n) => n.statusId == null);
  const hasNoTag = board.nodes.some((n) => n.tagId == null);
  // Loại thẻ cố định chỉ có ở board Game Design; ở board thường không vẽ, không lọc.
  const isGameDesign = board.kind === "game-design";
  const hasNoType = isGameDesign && board.nodes.some((n) => !isCardType(n.type) && !customTypeIds.has(n.type));
  const cardTypeSkin = isGameDesign ? (fancyCards ? "fancy" : "compact") : null;

  const anyPanelOn = PANEL_KEYS.some((k) => panels[k]) || (isGameDesign && panels.type);

  // Nút "Thêm thẻ đầu tiên" của board trống (BoardHints.jsx): đặt thẻ ngay giữa
  // khung nhìn, cùng đường với cú bấm lên bảng ở mode Thêm — thẻ mở sẵn ô gõ tên.
  const addFirstCard = () => {
    const r = viewportRef.current?.getBoundingClientRect();
    if (r) placeNodeAt(r.left + r.width / 2, r.top + r.height / 2);
  };

  return (
    <BoardContext.Provider value={{ store, selection, camera, edgeMotion, setEdgeMotion, edgeMotionPrefs, setEdgeMotionPrefs, colorDrag, layers }}>
    <div className={"shell" + (presentIndex != null ? " presenting" : "") + (role === "viewer" ? " readonly" : "")} style={{ visibility: workspace.ready ? "visible" : "hidden" }} onContextMenu={handlePageContextMenu} onPointerDownCapture={handleSecondaryPointerDownCapture}>
      {treeSwap && <div className="tree-swap-hint" role="status" style={{ left: Math.max(8, Math.min(treeSwap.x + 16, viewportSize.w - 240)), top: Math.max(8, Math.min(treeSwap.y + 18, viewportSize.h - 64)) }}>
        {treeSwap.target ? <Trans>Thả để đổi chỗ hai nhánh</Trans> : <Trans>Kéo lên thẻ cùng cấp để đổi chỗ · Esc hủy</Trans>}
      </div>}
      {role === "viewer" && (
        <div className="readonly-banner"><Trans>Chỉ xem — bạn không có quyền chỉnh sửa bảng này.</Trans></div>
      )}
      {/* Khai báo màu tự tạo trong cây React: sửa hex là mọi card/dây/badge dùng
          var(--pal-N) repaint ngay, không cần đi ghi lại từng chỗ tham chiếu. */}
      <style>{paletteStyle}</style>
      <BoardTopBar {...{ activeFilterCount, clearFilters, exportVersionedJson, goToMatch, matchCount, matchIdx, matches, openSnapshots, outlineOpen, search, searchInputRef, searchOpen, setBoardBg, setBoardGrid, setBoardPack, setIoMode, setIoOpen, setIoText, setOutlineOpen, setSearch, setTheme, setWheelMode, skin, startPresentation, theme, toggleSearch, toggleSkin, viewportSize, wheelMode, workspace, workspaceCameraRef }} />

      <BoardHudBottom {...{ anyPanelOn, fancyCards, filterFav, filterStatus, filterTags, filterTypes, handleChipMouseDown, handleColorMouseDown, hasNoStatus, hasNoTag, hasNoType, openBadgeCreate, openBadgeMenu, openPaletteEditor, panels, setFancyCards, setFilterFav, setFilterStatus, setFilterTags, setFilterTypes, togglePanel }} />

      {socket && <CursorChat user={user} sendChat={sendChat} />}
      <PresenceIsland {...{ follow, followError, followingId, jumpToPeer, logout, pendingId, role, setInviteOpen, socket, stopFollow, user, watcherCount }} />

      <HistoryIsland {...{ future, past, redo, saveError, undo }} />

      <div
        className={"viewport" + (isPanning ? " panning" : "")}
        ref={viewportRef}
        onPointerDown={handleViewportMouseDown}
        onPointerDownCapture={handleViewportMouseDownCapture}
        onClickCapture={handleViewportClickCapture}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleViewportImageDrop}
        onPointerMove={handlePresenceMouseMove}
      >
        <ViewportOverlays {...{ armPlace, cardLevelPref, commitText, enterMode, eraseCursor, handleInkCaptureMouseDown, handleInkCaptureTextMouseDown, handleLaserMouseDown, handleLaserMouseMove, handleLaserMouseUp, handlePlaceCaptureMouseDown, ink, inkLive, laserPrefs, linkMode, measureTextWidth, mode, penPrefs, placeTool, railLabels, setCaptureOpen, setCardLevelPref, setLaserPrefs, setPenPrefs, setRailLabels, setTextEdit, setTool, textEdit, toggleLinkMode, tool }} />
        <BoardCanvas cardKeys={cardKeysRef.current} {...{ boardId, branchButtonEnabled, branchCollapse, canGrabShapeHandles, canvasRef, cardHandlers, currentUser, dropTargetId, crossingPreviewId: crossingMenu?.preview ?? null, edgeBridges, edgeDrag, edgeRoutes, setCrossingMenu, editShape, editingGroupTitleId, editingId, flashId, focusSet, frameCardSize, groupById, groupHandlers, handleEdgeEndpointMouseDown, handleSelectionResizeMouseDown, handleShapeHandleMouseDown, hoveredEdgeId, ink, inkDrawings, inkLive, isNodeDropTarget, laser, layoutOwners, linkDraft, linkMode, liveGroups, liveNodes, mode, cardTypeSkin, sketchEditId, nodeById, observeCard, onEdgeClick, onEdgeContextMenu, onEdgeEnter, onEdgeLeave, passesFilter, pendingSource, placeDraft, setHoveredEdgeId, skin, snapGuides, socket, spotlightPeerId, statusDefById, tagDefById, textEdit, textOverlay, treeSwapState }} />

        <BoardHints {...{ board, canEdit: role !== "viewer", focusSet, layers, onAddFirstCard: addFirstCard, quiet: mode !== "select" || linkMode, setFocusId, wheelMode }} />

        <ModeHint {...{ enterMode, linkMode, mode, pendingSource, placeTool, toggleLinkMode, tool }} />

        <CoachTip tip={coach.tip} step={coach.step} total={coach.total} dismiss={coach.dismiss} turnOff={coach.turnOff} />

        <MiniMapIsland {...{ goToPoint, miniOpen, miniShapes, setMiniOpen, view, viewportSize }} />

        <ZoomControl {...{ fitToView, miniOpen, setHelpOpen, setMiniOpen, view, zoomButton }} />

        <OutlinePanel {...{ board, exportMarkdown, exportPng, frameCardSize, jumpToCard, jumpToGroup, outlineOpen, setOutlineOpen }} />

        <TreeDock {...{ board, closeTreePanel, commitTree, outlineOpen, previewTree, role, toggleTreeLock, treeOpts, treeUI }} />

        <EditDock {...{ applyColorToSelection, applyToSelection, createSnapshot, deleteSelection, duplicateSelection, editDockRef, groupSelectedCards, hasDashableSelected, setDrawingsDashed, setSnapshotsOpen, snapshots, snapshotsLoading, snapshotsOpen, tidySelection, treeUI }} />

        <IoDrawer {...{ handleImportConfirm, ioMode, ioOpen, ioText, setIoOpen, setIoText }} />

      </div>

      <PresentBar {...{ board, exitPresentation, presentIndex }} />

      <BoardPopovers {...{ addComment, bridgeEdges, crossingMenu, restyleBridge, setCrossingMenu, unbridgeEdges, applyColorToSelection, applyGroupColor, applyNodeColor, applyNodeDashed, applyNodeLevel, applyNodeShape, applyToSelection, arrangeAsTree, badgeUI, beginCardEdit, chipDrag, colorDrag, colorMenu, commentsFor, createBadge, createPaletteColor, deleteBadge, deleteComment, deleteEdge, deleteGroup, deleteNode, deletePaletteColor, deleteSelection, dropIdsFor, dropTargetId, duplicateNodes, duplicateSelection, edgeMenu, groupSelectedCards, openTreePanel, paletteUI, setBadgeUI, setColorMenu, setCommentsFor, setEdgeMenu, setFocusId, setPaletteUI, tidySelection, toggleGroupLock, toggleNodeLock, updateBadge, updateEdge, updatePaletteColor }} />
      <CaptureOverlay {...{ captureOpen, captureText, confirmCapture, setCaptureOpen, setCaptureText }} />
      {helpOpen && <HelpSheet canEdit={role !== "viewer"} onClose={() => setHelpOpen(false)} onReplayTips={() => { setHelpOpen(false); coach.replay(); }} tipsOff={coach.off} wheelMode={wheelMode} />}

      {inviteOpen && role === "owner" && (
        <InviteModal boardId={boardId} onClose={() => setInviteOpen(false)} />
      )}
    </div>
    </BoardContext.Provider>
  );
}

