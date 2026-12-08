// Ảnh thẻ đi qua kho file (không nằm base64 trong document board): upload ảnh
// qua endpoint file sẵn có, đọc lại ảnh, và PUT/restore đổi base64 còn sót ra
// file trước khi ghi.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { Board, BoardSnapshot, BoardFile, PdfQuotaState } from "../models.js";
import { FILE_DIR, isR2Enabled } from "../file-storage.js";
import boardFilesRouter from "./board-files.js";
import boardsRouter from "./boards.js";
import boardSnapshotsRouter from "./board-snapshots.js";
import { inlineImageFileId } from "../inline-images.js";

const ID = "abcdefabcdefabcdefabcdef";
const OWNER = "owner@example.test";
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 8, 7, 6, 5]);
const PNG_URL = `data:image/png;base64,${PNG.toString("base64")}`;

const originals = {
  findById: Board.findById,
  findOneAndUpdate: Board.findOneAndUpdate,
  findByIdAndUpdate: Board.findByIdAndUpdate,
  snapshotFindOne: BoardSnapshot.findOne,
  pdfFindOne: BoardFile.findOne,
  pdfFind: BoardFile.find,
  pdfCreate: BoardFile.create,
  pdfAggregate: BoardFile.aggregate,
  pdfDeleteOne: BoardFile.deleteOne,
  pdfUpdateMany: BoardFile.updateMany,
  stateFindOne: PdfQuotaState.findOne
};
const written = new Set();
after(() => {
  Object.assign(Board, { findById: originals.findById, findOneAndUpdate: originals.findOneAndUpdate, findByIdAndUpdate: originals.findByIdAndUpdate });
  BoardSnapshot.findOne = originals.snapshotFindOne;
  Object.assign(BoardFile, {
    findOne: originals.pdfFindOne, find: originals.pdfFind, create: originals.pdfCreate,
    aggregate: originals.pdfAggregate, deleteOne: originals.pdfDeleteOne, updateMany: originals.pdfUpdateMany
  });
  PdfQuotaState.findOne = originals.stateFindOne;
  for (const fileId of written) fs.rmSync(path.join(FILE_DIR, fileId), { force: true });
});

function fakeQuery(value) {
  return {
    select() { return this; },
    lean() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
  };
}

function boardDoc(nodes) {
  return {
    _id: ID, name: "B", ownerEmail: OWNER, members: [], kind: "idea",
    nodes, edges: [], groups: [], statuses: [], tags: [], palette: [], drawings: [],
    nextNodeId: 3, nextEdgeId: 1, nextGroupId: 1, nextStatusId: 1, nextTagId: 1, nextPaletteId: 1, nextDrawingId: 1,
    updatedAt: new Date("2026-01-01T00:00:00.000Z")
  };
}

async function fixture(t, { nodes = [], usedBytes = 0, snapshotNodes = [] } = {}) {
  const doc = boardDoc(nodes);
  const calls = { updates: [], emits: [], ledger: new Map() };
  Board.findById = () => fakeQuery({ ...doc, toObject: () => ({ ...doc }) });
  Board.findOneAndUpdate = async (_filter, update) => { calls.updates.push(update); return { _id: ID }; };
  Board.findByIdAndUpdate = async (_id, update) => { calls.updates.push(update); return { _id: ID }; };
  BoardSnapshot.findOne = () => fakeQuery({ _id: "s1", boardId: ID, board: { ...boardDoc(snapshotNodes), _id: undefined } });
  BoardFile.findOne = ({ fileId }) => fakeQuery(calls.ledger.get(fileId) || null);
  BoardFile.create = async (row) => { calls.ledger.set(row.fileId, { ...row, orphanedAt: null }); written.add(row.fileId); return row; };
  BoardFile.deleteOne = async ({ fileId }) => { calls.ledger.delete(fileId); };
  // usageReport gom theo active/orphan, usedBytesFor gom theo người: cùng một số là đủ cho test.
  BoardFile.aggregate = async (pipeline) => (pipeline[0]?.$match
    ? [{ _id: null, bytes: usedBytes }]
    : [{ _id: "active", bytes: usedBytes, count: 1 }]);
  BoardFile.find = () => fakeQuery([]);
  BoardFile.updateMany = async () => ({});
  PdfQuotaState.findOne = () => fakeQuery({ level: "ok" });

  const io = { in() { const target = { except() { return target; }, emit(event, payload) { calls.emits.push({ event, payload }); } }; return target; } };
  const app = express();
  app.set("io", io);
  app.use(express.json({ limit: "10mb" }));
  app.use((req, _res, next) => { req.user = { email: OWNER }; next(); });
  app.use("/api/boards", boardFilesRouter, boardsRouter, boardSnapshotsRouter);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const json = async (method, url, body) => {
    const response = await fetch(base + url, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  };
  const upload = async (url, blob, filename) => {
    const form = new FormData();
    form.append("file", blob, filename);
    const response = await fetch(base + url, { method: "POST", body: form });
    return { status: response.status, body: await response.json() };
  };
  return { json, upload, calls, base };
}

const putBody = (nodes) => {
  const { _id, name, ownerEmail, members, updatedAt, ...rest } = boardDoc(nodes);
  return rest;
};

test("upload ảnh: ?kind=image nhận ảnh qua endpoint file chung, ghi sổ hạn mức, trả fileId ảnh", { skip: isR2Enabled }, async (t) => {
  const { upload, calls, base } = await fixture(t);
  const res = await upload(`/api/boards/${ID}/files?kind=image`, new Blob([PNG], { type: "image/png" }), "chup.png");
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.match(res.body.fileId, /^[0-9a-f-]{36}\.png$/);
  assert.equal(res.body.name, "chup.png");
  assert.equal(res.body.size, PNG.length);
  assert.equal(res.body.url, `/api/boards/${ID}/files/${res.body.fileId}`);
  assert.equal(calls.ledger.get(res.body.fileId).email, OWNER);

  const got = await fetch(base + res.body.url);
  assert.equal(got.status, 200);
  assert.equal(got.headers.get("content-type"), "image/png");
  assert.match(got.headers.get("content-security-policy") || "", /sandbox/);
  assert.equal(got.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), PNG);
});

