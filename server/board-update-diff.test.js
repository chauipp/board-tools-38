import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { Board, BoardSnapshot, BoardFile } from "./models.js";
import boardsRouter from "./routes/boards.js";
import boardSnapshotsRouter from "./routes/board-snapshots.js";
import { resetBoardStateCache } from "./realtime/board-state-cache.js";
import { applyBoardDiff, isBoardDiff, jsonEqual } from "../shared/board-diff.js";

// board:update phát PHẦN CHÊNH thay vì cả board (shared/board-diff.js). Model
// giả ở đây giữ trạng thái như Mongo thật: findOneAndUpdate chỉ ghi khi khớp
// mốc, nên chuỗi PUT có mốc chạy đúng như ngoài đời.

const ID = "abcdefabcdefabcdefabcdef";
const OWNER = "owner@example.test";
const IMAGE = "data:image/png;base64," + "Q".repeat(200000);

function initialDoc() {
  return {
    _id: ID, name: "Board", ownerEmail: OWNER, members: [], kind: "idea",
    gameDesignBrief: null, gameDesignFlow: null, gameDesignBalance: null,
    nodes: [
      { id: 1, x: 0, y: 0, title: "Ảnh", image: IMAGE },
      { id: 2, x: 300, y: 0, title: "B" },
      { id: 3, x: 600, y: 0, title: "C" }
    ],
    edges: [{ id: 1, from: 1, to: 2 }], groups: [], statuses: [{ id: 1, name: "S" }], tags: [], palette: [],
    bg: "dots", grid: "dots", pack: "default", drawings: [],
    nextNodeId: 4, nextEdgeId: 2, nextGroupId: 1, nextStatusId: 2, nextTagId: 1, nextPaletteId: 1, nextDrawingId: 1,
    view: { panX: 0, panY: 0, scale: 1 },
    updatedAt: new Date("2026-01-01T00:00:00.000Z")
  };
}

function fakeQuery(value) {
  return {
    select() { return this; },
    lean() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
  };
}

const originals = {
  findById: Board.findById, findByIdAndUpdate: Board.findByIdAndUpdate, findOneAndUpdate: Board.findOneAndUpdate,
  snapshotFindOne: BoardSnapshot.findOne, pdfFind: BoardFile.find
};
after(() => {
  Board.findById = originals.findById;
  Board.findByIdAndUpdate = originals.findByIdAndUpdate;
  Board.findOneAndUpdate = originals.findOneAndUpdate;
  BoardSnapshot.findOne = originals.snapshotFindOne;
  BoardFile.find = originals.pdfFind;
});
beforeEach(() => resetBoardStateCache());

function applyWrite(db, update) {
  const { $push, $max, ...rest } = update;
  for (const [k, v] of Object.entries(rest)) if (v !== undefined) db[k] = structuredClone(v);
  for (const [k, spec] of Object.entries($push || {})) db[k] = [...(db[k] || []), ...spec.$each].slice(spec.$slice);
  for (const [k, v] of Object.entries($max || {})) if (!(db[k] >= v)) db[k] = v;
}

