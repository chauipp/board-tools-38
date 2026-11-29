import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_HISTORY, emptyHistory, record, seal, remapHistory, undo, redo, beginNudge, flushNudge } from "./history.js";

// Board tối thiểu đủ mọi bộ sưu tập (lib/rebase.js đi qua tất cả).
const B = (nodes, extra = {}) => ({
  nodes, edges: [], groups: [], drawings: [], statuses: [], tags: [], palette: [],
  nextNodeId: Math.max(1, ...nodes.map((n) => n.id + 1)), nextEdgeId: 1, nextGroupId: 1, nextStatusId: 1,
  nextTagId: 1, nextPaletteId: 1, nextDrawingId: 1, ...extra
});
const N = (id, title, patch = {}) => ({ id, title, x: 0, y: 0, ...patch });
const titles = (b) => b.nodes.map((n) => `${n.id}:${n.title}`).join(" ");

// ── Hành vi cũ, giữ nguyên ───────────────────────────────────────────────────
test("trần MAX_HISTORY: bước cũ nhất rơi ra", () => {
  let h = emptyHistory();
  for (let i = 0; i < MAX_HISTORY + 5; i++) h = record(h, B([N(1, "v" + i)]));
  assert.equal(MAX_HISTORY, 50);
  assert.equal(h.past.length, MAX_HISTORY);
  assert.equal(h.past[0].before.nodes[0].title, "v5");
});

test("record xoá future", () => {
  let h = record(emptyHistory(), B([]));
  const u = undo(h, B([N(1, "A")]));
  assert.equal(u.history.future.length, 1);
  h = record(u.history, u.board);
  assert.deepEqual(h.future, []);
});

test("không có gì để lùi / làm lại thì trả null", () => {
  assert.equal(undo(emptyHistory(), B([])), null);
  assert.equal(redo(emptyHistory(), B([])), null);
});

test("undo / redo khi không có ai khác: về đúng bản trước, rồi đúng bản sau", () => {
  const before = B([N(1, "A")]);
  const after = B([N(1, "A đổi tên", { x: 40 })]);
  const u = undo(record(emptyHistory(), before), after);
  assert.deepEqual(u.board.nodes, before.nodes);
  const r = redo(u.history, u.board);
  assert.deepEqual(r.board.nodes, after.nodes);
  assert.equal(r.history.past.length, 1);
  assert.deepEqual(r.history.future, []);
});

test("undo giữa loạt nhích: về mốc TRƯỚC loạt", () => {
  let h = record(emptyHistory(), B([N(1, "A")]));
  h = beginNudge(h, B([N(1, "A", { x: 10 })]));
  h = beginNudge(h, B([N(1, "A", { x: 20 })])); // nhịp sau không ghi đè mốc
  const u = undo(h, B([N(1, "A", { x: 30 })]));
  assert.equal(u.board.nodes[0].x, 10);
  assert.equal(u.history.nudgeBase, null);
  assert.equal(u.history.past.length, 1);
  assert.equal(u.history.future.length, 1);
});

test("redo khi đang có loạt nhích: chỉ chốt loạt, không đổi màn hình", () => {
  let h = beginNudge(emptyHistory(), B([N(1, "A")]));
  const r = redo(h, B([N(1, "A", { x: 30 })]));
  assert.equal(r.board, null);
  assert.equal(r.history.past.length, 1);
  assert.equal(r.history.nudgeBase, null);
});

test("record khi đang có loạt nhích: loạt thành một bước riêng nằm dưới", () => {
  let h = beginNudge(emptyHistory(), B([N(1, "A")]));
  h = record(h, B([N(1, "A", { x: 30 })]));
  assert.equal(h.past.length, 2);
  assert.equal(h.nudgeBase, null);
});

test("flushNudge không có loạt thì trả nguyên object", () => {
  const h = record(emptyHistory(), B([]));
  assert.equal(flushNudge(h), h);
});

// ── R5-3 (Codex vòng 5): hoàn tác không được xoá việc của người khác ─────────
// Luật (chủ dự án chốt 2026-11-29): chỉ rút lại thứ còn y như mình để lại; thứ
// người khác đã sửa hoặc xoá sau đó thì giữ bản của họ; lịch sử đổi id theo.

