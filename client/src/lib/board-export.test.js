import { test } from "node:test";
import assert from "node:assert/strict";
import { boardExport, exportFileName, exportSource } from "./board-export.js";
import { gameDesignMarkdown } from "./game-design.js";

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

// CQ-7: board trong store không mang `name`/`updatedAt` (useBoardStore tách ra
// boardName và lastUpdatedAtRef). Lối xuất phải gắn lại cả hai.
test("CQ-7: gói game-design lấy phiên bản từ mốc lưu truyền vào, board bên trong không mang updatedAt", () => {
  const out = boardExport({ ...base, kind: "game-design" }, view, "GD", "2026-12-03T01:02:03.000Z");
  assert.equal(out.version, "2026-12-03T01:02:03.000Z");
  assert.equal(Object.hasOwn(out.board, "updatedAt"), false);
  assert.equal(boardExport({ ...base, kind: "game-design" }, view, "GD").version, "unsaved");
});

test("CQ-7: tên file xuất theo loại board và mốc lưu", () => {
  assert.equal(exportFileName({ kind: "game-design" }, "2026-12-03T01:02:03.000Z", "md"), "game-design-2026-12-03T01-02-03-000Z.md");
  assert.equal(exportFileName({ kind: "idea" }, null, "json"), "idea-map-unsaved.json");
});

test("CQ-7: Markdown game-design dựng từ exportSource có đúng tên board và phiên bản", () => {
  const md = gameDesignMarkdown(exportSource({ ...base, kind: "game-design" }, "Board GD", "2026-12-03T01:02:03.000Z"));
  assert.match(md, /^# Board GD\n/);
  assert.match(md, /\*\*Export version:\*\* 2026-12-03T01:02:03\.000Z/);
});
