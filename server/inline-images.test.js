import { test } from "node:test";
import assert from "node:assert/strict";
import {
  convertInlineImages,
  hasInlineImages,
  inlineImageFileId,
  migrateBoardInlineImages,
  parseImageDataUrl
} from "./inline-images.js";
import { collectBoardFileIds } from "./pdf-quota.js";
import { validateBoardPayload } from "./board-payload.js";
import { isImageFileId } from "../shared/board-files.js";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const PNG_URL = `data:image/png;base64,${PNG.toString("base64")}`;
const GIF = Buffer.from("GIF89a-tiny");
const GIF_URL = `data:image/gif;base64,${GIF.toString("base64")}`;
const BOARD = "abcdefabcdefabcdefabcdef";

// Kho + sổ giả, ghi lại mọi lần gọi.
function fakeStore({ room = { ok: true, reason: null } } = {}) {
  const ledger = new Map();
  const bytes = new Map();
  const calls = { record: 0, store: 0, checkRoom: [] };
  return {
    ledger,
    bytes,
    calls,
    deps: {
      findLedger: async (fileId) => ledger.get(fileId) || null,
      recordUpload: async (row) => {
        calls.record += 1;
        if (ledger.has(row.fileId)) throw Object.assign(new Error("dup"), { code: 11000 });
        ledger.set(row.fileId, { ...row, orphanedAt: null });
      },
      forgetUpload: async (fileId) => { ledger.delete(fileId); },
      storeBuffer: async (fileId, buffer) => { calls.store += 1; bytes.set(fileId, Buffer.from(buffer)); },
      checkRoom: async (incoming, email) => { calls.checkRoom.push({ incoming, email }); return room; }
    }
  };
}

test("parseImageDataUrl: base64 và percent-encoded; định dạng lạ hay không phải data URL thì null", () => {
  const png = parseImageDataUrl(PNG_URL);
  assert.equal(png.mime, "image/png");
  assert.equal(png.ext, "png");
  assert.deepEqual(png.buffer, PNG);
  const svg = parseImageDataUrl("data:image/svg+xml,%3Csvg%2F%3E");
  assert.equal(svg.ext, "svg");
  assert.equal(svg.buffer.toString(), "<svg/>");
  assert.equal(parseImageDataUrl("data:text/html;base64,PGI+"), null);
  assert.equal(parseImageDataUrl("data:image/x-unknown;base64,AAAA"), null);
  assert.equal(parseImageDataUrl("/api/boards/x/files/y.png"), null);
  assert.equal(parseImageDataUrl(42), null);
});

test("inlineImageFileId: tất định theo board + bytes, đúng dạng fileId của kho", () => {
  const a = inlineImageFileId(BOARD, PNG, "png");
  assert.equal(a, inlineImageFileId(BOARD, Buffer.from(PNG), "png"));
  assert.notEqual(a, inlineImageFileId("ffffffffffffffffffffffff", PNG, "png"));
  assert.ok(isImageFileId(a), a);
});

test("convertInlineImages: data URL → imageFile, bytes vào kho, node khác giữ nguyên", async () => {
  const store = fakeStore();
  const plain = { id: 3, title: "chữ" };
  const nodes = [{ id: 1, title: "Ảnh A", x: 5, image: PNG_URL }, plain, { id: 2, title: "", image: GIF_URL }];
  const { nodes: out, converted } = await convertInlineImages(nodes, { boardId: BOARD, email: "u@x.test" }, store.deps);
  assert.equal(converted, 2);
  assert.equal(hasInlineImages(out), false);
  assert.equal(out[1], plain);
  assert.equal(Object.hasOwn(out[0], "image"), false);
  assert.equal(out[0].x, 5);
  assert.deepEqual(out[0].imageFile, { fileId: inlineImageFileId(BOARD, PNG, "png"), name: "Ảnh A", size: PNG.length });
  assert.equal(out[2].imageFile.name, "Ảnh");
  // Không mất ảnh: bytes trong kho đúng bằng bytes của data URL.
  assert.deepEqual(store.bytes.get(out[0].imageFile.fileId), PNG);
  assert.deepEqual(store.bytes.get(out[2].imageFile.fileId), GIF);
  assert.equal(store.ledger.get(out[0].imageFile.fileId).email, "u@x.test");
  assert.deepEqual(store.calls.checkRoom, [{ incoming: PNG.length + GIF.length, email: "u@x.test" }]);
  // Vào không bị sửa.
  assert.equal(nodes[0].image, PNG_URL);
});

