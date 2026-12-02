import { test } from "node:test";
import assert from "node:assert/strict";
import { designNodeToSave, formFromNode } from "./game-design-form.js";

// R21-4: form đang sửa dở không nạp lại (R21-1), nên Lưu phải giữ phần người
// khác vừa sửa trên cùng thẻ, chỉ ghi các trường mình đã sửa.

const loaded = {
  id: 5, type: "mechanic", title: "A", desc: "", x: 10, y: 20,
  design: { goal: "g0", delivery: { assignee: "Lan" }, acceptanceCriteria: [{ id: "c1", text: "ok", done: false }] }
};
const nodes = [loaded];
const save = (node, edit) => {
  const form = edit(formFromNode(loaded, nodes));
  return designNodeToSave({ node, loaded, form, nodes, fallbackTitle: "Mechanic" });
};

test("R21-4: người khác đổi tên thẻ lúc mình sửa tóm tắt, Lưu giữ tên của họ", () => {
  const peer = { ...loaded, title: "PEER TITLE" };
  const out = save(peer, (f) => ({ ...f, desc: "tóm tắt của tôi" }));
  assert.equal(out.title, "PEER TITLE");
  assert.equal(out.desc, "tóm tắt của tôi");
});

test("R21-4: người khác sửa một khoá design, mình sửa khoá khác: giữ cả hai", () => {
  const peer = { ...loaded, x: 99, design: { ...loaded.design, delivery: { assignee: "Minh" } } };
  const out = save(peer, (f) => ({ ...f, design: { ...f.design, goal: "g1" } }));
  assert.equal(out.design.goal, "g1");
  assert.equal(out.design.delivery.assignee, "Minh");
  assert.equal(out.x, 99);
});

test("R21-4: khoá người khác vừa thêm vào design được giữ", () => {
  const peer = { ...loaded, design: { ...loaded.design, risk: "cao" } };
  const out = save(peer, (f) => ({ ...f, title: "B" }));
  assert.equal(out.title, "B");
  assert.equal(out.design.risk, "cao");
});

test("R21-4: hai người sửa cùng một trường thì người lưu sau thắng", () => {
  const peer = { ...loaded, title: "PEER TITLE" };
  const out = save(peer, (f) => ({ ...f, title: "MINE" }));
  assert.equal(out.title, "MINE");
});

test("R21-4: thẻ không bị ai sửa thì Lưu ra đúng như trước (chuẩn hoá đủ khoá)", () => {
  const out = save(loaded, (f) => ({ ...f, title: "  ", criteria: [...f.criteria, { id: "c2", text: "  mới  ", done: false }] }));
  assert.equal(out.title, "Mechanic");
  assert.deepEqual(out.design.acceptanceCriteria.map((c) => c.text), ["ok", "mới"]);
  assert.equal(out.design.goal, "g0");
  for (const key of ["delivery", "review", "teamHandoff", "liveOps", "followUpTasks", "abTests", "analyticsEvents", "decisionLog"]) {
    assert.ok(key in out.design, key);
  }
});

// R21-5: Game flow và Balance là tài liệu cấp board. Panel không nạp lại khi
// đang sửa dở, nên Lưu chỉ ghi khoá mình đã sửa.
import { mergeEditedKeys } from "./game-design-form.js";
import { normalizeGameDesignBalance, normalizeGameDesignFlow } from "./game-design.js";

const step = (id, title) => ({ id, title, action: "", outcome: "", note: "", cardIds: [] });
const mark = (id, title) => ({ id, title, objective: "", unlocks: "", description: "", emotion: "", cardIds: [] });

test("R21-5: Game flow — người khác sửa Progression, mình sửa Player Loop: giữ cả hai", () => {
  const norm = (v) => normalizeGameDesignFlow(v, nodes);
  const loaded = { playerLoop: [step("a", "Đánh")], progressionMap: [mark("m", "Mốc 1")] };
  const current = { ...loaded, progressionMap: [mark("m", "Mốc của peer")] };
  const mine = { ...loaded, playerLoop: [step("a", "Đánh"), step("b", "Nhặt đồ")] };
  const out = mergeEditedKeys({ mine: norm(mine), loaded: norm(loaded), current: norm(current) });
  assert.deepEqual(out.playerLoop.map((s) => s.title), ["Đánh", "Nhặt đồ"]);
  assert.deepEqual(out.progressionMap.map((s) => s.title), ["Mốc của peer"]);
});

test("R21-5: Balance — người khác thêm curve, mình sửa metric: giữ cả hai", () => {
  const norm = (v) => normalizeGameDesignBalance(v, nodes);
  const metric = { id: "hp", key: "hp", name: "HP", value: "100", min: "", max: "", unit: "", formula: "", cardIds: [] };
  const loaded = { metrics: [metric], curves: [] };
  const current = { ...loaded, curves: [{ id: "c", name: "Level", metricKey: "hp", start: "1", end: "10", steps: 10, mode: "linear" }] };
  const mine = { ...loaded, metrics: [{ ...metric, value: "120" }] };
  const out = mergeEditedKeys({ mine: norm(mine), loaded: norm(loaded), current: norm(current) });
  assert.equal(out.metrics[0].value, "120");
  assert.equal(out.curves.length, 1);
});

test("R21-5: không ai sửa gì khác thì kết quả đúng bằng bản của mình", () => {
  const norm = (v) => normalizeGameDesignFlow(v, nodes);
  const loaded = { playerLoop: [step("a", "Đánh")], progressionMap: [] };
  const mine = { ...loaded, playerLoop: [] };
  assert.deepEqual(mergeEditedKeys({ mine: norm(mine), loaded: norm(loaded), current: norm(loaded) }), norm(mine));
});

test("U-7: dropsOnSave chỉ báo mục có nội dung mà thiếu ô chính", async () => {
  const { dropsOnSave } = await import("./game-design-form.js");
  const blank = { id: "b", hypothesis: "", control: "", status: "draft", cardIds: [] };
  assert.equal(dropsOnSave({ ...blank, id: "x" }, "hypothesis", blank), false, "mục vừa tạo, chưa nhập gì");
  assert.equal(dropsOnSave({ ...blank, control: "Nút xanh" }, "hypothesis", blank), true);
  assert.equal(dropsOnSave({ ...blank, status: "running" }, "hypothesis", blank), true, "đổi trạng thái cũng là nội dung");
  assert.equal(dropsOnSave({ ...blank, cardIds: ["1"] }, "hypothesis", blank), true, "đã chọn thẻ liên quan");
  assert.equal(dropsOnSave({ ...blank, control: "x", hypothesis: "  " }, "hypothesis", blank), true, "ô chính chỉ có khoảng trắng");
  assert.equal(dropsOnSave({ ...blank, control: "x", hypothesis: "H" }, "hypothesis", blank), false);
});
