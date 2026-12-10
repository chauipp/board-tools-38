import { test, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { Board, BoardSnapshot, BoardFile } from "./models.js";
import boardFilesRouter from "./routes/board-files.js";
import boardsRouter from "./routes/boards.js";
import boardSnapshotsRouter from "./routes/board-snapshots.js";
import boardMembersRouter from "./routes/board-members.js";
import {
  BOARD_LIST_FIELDS, BOARD_COUNTER_FIELDS, BOARD_THEME_FIELDS, BOARD_GAME_DESIGN_FIELDS, BOARD_PLAY_FIELDS, pickBoardContent,
  boardPayload, safeNextStatusId
} from "./board-fields.js";

// Tập key của các payload board, chụp lại TRƯỚC khi gom danh sách field về
// board-fields.js. Đổi một tập ở đây là đổi hợp đồng với client: thiếu một key
// trong broadcast/restore là mất dữ liệu âm thầm phía người nhận.
const CONTENT_KEYS = [
  "kind", "gameDesignBrief", "gameDesignFlow", "gameDesignBalance",
  "nodes", "edges", "groups", "statuses", "tags", "palette", "bg", "grid", "pack", "drawings", "cardTypes",
  // Lớp Chơi (shared/board-layers.js): id thẻ Bắt đầu.
  "playStartId",
  "nextNodeId", "nextEdgeId", "nextGroupId", "nextStatusId", "nextTagId", "nextPaletteId", "nextDrawingId", "nextCardTypeId"
];
// `recentSaveIds` (R5-1): mã của các lần lưu gần nhất, để client biết một cú
// PUT mất phản hồi thực ra đã được ghi hay chưa. Không phải nội dung: client
// không ghi được nó, và restore không trả nó.
// `recentSaveFrom` (R5-7 a): mốc mà danh sách mã còn phủ từ đó.
const GET_KEYS = ["id", "name", "role", ...CONTENT_KEYS, "recentSaveIds", "recentSaveFrom", "updatedAt", "view"];
const CONFLICT_KEYS = [...CONTENT_KEYS, "recentSaveIds", "recentSaveFrom", "updatedAt"];
const PUT_UPDATE_KEYS = [...CONTENT_KEYS, "view", "updatedAt"];
const PUT_BROADCAST_KEYS = [...CONTENT_KEYS, "recentSaveIds", "recentSaveFrom", "updatedAt"];
// Restore GHI đúng nội dung (không đụng mã lưu), nhưng gói phát và phản hồi
// phải mang mã lưu đọc lại SAU khi ghi (R6-1).
const RESTORE_KEYS = [...CONTENT_KEYS, "updatedAt"];
const RESTORE_BROADCAST_KEYS = [...CONTENT_KEYS, "recentSaveIds", "recentSaveFrom", "updatedAt"];

const ID = "abcdefabcdefabcdefabcdef";
const OWNER = "owner@example.test";

const sorted = (keys) => [...keys].sort();

function fullBoard() {
  return {
    _id: ID,
    name: "Board",
    ownerEmail: OWNER,
    members: [],
    kind: "idea",
    gameDesignBrief: null,
    gameDesignFlow: null,
    gameDesignBalance: null,
    nodes: [{ id: 1, x: 0, y: 0, title: "A" }],
    edges: [],
    groups: [],
    statuses: [{ id: 1, name: "S" }],
    tags: [],
    palette: [],
    cardTypes: [],
    bg: "dots",
    grid: true,
    pack: "default",
    playStartId: null,
    drawings: [],
    nextNodeId: 2,
    nextEdgeId: 1,
    nextGroupId: 1,
    nextStatusId: 2,
    nextTagId: 1,
    nextPaletteId: 1,
    nextDrawingId: 1,
    nextCardTypeId: 1,
    view: { x: 0, y: 0, scale: 1 },
    updatedAt: new Date("2026-01-01T00:00:00.000Z")
  };
}

// Query giả: loadBoardWithRole gọi .select() rồi await, GET thì await thẳng.
function fakeQuery(value) {
  return {
    select() { return this; },
    lean() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
  };
}

const originals = {
  findById: Board.findById,
  findByIdAndUpdate: Board.findByIdAndUpdate,
  findOneAndUpdate: Board.findOneAndUpdate,
  snapshotFindOne: BoardSnapshot.findOne,
  pdfFind: BoardFile.find
};
after(() => {
  Board.findById = originals.findById;
  Board.findByIdAndUpdate = originals.findByIdAndUpdate;
  Board.findOneAndUpdate = originals.findOneAndUpdate;
  BoardSnapshot.findOne = originals.snapshotFindOne;
  BoardFile.find = originals.pdfFind;
});

// Lệnh ghi của restore: nội dung ghi thẳng, bộ đếm id qua $max (R12-3). Gộp lại
// để so tập key như các lệnh ghi khác.
function flatUpdate(update) {
  const { $max, ...rest } = update;
  return { ...rest, ...$max };
}

// Giả lập findByIdAndUpdate của Mongo trên `db`: ghi thẳng các key thường, $max
// lấy số lớn hơn, trả bản SAU khi ghi.
function applyUpdate(db, update) {
  const { $max = {}, ...rest } = update;
  Object.assign(db, rest);
  for (const [k, v] of Object.entries($max)) if (!(db[k] >= v)) db[k] = v;
  return { ...db };
}

async function fixture(t) {
  const doc = fullBoard();
  const calls = { updates: [], emits: [], filters: [] };
  Board.findById = () => fakeQuery({ ...doc, toObject: () => ({ ...doc }) });
  // Restore đọc lại bản sau khi ghi; null nghĩa là board đã bị xoá (CQ-30).
  Board.findByIdAndUpdate = async (id, update) => { calls.updates.push(update); return { _id: ID }; };
  // PUT ghi qua findOneAndUpdate (có điều kiện mốc); trả về bản ghi = đã khớp.
  Board.findOneAndUpdate = async (filter, update) => { calls.filters.push(filter); calls.updates.push(update); return { _id: ID }; };
  BoardSnapshot.findOne = () => fakeQuery({ _id: "s1", boardId: ID, board: (({ _id, name, ownerEmail, members, view, updatedAt, ...rest }) => rest)(fullBoard()) });
  // syncBoardRefs chạy sau khi trả lời; không có PDF thì nó dừng ngay.
  BoardFile.find = () => fakeQuery([]);

  const io = {
    in() {
      const target = { except() { return target; }, emit(event, payload) { calls.emits.push({ event, payload }); } };
      return target;
    }
  };
  const app = express();
  app.set("io", io);
  app.use(express.json({ limit: "10mb" }));
  app.use((req, _res, next) => { req.user = { email: OWNER }; next(); });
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
  return { request, calls };
}

test("board shape: GET /:id trả đúng tập key", async (t) => {
  const { request } = await fixture(t);
  const res = await request("GET", `/api/boards/${ID}`);
  assert.equal(res.status, 200);
  assert.deepEqual(sorted(Object.keys(res.body)), sorted(GET_KEYS));
});

test("board shape: PUT ghi đúng tập key (có view) và broadcast đúng tập key (không có view)", async (t) => {
  const { request, calls } = await fixture(t);
  const { _id, name, ownerEmail, members, updatedAt, ...body } = fullBoard();
  const res = await request("PUT", `/api/boards/${ID}`, { ...body, clientId: "sock-1" });
  assert.equal(res.status, 200);
  assert.equal(calls.updates.length, 1);
  assert.deepEqual(sorted(Object.keys(calls.updates[0])), sorted(PUT_UPDATE_KEYS));
  assert.equal(calls.emits.length, 1);
  assert.equal(calls.emits[0].event, "board:update");
  assert.deepEqual(sorted(Object.keys(calls.emits[0].payload)), sorted(PUT_BROADCAST_KEYS));
  assert.equal(Object.hasOwn(calls.emits[0].payload, "view"), false);
});

test("board shape: PUT thiếu field vẫn giữ key (undefined) để findByIdAndUpdate bỏ qua", async (t) => {
  const { request, calls } = await fixture(t);
  const res = await request("PUT", `/api/boards/${ID}`, { nodes: [] });
  assert.equal(res.status, 200);
  assert.deepEqual(sorted(Object.keys(calls.updates[0])), sorted(PUT_UPDATE_KEYS));
  assert.equal(calls.updates[0].edges, undefined);
  assert.deepEqual(calls.updates[0].nodes, []);
});

test("board shape: PUT 409 trả board cùng hình dạng với GET (bỏ id/name/role/view)", async (t) => {
  const { request } = await fixture(t);
  const res = await request("PUT", `/api/boards/${ID}`, { nodes: [], baseUpdatedAt: "2020-01-01T00:00:00.000Z" });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, "conflict");
  assert.deepEqual(sorted(Object.keys(res.body.board)), sorted(CONFLICT_KEYS));
});

