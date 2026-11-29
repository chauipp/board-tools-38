import { test } from "node:test";
import assert from "node:assert/strict";
import { boardExport } from "./board-export.js";

// R5-6: `recentSaveIds` là sổ sách của server (R5-1), không phải nội dung board:
// file "Xuất JSON"/"Tải JSON" không được mang nó.
const base = { nodes: [{ id: 1, title: "A" }], edges: [], recentSaveIds: ["save-aaaaaaaaaaaa"] };
const view = { panX: 1, panY: 2, scale: 1 };

test("boardExport: board ý tưởng → nội dung + camera, không có recentSaveIds", () => {
  const out = boardExport({ ...base, kind: "idea" }, view, "B");
  assert.equal(Object.hasOwn(out, "recentSaveIds"), false);
  assert.deepEqual(out.view, view);
  assert.deepEqual(out.nodes, base.nodes);
});

test("boardExport: board game-design → gói export/v1, board bên trong không có recentSaveIds", () => {
  const out = boardExport({ ...base, kind: "game-design" }, view, "GD");
  assert.equal(out.format, "game-design-board-export/v1");
  assert.equal(out.boardName, "GD");
  assert.equal(Object.hasOwn(out.board, "recentSaveIds"), false);
  assert.deepEqual(out.board.view, view);
});
