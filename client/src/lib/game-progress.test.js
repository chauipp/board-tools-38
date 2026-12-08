import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultDoneStatusIds, doneStatusIdsOf, gameProgress, parseStatusIds } from "./game-progress.js";

const statuses = [{ id: 1, name: "Draft" }, { id: 6, name: "Done" }, { id: 7, name: "Approved" }];

test("trạng thái tính là xong: chọn tay nếu có, không thì đoán theo tên", () => {
  assert.deepEqual(defaultDoneStatusIds(statuses), [6, 7]);
  assert.deepEqual(parseStatusIds(" 6, x, 7,0"), [6, 7]);
  assert.deepEqual(doneStatusIdsOf({ typeFields: {} }, statuses), [6, 7]);
  assert.deepEqual(doneStatusIdsOf({ typeFields: { doneStatuses: "1" } }, statuses), [1]);
});

test("gameProgress: đi theo dây cả hai chiều, bỏ ghi chú, thẻ chưa trạng thái và thẻ Game khác", () => {
  const board = {
    nodes: [
      { id: 1, type: "game", statusId: 1 },
      { id: 2, type: "chapter", statusId: 6 },
      { id: 3, type: "map", statusId: 1 },
      { id: 4, type: "note", statusId: 6 },
      { id: 5, statusId: null },
      { id: 6, type: "boss", statusId: 7 },
      { id: 7, statusId: 6 }
    ],
    edges: [
      { from: 1, to: 2 }, { from: 3, to: 2 }, { from: 2, to: 4 }, { from: 2, to: 5 },
      { from: 5, to: 6 }, { from: 9, to: 7 }, { from: 1, to: 3, toKind: "group" }
    ]
  };
  assert.deepEqual(gameProgress(board, 1, [6, 7]), { done: 2, total: 3 });
  assert.deepEqual(gameProgress(board, 99, [6]), { done: 0, total: 0 });
});