test("board shape: restore snapshot ghi, broadcast và trả về đúng tập key", async (t) => {
  const { request, calls } = await fixture(t);
  const res = await request("POST", `/api/boards/${ID}/snapshots/s1/restore`);
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.deepEqual(sorted(Object.keys(res.body.board)), sorted(RESTORE_BROADCAST_KEYS));
  assert.deepEqual(sorted(Object.keys(flatUpdate(calls.updates[0]))), sorted(RESTORE_KEYS));
  assert.deepEqual(sorted(Object.keys(calls.emits[0].payload)), sorted(RESTORE_BROADCAST_KEYS));
});

test("board-fields: các danh sách field khớp hợp đồng đã chụp", () => {
  assert.deepEqual(BOARD_LIST_FIELDS, ["nodes", "edges", "groups", "drawings", "statuses", "tags", "palette", "cardTypes"]);
  assert.deepEqual(BOARD_COUNTER_FIELDS, [
    "nextNodeId", "nextEdgeId", "nextGroupId", "nextStatusId", "nextTagId", "nextPaletteId", "nextDrawingId", "nextCardTypeId"
  ]);
  assert.deepEqual(BOARD_THEME_FIELDS, ["bg", "grid", "pack"]);
  assert.deepEqual(BOARD_GAME_DESIGN_FIELDS, ["gameDesignBrief", "gameDesignFlow", "gameDesignBalance"]);
  assert.deepEqual(BOARD_PLAY_FIELDS, ["playStartId"]);
  assert.deepEqual(
    sorted(["kind", ...BOARD_GAME_DESIGN_FIELDS, ...BOARD_LIST_FIELDS, ...BOARD_THEME_FIELDS, ...BOARD_PLAY_FIELDS, ...BOARD_COUNTER_FIELDS]),
    sorted(CONTENT_KEYS)
  );
});

