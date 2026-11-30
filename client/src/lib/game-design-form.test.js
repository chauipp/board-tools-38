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
