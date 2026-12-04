import { test } from "node:test";
import assert from "node:assert/strict";
import { forgetDeletedBoard, missingIds, sweepDeletedBoards } from "./deleted-boards.js";

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-04T12:00:00.000Z");

// Model giả, đủ cho các truy vấn module dùng: lọc theo boardId (một id hoặc
// $in), orphanedAt (null, hoặc $ne null + $lte mốc).
function fakeModels({ boards = [], snapshots = [], workspace = [] }) {
  const db = { boards: [...boards], snapshots: snapshots.map((s) => ({ ...s })), workspace: [...workspace] };
  const matchBoard = (filter, doc) => filter.boardId === undefined
    || (filter.boardId.$in ? filter.boardId.$in.map(String).includes(String(doc.boardId)) : String(filter.boardId) === String(doc.boardId));
  const matchOrphan = (filter, doc) => {
    if (!("orphanedAt" in filter)) return true;
    if (filter.orphanedAt === null) return doc.orphanedAt == null;
    return doc.orphanedAt != null && doc.orphanedAt <= filter.orphanedAt.$lte;
  };
  const match = (filter, doc) => matchBoard(filter, doc) && matchOrphan(filter, doc);
  return {
    db,
    Board: {
      distinct: async (_field, { _id }) => db.boards.filter((id) => _id.$in.includes(String(id)))
    },
    BoardSnapshot: {
      distinct: async (_field, filter) => [...new Set(db.snapshots.filter((s) => match(filter, s)).map((s) => s.boardId))],
      countDocuments: async (filter) => db.snapshots.filter((s) => match(filter, s)).length,
      updateMany: async (filter, set) => {
        const hit = db.snapshots.filter((s) => match(filter, s));
        hit.forEach((s) => Object.assign(s, set));
        return { modifiedCount: hit.length };
      },
      deleteMany: async (filter) => {
        const before = db.snapshots.length;
        db.snapshots = db.snapshots.filter((s) => !match(filter, s));
        return { deletedCount: before - db.snapshots.length };
      }
    },
    WorkspaceState: {
      distinct: async () => [...new Set(db.workspace.map((w) => w.boardId))],
      deleteMany: async (filter) => {
        const before = db.workspace.length;
        db.workspace = db.workspace.filter((w) => !matchBoard(filter, w));
        return { deletedCount: before - db.workspace.length };
      }
    }
  };
}

test("missingIds: so theo chuỗi, giữ thứ tự", () => {
  assert.deepEqual(missingIds(["a", "b", "c"], ["b"]), ["a", "c"]);
  assert.deepEqual(missingIds([{ toString: () => "x" }], ["x"]), []);
});

test("CQ-13: xoá board thì xoá workspace ngay, snapshot chỉ được đánh dấu", async () => {
  const models = fakeModels({
    snapshots: [{ id: 1, boardId: "gone" }, { id: 2, boardId: "gone" }, { id: 3, boardId: "kept" }],
    workspace: [{ boardId: "gone", email: "a" }, { boardId: "gone", email: "b" }, { boardId: "kept", email: "a" }]
  });
  assert.deepEqual(await forgetDeletedBoard("gone", models), { workspaceStates: 2, snapshots: 2 });
  assert.deepEqual(models.db.workspace.map((w) => w.boardId), ["kept"]);
  assert.equal(models.db.snapshots.length, 3, "chưa xoá snapshot nào: còn thời gian chờ để cứu");
  assert.ok(models.db.snapshots.filter((s) => s.boardId === "gone").every((s) => s.orphanedAt instanceof Date));
  assert.equal(models.db.snapshots.find((s) => s.boardId === "kept").orphanedAt, undefined);
});

test("CQ-13: cron chỉ xoá snapshot mồ côi đã quá thời gian chờ", async () => {
  const models = fakeModels({
    boards: ["alive"],
    snapshots: [
      { id: 1, boardId: "old", orphanedAt: new Date(NOW - 25 * HOUR) },
      { id: 2, boardId: "recent", orphanedAt: new Date(NOW - 2 * HOUR) },
      { id: 3, boardId: "alive", orphanedAt: null }
    ]
  });
  // Board "old"/"recent" không còn, nhưng snapshot của chúng đã được đánh dấu
  // nên không bị tính là phần sót.
  const dry = await sweepDeletedBoards({ now: NOW, graceMs: 24 * HOUR, dryRun: true }, models);
  assert.deepEqual(dry, { goneBoards: 0, expiredSnapshots: 1, dryRun: true });
  assert.equal(models.db.snapshots.length, 3, "dryRun không đụng gì");

  const res = await sweepDeletedBoards({ now: NOW, graceMs: 24 * HOUR }, models);
  assert.deepEqual(res, { goneBoards: 0, markedSnapshots: 0, deletedWorkspaceStates: 0, deletedSnapshots: 1 });
  assert.deepEqual(models.db.snapshots.map((s) => s.id), [2, 3]);
});

test("CQ-13: board xoá từ trước còn sót snapshot/workspace thì được bắt lại, snapshot vẫn có trọn thời gian chờ", async () => {
  const models = fakeModels({
    boards: ["alive"],
    snapshots: [{ id: 1, boardId: "legacy", createdAt: new Date(NOW - 900 * HOUR) }, { id: 2, boardId: "alive" }],
    workspace: [{ boardId: "legacy" }, { boardId: "ws-only" }, { boardId: "alive" }]
  });
  const res = await sweepDeletedBoards({ now: NOW, graceMs: 24 * HOUR }, models);
  assert.deepEqual(res, { goneBoards: 2, markedSnapshots: 1, deletedWorkspaceStates: 2, deletedSnapshots: 0 });
  assert.deepEqual(models.db.workspace.map((w) => w.boardId), ["alive"]);
  assert.equal(models.db.snapshots.find((s) => s.id === 1).orphanedAt.getTime(), NOW, "đếm thời gian chờ từ lúc phát hiện");
  assert.equal(models.db.snapshots.find((s) => s.id === 2).orphanedAt, undefined);

  // 24 giờ sau thì tới lượt xoá.
  const later = await sweepDeletedBoards({ now: NOW + 24 * HOUR, graceMs: 24 * HOUR }, models);
  assert.equal(later.deletedSnapshots, 1);
  assert.deepEqual(models.db.snapshots.map((s) => s.id), [2]);
});