test("R5-3: hai người cùng tạo thẻ 1, mình bị cấp lại id 2; Undo chỉ bỏ thẻ mình, Redo đem lại đúng thẻ đó", () => {
  let h = record(emptyHistory(), B([]));                 // mình tạo Mine (id 1)
  h = seal(h, B([N(1, "Mine")]));                        // 409 về: chốt bản ngay sau thao tác
  h = remapHistory(h, { nodes: new Map([[1, 2]]) });     // ghép với server: Mine thành id 2
  const current = B([N(1, "Peer"), N(2, "Mine")]);
  const u = undo(h, current);
  assert.equal(titles(u.board), "1:Peer", "Undo chỉ bỏ thẻ của mình");
  const r = redo(u.history, u.board);
  assert.equal(titles(r.board), "1:Peer 2:Mine", "Redo đem lại thẻ của mình với id mới, thẻ người kia còn");
});

test("R5-3: không trùng id — mình nhích thẻ, người kia thêm thẻ; Undo không xoá thẻ người kia", () => {
  let h = record(emptyHistory(), B([N(1, "A")]));
  h = seal(h, B([N(1, "A", { x: 50 })]));                // board:update của người kia về
  const current = B([N(1, "A", { x: 50 }), N(2, "Peer")]);
  const u = undo(h, current);
  assert.equal(titles(u.board), "1:A 2:Peer");
  assert.equal(u.board.nodes[0].x, 0, "cú nhích của mình được rút lại");
});

test("R5-3: người kia sửa thẻ mình vừa tạo → Undo giữ thẻ đó", () => {
  let h = record(emptyHistory(), B([]));
  h = seal(h, B([N(1, "Mine")]));
  const u = undo(h, B([N(1, "Mine", { statusId: 3 })]));
  assert.equal(titles(u.board), "1:Mine", "đã có người đụng vào thì không xoá");
});

test("R5-3: người kia đổi cùng trường → giữ của họ; trường khác của mình vẫn được trả lại", () => {
  let h = record(emptyHistory(), B([N(1, "A")]));
  h = seal(h, B([N(1, "Mình đặt", { x: 40 })]));
  const u = undo(h, B([N(1, "Người kia đặt", { x: 40 })]));
  assert.equal(u.board.nodes[0].title, "Người kia đặt");
  assert.equal(u.board.nodes[0].x, 0);
});

test("R5-3: người kia xoá thẻ mình vừa sửa → Undo không dựng lại", () => {
  let h = record(emptyHistory(), B([N(1, "A"), N(2, "B")]));
  h = seal(h, B([N(1, "A", { x: 40 }), N(2, "B")]));
  const u = undo(h, B([N(2, "B")]));
  assert.equal(titles(u.board), "2:B");
});

test("R5-3: Undo một cú xoá dựng lại thẻ, giữ thẻ người kia thêm sau đó", () => {
  let h = record(emptyHistory(), B([N(1, "A")]));
  h = seal(h, B([], { nextNodeId: 2 }));
  const u = undo(h, B([N(2, "Peer")]));
  assert.equal(titles(u.board), "2:Peer 1:A");
});

test("R5-3: thứ cấp bảng người kia đổi sau mình được giữ; thứ mình đổi thì trả lại", () => {
  let h = record(emptyHistory(), B([], { bg: "paper", grid: "dots" }));
  h = seal(h, B([], { bg: "slate", grid: "dots" }));
  const u = undo(h, B([], { bg: "slate", grid: "lines" }));
  assert.equal(u.board.bg, "paper");
  assert.equal(u.board.grid, "lines");
});

test("R5-3: Undo bỏ thẻ mình tạo thì cắt luôn dây người kia vừa nối vào nó", () => {
  let h = record(emptyHistory(), B([N(1, "A")]));
  h = seal(h, B([N(1, "A"), N(2, "Mine")]));
  const current = { ...B([N(1, "A"), N(2, "Mine")]), edges: [{ id: 1, from: 1, to: 2 }], nextEdgeId: 2 };
  const u = undo(h, current);
  assert.equal(titles(u.board), "1:A");
  assert.deepEqual(u.board.edges, []);
});