test("board-fields: pickBoardContent chỉ lấy field nội dung, luôn đủ key", () => {
  const picked = pickBoardContent({ nodes: [1], bg: "dots", view: { x: 1 }, kind: "idea", gameDesignBrief: {}, clientId: "x" });
  assert.deepEqual(sorted(Object.keys(picked)), sorted([...BOARD_LIST_FIELDS, ...BOARD_THEME_FIELDS, ...BOARD_PLAY_FIELDS, ...BOARD_COUNTER_FIELDS]));
  assert.deepEqual(picked.nodes, [1]);
  assert.equal(picked.bg, "dots");
  assert.equal(picked.edges, undefined);
  assert.equal(Object.hasOwn(picked, "view"), false);
  assert.equal(Object.hasOwn(picked, "kind"), false);
});

// Lớp Làm / Chơi: client cũ (tab mở từ trước) không biết `playStartId` và
// không gửi nó. Thiếu field phải là "không đổi", không phải "xoá điểm bắt đầu".
test("lớp Chơi: PUT thiếu playStartId không ghi đè, PUT có thì ghi và phát kèm; thẻ/dây giữ nguyên layers", async (t) => {
  const { request, calls } = await fixture(t);
  const old = await request("PUT", `/api/boards/${ID}`, { nodes: [] });
  assert.equal(old.status, 200);
  assert.equal(calls.updates[0].playStartId, undefined);
  const nodes = [{ id: 1, x: 0, y: 0, layers: ["work", "play"] }, { id: 2, x: 0, y: 0, layers: ["play"] }, { id: 3, x: 0, y: 0 }];
  const edges = [{ id: 1, from: 1, to: 2, layers: ["play"], playBack: false }, { id: 2, from: 1, to: 3 }];
  const res = await request("PUT", `/api/boards/${ID}`, { nodes, edges, playStartId: 1 });
  assert.equal(res.status, 200);
  assert.equal(calls.updates[1].playStartId, 1);
  assert.deepEqual(calls.updates[1].nodes, nodes);
  assert.deepEqual(calls.updates[1].edges, edges);
  assert.equal(calls.emits[1].payload.playStartId, 1);
  // null là yêu cầu xoá tường minh.
  await request("PUT", `/api/boards/${ID}`, { nodes, edges, playStartId: null });
  assert.equal(calls.updates[2].playStartId, null);
});