test("convertInlineImages: gọi lại với cùng ảnh (client cũ gửi lại, chạy lại migration) không ghi thêm gì", async () => {
  const store = fakeStore();
  const nodes = [{ id: 1, image: PNG_URL }, { id: 2, image: PNG_URL }];
  const first = await convertInlineImages(nodes, { boardId: BOARD }, store.deps);
  assert.equal(first.nodes[0].imageFile.fileId, first.nodes[1].imageFile.fileId);
  assert.deepEqual([store.calls.record, store.calls.store], [1, 1]);
  const again = await convertInlineImages(nodes, { boardId: BOARD }, store.deps);
  assert.deepEqual(again.nodes, first.nodes);
  // Không thêm dòng sổ, không tính hạn mức lần nữa; bytes ghi đè đúng key cũ (R29-1).
  assert.deepEqual([store.calls.record, store.calls.store, store.calls.checkRoom.length], [1, 2, 1]);
  assert.equal(store.ledger.size, 1);
  assert.equal(store.bytes.size, 1);
});

test("convertInlineImages: dòng sổ có mà bytes chưa vào kho (bị ngắt giữa chừng) thì chạy lại vẫn ghi bytes (R29-1)", async () => {
  const store = fakeStore();
  const fileId = inlineImageFileId(BOARD, PNG, "png");
  // Lần trước: recordUpload xong thì tiến trình chết, storeBuffer chưa chạy.
  store.ledger.set(fileId, { fileId, orphanedAt: null });
  const { nodes } = await convertInlineImages([{ id: 1, image: PNG_URL }], { boardId: BOARD }, store.deps);
  assert.equal(nodes[0].imageFile.fileId, fileId);
  assert.deepEqual(store.bytes.get(fileId), PNG);
  assert.equal(store.calls.record, 0);
});

test("convertInlineImages: select chỉ đổi ảnh được chọn, ảnh khác giữ nguyên và không vào skipped", async () => {
  const store = fakeStore();
  const odd = "data:image/x-unknown;base64,AAAA";
  const input = [{ id: 1, image: PNG_URL }, { id: 2, image: GIF_URL }, { id: 3, image: odd }];
  const result = await convertInlineImages(input, { boardId: BOARD, select: (url) => url === PNG_URL }, store.deps);
  assert.deepEqual([result.converted, result.skipped], [1, 0]);
  assert.ok(result.nodes[0].imageFile);
  assert.equal(result.nodes[1], input[1]);
  assert.equal(result.nodes[2], input[2]);
  const none = await convertInlineImages(input, { boardId: BOARD, select: () => false }, store.deps);
  assert.equal(none.nodes, input);
});

test("convertInlineImages: dòng sổ đã mồ côi thì ghi lại bytes (có thể vừa bị dọn)", async () => {
  const store = fakeStore();
  const fileId = inlineImageFileId(BOARD, PNG, "png");
  store.ledger.set(fileId, { fileId, orphanedAt: new Date() });
  await convertInlineImages([{ id: 1, image: PNG_URL }], { boardId: BOARD }, store.deps);
  assert.deepEqual(store.bytes.get(fileId), PNG);
  assert.equal(store.calls.record, 0);
});

test("convertInlineImages: hạn mức — user chặn cả hai cửa, global chỉ chặn kho chung đầy; bị chặn thì không ghi gì", async () => {
  const userFull = fakeStore({ room: { ok: false, reason: "user_quota_full" } });
  await assert.rejects(
    convertInlineImages([{ id: 1, image: PNG_URL }], { boardId: BOARD, quota: "user" }, userFull.deps),
    { code: "user_quota_full" }
  );
  assert.deepEqual([userFull.calls.record, userFull.calls.store], [0, 0]);
  const migrated = await convertInlineImages([{ id: 1, image: PNG_URL }], { boardId: BOARD, quota: "global" }, userFull.deps);
  assert.equal(migrated.converted, 1);
  const full = fakeStore({ room: { ok: false, reason: "storage_full" } });
  await assert.rejects(
    convertInlineImages([{ id: 1, image: PNG_URL }], { boardId: BOARD, quota: "global" }, full.deps),
    { code: "storage_full" }
  );
});

test("convertInlineImages: data URL không đổi được thì giữ nguyên và đếm vào skipped", async () => {
  const store = fakeStore();
  const odd = "data:image/x-unknown;base64,AAAA";
  const { nodes, converted, skipped } = await convertInlineImages([{ id: 1, image: odd }], { boardId: BOARD }, store.deps);
  assert.deepEqual([converted, skipped], [0, 1]);
  assert.equal(nodes[0].image, odd);
});

// Giả lập Board.updateOne có điều kiện mốc trên một "DB" một document.
function fakeBoardDb(initial) {
  const db = { doc: structuredClone(initial), writes: 0, reads: 0, beforeWrite: null };
  const deps = (store) => ({
    loadBoard: async () => { db.reads += 1; return structuredClone(db.doc); },
    convert: (nodes, ctx) => convertInlineImages(nodes, ctx, store.deps),
    nextUpdatedAt: (cur) => new Date(new Date(cur).getTime() + 1),
    writeBoard: async (board, nodes, updatedAt) => {
      if (db.beforeWrite) { const hook = db.beforeWrite; db.beforeWrite = null; hook(db.doc); }
      if (new Date(db.doc.updatedAt).getTime() !== new Date(board.updatedAt).getTime()) return false;
      db.doc = { ...db.doc, nodes, updatedAt };
      db.writes += 1;
      return true;
    }
  });
  return { db, deps };
}

