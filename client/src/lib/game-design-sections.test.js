import { test } from "node:test";
import assert from "node:assert/strict";
import { DESIGN_SECTIONS, normalizeDesignSections } from "./game-design/sections.js";
import { normalizeGameDesignBoard } from "./normalize-board.js";
import { formFromNode, designNodeToSave } from "./game-design-form.js";

// CQ-10: các section của node.design trước đây được liệt kê tay ở ba chỗ
// (normalize-board, formFromNode, formPayload). Thêm section mà quên một chỗ là
// dữ liệu mất âm thầm lúc nạp hoặc lúc lưu. Giờ cả ba đọc DESIGN_SECTIONS.
const KEYS = DESIGN_SECTIONS.map((s) => s.key);
const nodes = [{ id: 1, title: "A", design: {} }, { id: 2, title: "B", design: {} }];

test("CQ-10: normalizeDesignSections trả đủ mọi section, kể cả khi thẻ chưa có", () => {
  assert.deepEqual(Object.keys(normalizeDesignSections({}, nodes)), KEYS);
});

test("CQ-10: nạp board game-design chuẩn hoá đủ mọi section", () => {
  const board = normalizeGameDesignBoard({ kind: "game-design", nodes });
  for (const key of KEYS) assert.ok(Object.hasOwn(board.nodes[0].design, key), `thiếu ${key}`);
});

test("CQ-10: form nạp đủ mọi section và Lưu ghi lại đủ", () => {
  const node = { id: 1, title: "A", desc: "", design: {} };
  const form = formFromNode(node, nodes);
  for (const key of KEYS) assert.ok(Object.hasOwn(form, key), `form thiếu ${key}`);
  const saved = designNodeToSave({ node, loaded: node, form: { ...form, followUpTasks: [{ id: "f1", text: "việc", owner: "", deadline: "", done: false, cardIds: ["2"] }] }, nodes, fallbackTitle: "A" });
  assert.equal(saved.design.followUpTasks[0].text, "việc");
  assert.deepEqual(saved.design.followUpTasks[0].cardIds, ["2"]);
});