test("lớp Chơi: boardPayload trả playStartId; board cũ không có field vẫn đọc được", () => {
  assert.equal(boardPayload({ nodes: [], playStartId: 4 }).playStartId, 4);
  const legacy = boardPayload({ nodes: [{ id: 1 }], edges: [{ id: 1, from: 1, to: 1 }] });
  assert.equal(legacy.playStartId, undefined);
  assert.deepEqual(legacy.nodes, [{ id: 1 }]);
});

// Review PR #5: board game-design cũ lưu nextStatusId = 9 trong khi đã có id 9.
test("safeNextStatusId: board cũ có bộ đếm trùng id thì nâng lên max(id)+1", () => {
  const statuses = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, name: "s" + (i + 1) }));
  assert.equal(safeNextStatusId({ statuses, nextStatusId: 9 }), 10);
  // Bộ đếm hợp lệ (lớn hơn) giữ nguyên — không lùi bộ đếm của ai.
  assert.equal(safeNextStatusId({ statuses, nextStatusId: 15 }), 15);
  // Thiếu hoặc rác thì vẫn ra số dùng được.
  assert.equal(safeNextStatusId({ statuses }), 10);
  assert.equal(safeNextStatusId({ statuses: [], nextStatusId: "x" }), 1);
});

test("boardPayload: board cũ đọc → thêm trạng thái → id mới không trùng, id cũ và tham chiếu giữ nguyên", () => {
  const statuses = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, name: "s" + (i + 1) }));
  const stored = { kind: "game-design", statuses, nextStatusId: 9, nodes: [{ id: 1, statusId: 9 }], updatedAt: "t" };
  const payload = boardPayload(stored);
  assert.equal(payload.nextStatusId, 10);
  assert.deepEqual(payload.statuses.map((s) => s.id), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(payload.nodes[0].statusId, 9);
  // Luồng của client (createBadge): cấp id = nextStatusId rồi tăng.
  const id = payload.nextStatusId;
  assert.ok(!payload.statuses.some((s) => s.id === id));
});