test("R5-7(b): Undo một cú tạo không hạ bộ đếm id", () => {
  let h = record(emptyHistory(), B([], { nextNodeId: 1 }));
  h = seal(h, B([N(1, "Mine")], { nextNodeId: 2 }));
  const u = undo(h, B([N(1, "Mine")], { nextNodeId: 2 }));
  assert.equal(u.board.nodes.length, 0);
  assert.equal(u.board.nextNodeId, 2, "id 1 đã cấp, không được cấp lại");
});

test("seal chỉ chốt một lần; bước đã chốt không bị bản sau ghi đè", () => {
  let h = record(emptyHistory(), B([N(1, "A")]));
  h = seal(h, B([N(1, "A", { x: 10 })]));
  const again = seal(h, B([N(1, "A", { x: 99 })]));
  assert.equal(again, h);
  assert.equal(h.past[0].after.nodes[0].x, 10);
});

test("remapHistory đổi id ở cả past lẫn future, cả before lẫn after", () => {
  let h = record(emptyHistory(), B([N(1, "Mine")]));
  h = seal(h, B([N(1, "Mine", { x: 5 })]));
  const u = undo(h, B([N(1, "Mine", { x: 5 })]));
  const m = remapHistory(u.history, { nodes: new Map([[1, 7]]) });
  assert.equal(m.future[0].before.nodes[0].id, 7);
  assert.equal(m.future[0].after.nodes[0].id, 7);
  assert.equal(remapHistory(u.history, null), u.history, "không đổi id nào thì trả nguyên object");
});

// ── Review #12 (Codex) ──────────────────────────────────────────────────────
test("R12-2: tạo thẻ, người kia xoá, Undo không đổi gì — Redo không được dựng lại thẻ", () => {
  let h = record(emptyHistory(), B([]));
  h = seal(h, B([N(1, "Mine")]));
  const u = undo(h, B([], { nextNodeId: 2 }));        // người kia đã xoá thẻ
  assert.equal(titles(u.board), "");
  const r = redo(u.history, u.board);
  assert.equal(titles(r.board), "", "Redo chỉ làm lại phần Undo thực sự đã đổi");
});

test("R12-2: Undo chỉ áp được một phần thì Redo cũng chỉ làm lại phần đó", () => {
  let h = record(emptyHistory(), B([N(1, "A")]));
  h = seal(h, B([N(1, "Mình đặt", { x: 40 })]));
  const u = undo(h, B([N(1, "Người kia đặt", { x: 40 })]));
  assert.equal(u.board.nodes[0].title, "Người kia đặt");
  assert.equal(u.board.nodes[0].x, 0);
  const r = redo(u.history, u.board);
  assert.equal(r.board.nodes[0].title, "Người kia đặt", "Redo không đè tên người kia");
  assert.equal(r.board.nodes[0].x, 40);
  const u2 = undo(r.history, r.board);
  assert.equal(u2.board.nodes[0].x, 0, "Undo lần hai lại rút đúng phần đó");
  assert.equal(u2.board.nodes[0].title, "Người kia đặt");
});

test("R12-4: xoá phần tử đầu rồi Undo giữ đúng thứ tự", () => {
  let h = record(emptyHistory(), B([N(1, "A"), N(2, "B")]));
  h = seal(h, B([N(2, "B")], { nextNodeId: 3 }));
  assert.equal(titles(undo(h, B([N(2, "B")], { nextNodeId: 3 })).board), "1:A 2:B");
  // Người kia thêm thẻ 3 ở cuối: thẻ được dựng lại vẫn đứng trước thẻ 2, thẻ 3 giữ chỗ.
  assert.equal(titles(undo(h, B([N(2, "B"), N(3, "C")])).board), "1:A 2:B 3:C");
});

test("R12-4: hai nét vẽ chồng nhau, xoá nét dưới rồi Undo — nét dưới vẫn nằm dưới", () => {
  const D = (id) => ({ id, kind: "pen", pts: [0, 0, 10, 10] });
  const two = { ...B([]), drawings: [D(1), D(2)], nextDrawingId: 3 };
  let h = record(emptyHistory(), two);
  h = seal(h, { ...two, drawings: [D(2)] });
  const u = undo(h, { ...two, drawings: [D(2)] });
  assert.deepEqual(u.board.drawings.map((d) => d.id), [1, 2]);
});
