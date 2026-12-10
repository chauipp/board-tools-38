import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SOCKET_EVENTS } from "../../../shared/live-events.js";
import { RELATION_OPTIONS, RELATION_IDS } from "./game-design/types.js";
import { SHAPE_KINDS, SHAPE_CLOSED, VERTEX_NUMBERS } from "./shape.js";
import * as shared from "../../../shared/ink-kinds.js";
import { BOARD_COLLECTIONS, BOARD_LIST_FIELDS, BOARD_COUNTER_FIELDS, BOARD_THEME_FIELDS, BOARD_GAME_DESIGN_FIELDS, BOARD_PLAY_FIELDS, pickBoardContent } from "../../../shared/board-fields.js";
import { BOARD_LAYERS, LAYER_PLAY, LAYER_WORK } from "../../../shared/board-layers.js";
import { COLLECTIONS, SCALARS, CARD_REF_SCALARS, CARD_ID_SCALARS } from "./rebase.js";

// Nhãn quan hệ ở client phải phủ ĐÚNG tập id server chấp nhận — thêm một quan
// hệ ở shared mà quên nhãn (hoặc ngược lại) là test này đỏ.
test("RELATION_OPTIONS liệt kê đúng RELATION_IDS dùng chung", () => {
  assert.deepEqual(RELATION_OPTIONS.map((item) => item.id).sort(), [...RELATION_IDS].sort());
});

test("shape.js re-export đúng các bảng của shared/ink-kinds.js", () => {
  assert.equal(SHAPE_KINDS, shared.SHAPE_KINDS);
  assert.equal(SHAPE_CLOSED, shared.SHAPE_CLOSED);
  assert.equal(VERTEX_NUMBERS, shared.VERTEX_NUMBERS);
});

// CQ-6: rebase và hoàn tác duyệt đúng các field của shared. Trước đây ba danh
// sách này chép tay trong rebase.js: thêm field vào shared mà quên chỗ đó là
// rebase bỏ qua field mới, không báo gì.
test("CQ-6: BOARD_COLLECTIONS ghép đúng mọi field danh sách với bộ đếm của nó", () => {
  assert.deepEqual(BOARD_COLLECTIONS.map((c) => c.key).sort(), [...BOARD_LIST_FIELDS].sort());
  assert.deepEqual(BOARD_COLLECTIONS.map((c) => c.counter).sort(), [...BOARD_COUNTER_FIELDS].sort());
  for (const { key, counter } of BOARD_COLLECTIONS) {
    const singular = { statuses: "Status", palette: "Palette" }[key] || key[0].toUpperCase() + key.slice(1, -1);
    assert.equal(counter, `next${singular}Id`, `${key} phải đi với bộ đếm của chính nó`);
  }
});

test("CQ-6: rebase.js lấy danh sách field từ shared, không chép tay", () => {
  assert.equal(COLLECTIONS, BOARD_COLLECTIONS);
  assert.deepEqual(SCALARS, [...BOARD_THEME_FIELDS, "kind", ...BOARD_GAME_DESIGN_FIELDS, ...BOARD_PLAY_FIELDS]);
  assert.equal(CARD_REF_SCALARS, BOARD_GAME_DESIGN_FIELDS);
  assert.equal(CARD_ID_SCALARS, BOARD_PLAY_FIELDS);
});

// Field của lớp Chơi phải đi đủ đường: server ghi nó từ thân PUT
// (pickBoardContent), rebase/hoàn tác duyệt nó (SCALARS).
test("field cấp board của lớp Chơi nằm trong nội dung board và trong rebase", () => {
  for (const field of BOARD_PLAY_FIELDS) {
    assert.ok(field in pickBoardContent({}), `${field} thiếu trong pickBoardContent`);
    assert.ok(SCALARS.includes(field), `${field} thiếu trong SCALARS của rebase`);
  }
});

// Id lớp chỉ viết MỘT lần, ở shared/board-layers.js. Code nguồn dùng hằng
// LAYER_WORK / LAYER_PLAY; viết tay chuỗi "work"/"play" là hai phía lệch nhau
// không ai hay khi đổi id.
test("code nguồn client và server không viết tay id lớp", () => {
  assert.deepEqual([...BOARD_LAYERS], [LAYER_WORK, LAYER_PLAY]);
  const root = new URL("../../../", import.meta.url);
  const hits = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", "__smoke__", "dist", "smoke-dist", "uploads", "locales"].includes(entry.name)) continue;
      const full = new URL(entry.name + (entry.isDirectory() ? "/" : ""), dir);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!/\.(js|jsx|mjs)$/.test(entry.name) || /\.test\./.test(entry.name)) continue;
      const src = fs.readFileSync(full, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
        .replace(/(^|[^:"'`])\/\/[^\n]*/g, (c, a) => a + " ".repeat(c.length - a.length));
      for (const m of src.matchAll(/["'`](work|play)["'`]/g)) {
        hits.push(`${full.pathname.split("board-tools-38/").pop()}:${src.slice(0, m.index).split("\n").length} ${m[1]}`);
      }
    }
  };
  walk(new URL("client/src/", root));
  walk(new URL("server/", root));
  assert.deepEqual(hits, []);
});

// CQ-20: tên sự kiện socket lấy từ shared/live-events.js ở cả hai phía. Quét
// code nguồn (bỏ test và smoke, nơi chuỗi thật được giữ cố ý để kiểm giá trị).
test("CQ-20: code nguồn client và server không viết tay tên sự kiện socket", () => {
  const root = new URL("../../../", import.meta.url);
  const names = new Set(Object.values(SOCKET_EVENTS));
  const hits = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", "__smoke__", "dist", "smoke-dist", "uploads"].includes(entry.name)) continue;
      const full = new URL(entry.name + (entry.isDirectory() ? "/" : ""), dir);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!/\.(js|jsx|mjs)$/.test(entry.name) || /\.test\./.test(entry.name)) continue;
      // Che comment (giữ số dòng): comment nhắc tên sự kiện thì không sao.
      const src = fs.readFileSync(full, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
        .replace(/(^|[^:"'`])\/\/[^\n]*/g, (c, a) => a + " ".repeat(c.length - a.length));
      for (const m of src.matchAll(/["'`]([a-z-]+:[a-z-]+)["'`]/g)) {
        if (names.has(m[1])) hits.push(`${full.pathname.split("board-tools-38/").pop()}:${src.slice(0, m.index).split("\n").length} ${m[1]}`);
      }
    }
  };
  walk(new URL("client/src/", root));
  walk(new URL("server/", root));
  assert.deepEqual(hits, []);
});

test("CQ-20: tên sự kiện socket không trùng nhau", () => {
  const values = Object.values(SOCKET_EVENTS);
  assert.equal(new Set(values).size, values.length);
});