async function fixture(t) {
  const db = initialDoc();
  const emits = [];
  const snapshot = { ...structuredClone(initialDoc()), nodes: [{ id: 1, x: 5, y: 5, title: "snap" }] };
  for (const k of ["_id", "name", "ownerEmail", "members", "view", "updatedAt"]) delete snapshot[k];
  Board.findById = () => fakeQuery({ ...structuredClone(db), toObject: () => structuredClone(db) });
  Board.findOneAndUpdate = async (filter, update) => {
    if (filter.updatedAt && new Date(filter.updatedAt).getTime() !== new Date(db.updatedAt).getTime()) return null;
    applyWrite(db, update);
    return { _id: ID, recentSaveIds: db.recentSaveIds, recentSaveAt: db.recentSaveAt };
  };
  Board.findByIdAndUpdate = async (_id, update) => { applyWrite(db, update); return structuredClone(db); };
  BoardSnapshot.findOne = () => fakeQuery({ _id: "s1", boardId: ID, board: snapshot });
  BoardFile.find = () => fakeQuery([]);

  const io = { in() { const target = { except() { return target; }, emit(event, payload) { emits.push({ event, payload: JSON.parse(JSON.stringify(payload)) }); } }; return target; } };
  const app = express();
  app.set("io", io);
  app.use(express.json({ limit: "10mb" }));
  app.use((req, _res, next) => { req.user = { email: OWNER }; next(); });
  app.use("/api/boards", boardsRouter, boardSnapshotsRouter);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const request = async (method, url, body) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${url}`, {
      method, headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  };
  // Thân PUT như client gửi: cả board (trừ những thứ client không gửi).
  const bodyOf = (over = {}) => {
    const { _id, name, ownerEmail, members, updatedAt, view, recentSaveIds, recentSaveAt, ...content } = structuredClone(db);
    return { ...content, ...over };
  };
  return { db, emits, request, bodyOf };
}

const moveNode = (nodes, id, x) => nodes.map((n) => (n.id === id ? { ...n, x } : n));

test("board:update: PUT đầu tiên sau khi server khởi động phát cả board (chưa có bản để so)", async (t) => {
  const { emits, request, bodyOf, db } = await fixture(t);
  const res = await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), baseUpdatedAt: db.updatedAt.toISOString(), saveId: "save-0001" });
  assert.equal(res.status, 200);
  assert.equal(emits.length, 1);
  assert.equal(isBoardDiff(emits[0].payload), false);
  assert.equal(emits[0].payload.nodes.length, 3);
});

// Bài này ĐỎ với hành vi cũ (gói luôn là cả board): gói của cú nhích thứ hai
// phải là phần chênh, chỉ mang đúng thẻ vừa nhích, không mang ảnh 200 KB.
test("board:update: cú lưu có mốc kế tiếp chỉ phát phần chênh — một thẻ, không kèm ảnh", async (t) => {
  const { emits, request, bodyOf, db } = await fixture(t);
  const first = await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), baseUpdatedAt: db.updatedAt.toISOString(), saveId: "save-0001" });
  const fullPayload = emits[0].payload;
  const body = bodyOf();
  const second = await request("PUT", `/api/boards/${ID}`, {
    ...body, nodes: moveNode(body.nodes, 2, 333), baseUpdatedAt: first.body.updatedAt, saveId: "save-0002", clientId: "sock-a"
  });
  assert.equal(second.status, 200);
  assert.equal(emits.length, 2);
  const p = emits[1].payload;
  assert.equal(isBoardDiff(p), true, "gói phải là phần chênh");
  assert.deepEqual(Object.keys(p).sort(), ["baseUpdatedAt", "diff", "lists", "recentSaveFrom", "recentSaveIds", "set", "updatedAt"]);
  assert.equal(p.baseUpdatedAt, first.body.updatedAt);
  assert.equal(p.updatedAt, second.body.updatedAt);
  assert.deepEqual(p.set, {});
  assert.deepEqual(p.lists, { nodes: { upsert: [{ id: 2, x: 333, y: 0, title: "B" }] } });
  assert.deepEqual(p.recentSaveIds, ["save-0001", "save-0002"]);
  assert.equal(p.recentSaveFrom, "2026-01-01T00:00:00.000Z");
  const size = JSON.stringify(p).length;
  assert.ok(size < 1000, `gói phần chênh phải nhỏ (${size} byte)`);
  assert.ok(JSON.stringify(fullPayload).length > 200000);
  // Người nhận đắp lên gói đầy đủ trước đó ra đúng bản server đang giữ.
  const { recentSaveIds: _a, recentSaveFrom: _b, updatedAt: _c, ...base } = fullPayload;
  const rebuilt = applyBoardDiff(base, p);
  const { _id, name, ownerEmail, members, view, updatedAt, recentSaveIds, recentSaveAt, ...stored } = structuredClone(db);
  assert.ok(jsonEqual(rebuilt, stored));
});

test("board:update: xoá thẻ, thêm thẻ, đổi field cấp board đều có trong phần chênh", async (t) => {
  const { emits, request, bodyOf, db } = await fixture(t);
  const first = await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), baseUpdatedAt: db.updatedAt.toISOString() });
  const body = bodyOf();
  await request("PUT", `/api/boards/${ID}`, {
    ...body,
    nodes: [...body.nodes.filter((n) => n.id !== 3), { id: 4, x: 1, y: 1, title: "D" }],
    nextNodeId: 5, bg: "plain",
    baseUpdatedAt: first.body.updatedAt
  });
  const p = emits[1].payload;
  assert.equal(isBoardDiff(p), true);
  assert.deepEqual(p.lists.nodes, { upsert: [{ id: 4, x: 1, y: 1, title: "D" }], remove: [3] });
  assert.deepEqual(p.set, { nextNodeId: 5, bg: "plain" });
});

test("board:update: PUT không mốc (Nhập JSON) luôn phát cả board", async (t) => {
  const { emits, request, bodyOf, db } = await fixture(t);
  await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), baseUpdatedAt: db.updatedAt.toISOString() });
  await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), bg: "x" });
  assert.equal(isBoardDiff(emits[1].payload), false);
  assert.equal(emits[1].payload.nodes.length, 3);
});

test("board:update: sau khôi phục snapshot, gói restore và cú PUT kế tiếp đều là cả board", async (t) => {
  const { emits, request, bodyOf, db } = await fixture(t);
  await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), baseUpdatedAt: db.updatedAt.toISOString() });
  const restored = await request("POST", `/api/boards/${ID}/snapshots/s1/restore`);
  assert.equal(restored.status, 200);
  assert.equal(isBoardDiff(emits[1].payload), false);
  await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), bg: "y", baseUpdatedAt: restored.body.board.updatedAt });
  assert.equal(emits.length, 3);
  assert.equal(isBoardDiff(emits[2].payload), false, "bản nhớ trước restore không được dùng làm nền");
  // Rồi lại là phần chênh.
  await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), bg: "z", baseUpdatedAt: new Date(db.updatedAt).toISOString() });
  assert.equal(isBoardDiff(emits[3].payload), true);
  assert.deepEqual(emits[3].payload.set, { bg: "z" });
});

test("board:update: 409 không phát gì và không làm hỏng bản nhớ", async (t) => {
  const { emits, request, bodyOf, db } = await fixture(t);
  const first = await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), baseUpdatedAt: db.updatedAt.toISOString() });
  const conflict = await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), bg: "lost", baseUpdatedAt: "2020-01-01T00:00:00.000Z" });
  assert.equal(conflict.status, 409);
  assert.equal(emits.length, 1);
  await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), grid: "lines", baseUpdatedAt: first.body.updatedAt });
  assert.equal(isBoardDiff(emits[1].payload), true);
  assert.deepEqual(emits[1].payload.set, { grid: "lines" });
});

test("board:update: DB bị ghi ngoài đường PUT (mốc lệch bản nhớ) thì phát cả board", async (t) => {
  const { emits, request, bodyOf, db } = await fixture(t);
  await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), baseUpdatedAt: db.updatedAt.toISOString() });
  db.updatedAt = new Date(new Date(db.updatedAt).getTime() + 5000);
  db.nodes = [];
  await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), bg: "q", baseUpdatedAt: db.updatedAt.toISOString() });
  assert.equal(isBoardDiff(emits[1].payload), false);
});

test("board:update: PUT thiếu field thì phần chênh không nhắc field đó (người nhận giữ như gói cũ)", async (t) => {
  const { emits, request, bodyOf, db } = await fixture(t);
  const first = await request("PUT", `/api/boards/${ID}`, { ...bodyOf(), baseUpdatedAt: db.updatedAt.toISOString() });
  const { bg: _omit, ...partial } = bodyOf();
  await request("PUT", `/api/boards/${ID}`, { ...partial, nodes: moveNode(partial.nodes, 3, 1), baseUpdatedAt: first.body.updatedAt });
  const p = emits[1].payload;
  assert.equal(isBoardDiff(p), true);
  assert.deepEqual(p.set, {});
  assert.deepEqual(Object.keys(p.lists), ["nodes"]);
});