const legacyBoard = () => ({
  _id: BOARD,
  ownerEmail: "owner@x.test",
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  nodes: [{ id: 1, title: "Ảnh", image: PNG_URL }, { id: 2, title: "chữ" }]
});

test("migrateBoardInlineImages: đổi xong thì lần chạy sau không ghi gì (idempotent), ảnh vẫn đủ bytes", async () => {
  const store = fakeStore();
  const { db, deps } = fakeBoardDb(legacyBoard());
  const first = await migrateBoardInlineImages(BOARD, {}, deps(store));
  assert.equal(first.status, "migrated");
  assert.equal(first.converted, 1);
  assert.equal(db.writes, 1);
  assert.equal(hasInlineImages(db.doc.nodes), false);
  assert.deepEqual(store.bytes.get(db.doc.nodes[0].imageFile.fileId), PNG);
  // Mốc phải đổi: client đang cầm mốc cũ sẽ nhận 409 rồi ghép lên bản mới.
  assert.notEqual(db.doc.updatedAt.getTime(), legacyBoard().updatedAt.getTime());
  // Ghi ra payload hợp lệ với chính validator của PUT.
  assert.equal(validateBoardPayload({ nodes: db.doc.nodes }), null);

  const second = await migrateBoardInlineImages(BOARD, {}, deps(store));
  assert.equal(second.status, "clean");
  assert.equal(db.writes, 1);
  assert.equal(store.calls.store, 1);
});

test("migrateBoardInlineImages: chạy thử không ghi gì", async () => {
  const store = fakeStore();
  const { db, deps } = fakeBoardDb(legacyBoard());
  const r = await migrateBoardInlineImages(BOARD, { dryRun: true }, deps(store));
  assert.equal(r.status, "dry-run");
  assert.equal(r.converted, 1);
  assert.equal(db.writes, 0);
  assert.equal(store.calls.store, 0);
});

test("migrateBoardInlineImages: có người lưu chen vào giữa thì đọc lại và giữ thay đổi của họ (không lost update)", async () => {
  const store = fakeStore();
  const { db, deps } = fakeBoardDb(legacyBoard());
  // Cú PUT của người khác ghi xong ngay trước lệnh ghi của migration.
  db.beforeWrite = (doc) => {
    doc.nodes = [...doc.nodes.map((n) => (n.id === 2 ? { ...n, title: "đã sửa" } : n)), { id: 3, title: "thẻ mới" }];
    doc.updatedAt = new Date("2026-01-01T00:00:05.000Z");
  };
  const r = await migrateBoardInlineImages(BOARD, {}, deps(store));
  assert.equal(r.status, "migrated");
  assert.equal(r.attempts, 2);
  assert.equal(db.reads, 2);
  assert.deepEqual(db.doc.nodes.map((n) => n.title), ["Ảnh", "đã sửa", "thẻ mới"]);
  assert.ok(db.doc.nodes[0].imageFile);
  assert.equal(hasInlineImages(db.doc.nodes), false);
  // Lần thử hỏng không để lại file trùng: fileId tất định.
  assert.equal(store.ledger.size, 1);
});

test("migrateBoardInlineImages: board bị sửa liên tục thì dừng ở 'busy', không ghi đè", async () => {
  const store = fakeStore();
  const { db, deps } = fakeBoardDb(legacyBoard());
  const d = deps(store);
  const write = d.writeBoard;
  d.writeBoard = async (...args) => { db.doc.updatedAt = new Date(db.doc.updatedAt.getTime() + 1000); return write(...args); };
  const r = await migrateBoardInlineImages(BOARD, { maxAttempts: 3 }, d);
  assert.equal(r.status, "busy");
  assert.equal(db.writes, 0);
  assert.equal(db.doc.nodes[0].image, PNG_URL);
});

test("collectBoardFileIds: đếm cả ảnh thẻ (imageFile) để bộ dọn rác không xoá", () => {
  const ids = collectBoardFileIds([
    { pdf: { fileId: "a.pdf" } },
    { imageFile: { fileId: "b.png" } },
    { image: PNG_URL }
  ]);
  assert.deepEqual([...ids].sort(), ["a.pdf", "b.png"]);
});

test("validateBoardPayload: imageFile phải là object với fileId ảnh hợp lệ", () => {
  const ok = "00000000-0000-0000-0000-000000000000.png";
  assert.equal(validateBoardPayload({ nodes: [{ id: 1, x: 0, y: 0, imageFile: { fileId: ok } }] }), null);
  for (const bad of ["x", [], { fileId: "../../etc/passwd" }, { fileId: "00000000-0000-0000-0000-000000000000.pdf" }]) {
    assert.match(validateBoardPayload({ nodes: [{ id: 1, x: 0, y: 0, imageFile: bad }] }) || "", /imageFile/, JSON.stringify(bad));
  }
});
