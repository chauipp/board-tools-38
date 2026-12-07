import { Board, BoardSnapshot, WorkspaceState } from "./models.js";

// Dọn phần còn lại của một board đã xoá: snapshot (collection riêng, tối đa 30
// bản cho mỗi board, mỗi bản là cả board) và WorkspaceState (camera, trạng thái
// riêng của từng người). Xoá document Board không kéo theo hai thứ này, nên
// trước đây chúng nằm lại DB mãi.
//
// WorkspaceState xoá ngay: nó chỉ là chỗ đứng của camera, không cứu được gì.
// Snapshot thì đi cùng luật với file của board: đánh dấu `orphanedAt` lúc xoá,
// rồi cron dọn sau cùng thời gian chờ (`PDF_ORPHAN_GRACE_HOURS`, 24 giờ). Giữ
// lâu hơn file cũng vô ích, vì ảnh trong snapshot trỏ tới chính những file đó.
//
// Cứu một board xoá nhầm trong thời gian chờ (làm tay trên DB): chèn lại
// document Board, rồi đặt `orphanedAt: null` cho snapshot của nó (BoardSnapshot)
// và file của nó (BoardFile).
const MODELS = { Board, BoardSnapshot, WorkspaceState };

// Gọi ngay sau khi xoá document Board.
export async function forgetDeletedBoard(boardId, models = MODELS) {
  const [workspace, snapshots] = await Promise.all([
    models.WorkspaceState.deleteMany({ boardId }),
    models.BoardSnapshot.updateMany({ boardId, orphanedAt: null }, { orphanedAt: new Date() })
  ]);
  return { workspaceStates: workspace.deletedCount || 0, snapshots: snapshots.modifiedCount || 0 };
}

// id (dạng chuỗi) có trong `ids` mà không có trong `existing`.
export function missingIds(ids, existing) {
  const alive = new Set(existing.map(String));
  return ids.map(String).filter((id) => !alive.has(id));
}

// Một lượt của cron. Hai việc:
// 1. Bắt phần sót: snapshot/WorkspaceState trỏ tới board không còn. Đó là board
//    xoá trước khi có module này, hoặc lúc `forgetDeletedBoard` lỗi. Snapshot
//    của chúng được đánh dấu từ lúc này, nên vẫn còn trọn thời gian chờ.
// 2. Xoá snapshot đã mồ côi quá thời gian chờ.
// dryRun=true thì chỉ đếm.
export async function sweepDeletedBoards({ now = Date.now(), graceMs, dryRun = false }, models = MODELS) {
  const [snapshotBoards, workspaceBoards] = await Promise.all([
    models.BoardSnapshot.distinct("boardId", { orphanedAt: null }),
    models.WorkspaceState.distinct("boardId")
  ]);
  const candidates = [...new Set([...snapshotBoards, ...workspaceBoards].map(String))];
  const existing = candidates.length ? await models.Board.distinct("_id", { _id: { $in: candidates } }) : [];
  const gone = missingIds(candidates, existing);
  const expired = { orphanedAt: { $ne: null, $lte: new Date(now - graceMs) } };

  if (dryRun) {
    return { goneBoards: gone.length, expiredSnapshots: await models.BoardSnapshot.countDocuments(expired), dryRun: true };
  }

  let markedSnapshots = 0;
  let deletedWorkspaceStates = 0;
  if (gone.length) {
    const [snapshots, workspace] = await Promise.all([
      models.BoardSnapshot.updateMany({ boardId: { $in: gone }, orphanedAt: null }, { orphanedAt: new Date(now) }),
      models.WorkspaceState.deleteMany({ boardId: { $in: gone } })
    ]);
    markedSnapshots = snapshots.modifiedCount || 0;
    deletedWorkspaceStates = workspace.deletedCount || 0;
  }
  const deleted = await models.BoardSnapshot.deleteMany(expired);
  return {
    goneBoards: gone.length,
    markedSnapshots,
    deletedWorkspaceStates,
    deletedSnapshots: deleted.deletedCount || 0
  };
}
