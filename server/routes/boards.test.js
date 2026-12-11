import { test, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { Board, BoardSnapshot, BoardFile, WorkspaceState } from "../models.js";
import boardFilesRouter from "./board-files.js";
import boardsRouter from "./boards.js";
import boardSnapshotsRouter from "./board-snapshots.js";
import boardMembersRouter from "./board-members.js";
import { DEFAULT_STATUSES, GAME_DESIGN_STATUSES, nextStatusIdFor } from "../board-templates.js";

const OWNER = "owner@example.test";
const ID = "abcdefabcdefabcdefabcdef";

const originals = {
  countDocuments: Board.countDocuments, create: Board.create, findById: Board.findById,
  findByIdAndDelete: Board.findByIdAndDelete
};
const otherOriginals = [
  [BoardSnapshot, { updateMany: BoardSnapshot.updateMany }],
  [WorkspaceState, { deleteMany: WorkspaceState.deleteMany }],
  [BoardFile, { updateMany: BoardFile.updateMany }]
];
after(() => {
  Object.assign(Board, originals);
  for (const [model, saved] of otherOriginals) Object.assign(model, saved);
});

async function fixture(t) {
  const created = [];
  Board.countDocuments = async () => 0;
  Board.create = async (doc) => { created.push(doc); return { _id: ID }; };
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.user = { email: OWNER }; next(); });
  // Cùng thứ tự mount với app.js.
  app.use("/api/boards", boardFilesRouter, boardsRouter, boardSnapshotsRouter, boardMembersRouter);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const request = async (method, url, body) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${url}`, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  };
  return { request, created };
}

test("nextStatusIdFor: max(id) + 1, danh sách rỗng thì 1", () => {
  assert.equal(nextStatusIdFor([{ id: 1 }, { id: 9 }, { id: 4 }]), 10);
  assert.equal(nextStatusIdFor([]), 1);
});

// B1: board game-design có 9 status (id 1–9) nhưng nextStatusId từng là 9, nên
// status đầu tiên người dùng tạo trùng id với "Archived".
for (const [kind, statuses] of [["game-design", GAME_DESIGN_STATUSES], ["idea", DEFAULT_STATUSES]]) {
  test(`B1: board ${kind} mới có nextStatusId lớn hơn mọi id status mặc định`, async (t) => {
    const { request, created } = await fixture(t);
    const res = await request("POST", "/api/boards", { name: "x", kind });
    assert.equal(res.status, 201);
    const doc = created[0];
    assert.equal(doc.kind, kind);
    assert.deepEqual(doc.statuses, statuses);
    const maxId = Math.max(...doc.statuses.map((s) => s.id));
    assert.equal(doc.nextStatusId, maxId + 1);
    assert.ok(!doc.statuses.some((s) => s.id === doc.nextStatusId), "status mới không được trùng id có sẵn");
  });
}

test("B1: board game-design từ template vẫn giữ nextStatusId đúng", async (t) => {
  const { request, created } = await fixture(t);
  await request("POST", "/api/boards", { name: "x", kind: "game-design", template: "combat" });
  assert.equal(created[0].nextStatusId, Math.max(...GAME_DESIGN_STATUSES.map((s) => s.id)) + 1);
  assert.equal(created[0].nextNodeId, created[0].nodes.length + 1);
  assert.ok(created[0].nodes.length > 0, "mẫu combat phải có thẻ");
});

test("tạo board: mẫu của Bảng thường dùng được, mẫu sai loại board thì ra bảng trống", async (t) => {
  const { request, created } = await fixture(t);
  await request("POST", "/api/boards", { name: "x", kind: "idea", template: "starter" });
  assert.equal(created[0].nodes.length, 4);
  assert.equal(created[0].groups.length, 1);
  assert.equal(created[0].nextGroupId, 2);
  assert.deepEqual(created[0].statuses, DEFAULT_STATUSES);
  // "combat" là mẫu của Game Design: Bảng thường không nhận, và không có gì
  // của mẫu lọt vào board.
  await request("POST", "/api/boards", { name: "x", kind: "idea", template: "combat" });
  assert.equal(created[1].nodes, undefined);
  assert.equal(created[1].nextNodeId, undefined);
  // Không phải chuỗi cũng là bảng trống, không phải lỗi 500.
  const res = await request("POST", "/api/boards", { name: "x", kind: "game-design", template: { $ne: "" } });
  assert.equal(res.status, 201);
  assert.equal(created[2].nodes, undefined);
});

test("tạo board: chữ có sẵn theo ngôn ngữ người tạo, lạ hoặc thiếu thì tiếng Việt", async (t) => {
  const { request, created } = await fixture(t);
  await request("POST", "/api/boards", { name: "x", kind: "idea", template: "starter", locale: "en" });
  assert.equal(created[0].statuses[0].name, "New idea");
  assert.equal(created[0].nodes[0].title, "Weekend picnic");
  assert.deepEqual(created[0].statuses.map((s) => [s.id, s.color]), DEFAULT_STATUSES.map((s) => [s.id, s.color]));
  await request("POST", "/api/boards", { name: "x", kind: "idea", template: "starter", locale: "fr" });
  assert.deepEqual(created[1].statuses, DEFAULT_STATUSES);
  assert.equal(created[1].nodes[0].title, "Dã ngoại cuối tuần");
});

test("routes: id không phải ObjectId thì 404 not_found (CastError), ở cả bốn router", async (t) => {
  const { request } = await fixture(t);
  Board.findById = () => {
    const q = { select() { return q; }, lean() { return q; }, then(_r, reject) { return Promise.reject(Object.assign(new Error("cast"), { name: "CastError" })).then(_r, reject); } };
    return q;
  };
  for (const [method, url] of [
    ["GET", "/api/boards/not-an-id"],
    ["GET", "/api/boards/not-an-id/files/00000000-0000-0000-0000-000000000000.pdf"],
    ["GET", "/api/boards/not-an-id/snapshots"],
    ["GET", "/api/boards/not-an-id/members"]
  ]) {
    const res = await request(method, url);
    assert.deepEqual(res, { status: 404, body: { error: "not_found" } }, url);
  }
});

test("routes: lỗi khác thì 500 với đúng câu lỗi của từng route", async (t) => {
  const { request } = await fixture(t);
  Board.findById = () => {
    const q = { select() { return q; }, lean() { return q; }, then(_r, reject) { return Promise.reject(new Error("down")).then(_r, reject); } };
    return q;
  };
  for (const [method, url, message] of [
    ["GET", `/api/boards/${ID}`, "Không đọc được dữ liệu board."],
    ["PUT", `/api/boards/${ID}`, "Không lưu được dữ liệu board."],
    ["DELETE", `/api/boards/${ID}`, "Không xoá được board."],
    ["GET", `/api/boards/${ID}/files/00000000-0000-0000-0000-000000000000.pdf`, "Không đọc được PDF."],
    ["GET", `/api/boards/${ID}/snapshots`, "Không đọc được snapshot."],
    ["POST", `/api/boards/${ID}/snapshots`, "Không tạo được snapshot."],
    ["POST", `/api/boards/${ID}/snapshots/s1/restore`, "Không khôi phục được snapshot."],
    ["GET", `/api/boards/${ID}/members`, "Không đọc được danh sách thành viên."],
    ["POST", `/api/boards/${ID}/members`, "Không mời được thành viên."],
    ["PATCH", `/api/boards/${ID}/members/a@b.c`, "Không đổi được vai trò."],
    ["DELETE", `/api/boards/${ID}/members/a@b.c`, "Không xoá được thành viên."]
  ]) {
    const res = await request(method, url, method === "GET" || method === "DELETE" ? undefined : {});
    assert.deepEqual(res, { status: 500, body: { error: message } }, `${method} ${url}`);
  }
});

// CQ-13: xoá board kéo theo WorkspaceState (xoá ngay) và snapshot (đánh dấu,
// cron dọn sau thời gian chờ), cùng lúc với việc đánh dấu file mồ côi.
test("CQ-13: DELETE board xoá workspace, đánh dấu snapshot và file", async (t) => {
  const { request } = await fixture(t);
  const calls = [];
  Board.findById = () => {
    const q = { select() { return q; }, lean() { return q; }, then(resolve, reject) { return Promise.resolve({ _id: ID, ownerEmail: OWNER, members: [] }).then(resolve, reject); } };
    return q;
  };
  Board.findByIdAndDelete = async (id) => { calls.push(["Board.delete", id]); };
  WorkspaceState.deleteMany = async (filter) => { calls.push(["WorkspaceState.deleteMany", filter]); return { deletedCount: 2 }; };
  BoardSnapshot.updateMany = async (filter, set) => {
    calls.push(["BoardSnapshot.updateMany", filter, Object.keys(set)]);
    return { modifiedCount: 3 };
  };
  BoardFile.updateMany = async (filter) => { calls.push(["BoardFile.updateMany", filter]); return { modifiedCount: 0 }; };
  const res = await request("DELETE", `/api/boards/${ID}`);
  assert.deepEqual(res, { status: 200, body: { ok: true } });
  assert.deepEqual(calls, [
    ["Board.delete", ID],
    ["BoardFile.updateMany", { boardId: ID, orphanedAt: null }],
    ["WorkspaceState.deleteMany", { boardId: ID }],
    ["BoardSnapshot.updateMany", { boardId: ID, orphanedAt: null }, ["orphanedAt"]]
  ]);
});

test("CQ-13: dọn snapshot/workspace lỗi thì board vẫn xoá xong (cron bắt lại sau)", async (t) => {
  const { request } = await fixture(t);
  Board.findById = () => {
    const q = { select() { return q; }, lean() { return q; }, then(resolve, reject) { return Promise.resolve({ _id: ID, ownerEmail: OWNER, members: [] }).then(resolve, reject); } };
    return q;
  };
  Board.findByIdAndDelete = async () => {};
  BoardFile.updateMany = async () => ({ modifiedCount: 0 });
  WorkspaceState.deleteMany = async () => { throw new Error("down"); };
  BoardSnapshot.updateMany = async () => ({ modifiedCount: 0 });
  const warn = t.mock.method(console, "warn", () => {});
  const res = await request("DELETE", `/api/boards/${ID}`);
  assert.deepEqual(res, { status: 200, body: { ok: true } });
  assert.match(String(warn.mock.calls[0].arguments[0]), /deleted-boards/);
});

// CQ-31: tên board phải là chuỗi và có trần độ dài. Trước đây `name: 1` làm
// .trim() ném lỗi (500), và tên dài bao nhiêu cũng được ghi.
test("CQ-31: POST board với tên không phải chuỗi hay quá dài", async (t) => {
  const { request, created } = await fixture(t);
  assert.equal((await request("POST", "/api/boards", { name: 1 })).status, 201);
  assert.equal((await request("POST", "/api/boards", { name: "  " + "x".repeat(500) })).status, 201);
  assert.deepEqual(created.map((doc) => doc.name.length), ["Untitled board".length, 200]);
});

test("PATCH /:id/kind: chủ board đổi được loại, kind lạ thì 400, người ngoài thì 404", async (t) => {
  const { request } = await fixture(t);
  const originalUpdateOne = Board.updateOne;
  t.after(() => { Board.updateOne = originalUpdateOne; });
  const updates = [];
  Board.updateOne = async (filter, update) => { updates.push([filter, update]); return { modifiedCount: 1 }; };
  let doc = { _id: ID, ownerEmail: OWNER, members: [] };
  Board.findById = () => {
    const q = { select() { return q; }, lean() { return q; }, then(resolve, reject) { return Promise.resolve(doc).then(resolve, reject); } };
    return q;
  };

  assert.deepEqual(await request("PATCH", `/api/boards/${ID}/kind`, { kind: "game-design" }), { status: 200, body: { ok: true, kind: "game-design" } });
  assert.deepEqual(updates, [[{ _id: ID }, { $set: { kind: "game-design" } }]]);

  assert.deepEqual(await request("PATCH", `/api/boards/${ID}/kind`, { kind: "kanban" }), { status: 400, body: { error: "invalid_kind" } });

  doc = { _id: ID, ownerEmail: "someone@example.test", members: [{ email: OWNER, role: "editor" }] };
  assert.equal((await request("PATCH", `/api/boards/${ID}/kind`, { kind: "idea" })).status, 404);
  assert.equal(updates.length, 1);
});