// ── Review PR #5, vòng 2 ─────────────────────────────────────────────────────
// Server giả có trạng thái: findById trả bản đang lưu SAU một nhịp chờ (để cả
// hai request cùng đọc thấy một phiên bản trước khi cú nào kịp ghi), còn
// findOneAndUpdate chỉ ghi khi bộ lọc mốc còn khớp — đúng ngữ nghĩa của MongoDB.
async function statefulFixture(t, { email = OWNER } = {}) {
  let doc = fullBoard();
  const calls = { emits: [], writes: 0 };
  Board.findById = () => {
    const seen = { ...doc, toObject: () => ({ ...seen }) };
    return {
      select() { return this; }, lean() { return this; },
      then(resolve, reject) { return new Promise((r) => setTimeout(() => r(seen), 15)).then(resolve, reject); }
    };
  };
  Board.findOneAndUpdate = async (filter, update) => {
    if (filter.updatedAt && new Date(filter.updatedAt).getTime() !== new Date(doc.updatedAt).getTime()) return null;
    const before = doc;
    const { $push, ...set } = update;
    const patch = Object.fromEntries(Object.entries(set).filter(([, v]) => v !== undefined));
    doc = { ...doc, ...patch };
    // Chỉ dạng mà PUT dùng: { $push: { field: { $each, $slice } } }.
    if ($push) for (const [field, { $each, $slice }] of Object.entries($push)) doc[field] = [...(doc[field] || []), ...$each].slice($slice);
    calls.writes++;
    return { _id: before._id };
  };
  BoardFile.find = () => fakeQuery([]);
  const io = { in() { const target = { except() { return target; }, emit(event, payload) { calls.emits.push({ event, payload }); } }; return target; } };
  const app = express();
  app.set("io", io);
  app.use(express.json({ limit: "10mb" }));
  app.use((req, _res, next) => { req.user = { email }; next(); });
  app.use("/api/boards", boardFilesRouter, boardsRouter, boardSnapshotsRouter, boardMembersRouter);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const request = async (method, url, body) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${url}`, {
      method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  };
  return { request, calls, stored: () => doc, setStored: (next) => { doc = next; } };
}

test("PUT: hai cú đồng thời cùng mốc → đúng MỘT cú thành công, cú kia 409 kèm bản của cú thắng", async (t) => {
  const { request, calls, stored } = await statefulFixture(t);
  const base = fullBoard().updatedAt.toISOString();
  const put = (title) => request("PUT", `/api/boards/${ID}`, { nodes: [{ id: 1, x: 0, y: 0, title }], baseUpdatedAt: base });
  const [a, b] = await Promise.all([put("của A"), put("của B")]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(calls.writes, 1);
  const winner = a.status === 200 ? "của A" : "của B";
  const loser = a.status === 409 ? a : b;
  assert.equal(stored().nodes[0].title, winner);
  assert.equal(loser.body.error, "conflict");
  assert.equal(loser.body.board.nodes[0].title, winner, "409 phải trả bản mới nhất để client ghép");
  assert.equal(calls.emits.length, 1, "chỉ cú thắng mới được phát cho cả phòng");
});

test("PUT: mốc mới luôn lớn hơn mốc cũ, kể cả khi đồng hồ chưa nhích", async (t) => {
  const { request, stored, setStored } = await statefulFixture(t);
  // Mốc đang lưu nằm ở TƯƠNG LAI so với đồng hồ: new Date() trơn sẽ lùi mốc.
  const future = new Date(Date.now() + 60_000);
  setStored({ ...stored(), updatedAt: future });
  const res = await request("PUT", `/api/boards/${ID}`, { nodes: [], baseUpdatedAt: future.toISOString() });
  assert.equal(res.status, 200);
  assert.ok(new Date(res.body.updatedAt).getTime() > future.getTime());
  assert.equal(new Date(stored().updatedAt).getTime(), new Date(res.body.updatedAt).getTime());
});

test("PUT không khai mốc (nhập JSON, đường dự phòng) vẫn ghi đè được như trước", async (t) => {
  const { request, calls } = await statefulFixture(t);
  const res = await request("PUT", `/api/boards/${ID}`, { nodes: [] });
  assert.equal(res.status, 200);
  assert.equal(calls.writes, 1);
});

test("restore snapshot cũ (9 trạng thái, bộ đếm 9): bản lưu, broadcast và phản hồi đều trả 10", async (t) => {
  const { request, calls } = await fixture(t);
  const statuses = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, name: "s" + (i + 1) }));
  const old = (({ _id, name, ownerEmail, members, view, updatedAt, ...rest }) => rest)(fullBoard());
  BoardSnapshot.findOne = () => fakeQuery({ _id: "s1", boardId: ID, board: { ...old, kind: "game-design", statuses, nextStatusId: 9, nodes: [{ id: 1, x: 0, y: 0, title: "A", statusId: 9 }] } });
  const res = await request("POST", `/api/boards/${ID}/snapshots/s1/restore`);
  assert.equal(res.status, 200);
  assert.equal(res.body.board.nextStatusId, 10);
  assert.equal(flatUpdate(calls.updates[0]).nextStatusId, 10);
  assert.equal(calls.emits[0].payload.nextStatusId, 10);
  // Không đụng id trạng thái hay tham chiếu trên thẻ.
  assert.deepEqual(res.body.board.statuses.map((s) => s.id), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(res.body.board.nodes[0].statusId, 9);
});

// ── R5-1 (Codex vòng 5): mã lưu ─────────────────────────────────────────────
const SAVE_A = "save-aaaaaaaaaaaa";
const SAVE_B = "save-bbbbbbbbbbbb";

test("R5-1: PUT mang saveId → server nhớ mã, phát kèm danh sách mã, GET và 409 cũng trả nó", async (t) => {
  const { request, calls, stored } = await statefulFixture(t);
  const base = fullBoard().updatedAt.toISOString();
  const res = await request("PUT", `/api/boards/${ID}`, { nodes: [{ id: 1, x: 5, y: 0, title: "A" }], baseUpdatedAt: base, saveId: SAVE_A });
  assert.equal(res.status, 200);
  assert.deepEqual(stored().recentSaveIds, [SAVE_A]);
  assert.deepEqual(calls.emits[0].payload.recentSaveIds, [SAVE_A]);
  const conflict = await request("PUT", `/api/boards/${ID}`, { nodes: [], baseUpdatedAt: base, saveId: SAVE_B });
  assert.equal(conflict.status, 409);
  assert.deepEqual(conflict.body.board.recentSaveIds, [SAVE_A], "409 cho client biết cú nào đã vào");
  const got = await request("GET", `/api/boards/${ID}`);
  assert.deepEqual(got.body.recentSaveIds, [SAVE_A]);
});

test("R5-1: PUT trùng saveId đã ghi → 200 với mốc hiện tại, không ghi lại, không phát", async (t) => {
  const { request, calls, stored } = await statefulFixture(t);
  const base = fullBoard().updatedAt.toISOString();
  const first = await request("PUT", `/api/boards/${ID}`, { nodes: [{ id: 1, x: 5, y: 0, title: "A" }], baseUpdatedAt: base, saveId: SAVE_A });
  assert.equal(first.status, 200);
  // Gửi lại đúng cú đó (kèm mốc cũ): không 409, không ghi đè.
  const again = await request("PUT", `/api/boards/${ID}`, { nodes: [{ id: 1, x: 5, y: 0, title: "A" }], baseUpdatedAt: base, saveId: SAVE_A });
  assert.equal(again.status, 200);
  assert.equal(again.body.updatedAt, first.body.updatedAt);
  assert.equal(calls.writes, 1);
  assert.equal(calls.emits.length, 1);
  assert.deepEqual(stored().recentSaveIds, [SAVE_A]);
});

test("R5-1: chỉ giữ 20 mã gần nhất; mã sai dạng bị bỏ qua; client không ghi được recentSaveIds", async (t) => {
  const { request, stored } = await statefulFixture(t);
  for (let i = 0; i < 22; i++) {
    const res = await request("PUT", `/api/boards/${ID}`, { nodes: [], saveId: `save-${String(i).padStart(12, "0")}` });
    assert.equal(res.status, 200);
  }
  const ids = stored().recentSaveIds;
  assert.equal(ids.length, 20);
  assert.equal(ids[0], "save-000000000002");
  assert.equal(ids[19], "save-000000000021");
  await request("PUT", `/api/boards/${ID}`, { nodes: [], saveId: "x y", recentSaveIds: ["forged"] });
  assert.equal(stored().recentSaveIds.length, 20);
  assert.ok(!stored().recentSaveIds.includes("forged"));
  assert.ok(!stored().recentSaveIds.includes("x y"));
});

// R5-6: snapshot là bản chụp NỘI DUNG; danh sách mã lưu không thuộc về nó.
test("R5-6: tạo snapshot không chụp recentSaveIds", async (t) => {
  const { request } = await fixture(t);
  const saved = { create: BoardSnapshot.create, find: BoardSnapshot.find, findById: Board.findById };
  t.after(() => { BoardSnapshot.create = saved.create; BoardSnapshot.find = saved.find; Board.findById = saved.findById; });
  const doc = { ...fullBoard(), recentSaveIds: ["save-aaaaaaaaaaaa"] };
  Board.findById = () => fakeQuery({ ...doc, toObject: () => ({ ...doc }) });
  let created = null;
  BoardSnapshot.create = async (value) => { created = value; return { _id: "s9", ...value, createdAt: new Date() }; };
  BoardSnapshot.find = () => ({ sort() { return this; }, skip() { return this; }, select() { return this; }, lean() { return Promise.resolve([]); } });
  const res = await request("POST", `/api/boards/${ID}/snapshots`, { label: "mốc" });
  assert.equal(res.status, 201);
  assert.ok(created, "snapshot phải được tạo");
  assert.equal(Object.hasOwn(created.board, "recentSaveIds"), false);
  assert.deepEqual(created.board.nodes, doc.nodes);
});

// R6-1 (Codex vòng 6): editor mất phản hồi của một PUT đã ghi, rồi owner khôi
// phục snapshot. Gói board:update của restore phải mang mã lưu hiện có trong DB
// — không có thì client editor tưởng cú PUT chưa vào và gửi lại nội dung trước
// restore. Mã lấy từ bản SAU khi ghi, nên cả cú PUT lọt vào ngay trước lệnh ghi
// của restore cũng có mặt.
test("R6-1: restore phát và trả mã lưu đọc lại sau khi ghi, không ghi đè danh sách mã", async (t) => {
  const { request, calls } = await fixture(t);
  const saved = { findByIdAndUpdate: Board.findByIdAndUpdate, findOne: BoardSnapshot.findOne };
  t.after(() => { Board.findByIdAndUpdate = saved.findByIdAndUpdate; BoardSnapshot.findOne = saved.findOne; });
  // Snapshot chụp trước R5-6 có thể còn mang recentSaveIds cũ: không được ghi nó vào board.
  BoardSnapshot.findOne = () => fakeQuery({ _id: "s1", boardId: ID, board: { ...(({ _id, name, ownerEmail, members, view, updatedAt, ...rest }) => rest)(fullBoard()), nodes: [], recentSaveIds: ["save-oldsnapshot1"] } });
  let options = null;
  Board.findByIdAndUpdate = async (id, update, opts) => {
    calls.updates.push(update); options = opts;
    return { _id: ID, recentSaveIds: ["save-aaaaaaaaaaaa", "save-bbbbbbbbbbbb"] };
  };
  const res = await request("POST", `/api/boards/${ID}/snapshots/s1/restore`);
  assert.equal(res.status, 200);
  assert.equal(options?.new, true, "đọc lại bản sau khi ghi");
  assert.equal(Object.hasOwn(calls.updates[0], "recentSaveIds"), false, "restore không ghi đè danh sách mã");
  assert.deepEqual(calls.emits[0].payload.recentSaveIds, ["save-aaaaaaaaaaaa", "save-bbbbbbbbbbbb"]);
  assert.deepEqual(res.body.board.recentSaveIds, ["save-aaaaaaaaaaaa", "save-bbbbbbbbbbbb"]);
  assert.deepEqual(calls.emits[0].payload.nodes, []);
});

test("R6-1: PUT phát danh sách mã đọc lại sau khi ghi", async (t) => {
  const { request, calls } = await fixture(t);
  const saved = Board.findOneAndUpdate;
  t.after(() => { Board.findOneAndUpdate = saved; });
  let options = null;
  // Một cú PUT khác (không mốc) vừa chen vào trước: DB có thêm mã của nó.
  Board.findOneAndUpdate = async (filter, update, opts) => { options = opts; return { _id: ID, recentSaveIds: ["save-other00000", "save-aaaaaaaaaaaa"] }; };
  const res = await request("PUT", `/api/boards/${ID}`, { nodes: [], saveId: "save-aaaaaaaaaaaa" });
  assert.equal(res.status, 200);
  assert.equal(options?.new, true);
  assert.deepEqual(calls.emits[0].payload.recentSaveIds, ["save-other00000", "save-aaaaaaaaaaaa"]);
});

// R5-7(b): restore một snapshot cũ không được hạ bộ đếm id dưới bộ đếm hiện
// có của board — id đã cấp (kể cả của thứ đã xoá) không được cấp lại.
test("R5-7b: restore giữ bộ đếm cao nhất giữa snapshot và board hiện tại", async (t) => {
  const { request, calls } = await fixture(t);
  const saved = Board.findByIdAndUpdate;
  t.after(() => { Board.findByIdAndUpdate = saved; });
  const db = { _id: ID, nextNodeId: 40, nextEdgeId: 12, nextStatusId: 9, nextGroupId: 1, recentSaveIds: [] };
  Board.findByIdAndUpdate = async (id, update) => { calls.updates.push(update); return applyUpdate(db, update); };
  const res = await request("POST", `/api/boards/${ID}/snapshots/s1/restore`);
  assert.equal(res.status, 200);
  assert.equal(db.nextNodeId, 40);
  assert.equal(db.nextEdgeId, 12);
  assert.equal(db.nextStatusId, 9);
  assert.equal(calls.emits[0].payload.nextNodeId, 40);
  assert.equal(res.body.board.nextNodeId, 40);
  assert.deepEqual(res.body.board.nodes, fullBoard().nodes, "nội dung vẫn là của snapshot");
});

// R12-3 (review #12): một cú PUT lọt vào giữa lúc route đọc board và lúc ghi
// restore, nâng bộ đếm lên 17. Lệnh ghi không được hạ nó về số đã đọc (16).
test("R12-3: PUT chen giữa lúc đọc và lúc ghi restore — bộ đếm không lùi", async (t) => {
  const { request, calls } = await fixture(t);
  const saved = { findById: Board.findById, findByIdAndUpdate: Board.findByIdAndUpdate };
  t.after(() => Object.assign(Board, saved));
  const db = { ...fullBoard(), nextNodeId: 16, recentSaveIds: [] };
  Board.findById = () => fakeQuery({ ...db, toObject: () => ({ ...db }) });
  Board.findByIdAndUpdate = async (id, update) => {
    // Cú PUT của người kia vào đúng lúc này: tạo thẻ 16, bộ đếm lên 17.
    db.nextNodeId = 17;
    db.recentSaveIds = ["save-peerput00000"];
    calls.updates.push(update);
    return applyUpdate(db, update);
  };
  const res = await request("POST", `/api/boards/${ID}/snapshots/s1/restore`);
  assert.equal(res.status, 200);
  assert.equal(db.nextNodeId, 17, "DB giữ bộ đếm của cú PUT chen vào");
  assert.equal(calls.emits[0].payload.nextNodeId, 17, "gói phát đi mang bộ đếm sau khi ghi");
  assert.equal(res.body.board.nextNodeId, 17, "phản hồi mang bộ đếm sau khi ghi");
  assert.deepEqual(calls.emits[0].payload.recentSaveIds, ["save-peerput00000"]);
});

// R5-7 (a): mỗi mã đi cặp với mốc của board ngay trước lần lưu đó; mốc đầu tiên
// (recentSaveFrom) cho client biết danh sách còn phủ những lần lưu nào.
test("R5-7(a): recentSaveFrom là mốc ngay trước lần lưu cũ nhất còn trong danh sách; GET, 409 và gói phát đều mang nó", async (t) => {
  const { request, calls, stored } = await statefulFixture(t);
  const stamps = [new Date(stored().updatedAt).toISOString()];
  for (let i = 0; i < 22; i++) {
    const res = await request("PUT", `/api/boards/${ID}`, { nodes: [], baseUpdatedAt: stamps[i], saveId: `save-${String(i).padStart(12, "0")}` });
    assert.equal(res.status, 200);
    stamps.push(res.body.updatedAt);
  }
  assert.equal(stored().recentSaveAt.length, 20);
  assert.equal(stored().recentSaveIds[0], "save-000000000002");
  // Lần lưu số 2 được ghi lên trạng thái stamps[2].
  assert.equal(calls.emits[calls.emits.length - 1].payload.recentSaveFrom, stamps[2]);
  const got = await request("GET", `/api/boards/${ID}`);
  assert.equal(got.body.recentSaveFrom, stamps[2]);
  const conflict = await request("PUT", `/api/boards/${ID}`, { nodes: [], baseUpdatedAt: stamps[0], saveId: "save-zzzzzzzzzzzz" });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.board.recentSaveFrom, stamps[2]);
});

test("R5-7(a): board chưa có recentSaveAt → recentSaveFrom null; PUT không mã thì không thêm mốc", async (t) => {
  const { request, stored } = await statefulFixture(t);
  const got = await request("GET", `/api/boards/${ID}`);
  assert.equal(got.body.recentSaveFrom, null);
  await request("PUT", `/api/boards/${ID}`, { nodes: [] });
  assert.equal(stored().recentSaveAt, undefined);
});