test("upload: đúng loại theo kind — PDF endpoint không nhận ảnh, kind=image không nhận PDF", async (t) => {
  const { upload } = await fixture(t);
  const asPdf = await upload(`/api/boards/${ID}/files`, new Blob([PNG], { type: "image/png" }), "a.png");
  assert.deepEqual(asPdf, { status: 400, body: { error: "pdf_only" } });
  const asImage = await upload(`/api/boards/${ID}/files?kind=image`, new Blob(["%PDF-1.4"], { type: "application/pdf" }), "a.pdf");
  assert.deepEqual(asImage, { status: 400, body: { error: "image_only" } });
});

test("upload ảnh: hết hạn mức thì 507 như PDF", async (t) => {
  const { upload } = await fixture(t, { usedBytes: 10 ** 15 });
  const res = await upload(`/api/boards/${ID}/files?kind=image`, new Blob([PNG], { type: "image/png" }), "a.png");
  assert.equal(res.status, 507);
  assert.equal(res.body.error, "storage_full");
});

test("PUT: ảnh base64 được đổi ra file trước khi ghi — document board và broadcast không còn data URL", { skip: isR2Enabled }, async (t) => {
  const { json, calls, base } = await fixture(t);
  const res = await json("PUT", `/api/boards/${ID}`, putBody([{ id: 1, title: "Ảnh", x: 0, y: 0, image: PNG_URL }, { id: 2, title: "t", x: 1, y: 1 }]));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const [update] = calls.updates;
  const fileId = inlineImageFileId(ID, PNG, "png");
  assert.equal(JSON.stringify(update).includes("data:image"), false);
  assert.deepEqual(update.nodes[0].imageFile, { fileId, name: "Ảnh", size: PNG.length });
  assert.equal(Object.hasOwn(update.nodes[0], "image"), false);
  assert.deepEqual(update.nodes[1], { id: 2, title: "t", x: 1, y: 1 });
  assert.equal(JSON.stringify(calls.emits[0].payload).includes("data:image"), false);
  // Bytes thật nằm trong kho và đọc lại được qua route file.
  const got = await fetch(`${base}/api/boards/${ID}/files/${fileId}`);
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), PNG);

  // Client cũ gửi lại đúng data URL đó ở cú lưu sau: cùng file, không thêm dòng sổ.
  const again = await json("PUT", `/api/boards/${ID}`, putBody([{ id: 1, title: "Ảnh", x: 0, y: 0, image: PNG_URL }]));
  assert.equal(again.status, 200);
  assert.equal(calls.updates[1].nodes[0].imageFile.fileId, fileId);
  assert.equal(calls.ledger.size, 1);
});

test("PUT: base64 không đổi được thì 400, không ghi", async (t) => {
  const { json, calls } = await fixture(t);
  const res = await json("PUT", `/api/boards/${ID}`, putBody([{ id: 1, x: 0, y: 0, image: "data:image/x-unknown;base64,AAAA" }]));
  assert.equal(res.status, 400);
  assert.equal(calls.updates.length, 0);
});

