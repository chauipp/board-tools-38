import { useEffect, useLayoutEffect } from "react";
import { cameraToCenter, centerToCamera } from "./workspace-state.js";
import { listBoardSnapshots } from "./api.js";
import { arrangeLockedTrees } from "./locked-tree.js";

// Các effect giữ board khớp với những thứ bên ngoài nó: khôi phục và ghi camera
// vào trạng thái làm việc riêng (useWorkspaceState), đóng inspector đang trỏ vào
// thứ không còn tồn tại, tải danh sách snapshot khi mở bảng snapshot, nhảy tới
// thẻ trong ?card= sau khi tải xong, và xếp lại các cây khoá khi kích thước thẻ
// đổi. Trước nằm trong IdeaMap.jsx.
export function useBoardSync({
  store, board, boardId, boardRef, roleRef, workspace, inspector, view, viewRef, setView, viewportSize, frameCardSize, saveNow, setSaveError, setSelectedIds, setFlashId, setSnapshots, setSnapshotsLoading, snapshotsOpen, pendingJumpRef, workspaceCameraRef, zoomToNodes
}) {

  useLayoutEffect(() => {
    if (!workspace.ready || !board || !viewportSize.w || !viewportSize.h) return;
    const previous = workspaceCameraRef.current;
    if (previous?.controller === workspace.controller && previous.hydration === workspace.hydration && previous.w === viewportSize.w && previous.h === viewportSize.h) return;
    const camera = previous?.controller === workspace.controller && previous.hydration === workspace.hydration
      ? cameraToCenter(viewRef.current, previous)
      : workspace.state.camera;
    const view = camera ? centerToCamera(camera, viewportSize) : { panX: 0, panY: 0, scale: 1 };
    workspaceCameraRef.current = { controller: workspace.controller, hydration: workspace.hydration, ...viewportSize, applying: view };
    setView(view);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ đặt camera khi board vừa tải, đổi controller/hydration hay đổi cỡ khung nhìn; theo workspace.state.camera thì nó ghi đè camera đang lia bằng bản vừa tự lưu (L-1).
  }, [workspace.ready, workspace.hydration, workspace.controller, viewportSize, board != null]);

  useEffect(() => {
    const applied = workspaceCameraRef.current;
    if (!workspace.ready || !board || applied?.controller !== workspace.controller) return;
    if (applied.applying) {
      if (applied.applying === view) applied.applying = null;
      return;
    }
    workspace.update({ camera: cameraToCenter(view, viewportSize) });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- ghi camera theo view; `board`/`workspace` là object mới sau mỗi lần sửa hay mỗi snapshot, chỉ cần biết board đã tải và controller nào (L-1).
  }, [view, board != null, workspace.ready, workspace.controller, viewportSize]);

  useEffect(() => {
    if (!workspace.ready || !board || !inspector) return;
    const valid = inspector.type === "tree"
      ? (inspector.kind === "group" ? board.groups : board.nodes).some((item) => item.id === inspector.id)
      : inspector.type === "design" ? board.kind === "game-design" && board.nodes.some((item) => item.id === inspector.id)
      : inspector.type === "snapshots" || board.kind === "game-design";
    if (!valid) workspace.update({ inspector: null });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ đọc nodes/groups/kind của board; `workspace` là object mới ở mỗi snapshot, controller đủ định danh nó (L-1).
  }, [workspace.ready, workspace.controller, inspector, board?.nodes, board?.groups, board?.kind]);

  useEffect(() => {
    if (!snapshotsOpen) return;
    let cancelled = false;
    setSnapshotsLoading(true);
    // Tải lỗi: snapshots = null để panel báo "không tải được" (U-23). Trước đây
    // nó bật đèn "Không lưu được lên server" của cả board — sai, board vẫn lưu
    // bình thường — còn panel thì hiện "Chưa có snapshot".
    listBoardSnapshots(boardId).then((result) => { if (!cancelled) setSnapshots(result.snapshots || []); })
      .catch(() => { if (!cancelled) setSnapshots(null); }).finally(() => { if (!cancelled) setSnapshotsLoading(false); });
    return () => { cancelled = true; };
  }, [snapshotsOpen, boardId, setSnapshots, setSnapshotsLoading]);

  useEffect(() => {
    if (!workspace.ready || !board || pendingJumpRef.current == null) return;
    const id = pendingJumpRef.current;
    pendingJumpRef.current = null;
    setSelectedIds(new Set([id]));
    setFlashId(id);
    zoomToNodes([id]);
    setTimeout(() => setFlashId(null), 1600);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- nhảy tới thẻ ?card= MỘT lần, khi board tải xong và workspace sẵn sàng; không chạy lại theo từng lần sửa board (L-1).
  }, [board != null, workspace.ready]);

  useEffect(() => {
    const current = boardRef.current;
    if (!current || roleRef.current === "viewer") return;
    const next = arrangeLockedTrees(current, frameCardSize);
    if (next === current) return;
    store.preview(next);
    saveNow(next);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ xếp lại cây khoá khi kích thước thẻ đổi; đọc board qua boardRef, theo `board` thì mỗi lần lưu lại kích hoạt một lần xếp + lưu nữa (L-1).
  }, [frameCardSize]);

}