test("PUT: base64 vượt hạn mức của người lưu thì 507, không ghi", async (t) => {
  const { json, calls } = await fixture(t, { usedBytes: 10 ** 15 });
  const res = await json("PUT", `/api/boards/${ID}`, putBody([{ id: 1, x: 0, y: 0, image: PNG_URL }]));
  assert.equal(res.status, 507);
  assert.equal(calls.updates.length, 0);
});

test("PUT: board cũ còn base64, người lưu hết hạn mức — vẫn lưu được, ảnh cũ giữ nguyên (R29-2)", async (t) => {
  const legacy = { id: 1, title: "Ảnh", x: 0, y: 0, image: PNG_URL };
  const { json, calls } = await fixture(t, { nodes: [legacy], usedBytes: 10 ** 15 });
  const res = await json("PUT", `/api/boards/${ID}`, putBody([{ ...legacy, title: "Ảnh đổi tên" }, { id: 2, title: "mới", x: 1, y: 1 }]));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const [update] = calls.updates;
  assert.equal(update.nodes[0].image, PNG_URL);
  assert.equal(update.nodes[0].title, "Ảnh đổi tên");
  assert.equal(update.nodes[1].title, "mới");
  assert.equal(calls.ledger.size, 0);

  // Ảnh base64 MỚI (chưa có trong board) thì vẫn bị chặn như trước.
  const fresh = `data:image/png;base64,${Buffer.concat([PNG, Buffer.from([1])]).toString("base64")}`;
  const blocked = await json("PUT", `/api/boards/${ID}`, putBody([legacy, { id: 2, x: 1, y: 1, image: fresh }]));
  assert.equal(blocked.status, 507);
  assert.equal(calls.updates.length, 1);
});

test("PUT: board cũ có base64 định dạng lạ — vẫn lưu được; base64 lạ mới thì 400 (R29-2)", async (t) => {
  const odd = "data:image/x-unknown;base64,AAAA";
  const { json, calls } = await fixture(t, { nodes: [{ id: 1, x: 0, y: 0, image: odd }] });
  const res = await json("PUT", `/api/boards/${ID}`, putBody([{ id: 1, x: 5, y: 0, image: odd }]));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(calls.updates[0].nodes[0].image, odd);
  const other = await json("PUT", `/api/boards/${ID}`, putBody([{ id: 1, x: 5, y: 0, image: "data:image/x-unknown;base64,BBBB" }]));
  assert.equal(other.status, 400);
  assert.equal(calls.updates.length, 1);
});

test("PUT: board cũ còn base64 và còn hạn mức — ảnh cũ cũng được đổi ra file", { skip: isR2Enabled }, async (t) => {
  const legacy = { id: 1, title: "Ảnh", x: 0, y: 0, image: PNG_URL };
  const { json, calls } = await fixture(t, { nodes: [legacy] });
  const res = await json("PUT", `/api/boards/${ID}`, putBody([legacy]));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(JSON.stringify(calls.updates[0]).includes("data:image"), false);
  assert.equal(calls.updates[0].nodes[0].imageFile.fileId, inlineImageFileId(ID, PNG, "png"));
});

test("restore snapshot cũ có ảnh base64: board nhận imageFile, phản hồi không còn data URL", { skip: isR2Enabled }, async (t) => {
  const { json, calls } = await fixture(t, { snapshotNodes: [{ id: 1, title: "Ảnh", x: 0, y: 0, image: PNG_URL }] });
  const res = await json("POST", `/api/boards/${ID}/snapshots/s1/restore`, {});
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(JSON.stringify(calls.updates[0]).includes("data:image"), false);
  assert.equal(res.body.board.nodes[0].imageFile.fileId, inlineImageFileId(ID, PNG, "png"));
});

test("CQ-30: board bị xoá giữa lúc restore thì trả 404, không phát board:update", async (t) => {
  const { json, calls } = await fixture(t);
  Board.findByIdAndUpdate = async () => null;
  const res = await json("POST", `/api/boards/${ID}/snapshots/s1/restore`, {});
  assert.equal(res.status, 404);
  assert.deepEqual(res.body, { error: "not_found" });
  assert.equal(calls.emits.length, 0);
});

// Loại board chỉ đổi qua PATCH /:id/kind: tab mở từ trước gửi `kind` cũ trong
// cú lưu thì board vẫn giữ loại đang lưu.
test("PUT không đổi loại board theo `kind` client gửi", async (t) => {
  const { json, calls } = await fixture(t);
  const res = await json("PUT", `/api/boards/${ID}`, { ...putBody([]), kind: "game-design" });
  assert.equal(res.status, 200);
  const update = JSON.stringify(calls.updates.at(-1));
  assert.match(update, /"kind":"idea"/);
  assert.doesNotMatch(update, /"kind":"game-design"/);
});
