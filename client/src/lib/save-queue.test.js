import { test } from "node:test";
import assert from "node:assert/strict";
import { createSaveQueue, MAX_REBASE_TRIES, sameContent, STALLED_RETRY_MS } from "./save-queue.js";

const flush = () => new Promise((r) => setTimeout(r, 0));

// Server giả: mỗi cú PUT được ghi lại; `plan` quyết định từng cú trả gì.
function harness({ plan = [], role = "editor", rebase } = {}) {
  const puts = [];
  const states = [];
  const adopted = [];
  let base = { v: 0 };
  let stamp = "t0";
  let n = 0;
  const q = createSaveQueue({
    canSave: () => role !== "viewer",
    save: (next, s) => {
      puts.push({ next, stamp: s });
      const step = plan[n++] || "ok";
      return new Promise((resolve, reject) => setTimeout(() => {
        if (step === "ok") resolve({ updatedAt: "t" + puts.length });
        else if (step === "conflict") {
          const err = new Error("conflict"); err.code = "CONFLICT"; err.board = { v: "server", updatedAt: "s" + puts.length };
          reject(err);
        } else if (step === "conflict-no-board") {
          const err = new Error("conflict"); err.code = "CONFLICT"; reject(err);
        } else reject(new Error("network"));
      }, 0));
    },
    rebase: rebase || ((server, b, next) => ({ ...next, rebasedOnto: server.v })),
    merge: (rebased) => ({ ...rebased, merged: true }),
    adopt: (m) => adopted.push(m),
    getBase: () => base,
    setBase: (b) => { base = b; },
    getStamp: () => stamp,
    setStamp: (s) => { stamp = s; },
    onState: (s) => states.push(s.error)
  });
  return { q, puts, states, adopted, get base() { return base; }, get stamp() { return stamp; } };
}

async function settle(times = 10) { for (let i = 0; i < times; i++) await flush(); }

test("lưu thường: một PUT kèm mốc, xong thì cập nhật base + mốc", async () => {
  const h = harness();
  h.q.saveNow({ v: 1 });
  await settle();
  assert.equal(h.puts.length, 1);
  assert.equal(h.puts[0].stamp, "t0");
  assert.deepEqual(h.base, { v: 1 });
  assert.equal(h.stamp, "t1");
  assert.deepEqual(h.states, [null]);
});

test("gọi liên tiếp khi đang bay: chỉ 2 PUT, cú sau mang bản MỚI NHẤT", async () => {
  const h = harness();
  h.q.saveNow({ v: 1 });
  h.q.saveNow({ v: 2 });
  h.q.saveNow({ v: 3 });
  await settle();
  assert.equal(h.puts.length, 2);
  assert.deepEqual(h.puts.map((p) => p.next.v), [1, 3]);
  // Cú thứ hai chốt mốc SAU khi cú đầu về.
  assert.equal(h.puts[1].stamp, "t1");
});

test("409 một lần rồi thành công: ghép lại, đưa lên màn hình, lưu kèm mốc của server", async () => {
  const h = harness({ plan: ["conflict", "ok"] });
  h.q.saveNow({ v: 1 });
  await settle();
  assert.equal(h.puts.length, 2);
  assert.deepEqual(h.puts[1].next, { v: 1, rebasedOnto: "server", merged: true });
  assert.equal(h.puts[1].stamp, "s1");
  assert.equal(h.adopted.length, 1);
  assert.deepEqual(h.states, [null]);
});

// R3-5 (Codex, review vòng 3): không còn đường "ghi đè không kèm mốc".
test("409 quá số lần: không ghi đè, gác bản đã ghép lại và báo lỗi", async () => {
  const conflicts = Array(MAX_REBASE_TRIES + 1).fill("conflict");
  const h = harness({ plan: [...conflicts, "ok"] });
  h.q.saveNow({ v: 1 });
  await settle(30);
  assert.equal(h.puts.length, MAX_REBASE_TRIES + 1);
  assert.ok(h.puts.every((p) => p.stamp !== undefined), "mọi PUT phải kèm mốc");
  assert.deepEqual(h.states, [true]);
  // Nền/mốc theo bản server cuối; bản đã ghép đang hiện trên màn hình.
  assert.equal(h.stamp, "s" + (MAX_REBASE_TRIES + 1));
  assert.equal(h.adopted[h.adopted.length - 1].rebasedOnto, "server");
});

test("rebase trả null: không ghi đè, giữ bản nháp, mốc giữ đúng mốc của nền", async () => {
  const h = harness({ plan: ["conflict", "ok"], rebase: () => null });
  h.q.saveNow({ v: 1 });
  await settle();
  assert.equal(h.puts.length, 1);
  assert.equal(h.adopted.length, 0);
  assert.deepEqual(h.states, [true]);
  assert.equal(h.stamp, "t0");
  assert.deepEqual(h.base, { v: 0 });
});

test("409 không kèm bản server: coi như ghép hỏng → gác lại, không ghi đè", async () => {
  const h = harness({ plan: ["conflict-no-board", "ok"] });
  h.q.saveNow({ v: 1 });
  await settle();
  assert.equal(h.puts.length, 1);
  assert.deepEqual(h.states, [true]);
});

test("lỗi mạng: báo error, hàng đợi vẫn chạy tiếp cú đang chờ", async () => {
  const h = harness({ plan: ["network", "ok"] });
  h.q.saveNow({ v: 1 });
  h.q.saveNow({ v: 2 });
  await settle();
  assert.deepEqual(h.states, [true, null]);
  assert.deepEqual(h.puts.map((p) => p.next.v), [1, 2]);
  // Lỗi thì không dời base.
  assert.deepEqual(h.base, { v: 2 });
});

test("viewer: không bao giờ PUT", async () => {
  const h = harness({ role: "viewer" });
  h.q.saveNow({ v: 1 });
  h.q.saveDebounced({ v: 2 }, 1);
  await new Promise((r) => setTimeout(r, 10));
  await settle();
  assert.equal(h.puts.length, 0);
});

test("saveDebounced gộp nhiều cú thành một; saveNow huỷ cú đang chờ", async () => {
  const h = harness();
  h.q.saveDebounced({ v: 1 }, 5);
  h.q.saveDebounced({ v: 2 }, 5);
  await new Promise((r) => setTimeout(r, 20));
  await settle();
  assert.deepEqual(h.puts.map((p) => p.next.v), [2]);

  h.q.saveDebounced({ v: 3 }, 5);
  h.q.saveNow({ v: 4 });
  await new Promise((r) => setTimeout(r, 20));
  await settle();
  assert.deepEqual(h.puts.map((p) => p.next.v), [2, 4]);
});

test("prepare chạy trước khi gửi, ở cả vòng ghép lại", async () => {
  const prepared = [];
  const puts = [];
  let n = 0;
  const q = createSaveQueue({
    prepare: (next) => { prepared.push(next); return { ...next, arranged: true }; },
    save: (next) => {
      puts.push(next);
      if (n++ === 0) { const e = new Error("c"); e.code = "CONFLICT"; e.board = { updatedAt: "s" }; return Promise.reject(e); }
      return Promise.resolve({ updatedAt: "t" });
    },
    rebase: (server, base, next) => next,
    getBase: () => null, setBase: () => {}, getStamp: () => null, setStamp: () => {}
  });
  q.saveNow({ v: 1 });
  await settle();
  assert.equal(prepared.length, 2);
  assert.ok(puts.every((p) => p.arranged));
});

// ── Review PR #7: thay đổi đồng thời trong lúc một PUT đang bị 409 ───────────
// rebase giả: đắp mọi khoá mà `next` đổi so với `base` lên bản server.
function deltaRebase(server, base, next) {
  const out = { ...server };
  for (const k of Object.keys(next)) if (next[k] !== base[k]) out[k] = next[k];
  return out;
}
function conflictHarness() {
  const puts = [];
  const adopted = [];
  let base = { v: 0 };
  let stamp = "t0";
  let n = 0;
  const timers = [];
  const q = createSaveQueue({
    save: (next, s) => {
      puts.push({ next, stamp: s });
      const i = n++;
      return new Promise((resolve, reject) => setTimeout(() => {
        if (i === 0) {
          const err = new Error("conflict"); err.code = "CONFLICT";
          err.board = { v: 0, remote: true, updatedAt: "s1" };
          reject(err);
        } else resolve({ updatedAt: "t" + puts.length });
      }, 0));
    },
    rebase: deltaRebase,
    adopt: (m) => adopted.push(m),
    getBase: () => base, setBase: (b) => { base = b; },
    getStamp: () => stamp, setStamp: (s) => { stamp = s; },
    setTimer: (fn) => { timers.push(fn); return timers.length; },
    clearTimer: (id) => { timers[id - 1] = null; }
  });
  return { q, puts, adopted, timers };
}

test("409 khi đã có cú lưu xếp hàng: cú xếp hàng được ghép lên bản server, không xoá thay đổi từ xa", async () => {
  const h = conflictHarness();
  h.q.saveNow({ v: 0, a: 1 });          // A bay
  h.q.saveNow({ v: 0, a: 2 });          // B xếp hàng, dựng TRƯỚC khi ghép
  await settle();
  const last = h.puts[h.puts.length - 1].next;
  assert.equal(last.remote, true, "PUT cuối phải giữ thay đổi từ xa");
  assert.equal(last.a, 2, "PUT cuối phải mang thay đổi của B");
  // Màn hình cũng phải hiện cả hai.
  const shown = h.adopted[h.adopted.length - 1];
  assert.equal(shown.remote, true);
  assert.equal(shown.a, 2);
});

test("409 trong lúc một cú lưu hẹn giờ đang chờ: cú hẹn giờ không bị huỷ và được ghép", async () => {
  const h = conflictHarness();
  h.q.saveNow({ v: 0, a: 1 });          // A bay
  h.q.saveDebounced({ v: 0, a: 2 }, 500); // nhích phím: hẹn 500ms
  await settle();                        // 409 về + retry xong, timer chưa nổ
  const fire = h.timers.filter(Boolean);
  assert.equal(fire.length, 1, "retry không được huỷ cú lưu hẹn giờ");
  fire[0]();
  await settle();
  const last = h.puts[h.puts.length - 1].next;
  assert.equal(last.a, 2, "vị trí mới phải được lưu");
  assert.equal(last.remote, true, "và không xoá thay đổi từ xa");
});

test("với rebaseBoard thật: thẻ từ xa và cú nhích đang chờ đều còn trong PUT cuối", async () => {
  const { rebaseBoard } = await import("./rebase.js");
  const mk = (nodes, extra = {}) => ({
    nodes, edges: [], groups: [], drawings: [], statuses: [], tags: [], palette: [],
    nextNodeId: 10, nextEdgeId: 1, nextGroupId: 1, nextStatusId: 1, nextTagId: 1, nextPaletteId: 1, nextDrawingId: 1, ...extra
  });
  const base0 = mk([{ id: 1, title: "A", x: 0, y: 0 }]);
  const remote = mk([{ id: 1, title: "A", x: 0, y: 0 }, { id: 5, title: "Từ xa", x: 300, y: 0 }], { nextNodeId: 10, updatedAt: "s1" });
  let base = base0, stamp = "t0", n = 0;
  const puts = [];
  const q = createSaveQueue({
    save: (next) => {
      puts.push(next);
      const i = n++;
      return new Promise((resolve, reject) => setTimeout(() => {
        if (i === 0) { const e = new Error("c"); e.code = "CONFLICT"; e.board = remote; reject(e); }
        else resolve({ updatedAt: "t" + puts.length });
      }, 0));
    },
    rebase: rebaseBoard,
    getBase: () => base, setBase: (b) => { base = b; },
    getStamp: () => stamp, setStamp: (s) => { stamp = s; }
  });
  q.saveNow(mk([{ id: 1, title: "A đổi tên", x: 0, y: 0 }]));        // A
  q.saveNow(mk([{ id: 1, title: "A đổi tên", x: 40, y: 0 }]));       // B: nhích thêm
  await settle(20);
  const last = puts[puts.length - 1];
  const n1 = last.nodes.find((x) => x.id === 1);
  assert.ok(last.nodes.some((x) => x.id === 5), "thẻ từ xa phải còn");
  assert.equal(n1.x, 40);
  assert.equal(n1.title, "A đổi tên");
});

// ── Review vòng 2 ───────────────────────────────────────────────────────────
// Server giả có phiên bản: PUT kèm mốc cũ → 409 kèm bản đang giữ; PUT đúng mốc
// (hoặc không mốc) → ghi đè và cấp mốc mới. Timer do test điều khiển.
// Mốc dạng thời gian ISO như server thật (updatedAt), tăng dần theo phiên bản.
const iso = (v) => new Date(Date.UTC(2026, 0, 1, 0, 0, v)).toISOString();
async function realRebaseHarness(initial, { failRebaseOnce = false, localIds = null, onLocalIdsTaken = null, onAdopt = null, prepare = undefined } = {}) {
  const { rebaseBoardDetailed } = await import("./rebase.js");
  let failRebase = failRebaseOnce;
  let beforePut = null; // người khác chen vào ngay trước mỗi PUT của mình
  let serverBoard = { ...initial, updatedAt: iso(0) };
  let version = 0;
  let base = initial, stamp = iso(0);
  const puts = [], adopted = [], timers = [], delays = [];
  let display = initial; // board đang hiện trên màn hình
  let hold = null;      // giữ PUT kế tiếp lại TRƯỚC khi server ghi
  let holdReply = null; // server ghi ngay, nhưng giữ PHẢN HỒI lại
  let failNext = false; // PUT kế tiếp lỗi mạng, server không ghi
  let failStatus = null; // PUT kế tiếp bị server từ chối với mã HTTP này, không ghi
  let loseAck = false;  // PUT kế tiếp: server GHI, nhưng phản hồi mất (lỗi mạng)
  const states = [];
  const q = createSaveQueue({
    save: async (next, s, saveId) => {
      puts.push({ next, stamp: s, saveId });
      if (beforePut) beforePut();
      if (hold) await hold;
      await flush();
      if (failNext) { failNext = false; throw new Error("network"); }
      if (failStatus) { const st = failStatus; failStatus = null; throw Object.assign(new Error("BOARD_SAVE_FAILED"), { code: "BOARD_SAVE_FAILED", status: st }); }
      // Như server thật: cú trùng mã đã ghi thì trả 200, không ghi lại.
      if (saveId && (serverBoard.recentSaveIds || []).includes(saveId)) return { updatedAt: serverBoard.updatedAt };
      if (s !== undefined && s !== serverBoard.updatedAt) {
        const e = new Error("conflict"); e.code = "CONFLICT"; e.board = serverBoard; throw e;
      }
      version += 1;
      const { recentSaveIds: _clientCopy, recentSaveFrom: _clientFrom, recentSaveAt: _clientAt, ...content } = next;
      serverBoard = { ...content, ...pushSaveId(serverBoard, saveId), updatedAt: iso(version) };
      const reply = { updatedAt: serverBoard.updatedAt };
      if (holdReply) { const wait = holdReply; holdReply = null; await wait; }
      if (loseAck) { loseAck = false; throw new Error("network"); }
      return reply;
    },
    ...(prepare ? { prepare } : {}),
    rebaseDetailed: (...args) => {
      if (failRebase) { failRebase = false; return null; }
      return rebaseBoardDetailed(...args);
    },
    adopt: (m, plan) => { adopted.push(m); display = m; onAdopt?.(m, plan); },
    getBase: () => base, setBase: (b) => { base = b; },
    getStamp: () => stamp, setStamp: (s) => { stamp = s; },
    setTimer: (fn, ms) => { timers.push(fn); delays.push(ms); return timers.length; },
    clearTimer: (id) => { timers[id - 1] = null; },
    onState: (st) => states.push(st.error),
    localIds, onLocalIdsTaken
  });
  return {
    q, puts, adopted, timers, delays, states,
    server: () => serverBoard,
    // Người khác lưu thẳng lên server (không qua hàng đợi này).
    remoteSave: (mutate) => { version += 1; serverBoard = { ...mutate(serverBoard), ...pushSaveId(serverBoard, "peer-" + version), updatedAt: iso(version) }; return serverBoard; },
    // Gói board:update về tới máy mình, theo đúng thứ tự của store: useLiveSync
    // dời mốc trước; đang có PUT bay thì hàng đợi giữ gói lại (deferRemote),
    // không thì rebaseQueued rồi dời nền.
    deliver: (board) => {
      stamp = board.updatedAt;
      if (q.deferRemote(board)) return null;
      const shown = q.rebaseQueued(board); base = board; display = shown || board; return shown;
    },
    display: () => display,
    holdNext: () => { let release; hold = new Promise((r) => { release = r; }); return () => { hold = null; release(); }; },
    failNext: () => { failNext = true; },
    failStatusNext: (st) => { failStatus = st; },
    loseAckNext: () => { loseAck = true; },
    beforeEachPut: (fn) => { beforePut = fn; },
    holdNextReply: () => { let release; holdReply = new Promise((r) => { release = r; }); return () => release(); },
    fireTimers: () => { const f = timers.filter(Boolean); timers.fill(null); f.forEach((fn) => fn()); }
  };
}
// Như server thật (routes/boards.js): mỗi mã đi cặp với mốc của board ngay
// trước lần lưu đó, cắt cùng độ dài; recentSaveFrom là mốc đầu tiên (R5-7 a).
function pushSaveId(board, saveId) {
  if (!saveId) return { recentSaveIds: board.recentSaveIds, recentSaveAt: board.recentSaveAt, recentSaveFrom: board.recentSaveFrom };
  const recentSaveIds = [...(board.recentSaveIds || []), saveId].slice(-20);
  const recentSaveAt = [...(board.recentSaveAt || []), board.updatedAt].slice(-20);
  return { recentSaveIds, recentSaveAt, recentSaveFrom: recentSaveAt[0] };
}
const boardOf = (nodes, extra = {}) => ({
  nodes, edges: [], groups: [], drawings: [], statuses: [], tags: [], palette: [],
  nextNodeId: 1, nextEdgeId: 1, nextGroupId: 1, nextStatusId: 1, nextTagId: 1, nextPaletteId: 1, nextDrawingId: 1, ...extra
});

test("hai người cùng tạo thẻ số 1: bản chờ sửa thẻ local phải đi theo id MỚI, thẻ remote nguyên vẹn", async () => {
  const h = await realRebaseHarness(boardOf([]));
  h.remoteSave((b) => ({ ...b, nodes: [{ id: 1, title: "Remote", x: 500, y: 0 }], nextNodeId: 2 }));
  // A: mình tạo thẻ 1 tên "A" (kèm một dây tự nối để kiểm cả tham chiếu).
  h.q.saveNow(boardOf([{ id: 1, title: "A", x: 0, y: 0 }], { nextNodeId: 2 }));
  // B (xếp hàng): đổi tên thẻ local thành "B", vẫn dùng id 1.
  h.q.saveNow(boardOf([{ id: 1, title: "B", x: 0, y: 0 }], { nextNodeId: 2 }));
  await settle(30);
  const nodes = h.server().nodes;
  const remote = nodes.find((n) => n.title === "Remote");
  assert.ok(remote && remote.id === 1 && remote.x === 500, "thẻ remote phải còn nguyên: " + JSON.stringify(nodes));
  const mine = nodes.filter((n) => n.title !== "Remote");
  assert.equal(mine.length, 1, "thẻ local không được nhân đôi: " + JSON.stringify(nodes));
  assert.equal(mine[0].title, "B");
  assert.notEqual(mine[0].id, 1);
});

test("A đang gửi, B đang chờ, C đang debounce: rút B khỏi hàng đợi không được huỷ timer của C", async () => {
  for (const conflict of [false, true]) {
    const h = await realRebaseHarness(boardOf([{ id: 1, title: "n", x: 0, y: 0 }], { nextNodeId: 2 }));
    if (conflict) h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 7, title: "Remote", x: 9, y: 9 }], nextNodeId: 8 }));
    const at = (x) => boardOf([{ id: 1, title: "n", x, y: 0 }], { nextNodeId: 2 });
    h.q.saveNow(at(1));            // A
    h.q.saveNow(at(2));            // B chờ
    h.q.saveDebounced(at(3), 500); // C hẹn giờ, mới nhất
    await settle(30);
    assert.equal(h.timers.filter(Boolean).length, 1, `timer của C phải còn (conflict=${conflict})`);
    h.fireTimers();
    await settle(30);
    assert.equal(h.server().nodes.find((n) => n.id === 1).x, 3, `C phải được lưu (conflict=${conflict})`);
    if (conflict) assert.ok(h.server().nodes.some((n) => n.id === 7), "và thẻ remote vẫn còn");
  }
});

test("board:update về trong lúc một cú nhích đang debounce: timer không được gửi bản cũ kèm mốc mới", async () => {
  // Đúng ca end-to-end của review: mình nhích B (hẹn giờ), người kia lưu A = 10
  // và gói board:update về TRƯỚC khi timer nổ.
  const start = boardOf([{ id: 1, title: "A", x: 0, y: 0 }, { id: 2, title: "B", x: 0, y: 0 }], { nextNodeId: 3 });
  const h = await realRebaseHarness(start);
  h.q.saveDebounced(boardOf([{ id: 1, title: "A", x: 0, y: 0 }, { id: 2, title: "B", x: 0, y: 10 }], { nextNodeId: 3 }), 500);
  const remote = h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 1 ? { ...n, x: 10 } : n)) }));
  const shown = h.deliver(remote);
  // Màn hình phải giữ cú nhích chưa lưu CỘNG thay đổi của người kia.
  assert.equal(shown.nodes.find((n) => n.id === 1).x, 10);
  assert.equal(shown.nodes.find((n) => n.id === 2).y, 10);
  h.fireTimers();
  await settle(30);
  const saved = h.server().nodes;
  assert.equal(saved.find((n) => n.id === 1).x, 10, "thay đổi của người kia không được lùi về 0");
  assert.equal(saved.find((n) => n.id === 2).y, 10, "cú nhích của mình phải được lưu");
});

test("phản hồi của một PUT cũ về SAU board:update mới hơn: không được lùi mốc và bản nền", async () => {
  const h = await realRebaseHarness(boardOf([{ id: 1, title: "n", x: 0, y: 0 }], { nextNodeId: 2 }));
  const release = h.holdNext();
  h.q.saveNow(boardOf([{ id: 1, title: "n", x: 1, y: 0 }], { nextNodeId: 2 })); // A, bị giữ
  await flush();
  // Coi như A đã vào server rồi người kia lưu tiếp; gói của họ về trước phản hồi của A.
  const newer = { ...boardOf([{ id: 1, title: "n", x: 1, y: 0 }, { id: 5, title: "R", x: 0, y: 0 }], { nextNodeId: 6 }), updatedAt: iso(9) };
  h.deliver(newer);
  release();
  await settle(30);
  // Lần lưu kế tiếp phải dùng mốc của gói mới hơn chứ không phải mốc cũ của A.
  h.q.saveNow(boardOf([{ id: 1, title: "n", x: 2, y: 0 }, { id: 5, title: "R", x: 0, y: 0 }], { nextNodeId: 6 }));
  // Đọc ngay lúc gửi (save() ghi nhận đồng bộ), trước khi có vòng thử lại nào.
  assert.equal(h.puts[h.puts.length - 1].stamp, iso(9));
});

// ── R3-1 (Codex, review vòng 3) ─────────────────────────────────────────────
// Mình tạo thẻ 1 (PUT đã vào server, phản hồi chưa về), nhích nó tới x=10 (bản
// chờ), rồi người kia lưu thêm thẻ 2 TRÊN bản đã có thẻ 1. Gói board:update của
// họ về trước phản hồi HTTP: bản chờ không được coi thẻ 1 là thẻ của người khác.
// Kỳ vọng sau cùng đúng 2 thẻ: 1@x=10 và 2@x=20, theo mọi thứ tự socket/HTTP.
test("R3-1: gói socket đã gồm PUT đang bay, về trước hay sau phản hồi HTTP, không nhân đôi thẻ", async () => {
  const card1 = (x) => ({ id: 1, title: "Mine", x, y: 0 });
  for (const order of ["socket-first", "http-first"]) {
    for (const via of ["saveNow", "debounce"]) {
      const label = `${order}/${via}`;
      const h = await realRebaseHarness(boardOf([]));
      const release = h.holdNextReply();
      h.q.saveNow(boardOf([card1(0)], { nextNodeId: 2 }));
      await settle(5);
      assert.equal(h.server().nodes.length, 1, label + ": PUT đầu phải đã vào server");
      const nudged = boardOf([card1(10)], { nextNodeId: 2 });
      if (via === "saveNow") h.q.saveNow(nudged); else h.q.saveDebounced(nudged, 500);
      const addTwo = (b) => ({ ...b, nodes: [...b.nodes, { id: 2, title: "Theirs", x: 20, y: 0 }], nextNodeId: 3 });
      if (order === "socket-first") {
        h.deliver(h.remoteSave(addTwo));
        release();
        await settle(30);
      } else {
        release();
        await settle(5);
        h.deliver(h.remoteSave(addTwo));
        await settle(30);
      }
      h.fireTimers();
      await settle(30);
      const nodes = h.server().nodes;
      assert.equal(nodes.length, 2, label + ": đúng 2 thẻ: " + JSON.stringify(nodes));
      assert.equal(nodes.find((n) => n.id === 1)?.x, 10, label + ": thẻ 1 phải ở x=10");
      assert.equal(nodes.find((n) => n.id === 2)?.x, 20, label + ": thẻ của người kia phải còn");
      assert.deepEqual(h.display().nodes.map((n) => [n.id, n.x]).sort(), [[1, 10], [2, 20]], label + ": màn hình");
    }
  }
});

test("R3-1: gói socket về lúc PUT đang bay mà PUT bị 409: vẫn ghép đủ thẻ của cả hai", async () => {
  const h = await realRebaseHarness(boardOf([]));
  const release = h.holdNext(); // giữ PUT TRƯỚC khi ghi: người kia ghi trước
  h.q.saveNow(boardOf([{ id: 1, title: "Mine", x: 0, y: 0 }], { nextNodeId: 2 }));
  h.q.saveNow(boardOf([{ id: 1, title: "Mine", x: 10, y: 0 }], { nextNodeId: 2 }));
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [{ id: 1, title: "Theirs", x: 20, y: 0 }], nextNodeId: 2 })));
  release();
  await settle(40);
  const nodes = h.server().nodes;
  assert.equal(nodes.length, 2, JSON.stringify(nodes));
  assert.ok(nodes.some((n) => n.id === 1 && n.title === "Theirs" && n.x === 20), "thẻ người kia giữ id 1");
  const mine = nodes.find((n) => n.title === "Mine");
  assert.ok(mine && mine.id !== 1 && mine.x === 10, "thẻ của mình đổi id và giữ cú nhích: " + JSON.stringify(nodes));
});

test("R3-1: gói socket về lúc PUT đang bay mà PUT lỗi mạng: bản chờ được ghép lên gói đó", async () => {
  const start = boardOf([{ id: 1, title: "A", x: 0, y: 0 }], { nextNodeId: 2 });
  const h = await realRebaseHarness(start);
  const release = h.holdNext();
  h.failNext(); // PUT đầu: lỗi mạng, server không ghi gì
  h.q.saveNow(boardOf([{ id: 1, title: "A", x: 5, y: 0 }], { nextNodeId: 2 }));
  h.q.saveNow(boardOf([{ id: 1, title: "A", x: 7, y: 0 }], { nextNodeId: 2 }));
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 2, title: "R", x: 20, y: 0 }], nextNodeId: 3 })));
  release();
  await settle(40);
  const nodes = h.server().nodes;
  assert.equal(nodes.length, 2, JSON.stringify(nodes));
  assert.equal(nodes.find((n) => n.id === 1).x, 7, "cú nhích của mình phải được lưu");
  assert.ok(nodes.some((n) => n.id === 2), "thẻ người kia không được bị xoá");
});

// ── R3-5 với rebaseBoard thật ──────────────────────────────────────────────
test("R3-5: người kia lưu liên tục tới khi hết lượt: không xoá thẻ của họ, bản nháp được lưu ở board:update kế tiếp", async () => {
  const h = await realRebaseHarness(boardOf([{ id: 1, title: "A", x: 0, y: 0 }], { nextNodeId: 2 }));
  let k = 0;
  // Trước MỖI cú PUT của mình, người kia chen vào thêm một thẻ.
  h.beforeEachPut(() => {
    if (k >= MAX_REBASE_TRIES + 1) return;
    k += 1;
    h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 100 + k, title: "R" + k, x: 0, y: 50 * k }] }));
  });
  h.q.saveNow(boardOf([{ id: 1, title: "A", x: 30, y: 0 }], { nextNodeId: 2 }));
  await settle(60);
  assert.ok(h.puts.every((p) => p.stamp !== undefined), "không có PUT nào thiếu mốc");
  const remoteIds = h.server().nodes.filter((n) => n.id > 100).map((n) => n.id);
  assert.equal(remoteIds.length, MAX_REBASE_TRIES + 1, "thẻ của người kia phải còn đủ");
  assert.equal(h.server().nodes.find((n) => n.id === 1).x, 0, "chưa lưu được bản nháp");
  // Màn hình vẫn giữ cú dời của mình.
  assert.equal(h.display().nodes.find((n) => n.id === 1).x, 30);
  // Người kia dừng; gói board:update của lần lưu cuối của họ về → thử lại.
  h.beforeEachPut(null);
  h.deliver(h.server());
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(nodes.find((n) => n.id === 1).x, 30, "bản nháp phải được lưu");
  assert.equal(nodes.filter((n) => n.id > 100).length, MAX_REBASE_TRIES + 1, "và thẻ người kia vẫn còn");
});

test("R3-5: ghép hỏng thì không ghi đè; thao tác kế tiếp của người dùng ghép lại từ đúng nền", async () => {
  const start = boardOf([{ id: 1, title: "A", x: 0, y: 0 }], { nextNodeId: 2 });
  const h = await realRebaseHarness(start, { failRebaseOnce: true });
  h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 9, title: "R", x: 0, y: 99 }] }));
  h.q.saveNow(boardOf([{ id: 1, title: "A", x: 5, y: 0 }], { nextNodeId: 2 }));
  await settle(30);
  assert.equal(h.puts.length, 1, "không có cú ghi đè nào sau 409");
  assert.ok(h.server().nodes.some((n) => n.id === 9), "thẻ người kia còn");
  // Người dùng nhích tiếp: PUT kèm mốc cũ → 409 → lần này ghép được.
  h.q.saveNow(boardOf([{ id: 1, title: "A", x: 6, y: 0 }], { nextNodeId: 2 }));
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(nodes.find((n) => n.id === 1).x, 6);
  assert.ok(nodes.some((n) => n.id === 9), "thẻ người kia vẫn còn sau khi lưu");
});

// ── Review vòng 4 ───────────────────────────────────────────────────────────
// R4-1: bản đang bay và bản chờ phải được đánh số lại GIỐNG nhau sau 409.
test("R4-1: 409 có trùng id, bản chờ thêm một thẻ nữa: id đã công bố không bị trao cho thẻ khác", async () => {
  const h = await realRebaseHarness(boardOf([]));
  h.remoteSave((b) => ({ ...b, nodes: [{ id: 1, title: "X", x: 500, y: 0 }], nextNodeId: 2 }));
  h.q.saveNow(boardOf([{ id: 1, title: "A", x: 0, y: 0 }], { nextNodeId: 2 }));
  h.q.saveNow(boardOf([{ id: 1, title: "A", x: 0, y: 0 }, { id: 2, title: "B", x: 0, y: 90 }], { nextNodeId: 3 }));
  await settle(40);
  const titles = (b) => b.nodes.map((n) => `${n.id}:${n.title}`).sort().join(" ");
  // PUT#1 409, PUT#2 là bản ghép của cú đang bay, PUT#3 là bản chờ.
  assert.equal(h.puts.length, 3, h.puts.map((p) => titles(p.next)).join(" | "));
  const aId = h.puts[1].next.nodes.find((n) => n.title === "A").id;
  assert.equal(h.puts[2].next.nodes.find((n) => n.title === "A").id, aId, "A giữ id đã công bố ở PUT#2");
  const nodes = h.server().nodes;
  assert.equal(nodes.length, 3, titles(h.server()));
  assert.equal(new Set(nodes.map((n) => n.id)).size, 3, "không id nào trùng: " + titles(h.server()));
  assert.equal(nodes.find((n) => n.id === 1).title, "X");
  assert.equal(nodes.find((n) => n.id === aId).title, "A");
});

test("R4-1: tạo rồi xoá thẻ lúc PUT đang bay, PUT 409 có trùng id: bộ đếm không lùi dưới id đang bay", async () => {
  const h = await realRebaseHarness(boardOf([]));
  h.remoteSave((b) => ({ ...b, nodes: [{ id: 1, title: "X", x: 500, y: 0 }], nextNodeId: 2 }));
  const release = h.holdNextReply();
  h.q.saveNow(boardOf([{ id: 1, title: "A", x: 0, y: 0 }], { nextNodeId: 2 }));
  h.q.saveNow(boardOf([], { nextNodeId: 2 }));
  await settle(20);
  // PUT#2 (bản ghép: A mang id mới) đã được server ghi, phản hồi đang bị giữ.
  const inFlight = h.puts[1].next;
  const aId = inFlight.nodes.find((n) => n.title === "A").id;
  assert.ok(h.display().nextNodeId > aId, `màn hình nextNodeId=${h.display().nextNodeId} nhưng id ${aId} đang bay cho A`);
  release();
  await settle(30);
  assert.deepEqual(h.server().nodes.map((n) => n.title), ["X"], "cú xoá A phải được lưu");
  assert.ok(h.server().nextNodeId > aId);
});

// R4-2: PUT lỗi (không phải 409) cũng phải gác bản nháp như R3-5.
test("R4-2: PUT lỗi mạng rồi board:update về SAU đó: thẻ chưa lưu còn trên màn hình và được lưu lại", async () => {
  const h = await realRebaseHarness(boardOf([{ id: 1, title: "S", x: 0, y: 0 }], { nextNodeId: 2 }));
  h.failNext();
  h.q.saveNow(boardOf([{ id: 1, title: "S", x: 0, y: 0 }, { id: 2, title: "MINE", x: 0, y: 90 }], { nextNodeId: 3 }));
  await settle(20);
  assert.equal(h.puts.length, 1);
  // Người kia nhích thẻ S; gói board:update về khi không còn PUT nào bay.
  const shown = h.deliver(h.remoteSave((b) => ({ ...b, nodes: [{ id: 1, title: "S", x: 50, y: 0 }] })));
  assert.ok(shown, "phải có bản chờ để hiện, không được thay màn hình bằng bản server");
  assert.deepEqual(shown.nodes.map((n) => n.title), ["S", "MINE"]);
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.ok(nodes.some((n) => n.title === "MINE"), "thẻ chưa lưu phải được gửi lại: " + JSON.stringify(nodes));
  assert.equal(nodes.find((n) => n.id === 1).x, 50, "cú nhích của người kia còn");
});

test("R4-2: PUT lỗi mạng khi gói socket đã về lúc PUT bay, rồi thêm một board:update nữa: thẻ vẫn còn", async () => {
  const h = await realRebaseHarness(boardOf([{ id: 1, title: "S", x: 0, y: 0 }], { nextNodeId: 2 }));
  const release = h.holdNext();
  h.failNext();
  h.q.saveNow(boardOf([{ id: 1, title: "S", x: 0, y: 0 }, { id: 2, title: "MINE", x: 0, y: 90 }], { nextNodeId: 3 }));
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [{ id: 1, title: "S", x: 50, y: 0 }] })));
  release();
  await settle(20);
  assert.deepEqual(h.display().nodes.map((n) => n.title), ["S", "MINE"]);
  const shown = h.deliver(h.remoteSave((b) => ({ ...b, nodes: [{ id: 1, title: "S", x: 60, y: 0 }] })));
  assert.ok(shown && shown.nodes.some((n) => n.title === "MINE"), "gói thứ hai không được xoá thẻ chưa lưu");
  h.fireTimers();
  await settle(30);
  assert.ok(h.server().nodes.some((n) => n.title === "MINE"));
  assert.equal(h.server().nodes.find((n) => n.id === 1).x, 60);
});

// ── Review vòng 5 ───────────────────────────────────────────────────────────
// R5-2 (Codex): khôi phục snapshot khi một PUT cũ còn bay. Phản hồi của PUT đó
// về muộn không được đụng nền/mốc, không gác bản nháp, không sinh PUT mới.
// Transport do test điều khiển: mỗi PUT nằm chờ tới khi test resolve/reject.
async function restoreHarness(initial, stamp0) {
  const { rebaseBoardDetailed } = await import("./rebase.js");
  const c = { board: initial, base: initial, stamp: stamp0, puts: [], states: [] };
  c.q = createSaveQueue({
    save: (next, stamp) => new Promise((resolve, reject) => c.puts.push({ next, stamp, resolve, reject })),
    rebaseDetailed: rebaseBoardDetailed,
    adopt: (m) => { c.board = m; },
    getBase: () => c.base, setBase: (b) => { c.base = b; },
    getStamp: () => c.stamp, setStamp: (s) => { c.stamp = s; },
    onState: (s) => c.states.push(s.error)
  });
  c.commit = (next) => { c.board = next; c.q.saveNow(next); };
  // Đúng thứ tự của useBoardStore.restoreSnapshot.
  c.restore = (snap) => { c.q.discardQueued(); c.board = snap; c.base = snap; c.stamp = snap.updatedAt; };
  return c;
}
const titlesOf = (b) => b.nodes.map((n) => `${n.id}:${n.title}`).join(" ");
const r5Start = () => boardOf([{ id: 8, title: "S", x: 0, y: 0 }], { nextNodeId: 9 });
const r5Mine = () => boardOf([{ id: 8, title: "S", x: 0, y: 0 }, { id: 9, title: "Mine", x: 0, y: 90 }], { nextNodeId: 10 });
const r5Snap = () => ({ ...r5Start(), updatedAt: iso(5) });
const r5Outcomes = {
  "thành công": (put) => put.resolve({ updatedAt: iso(1) }),
  "409": (put, snap) => { const e = new Error("conflict"); e.code = "CONFLICT"; e.board = snap; put.reject(e); },
  "lỗi mạng": (put) => put.reject(new Error("network"))
};

for (const [name, finish] of Object.entries(r5Outcomes)) {
  test(`R5-2: restore khi PUT cũ còn bay, PUT cũ về muộn (${name}): không ghi lại nội dung trước restore`, async () => {
    const c = await restoreHarness(r5Start(), iso(0));
    c.commit(r5Mine());
    const snap = r5Snap();
    c.restore(snap);
    const states = c.states.length;
    finish(c.puts[0], snap);
    await settle();
    assert.equal(c.puts.length, 1, "không PUT nào được theo sau: " + c.puts.slice(1).map((p) => titlesOf(p.next)).join(" | "));
    assert.equal(titlesOf(c.board), "8:S", "màn hình giữ đúng snapshot");
    assert.equal(c.base, snap, "nền vẫn là snapshot");
    assert.equal(c.stamp, snap.updatedAt, "mốc vẫn là mốc của snapshot");
    assert.equal(c.states.length, states, "phản hồi cũ không đổi trạng thái lỗi lưu");
    // Gói board:update kế tiếp không được lôi bản nháp cũ ra gửi lại.
    const later = { ...snap, nodes: [{ id: 8, title: "S", x: 40, y: 0 }], updatedAt: iso(6) };
    assert.equal(c.q.rebaseQueued(later), null, "không còn bản nháp nào bị gác");
  });

  test(`R5-2: sửa tiếp ngay sau restore, PUT cũ về muộn (${name}): chỉ chỉnh sửa mới được lưu`, async () => {
    const c = await restoreHarness(r5Start(), iso(0));
    c.commit(r5Mine());
    const snap = r5Snap();
    c.restore(snap);
    // Người dùng nhích thẻ S ngay sau restore, khi PUT cũ chưa về.
    c.commit({ ...snap, nodes: [{ id: 8, title: "S", x: 70, y: 0 }] });
    assert.equal(c.puts.length, 2, "chỉnh sửa mới không phải đợi PUT cũ");
    assert.equal(c.puts[1].stamp, snap.updatedAt, "gửi kèm mốc của snapshot");
    finish(c.puts[0], snap);
    await settle();
    c.puts[1].resolve({ updatedAt: iso(7) });
    await settle();
    assert.deepEqual(c.puts.map((p) => titlesOf(p.next)), ["8:S 9:Mine", "8:S"], "không có PUT nào mang thẻ trước restore");
    assert.equal(c.puts[1].next.nodes[0].x, 70);
    assert.equal(c.stamp, iso(7));
    assert.equal(titlesOf(c.base), "8:S");
    assert.equal(c.base.nodes[0].x, 70);
    assert.equal(c.states[c.states.length - 1], null);
  });
}

// R5-1 (Codex vòng 5): PUT mất phản hồi. Mỗi PUT mang một mã lưu; server nhớ
// các mã gần nhất và trả kèm board. Cú mất phản hồi mà mã của nó có trong board
// kế tiếp nhận được thì nó ĐÃ được ghi: không gửi lại phần đó.
const r5s = () => boardOf([{ id: 1, title: "S", x: 0, y: 0 }], { nextNodeId: 2 });
const r5mine = (x = 0) => boardOf([{ id: 1, title: "S", x: 0, y: 0 }, { id: 2, title: "MINE", x, y: 90 }], { nextNodeId: 3 });
const countTitle = (b, title) => b.nodes.filter((n) => n.title === title).length;

test("R5-1: mỗi PUT mang một mã lưu riêng, kể cả vòng ghép lại sau 409", async () => {
  const h = await realRebaseHarness(r5s());
  h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 5, title: "P", x: 0, y: 0 }], nextNodeId: 6 }));
  h.q.saveNow(r5mine());
  await settle(20);
  assert.equal(h.puts.length, 2);
  assert.ok(h.puts.every((p) => typeof p.saveId === "string" && p.saveId.length >= 8));
  assert.notEqual(h.puts[0].saveId, h.puts[1].saveId);
});

test("R5-1: PUT đã ghi nhưng mất phản hồi, rồi board:update của peer: không nhân đôi thẻ, hết báo lỗi", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  assert.equal(h.states[h.states.length - 1], true, "lúc này chưa biết server đã ghi hay chưa");
  assert.equal(countTitle(h.server(), "MINE"), 1);
  const shown = h.deliver(h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 3, title: "PEER", x: 0, y: 200 }], nextNodeId: 4 })));
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(countTitle(h.server(), "MINE"), 1, "thẻ của mình chỉ được có một: " + JSON.stringify(nodes));
  assert.equal(countTitle(h.server(), "PEER"), 1);
  assert.equal(countTitle(shown || h.display(), "MINE"), 1);
  assert.equal(h.puts.length, 1, "không có gì để gửi lại");
  assert.equal(h.states[h.states.length - 1], null, "biết đã lưu thì tắt banner lỗi");
});

test("R5-1: PUT chưa tới server, peer tạo thẻ giống hệt cùng id: vẫn còn HAI thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  // Đối chứng: peer cố ý tạo một thẻ y hệt (cùng id 2, cùng tên, cùng toạ độ).
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 2, title: "MINE", x: 0, y: 90 }], nextNodeId: 3 })));
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(countTitle(h.server(), "MINE"), 2, "hai lần tạo độc lập là hai thẻ: " + JSON.stringify(nodes));
  assert.equal(new Set(nodes.map((n) => n.id)).size, nodes.length, "không trùng id");
});

test("R5-1: mất phản hồi rồi người dùng sửa tiếp trước khi có board:update: 409 mang mã của mình, không nhân đôi", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.q.saveNow(r5mine(50));
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(nodes));
  assert.equal(nodes.find((n) => n.title === "MINE").x, 50, "cú sửa tiếp vẫn được lưu");
  assert.equal(h.states[h.states.length - 1], null);
});

test("R5-1: gói socket về lúc PUT bay đã gồm cú này, rồi PUT báo lỗi mạng: coi như đã lưu", async () => {
  const h = await realRebaseHarness(r5s());
  const release = h.holdNextReply();
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(10);
  // Server đã ghi; peer lưu tiếp và gói của họ về trong lúc phản hồi của mình còn treo.
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 3, title: "PEER", x: 0, y: 200 }], nextNodeId: 4 })));
  release();
  await settle(30);
  h.fireTimers();
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(h.server().nodes));
  assert.equal(countTitle(h.server(), "PEER"), 1);
  assert.equal(countTitle(h.display(), "MINE"), 1);
  assert.equal(h.puts.length, 1);
  assert.equal(h.states[h.states.length - 1], null);
});

for (const status of [400, 403, 413]) {
  test(`R5-1: PUT bị từ chối ${status}: giữ bản nháp trên màn hình, không tự gửi lại ở board:update`, async () => {
    const h = await realRebaseHarness(r5s());
    h.failStatusNext(status);
    h.q.saveNow(r5mine());
    await settle(20);
    const shown = h.deliver(h.remoteSave((b) => ({ ...b, nodes: [{ id: 1, title: "S", x: 40, y: 0 }] })));
    assert.ok(shown && countTitle(shown, "MINE") === 1, "bản nháp vẫn còn trên màn hình");
    h.fireTimers();
    await settle(20);
    assert.equal(h.puts.length, 1, "không tự gửi lại");
    assert.equal(h.states[h.states.length - 1], true, "vẫn báo lỗi");
    // Người dùng thao tác tiếp: lần này gửi, và ghép đúng lên bản mới.
    h.q.saveNow({ ...shown, nodes: shown.nodes.map((n) => (n.title === "MINE" ? { ...n, x: 9 } : n)) });
    await settle(30);
    assert.equal(h.puts.length, 2);
    assert.equal(h.server().nodes.find((n) => n.title === "S").x, 40);
    assert.equal(h.server().nodes.find((n) => n.title === "MINE").x, 9);
  });
}

test("R5-1: 429 (chắc chắn chưa ghi) vẫn tự gửi lại ở board:update như lỗi mạng", async () => {
  const h = await realRebaseHarness(r5s());
  h.failStatusNext(429);
  h.q.saveNow(r5mine());
  await settle(20);
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [{ id: 1, title: "S", x: 40, y: 0 }] })));
  h.fireTimers();
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 1);
  assert.equal(h.server().nodes.find((n) => n.title === "S").x, 40);
});

test("R5-1: hai cú lỗi liên tiếp, chỉ cú TRƯỚC đã được ghi: cú sau không bị coi là đã lưu", async () => {
  const h = await realRebaseHarness(r5s());
  const releaseReply = h.holdNextReply();
  h.loseAckNext();
  h.q.saveNow(r5mine());                       // PUT#1: server ghi, phản hồi sẽ mất
  await settle(10);
  const v2 = r5mine();
  v2.nodes[1] = { ...v2.nodes[1], title: "MINE v2" };
  h.q.saveNow(v2);                             // xếp hàng sau PUT#1
  h.failNext();                                // PUT#2: không tới server
  const releasePut2 = h.holdNext();
  releaseReply();
  await settle(10);
  // Peer lưu sau PUT#1; gói của họ (có mã PUT#1, không có mã PUT#2) về lúc PUT#2 còn bay.
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 3, title: "PEER", x: 0, y: 200 }], nextNodeId: 4 })));
  releasePut2();
  await settle(20);
  assert.equal(h.states[h.states.length - 1], true, "PUT#2 chưa được ghi: vẫn báo lỗi");
  assert.equal(h.display().nodes.find((n) => n.id === 2).title, "MINE v2", "màn hình giữ cú sửa chưa lưu");
  // board:update kế tiếp → gửi lại phần còn thiếu (chỉ cú sửa tên).
  h.deliver(h.server());
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(nodes.filter((n) => n.title.startsWith("MINE")).length, 1, JSON.stringify(nodes));
  assert.equal(nodes.find((n) => n.id === 2).title, "MINE v2");
  assert.equal(countTitle(h.server(), "PEER"), 1);
});

// R5-7(a): server chỉ nhớ 20 mã lưu gần nhất. Cú mất phản hồi mà phòng lưu
// thêm hơn 20 lần trước khi máy này nhận được board kế tiếp (socket rớt,
// không tải lại board khi nối lại) thì mã của nó đã trôi khỏi danh sách.
const peerSaves = (h, n) => {
  let last = null;
  for (let i = 0; i < n; i += 1) last = h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((x) => (x.id === 1 ? { ...x, x: i + 1 } : x)) }));
  return last;
};

// R4-5 (c): bản nháp gác sau lỗi mạng tự gửi lại theo nhịp STALLED_RETRY_MS,
// không phải đợi board:update hay thao tác mới.
test("R4-5 (c): lỗi mạng, phòng yên lặng, người dùng không làm gì: bản nháp tự gửi lại và lưu được", async () => {
  const h = await realRebaseHarness(r5s());
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  assert.equal(h.puts.length, 1);
  assert.equal(h.states[h.states.length - 1], true);
  assert.deepEqual(h.delays, [STALLED_RETRY_MS[0]], "đã hẹn gửi lại");
  h.fireTimers();
  await settle(20);
  assert.equal(h.puts.length, 2, "tự gửi lại");
  assert.equal(countTitle(h.server(), "MINE"), 1);
  assert.equal(h.states[h.states.length - 1], null, "lưu được thì tắt banner");
});

test("R4-5 (c): lỗi liên tiếp thì giãn nhịp, giữ nhịp cuối; lưu được thì về nhịp đầu", async () => {
  const h = await realRebaseHarness(r5s());
  const rounds = STALLED_RETRY_MS.length + 1;
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  for (let i = 1; i < rounds; i += 1) {
    h.failNext();
    h.fireTimers();
    await settle(20);
  }
  assert.deepEqual(h.delays, [...STALLED_RETRY_MS, STALLED_RETRY_MS[STALLED_RETRY_MS.length - 1]]);
  h.fireTimers();
  await settle(20);
  assert.equal(countTitle(h.server(), "MINE"), 1);
  h.failNext();
  h.q.saveNow(r5mine(70));
  await settle(20);
  assert.equal(h.delays[h.delays.length - 1], STALLED_RETRY_MS[0]);
});

test("R4-5 (c): lỗi mất phản hồi (server đã ghi) rồi tự gửi lại: không nhân đôi thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.fireTimers();
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(h.server().nodes));
  assert.equal(h.states[h.states.length - 1], null);
});

for (const status of [400, 403]) {
  test(`R4-5 (c): PUT bị từ chối ${status} thì không hẹn gửi lại`, async () => {
    const h = await realRebaseHarness(r5s());
    h.failStatusNext(status);
    h.q.saveNow(r5mine());
    await settle(20);
    assert.deepEqual(h.delays, []);
  });
}

test("R4-5 (c): rời board thì huỷ hẹn gửi lại; quay lại thì hẹn lại", async () => {
  const h = await realRebaseHarness(r5s());
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.q.setAutoRetry(false);
  h.fireTimers();
  await settle(20);
  assert.equal(h.puts.length, 1, "không gửi lại sau khi rời board");
  h.q.setAutoRetry(true);
  h.fireTimers();
  await settle(20);
  assert.equal(h.puts.length, 2);
  assert.equal(countTitle(h.server(), "MINE"), 1);
});

test("R4-5 (c): board:update về trước giờ hẹn thì không gửi lại hai lần", async () => {
  const h = await realRebaseHarness(r5s());
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 1 ? { ...n, x: 40 } : n)) })));
  h.fireTimers();
  await settle(30);
  assert.equal(h.puts.length, 2, "chỉ một lần gửi lại");
  assert.equal(countTitle(h.server(), "MINE"), 1);
  assert.equal(h.server().nodes.find((n) => n.id === 1).x, 40);
});

test("R5-7(a): PUT đã ghi, mất phản hồi, phòng lưu thêm 21 lần rồi mới có gói: không nhân đôi thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  const last = peerSaves(h, 21);
  assert.ok(!last.recentSaveIds.includes(h.puts[0].saveId), "mã của cú đã ghi trôi khỏi danh sách");
  h.deliver(last);
  h.fireTimers();
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(h.server().nodes));
  assert.equal(countTitle(h.display(), "MINE"), 1);
  assert.equal(h.server().nodes.find((n) => n.id === 1).x, 21, "giữ thay đổi của peer");
  assert.equal(h.states[h.states.length - 1], null);
});

test("R5-7(a): như trên nhưng người dùng sửa tiếp thẻ vừa tạo: 409 rồi lưu đúng một thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  peerSaves(h, 21);
  h.q.saveNow(r5mine(50));
  await settle(30);
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(nodes));
  assert.equal(nodes.find((n) => n.title === "MINE").x, 50, "cú sửa tiếp vẫn được lưu");
  assert.equal(nodes.find((n) => n.id === 1).x, 21);
});

test("R5-7(a): ra ngoài danh sách mã, người dùng đã xoá thẻ vừa tạo: thẻ bị xoá trên server, không sống lại", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  peerSaves(h, 21);
  h.q.saveNow(r5s());
  await settle(30);
  h.fireTimers();
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 0, JSON.stringify(h.server().nodes));
  assert.equal(h.server().nodes.find((n) => n.id === 1).x, 21);
});

// Danh sách mã đầy nhưng vẫn phủ mốc của cú lỗi (recentSaveFrom): biết chắc
// cú đó chưa được ghi, nên thẻ peer y hệt vẫn là thẻ khác — như R5-1.
test("R5-7(a): PUT chưa tới server, danh sách đã đầy nhưng còn phủ mốc của nó, peer tạo thẻ Y HỆT cùng id: vẫn HAI thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  peerSaves(h, 21);
  h.deliver(h.server());
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 2, title: "MINE", x: 0, y: 90 }], nextNodeId: 3 })));
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(countTitle(h.server(), "MINE"), 2, JSON.stringify(nodes));
  assert.equal(new Set(nodes.map((n) => n.id)).size, nodes.length, "không trùng id");
});

// Giới hạn đã chấp nhận: cú lỗi đã trôi ra NGOÀI danh sách thì không phân biệt
// được "đã ghi" với "chưa ghi", nên thẻ peer y hệt (cùng id, cùng nội dung)
// được coi là của mình.
test("R5-7(a) giới hạn: PUT chưa tới server, phòng lưu hơn 20 lần trong đó peer tạo thẻ Y HỆT cùng id: còn một thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 2, title: "MINE", x: 0, y: 90 }], nextNodeId: 3 }));
  h.deliver(peerSaves(h, 21));
  h.fireTimers();
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(h.server().nodes));
});

test("R5-7(a): server cũ không có recentSaveFrom, danh sách đầy: coi như ngoài danh sách (không nhân đôi)", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  const { recentSaveFrom: _drop, ...last } = peerSaves(h, 21);
  h.deliver(last);
  h.fireTimers();
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(h.server().nodes));
});

test("R5-7(a): mất mạng lâu, tự gửi lại nhiều lần rồi có mạng: lưu đúng một thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  for (let i = 0; i < 25; i += 1) {
    h.failNext();
    h.fireTimers();
    await settle(10);
  }
  h.fireTimers();
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 1);
  assert.equal(h.states[h.states.length - 1], null);
});

// R15-1 (Codex, review #15): PUT đầu đã ghi nhưng mất phản hồi, rồi hơn 20
// lần tự gửi lại đều lỗi TRƯỚC khi tới server. Server vẫn nhớ mã của PUT đầu;
// client không được quên nó chỉ vì đã thử lại nhiều lần.
test("R15-1: PUT đã ghi, mất phản hồi, 20+ lần gửi lại đều lỗi trước khi ghi, rồi có mạng: chỉ một thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  const first = h.puts[0].saveId;
  for (let i = 0; i < 22; i += 1) {
    h.failNext();
    h.fireTimers();
    await settle(10);
  }
  assert.ok(h.server().recentSaveIds.includes(first), "server còn mã của PUT đầu");
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(nodes));
  assert.equal(countTitle(h.puts[h.puts.length - 1].next, "MINE"), 1, "PUT cuối chỉ mang một thẻ");
  assert.equal(countTitle(h.display(), "MINE"), 1);
  assert.equal(h.states[h.states.length - 1], null);
});

// R15-3 (Codex, review #15): lần tự gửi lại đi qua `prepare` (IdeaMap: xếp lại
// cây khoá theo kích thước thẻ vừa đo), nên bản THỰC GỬI có thể khác lần trước
// dù bản nháp đầu vào là một. Gộp hai lần đó vào một mục là coi mã của lần đầu
// (đã ghi) xác nhận luôn nội dung của lần sau (chưa ghi).
test("R15-3: gửi lại sau mất phản hồi mà prepare cho toạ độ khác, lần đó lỗi trước khi ghi: giữ toạ độ mới", async () => {
  let childY = 110;
  const prepare = (b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 2 ? { ...n, y: childY } : n)) });
  const h = await realRebaseHarness(r5s(), { prepare });
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  assert.equal(h.server().nodes.find((n) => n.id === 2).y, 110, "PUT đầu đã ghi y=110");
  childY = 190;
  h.failNext();
  h.fireTimers();
  await settle(20);
  assert.equal(h.puts[h.puts.length - 1].next.nodes.find((n) => n.id === 2).y, 190, "lần gửi lại mang y=190");
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 3, title: "PEER", x: 99, y: 0 }], nextNodeId: 4 })));
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(nodes.find((n) => n.id === 2).y, 190, JSON.stringify(nodes));
  assert.equal(nodes.find((n) => n.id === 3).x, 99);
  assert.equal(countTitle(h.server(), "MINE"), 1);
  assert.equal(h.display().nodes.find((n) => n.id === 2).y, 190, "màn hình cũng y=190");
});

// R15-3 với layout thật (Codex dựng ca này bằng `arrangeLockedTrees`, như
// useBoardStore gọi trong prepare): cây khoá hướng xuống, thẻ con nằm dưới gốc
// một khoảng depth; gốc cao lên thì con dời xuống.
test("R15-3 (arrangeLockedTrees thật): gốc cao lên giữa hai lần gửi, lần sau lỗi trước khi ghi: giữ y mới", async () => {
  const { arrangeLockedTrees } = await import("./locked-tree.js");
  let height = 40;
  const prepare = (b) => arrangeLockedTrees(b, () => ({ w: 100, h: height }));
  const h = await realRebaseHarness(boardOf([], { nextNodeId: 1 }), { prepare });
  const tree = boardOf([
    { id: 1, title: "ROOT", x: 0, y: 0, treeLayoutLock: { directions: ["down"], depth: 70, breadth: 28, leaf: 20 } },
    { id: 2, title: "MINE", x: 0, y: 0 }
  ], { nextNodeId: 3, edges: [{ id: 1, from: 1, to: 2 }], nextEdgeId: 2 });
  h.loseAckNext();
  h.q.saveNow(tree);
  await settle(20);
  assert.equal(h.server().nodes.find((n) => n.id === 2).y, 110, "PUT đầu đã ghi y=110");
  height = 120;
  h.failNext();
  h.fireTimers();
  await settle(20);
  assert.equal(h.puts[h.puts.length - 1].next.nodes.find((n) => n.id === 2).y, 190, "lần gửi lại mang y=190");
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 3, title: "PEER", x: 99, y: 400 }], nextNodeId: 4 })));
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(nodes.find((n) => n.id === 2).y, 190, JSON.stringify(nodes));
  assert.equal(nodes.find((n) => n.id === 3).x, 99);
  assert.equal(countTitle(h.server(), "MINE"), 1);
  assert.equal(h.display().nodes.find((n) => n.id === 2).y, 190, "màn hình cũng y=190");
});

// R15-4 (Codex, review #15): prepare trả object MỚI mà nội dung y hệt, nên lần
// gửi lại được gộp vào mục của PUT đầu. Gói peer xác nhận PUT đầu thì bản nháp
// gác (chính lần gửi lại đó) đã có trên server: không được gửi thêm PUT nữa.
test("R15-4: gửi lại cùng nội dung qua prepare trả object mới, peer xác nhận PUT đầu: không gửi thừa", async () => {
  const h = await realRebaseHarness(r5s(), { prepare: (b) => structuredClone(b) });
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.failNext();
  h.fireTimers();
  await settle(20);
  assert.equal(h.puts.length, 2, "PUT đầu + một lần gửi lại");
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 2 ? { ...n, x: 99 } : n)) })));
  h.fireTimers();
  await settle(30);
  assert.equal(h.puts.length, 2, JSON.stringify(h.puts.map((p) => p.next.nodes)));
  assert.equal(countTitle(h.server(), "MINE"), 1);
  assert.equal(h.server().nodes.find((n) => n.id === 2).x, 99);
  assert.equal(countTitle(h.display(), "MINE"), 1);
  assert.equal(h.display().nodes.find((n) => n.id === 2).x, 99);
});

// R15-2 (Codex, review #15): so nội dung không được phụ thuộc thứ tự thuộc tính.
test("R15-2: ngoài danh sách mã, peer lưu lại thẻ của mình với thứ tự thuộc tính khác: vẫn một thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 2 ? { title: n.title, y: n.y, id: n.id, x: n.x } : n)) }));
  h.deliver(peerSaves(h, 21));
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(nodes));
  assert.equal(nodes.find((n) => n.id === 1).x, 21);
});

test("R15-2: thứ tự PHẦN TỬ mảng khác thì vẫn là nội dung khác (giữ hai thẻ)", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(boardOf([{ id: 1, title: "S", x: 0, y: 0 }, { id: 2, title: "MINE", x: 0, y: 90, tags: [1, 2] }], { nextNodeId: 3 }));
  await settle(20);
  h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 2 ? { ...n, tags: [2, 1] } : n)) }));
  h.deliver(peerSaves(h, 21));
  h.fireTimers();
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 2, JSON.stringify(h.server().nodes));
});

test("R5-7(a): PUT chưa tới server, danh sách mã đã đầy, peer có thẻ KHÁC cùng id: vẫn hai thẻ", async () => {
  const h = await realRebaseHarness(r5s());
  peerSaves(h, 21);
  h.deliver(h.server());
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.deliver(h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 2, title: "PEER", x: 0, y: 90 }], nextNodeId: 3 })));
  h.fireTimers();
  await settle(30);
  const nodes = h.server().nodes;
  assert.equal(countTitle(h.server(), "MINE"), 1, JSON.stringify(nodes));
  assert.equal(countTitle(h.server(), "PEER"), 1);
  assert.equal(new Set(nodes.map((n) => n.id)).size, nodes.length, "không trùng id");
});

// R5-4 (Claude, kiểm tay vòng 5): board:update làm bản chờ đổi id (trùng id với
// thẻ người kia vừa tạo) thì người gọi phải biết bản đồ đổi id, để dời thẻ
// đang sửa và vùng chọn — như nhánh 409 (adopt). Trước đây chỉ nhánh 409 báo.
test("R5-4: rebaseQueued báo bản đồ đổi id khi bản chờ bị cấp lại id", async () => {
  const h = await realRebaseHarness(r5s());
  h.failStatusNext(400);
  h.q.saveNow(r5mine());                       // thẻ 2 của mình nằm chờ (bị từ chối)
  await settle(20);
  const peer = h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 2, title: "PEER", x: 0, y: 300 }], nextNodeId: 3 }));
  const plans = [];
  h.q.rebaseQueued(peer, (plan) => plans.push(plan));
  assert.equal(plans.length, 1);
  assert.equal(plans[0].nodes.get(2), 3, "thẻ 2 của mình thành thẻ 3");
  // Không có gì đổi id thì vẫn báo plan (rỗng) — người gọi tự xét hasRemap.
  const plans2 = [];
  h.q.rebaseQueued({ ...peer, updatedAt: iso(99) }, (plan) => plans2.push(plan));
  assert.ok(plans2.length <= 1 && !(plans2[0]?.nodes?.size));
});

// R6-1 (Codex vòng 6): PUT đã ghi nhưng mất phản hồi, rồi PEER khôi phục một
// snapshot không có thẻ đó. Gói board:update của restore mang mã lưu đọc lại
// sau khi ghi (server, routes/board-snapshots.js): mã của cú mình có trong đó,
// nên không được gửi lại nội dung trước restore.
const r6Snapshot = (b) => ({ ...b, nodes: [{ id: 1, title: "S", x: 0, y: 0 }], nextNodeId: Math.max(b.nextNodeId, 3) });

test("R6-1: mất phản hồi sau khi ghi, peer restore snapshot: không có PUT thừa, giữ đúng snapshot", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  const restored = h.deliver(h.remoteSave(r6Snapshot));
  h.fireTimers();
  await settle(30);
  assert.equal(h.puts.length, 1, "không gửi lại: " + h.puts.map((p) => p.next.nodes.map((n) => n.title).join(",")).join(" | "));
  assert.equal(countTitle(h.server(), "MINE"), 0, "server giữ đúng snapshot");
  assert.equal(countTitle(restored || h.display(), "MINE"), 0, "màn hình theo snapshot");
  assert.equal(h.states[h.states.length - 1], null);
});

test("R6-1 đối chứng: PUT thực sự chưa ghi, peer restore: bản nháp vẫn được gửi lại", async () => {
  const h = await realRebaseHarness(r5s());
  h.failNext();
  h.q.saveNow(r5mine());
  await settle(20);
  h.deliver(h.remoteSave(r6Snapshot));
  h.fireTimers();
  await settle(30);
  assert.equal(h.puts.length, 2);
  assert.equal(countTitle(h.server(), "MINE"), 1, "thao tác chưa từng tới server không bị mất");
});

test("R6-1 đối chứng: mất phản hồi, peer restore, rồi người dùng sửa tiếp: chỉ chỉnh sửa mới được lưu", async () => {
  const h = await realRebaseHarness(r5s());
  h.loseAckNext();
  h.q.saveNow(r5mine());
  await settle(20);
  const restored = h.deliver(h.remoteSave(r6Snapshot)) || h.display();
  h.fireTimers();
  await settle(20);
  h.q.saveNow({ ...restored, nodes: restored.nodes.map((n) => ({ ...n, x: 33 })) });
  await settle(30);
  assert.equal(countTitle(h.server(), "MINE"), 0);
  assert.equal(h.server().nodes.find((n) => n.title === "S").x, 33);
});

// ── R12-1 (review #12): Undo gửi lên gặp 409 phải xét lại điều kiện trên bản server mới nhất ──
test("R12-1: tạo thẻ, người kia sửa thẻ đó, Undo chưa kịp nhận gói — lần PUT thứ hai giữ thẻ với bản sửa của người kia", async () => {
  const empty = boardOf([]);
  const h = await realRebaseHarness(empty);
  const mine = boardOf([{ id: 1, title: "Mine", x: 0, y: 0 }], { nextNodeId: 2 });
  h.q.saveNow(mine);
  await settle(10);
  assert.equal(h.server().nodes.length, 1);
  h.remoteSave((b) => ({ ...b, nodes: [{ ...b.nodes[0], title: "Peer sửa" }] }));
  // Undo trên màn hình (chưa có bản sửa của người kia): bỏ thẻ 1.
  const undone = boardOf([], { nextNodeId: 2 });
  h.q.saveNow(undone, { guard: { from: mine, to: undone } });
  await settle(20);
  assert.equal(h.puts.length, 3, "PUT Undo bị 409 rồi gửi lại một lần");
  assert.deepEqual(h.puts[2].next.nodes.map((n) => n.title), ["Peer sửa"], "lần PUT thứ hai không được xoá thẻ người kia vừa sửa");
  assert.deepEqual(h.server().nodes.map((n) => n.title), ["Peer sửa"]);
  assert.deepEqual(h.display().nodes.map((n) => n.title), ["Peer sửa"]);
});

test("R12-1: Undo trả một trường về cũ, người kia đã đổi chính trường đó — giữ bản người kia, trường khác vẫn lùi", async () => {
  const start = boardOf([{ id: 1, title: "A", x: 0, y: 0 }], { nextNodeId: 2 });
  const h = await realRebaseHarness(start);
  const moved = boardOf([{ id: 1, title: "Mình", x: 40, y: 0 }], { nextNodeId: 2 });
  h.q.saveNow(moved);
  await settle(10);
  h.remoteSave((b) => ({ ...b, nodes: [{ ...b.nodes[0], title: "Peer" }] }));
  const undone = boardOf([{ id: 1, title: "A", x: 0, y: 0 }], { nextNodeId: 2 });
  h.q.saveNow(undone, { guard: { from: moved, to: undone } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.title, n.x]), [["Peer", 0]]);
});

test("R12-1: điều kiện vẫn đúng trên server (người kia sửa thẻ KHÁC) — Undo vẫn xoá thẻ của mình", async () => {
  const start = boardOf([{ id: 1, title: "Peer card", x: 0, y: 0 }], { nextNodeId: 2 });
  const h = await realRebaseHarness(start);
  const mine = boardOf([{ id: 1, title: "Peer card", x: 0, y: 0 }, { id: 2, title: "Mine", x: 0, y: 0 }], { nextNodeId: 3 });
  h.q.saveNow(mine);
  await settle(10);
  h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 1 ? { ...n, title: "Peer sửa" } : n)) }));
  h.q.saveNow(start, { guard: { from: mine, to: start } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => n.title), ["Peer sửa"]);
});

test("R12-1: gói board:update của người kia về khi PUT Undo đang bay — nhánh gói giữ lại cũng xét lại", async () => {
  const empty = boardOf([]);
  const h = await realRebaseHarness(empty);
  const mine = boardOf([{ id: 1, title: "Mine", x: 0, y: 0 }], { nextNodeId: 2 });
  h.q.saveNow(mine);
  await settle(10);
  const undone = boardOf([], { nextNodeId: 2 });
  // Undo đang bay (giữ lại trước khi server ghi); người kia sửa thẻ chen vào.
  const release = h.holdNext();
  h.q.saveNow(undone, { guard: { from: mine, to: undone } });
  await settle(5);
  const peer = h.remoteSave((b) => ({ ...b, nodes: [{ ...b.nodes[0], title: "Peer sửa" }] }));
  h.deliver(peer);
  release();
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => n.title), ["Peer sửa"]);
  assert.deepEqual(h.display().nodes.map((n) => n.title), ["Peer sửa"]);
});

test("R12-1: hai người cùng Undo việc xoá cùng một thẻ — chỉ còn một thẻ, giữ id cũ", async () => {
  const card = { id: 1, title: "A", x: 0, y: 0 };
  const start = boardOf([card], { nextNodeId: 2 });
  const h = await realRebaseHarness(start);
  const gone = boardOf([], { nextNodeId: 2 });
  h.q.saveNow(gone);
  await settle(10);
  // Người kia cũng đã xoá rồi Undo: thẻ 1 có lại trên server.
  h.remoteSave((b) => ({ ...b, nodes: [card] }));
  h.q.saveNow(start, { guard: { from: gone, to: start } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title]), [[1, "A"]]);
  assert.deepEqual(h.display().nodes.map((n) => n.id), [1]);
});

test("R12-1: Undo dựng lại thẻ đã xoá sau khi người kia lưu việc khác — thẻ giữ id cũ", async () => {
  const card = { id: 1, title: "A", x: 0, y: 0 };
  const h = await realRebaseHarness(boardOf([card], { nextNodeId: 2 }));
  const gone = boardOf([], { nextNodeId: 2 });
  h.q.saveNow(gone);
  await settle(10);
  h.remoteSave((b) => ({ ...b, nodes: [{ id: 2, title: "Peer", x: 0, y: 0 }], nextNodeId: 3 }));
  const back = boardOf([card], { nextNodeId: 2 });
  h.q.saveNow(back, { guard: { from: gone, to: back } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title]).sort(), [[1, "A"], [2, "Peer"]]);
});

// ── Review #12 vòng 2 (Codex, 8bd4715): ba ca sau 409 qua hàng đợi thật ──────
test("R12-1 v2: peer đổi tên thẻ 1 và nối dây 1→2 — Undo tạo thẻ 1 gặp 409 giữ cả thẻ lẫn dây", async () => {
  const c2 = { id: 2, title: "Hai", x: 0, y: 0 };
  const start = boardOf([c2], { nextNodeId: 3 });
  const h = await realRebaseHarness(start);
  const mine = boardOf([c2, { id: 1, title: "Mine", x: 0, y: 0 }], { nextNodeId: 3 });
  h.q.saveNow(mine);
  await settle(10);
  h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 1 ? { ...n, title: "Peer" } : n)), edges: [{ id: 1, from: 1, to: 2 }], nextEdgeId: 2 }));
  h.q.saveNow(start, { guard: { from: mine, to: start } });
  await settle(20);
  const last = h.puts[h.puts.length - 1].next;
  assert.deepEqual(last.nodes.map((n) => [n.id, n.title]).sort(), [[1, "Peer"], [2, "Hai"]]);
  assert.deepEqual(last.edges.map((e) => [e.id, e.from, e.to]), [[1, 1, 2]], "dây của người kia còn trong PUT gửi lại");
  assert.deepEqual(h.server().edges.map((e) => e.id), [1]);
});

test("R12-2 v2: peer đã xoá thẻ 1, Undo gặp 409 không đổi gì — Redo không dựng lại thẻ 1", async () => {
  const H = await import("./history.js");
  const c2 = { id: 2, title: "Hai", x: 0, y: 0 };
  const start = boardOf([c2], { nextNodeId: 3 });
  const h = await realRebaseHarness(start);
  const mine = boardOf([c2, { id: 1, title: "Mine", x: 0, y: 0 }], { nextNodeId: 3 });
  let hist = H.seal(H.record(H.emptyHistory(), start), mine);
  h.q.saveNow(mine);
  await settle(10);
  h.remoteSave((b) => ({ ...b, nodes: b.nodes.filter((n) => n.id !== 1) }));
  const u = H.undo(hist, mine);
  hist = u.history;
  h.q.saveNow(u.board, { guard: { from: mine, to: u.board, fx: u.fx } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => n.id), [2]);
  const screen = h.display();
  const r = H.redo(hist, screen);
  if (r && r.board) h.q.saveNow(r.board, { guard: { from: screen, to: r.board, fx: r.fx } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => n.id), [2], "Redo không được dựng lại thẻ người kia đã xoá");
});

test("R12-4 v2: Undo xoá thẻ đầu của [1,2], peer sửa thẻ 2 nên PUT gặp 409 — lần gửi lại vẫn [1,2]", async () => {
  const c1 = { id: 1, title: "Một", x: 0, y: 0 };
  const c2 = { id: 2, title: "Hai", x: 0, y: 0 };
  const both = boardOf([c1, c2], { nextNodeId: 3 });
  const h = await realRebaseHarness(both);
  const gone = boardOf([c2], { nextNodeId: 3 });
  h.q.saveNow(gone);
  await settle(10);
  h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => ({ ...n, title: "Hai (peer)" })) }));
  h.q.saveNow(both, { guard: { from: gone, to: both } });
  await settle(20);
  assert.deepEqual(h.puts[h.puts.length - 1].next.nodes.map((n) => n.id), [1, 2]);
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title]), [[1, "Một"], [2, "Hai (peer)"]]);
});

// R12-5: một thẻ ra hai bản mang hai id. Hai chuỗi sự kiện lấy từ giả lập nhiều
// máy (seed 255 và 835, 3 client), rút gọn.
test("R12-5: cú PUT cũ gặp 409 rồi thành công không được 'nhận' Undo bấm sau nó — thẻ dựng lại giữ một bản, dây trỏ đúng id", async () => {
  const X = { id: 1, title: "X", x: 0, y: 0 };
  const c2 = { id: 2, title: "Hai", x: 0, y: 0 };
  const edge = { id: 1, from: 1, to: 2 };
  const start = boardOf([X, c2], { edges: [edge], nextNodeId: 3, nextEdgeId: 2 });
  const h = await realRebaseHarness(start);
  const gone = boardOf([c2], { nextNodeId: 3, nextEdgeId: 2 });
  h.q.saveNow(gone);
  await settle(10);
  // Cú sửa thẻ 2 bay (bị giữ); trong lúc đó bấm Undo việc xoá X (xếp hàng).
  const release = h.holdNext();
  const edited = boardOf([{ ...c2, title: "Hai sửa" }], { nextNodeId: 3, nextEdgeId: 2 });
  h.q.saveNow(edited);
  await settle(5);
  const back = boardOf([X, { ...c2, title: "Hai sửa" }], { edges: [edge], nextNodeId: 3, nextEdgeId: 2 });
  h.q.saveNow(back, { guard: { from: edited, to: back } });
  // Người kia lưu chen: cú sửa thẻ 2 sẽ 409 rồi gửi lại thành công.
  h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, { id: 3, title: "Peer", x: 0, y: 0 }], nextNodeId: 4 }));
  // Ngay trước cú PUT của Undo, người kia cũng Undo đúng việc xoá X.
  let n = 0;
  h.beforeEachPut(() => { if (++n === 2) h.remoteSave((b) => ({ ...b, nodes: [X, ...b.nodes] })); });
  release();
  await settle(40);
  const xs = h.server().nodes.filter((o) => o.title === "X");
  assert.deepEqual(xs.map((o) => o.id), [1], "chỉ một thẻ X, giữ id 1: " + JSON.stringify(h.server().nodes));
  assert.deepEqual(h.server().edges.map((e) => [e.id, e.from, e.to]), [[1, 1, 2]]);
  assert.deepEqual(h.display().nodes.map((o) => o.id).sort(), [1, 2, 3]);
});

test("R12-5: thẻ Undo dựng lại đã được sửa tiếp, người kia cũng dựng lại nó — gộp vào một thẻ, giữ phần mình sửa", async () => {
  const X = { id: 1, title: "X", x: 0, y: 0 };
  const c2 = { id: 2, title: "Hai", x: 0, y: 0 };
  const h = await realRebaseHarness(boardOf([X, c2], { nextNodeId: 3 }));
  const gone = boardOf([c2], { nextNodeId: 3 });
  h.q.saveNow(gone);
  await settle(10);
  const release = h.holdNext();
  const back = boardOf([X, c2], { nextNodeId: 3 });
  h.q.saveNow(back, { guard: { from: gone, to: back } });
  await settle(5);
  // Sửa tiếp thẻ vừa dựng lại (xếp hàng sau cú Undo đang bay).
  h.q.saveNow(boardOf([{ ...X, title: "X sửa" }, c2], { nextNodeId: 3 }));
  h.remoteSave((b) => ({ ...b, nodes: [X, ...b.nodes] }));
  release();
  await settle(40);
  assert.deepEqual(h.server().nodes.map((o) => [o.id, o.title]).sort(), [[1, "X sửa"], [2, "Hai"]]);
});

// ── Review #12 vòng 3 (Codex, d3de6d7) ──────────────────────────────────────
async function undoRun(steps) {
  const H = await import("./history.js");
  const h = await realRebaseHarness(boardOf([]));
  // Tạo `steps` thẻ, mỗi thẻ một bước lịch sử, đều đã lưu.
  let board = boardOf([]);
  let hist = H.emptyHistory();
  for (let i = 1; i <= steps; i++) {
    const next = boardOf([...board.nodes, { id: i, title: "n" + i, x: 0, y: 0 }], { nextNodeId: i + 1 });
    hist = H.seal(H.record(hist, board), next);
    board = next;
    h.q.saveNow(board);
    await settle(2);
  }
  await settle(10);
  // Người kia đổi tên thẻ tạo cuối cùng. PUT đầu tiên của loạt Undo bị giữ để gặp 409.
  h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === steps ? { ...n, title: "Peer" } : n)) }));
  const release = h.holdNext();
  for (let i = 0; i < steps; i++) {
    const u = H.undo(hist, board);
    hist = u.history;
    h.q.saveNow(u.board, { guard: { from: board, to: u.board, fx: u.fx } });
    board = u.board;
  }
  release();
  await settle(60);
  return h;
}

test("R12-6: 20 lần Undo liên tiếp sau 409 — thẻ peer vừa sửa còn", async () => {
  const h = await undoRun(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title]), [[20, "Peer"]]);
});

test("R12-6: 21 lần Undo liên tiếp sau 409 — vẫn giữ điều kiện của mọi bước chưa lên server", async () => {
  const h = await undoRun(21);
  assert.deepEqual(h.puts[h.puts.length - 1].next.nodes.map((n) => [n.id, n.title]), [[21, "Peer"]], "payload gửi lại");
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title]), [[21, "Peer"]]);
});

test("R12-7: Undo chỉ thực sự đổi vị trí (peer đã đổi tên về A) — Redo cho A, x=10", async () => {
  const H = await import("./history.js");
  const A = { id: 1, title: "A", x: 0, y: 0 };
  const start = boardOf([A], { nextNodeId: 2 });
  const h = await realRebaseHarness(start);
  const mine = boardOf([{ ...A, title: "B", x: 10 }], { nextNodeId: 2 });
  let hist = H.seal(H.record(H.emptyHistory(), start), mine);
  h.q.saveNow(mine);
  await settle(10);
  h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => ({ ...n, title: "A" })) }));
  const u = H.undo(hist, mine);
  hist = u.history;
  h.q.saveNow(u.board, { guard: { from: mine, to: u.board, fx: u.fx } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.title, n.x]), [["A", 0]]);
  const screen = h.display();
  const r = H.redo(hist, screen);
  h.q.saveNow(r.board, { guard: { from: screen, to: r.board, fx: r.fx } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.title, n.x]), [["A", 10]], "Redo không đè tên của peer");
});

// ── Review #12 vòng 4 (Codex, 4102bc3) ──────────────────────────────────────
test("R12-8: hai lần Undo liên tiếp trên cùng một trường trước 409 — lưu A, giữ vị trí peer, Redo hai lần ra B rồi C", async () => {
  const H = await import("./history.js");
  const n1 = (title) => ({ id: 1, title, x: 0, y: 0 });
  const n2 = { id: 2, title: "Hai", x: 0, y: 0 };
  const a = boardOf([n1("A"), n2], { nextNodeId: 3 });
  const b = boardOf([n1("B"), n2], { nextNodeId: 3 });
  const c = boardOf([n1("C"), n2], { nextNodeId: 3 });
  const h = await realRebaseHarness(a);
  let hist = H.seal(H.record(H.emptyHistory(), a), b);
  h.q.saveNow(b);
  await settle(10);
  hist = H.seal(H.record(hist, b), c);
  h.q.saveNow(c);
  await settle(10);
  h.remoteSave((s) => ({ ...s, nodes: s.nodes.map((n) => (n.id === 2 ? { ...n, x: 99 } : n)) }));
  const release = h.holdNext();
  let screen = c;
  for (let i = 0; i < 2; i++) {
    const u = H.undo(hist, screen);
    hist = u.history;
    h.q.saveNow(u.board, { guard: { from: screen, to: u.board, fx: u.fx } });
    screen = u.board;
  }
  release();
  await settle(40);
  const last = h.puts[h.puts.length - 1].next;
  assert.equal(last.nodes.find((n) => n.id === 1).title, "A", "PUT cuối lưu A: " + h.puts.map((p) => p.next.nodes[0].title).join(","));
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title, n.x]), [[1, "A", 0], [2, "Hai", 99]]);
  // Màn hình sau 409 là bản hàng đợi vừa đưa lên (adopt); sau đó là kết quả Redo.
  let cur = h.display();
  for (const want of ["B", "C"]) {
    const r = H.redo(hist, cur);
    hist = r.history;
    h.q.saveNow(r.board, { guard: { from: cur, to: r.board, fx: r.fx } });
    cur = r.board;
    await settle(20);
    assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title, n.x]), [[1, want, 0], [2, "Hai", 99]]);
  }
});

test("R12-8 (họ hàng): PUT Undo mất phản hồi nhưng server đã ghi — guard của nó được bỏ, Redo vẫn làm lại", async () => {
  const H = await import("./history.js");
  const n1 = (title) => ({ id: 1, title, x: 0, y: 0 });
  const n2 = { id: 2, title: "Hai", x: 0, y: 0 };
  const a = boardOf([n1("A"), n2], { nextNodeId: 3 });
  const b = boardOf([n1("B"), n2], { nextNodeId: 3 });
  const h = await realRebaseHarness(a);
  let hist = H.seal(H.record(H.emptyHistory(), a), b);
  h.q.saveNow(b);
  await settle(10);
  const u = H.undo(hist, b);
  hist = u.history;
  h.loseAckNext();
  h.q.saveNow(u.board, { guard: { from: b, to: u.board, fx: u.fx } });
  await settle(10);
  assert.equal(h.server().nodes[0].title, "A", "server đã ghi Undo");
  // Người kia dời thẻ 2; gói của họ mang mã lưu của cú Undo.
  const peer = h.remoteSave((s) => ({ ...s, nodes: s.nodes.map((n) => (n.id === 2 ? { ...n, x: 50 } : n)) }));
  // Một bản chờ (nhích thẻ 2, đang hẹn giờ) buộc gói của người kia phải được
  // ghép — lúc đó guard của cú Undo đã vào server không được xét lại nữa.
  h.q.saveDebounced(boardOf([n1("A"), { ...n2, y: 5 }], { nextNodeId: 3 }));
  h.deliver(peer);
  h.fireTimers();
  await settle(10);
  const cur = h.display();
  const r = H.redo(hist, cur);
  assert.equal(r.board.nodes[0].title, "B", "Redo trên màn hình");
  h.q.saveNow(r.board, { guard: { from: cur, to: r.board, fx: r.fx } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.title, n.x, n.y]), [["B", 0, 0], ["Hai", 50, 5]]);
  assert.deepEqual(Object.keys(u.fx.fields || {}), [], "bước Undo không bị ghi nhầm là không áp được");
});

// ── Review #12 vòng 5 (Codex, aa7d3cf) ──────────────────────────────────────
test("R12-9: Undo khi PUT của thao tác gốc còn chờ, peer chỉ dời thẻ 2 — Redo hiện và lưu B, thẻ 2 giữ x=99", async () => {
  const H = await import("./history.js");
  const n1 = (title) => ({ id: 1, title, x: 0, y: 0 });
  const n2 = { id: 2, title: "Hai", x: 0, y: 0 };
  const a = boardOf([n1("A"), n2], { nextNodeId: 3 });
  const b = boardOf([n1("B"), n2], { nextNodeId: 3 });
  const h = await realRebaseHarness(a);
  let hist = H.seal(H.record(H.emptyHistory(), a), b);
  const release = h.holdNext();
  h.q.saveNow(b);
  await settle(5);
  const u = H.undo(hist, b);
  hist = u.history;
  h.q.saveNow(u.board, { guard: { from: b, to: u.board, fx: u.fx } });
  h.remoteSave((s) => ({ ...s, nodes: s.nodes.map((n) => (n.id === 2 ? { ...n, x: 99 } : n)) }));
  release();
  await settle(40);
  assert.deepEqual(h.server().nodes.map((n) => [n.title, n.x]), [["A", 0], ["Hai", 99]]);
  const cur = h.display();
  const r = H.redo(hist, cur);
  assert.equal(r.board.nodes[0].title, "B", "Redo hiện B");
  h.q.saveNow(r.board, { guard: { from: cur, to: r.board, fx: r.fx } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.title, n.x]), [["B", 0], ["Hai", 99]]);
});

test("R12-9 (họ hàng): tạo thẻ khi PUT còn chờ rồi Undo, peer lưu việc khác — Redo dựng lại thẻ", async () => {
  const H = await import("./history.js");
  const n2 = { id: 2, title: "Hai", x: 0, y: 0 };
  const start = boardOf([n2], { nextNodeId: 3 });
  const mine = boardOf([n2, { id: 3, title: "Mới", x: 0, y: 0 }], { nextNodeId: 4 });
  const h = await realRebaseHarness(start);
  let hist = H.seal(H.record(H.emptyHistory(), start), mine);
  const release = h.holdNext();
  h.q.saveNow(mine);
  await settle(5);
  const u = H.undo(hist, mine);
  hist = u.history;
  h.q.saveNow(u.board, { guard: { from: mine, to: u.board, fx: u.fx } });
  h.remoteSave((s) => ({ ...s, nodes: s.nodes.map((n) => ({ ...n, x: 99 })) }));
  release();
  await settle(40);
  assert.deepEqual(h.server().nodes.map((n) => n.id), [2]);
  const cur = h.display();
  const r = H.redo(hist, cur);
  h.q.saveNow(r.board, { guard: { from: cur, to: r.board, fx: r.fx } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.x]).sort(), [[2, 99], [3, 0]]);
});

// ── R12-10 (Claude, giả lập có phép kiểm ngữ nghĩa) ─────────────────────────
// Lịch sử thật nối vào hàng đợi như store làm: adopt chốt lịch sử, thay màn
// hình, dời id theo plan; id trong lịch sử bị lấy thì dời (localIds).
async function historyHarness(initial) {
  const H = await import("./history.js");
  const box = { h: H.emptyHistory(), screen: initial };
  const h = await realRebaseHarness(initial, {
    localIds: () => H.historyIds(box.h),
    onLocalIdsTaken: (plan) => { box.h = H.remapHistory(box.h, plan); },
    onAdopt: (m, plan) => { box.h = H.seal(box.h, box.screen); box.screen = m; if (plan) box.h = H.remapHistory(box.h, plan); }
  });
  const act = {
    commit(next) { box.h = H.record(box.h, box.screen); box.screen = next; h.q.saveNow(next); },
    undo() {
      const u = H.undo(box.h, box.screen);
      if (!u) return false;
      const cur = box.screen; box.h = u.history; box.screen = u.board;
      h.q.saveNow(u.board, { guard: { from: cur, to: u.board, fx: u.fx } });
      return true;
    }
  };
  return { h, box, act };
}

const card = (id, title, x = 0) => ({ id, title, x, y: 0 });

test("R12-10: thẻ mình vừa bị cấp lại id ở cú PUT đang bay — Undo sau đó dựng lại đúng thẻ của mình, không đụng thẻ người kia", async () => {
  const { h, box, act } = await historyHarness(boardOf([], { nextNodeId: 1 }));
  const release = h.holdNext();
  act.commit(boardOf([card(1, "Mine")], { nextNodeId: 2 }));          // PUT bay, bị giữ
  await settle(5);
  act.commit(boardOf([], { nextNodeId: 2 }));                          // xoá (xếp hàng)
  h.remoteSave((b) => ({ ...b, nodes: [card(1, "Peer", 50)], nextNodeId: 2 }));
  release();
  await settle(40);
  // Cú tạo thẻ gửi lại với id mới, cú xoá xoá đúng thẻ đó; thẻ 1 của người kia còn.
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title, n.x]), [[1, "Peer", 50]]);
  assert.ok(act.undo(), "còn bước để Undo");                           // Undo việc xoá
  await settle(20);
  const nodes = h.server().nodes.map((n) => [n.id, n.title, n.x]).sort();
  assert.deepEqual(nodes.map((n) => n.slice(1)).sort(), [["Mine", 0], ["Peer", 50]], "dựng lại thẻ của mình: " + JSON.stringify(nodes));
  assert.deepEqual(h.server().nodes.find((n) => n.title === "Peer").id, 1);
  assert.deepEqual(box.screen.nodes.map((n) => n.title).sort(), ["Mine", "Peer"]);
});

test("R12-10: thẻ tạo rồi dời rồi xoá trước khi kịp lưu, người kia được cấp đúng id đó — Undo không dời/xoá thẻ người kia", async () => {
  const start = boardOf([card(1, "Có sẵn")], { nextNodeId: 2 });
  const { h, box, act } = await historyHarness(start);
  const release = h.holdNext();
  act.commit(boardOf([card(1, "Có sẵn", 5)], { nextNodeId: 2 }));       // PUT bay, bị giữ
  await settle(5);
  act.commit(boardOf([card(1, "Có sẵn", 5), card(2, "X")], { nextNodeId: 3 }));
  act.commit(boardOf([card(1, "Có sẵn", 5), card(2, "X", 30)], { nextNodeId: 3 }));
  act.commit(boardOf([card(1, "Có sẵn", 5)], { nextNodeId: 3 }));       // xoá X — X chưa từng lên server
  h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, card(2, "Peer", 70)], nextNodeId: 3 }));
  release();
  await settle(40);
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title, n.x]), [[1, "Có sẵn", 5], [2, "Peer", 70]]);
  act.undo();                                                          // Undo xoá X
  await settle(20);
  act.undo();                                                          // Undo dời X
  await settle(20);
  const peer = h.server().nodes.filter((n) => n.title === "Peer");
  assert.deepEqual(peer.map((n) => [n.id, n.x]), [[2, 70]], "thẻ người kia nguyên vẹn: " + JSON.stringify(h.server().nodes));
  const x = h.server().nodes.filter((n) => n.title === "X");
  assert.equal(x.length, 1, "X được dựng lại đúng một bản");
  assert.notEqual(x[0].id, 2);
  assert.equal(x[0].x, 0, "Undo dời X rơi vào X");
  assert.deepEqual(box.screen.nodes.map((n) => n.title).sort(), ["Có sẵn", "Peer", "X"]);
});

// ── Review #12 vòng 6 (Codex, 2e8a8ae) ──────────────────────────────────────
test("R12-11: PUT đổi tên B đã ghi nhưng phản hồi trễ, B → C → D rồi Undo, peer dời thẻ khác — lưu C, Redo ra D, thẻ kia giữ x=99", async () => {
  const n1 = (title) => card(1, title);
  const n2 = card(2, "Hai");
  const { h, box, act } = await historyHarness(boardOf([n1("A"), n2], { nextNodeId: 3 }));
  const releaseReply = h.holdNextReply();
  act.commit(boardOf([n1("B"), n2], { nextNodeId: 3 }));
  await settle(5);
  assert.equal(h.server().nodes[0].title, "B", "server đã ghi B");
  act.commit(boardOf([n1("C"), n2], { nextNodeId: 3 }));
  act.commit(boardOf([n1("D"), n2], { nextNodeId: 3 }));
  assert.ok(act.undo());
  assert.equal(box.screen.nodes[0].title, "C");
  const peer = h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 2 ? { ...n, x: 99 } : n)) }));
  h.deliver(peer);
  releaseReply();
  await settle(40);
  assert.equal(h.puts[h.puts.length - 1].next.nodes[0].title, "C", "PUT cuối: " + h.puts.map((p) => p.next.nodes[0].title).join(","));
  assert.deepEqual(h.server().nodes.map((n) => [n.title, n.x]), [["C", 0], ["Hai", 99]]);
  const H = await import("./history.js");
  const cur = box.screen;
  const r = H.redo(box.h, cur);
  box.h = r.history; box.screen = r.board;
  h.q.saveNow(r.board, { guard: { from: cur, to: r.board, fx: r.fx } });
  await settle(20);
  assert.deepEqual(h.server().nodes.map((n) => [n.title, n.x]), [["D", 0], ["Hai", 99]]);
});

// ── Review #12 vòng 7 (Codex, 4bd4932) ──────────────────────────────────────
test("R12-12: Undo tạo thẻ 3 đã ghi mà phản hồi trễ, Redo → Undo, peer dời thẻ 2 — Redo sau cùng dựng lại thẻ 3 đúng một lần", async () => {
  const H = await import("./history.js");
  const c2 = card(2, "Hai");
  const { h, box, act } = await historyHarness(boardOf([c2], { nextNodeId: 3 }));
  act.commit(boardOf([c2, card(3, "Ba")], { nextNodeId: 4 }));
  await settle(10);
  const releaseReply = h.holdNextReply();
  assert.ok(act.undo());                                   // server xoá thẻ 3, phản hồi trễ
  await settle(5);
  assert.deepEqual(h.server().nodes.map((n) => n.id), [2]);
  const redo = () => {
    const cur = box.screen;
    const r = H.redo(box.h, cur);
    box.h = r.history; box.screen = r.board;
    h.q.saveNow(r.board, { guard: { from: cur, to: r.board, fx: r.fx } });
  };
  redo();
  assert.ok(act.undo());
  const peer = h.remoteSave((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === 2 ? { ...n, x: 99 } : n)) }));
  h.deliver(peer);
  releaseReply();
  await settle(40);
  redo();
  await settle(20);
  assert.deepEqual(box.screen.nodes.map((n) => [n.title, n.x]).sort(), [["Ba", 0], ["Hai", 99]], "màn hình");
  const last = h.puts[h.puts.length - 1].next;
  assert.deepEqual(last.nodes.map((n) => n.title).sort(), ["Ba", "Hai"], "PUT cuối");
  assert.deepEqual(h.server().nodes.map((n) => [n.title, n.x]).sort(), [["Ba", 0], ["Hai", 99]]);
});

// ── Review #12 vòng 8 (Codex, a218a6f) ──────────────────────────────────────
test("R12-12 v2: tạo Mine rồi xoá khi PUT tạo thẻ lỗi trước khi ghi, B lưu Peer cùng id 1 — Undo dựng Mine đúng một lần với id khác, Peer giữ id 1", async () => {
  const { h, box, act } = await historyHarness(boardOf([], { nextNodeId: 1 }));
  const release = h.holdNext();
  h.failNext();
  act.commit(boardOf([card(1, "Mine")], { nextNodeId: 2 }));   // PUT tạo thẻ, bị giữ rồi lỗi, không ghi
  await settle(5);
  act.commit(boardOf([], { nextNodeId: 2 }));                  // xoá trong lúc PUT chờ
  h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, card(1, "Peer", 50)], nextNodeId: 2 }));
  release();
  await settle(40);
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title]), [[1, "Peer"]], "cú xoá đã lưu, Mine chưa từng lên server");
  assert.ok(act.undo(), "còn bước để Undo");
  await settle(30);
  const nodes = h.server().nodes;
  assert.deepEqual(nodes.filter((n) => n.title === "Peer").map((n) => [n.id, n.x]), [[1, 50]], "Peer nguyên vẹn: " + JSON.stringify(nodes));
  const mine = nodes.filter((n) => n.title === "Mine");
  assert.equal(mine.length, 1, "Mine đúng một lần: " + JSON.stringify(nodes));
  assert.notEqual(mine[0].id, 1);
  const last = h.puts[h.puts.length - 1].next.nodes.map((n) => [n.id, n.title]).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(last, [[1, "Peer"], [mine[0].id, "Mine"]], "PUT cuối");
  assert.deepEqual(box.screen.nodes.map((n) => [n.id, n.title]).sort((a, b) => a[0] - b[0]), [[1, "Peer"], [mine[0].id, "Mine"]]);
});

// Mất phản hồi THẬT (Codex vòng 9): server ghi Mine/1 và mã lưu ngay, phản hồi
// bị giữ rồi mất. Peer lưu sau đó nên nhận id 2. Mine là thứ đã công bố: Undo
// việc xoá phải dựng lại đúng Mine/1.
test("R12-12 v2: tạo Mine rồi xoá khi PUT tạo thẻ đã ghi nhưng mất phản hồi, B lưu Peer/2 — Undo dựng lại đúng Mine/1", async () => {
  const { h, box, act } = await historyHarness(boardOf([], { nextNodeId: 1 }));
  const releaseReply = h.holdNextReply();
  h.loseAckNext();
  act.commit(boardOf([card(1, "Mine")], { nextNodeId: 2 }));   // server ghi ngay, phản hồi bị giữ
  await settle(5);
  const createId = h.puts[0].saveId;
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title]), [[1, "Mine"]], "server đã ghi Mine/1");
  assert.ok(h.server().recentSaveIds.includes(createId), "server có mã lưu của PUT tạo thẻ");
  act.commit(boardOf([], { nextNodeId: 2 }));                  // xoá trong lúc chờ phản hồi
  h.remoteSave((b) => ({ ...b, nodes: [...b.nodes, card(2, "Peer", 50)], nextNodeId: 3 }));
  releaseReply();                                              // phản hồi mất (lỗi mạng)
  await settle(40);
  assert.deepEqual(h.server().nodes.map((n) => [n.id, n.title]), [[2, "Peer"]], "cú xoá đã lưu");
  assert.ok(act.undo(), "còn bước để Undo");
  await settle(30);
  const want = [[1, "Mine", 0], [2, "Peer", 50]];
  const byId = (list) => list.map((n) => [n.id, n.title, n.x]).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(byId(h.server().nodes), want, "server");
  assert.deepEqual(byId(h.puts[h.puts.length - 1].next.nodes), want, "PUT cuối");
  assert.deepEqual(byId(box.screen.nodes), want, "màn hình");
});

test("sameContent: bỏ qua thứ tự thuộc tính, giữ thứ tự phần tử mảng (R15-2)", () => {
  assert.ok(sameContent({ id: 2, x: 0, y: 90, title: "A" }, { title: "A", y: 90, id: 2, x: 0 }));
  assert.ok(sameContent({ a: { b: [1, { c: 2, d: 3 }] } }, { a: { b: [1, { d: 3, c: 2 }] } }));
  assert.ok(!sameContent({ tags: [1, 2] }, { tags: [2, 1] }));
  assert.ok(!sameContent({ x: 0 }, { x: 0, y: 1 }));
  assert.ok(!sameContent({ x: 0 }, { x: "0" }));
  assert.ok(!sameContent([1], { 0: 1 }));
  assert.ok(sameContent({ x: 0, w: undefined }, { x: 0 }), "khoá undefined như JSON: coi là không có");
  assert.ok(!sameContent(null, {}));
});

// CQ-5: phản hồi lỗi không phải Error (reject(null)) không được làm kẹt hàng đợi.
test("CQ-5: save reject(null) vẫn rơi vào nhánh lỗi, hàng đợi không kẹt ở trạng thái đang lưu", async () => {
  const puts = [];
  let n = 0;
  const q = createSaveQueue({
    canSave: () => true,
    save: (next) => { puts.push(next); return n++ === 0 ? Promise.reject(null) : Promise.resolve({ updatedAt: "t" + puts.length }); },
    rebase: (server, b, next) => next,
    merge: (m) => m,
    adopt: () => {},
    getBase: () => ({ v: 0 }),
    setBase: () => {},
    getStamp: () => "t0",
    setStamp: () => {},
    onState: () => {}
  });
  q.saveNow({ v: 1 });
  await settle();
  q.saveNow({ v: 2 });
  await settle();
  assert.equal(puts.length, 2, "cú lưu sau phải được gửi");
  assert.deepEqual(puts[1], { v: 2 });
});

// CQ-5: server đã nhận cú lưu nhưng code xử lý phản hồi phía máy mình ném lỗi:
// phải để lại dấu vết (trước đây lỗi này bị coi như cú lưu thất bại, không log).
test("CQ-5: lỗi nội bộ sau khi server đã nhận cú lưu được log ra console.error", async (t) => {
  const logged = [];
  t.mock.method(console, "error", (...args) => logged.push(args));
  let throwOnce = true;
  const q = createSaveQueue({
    canSave: () => true,
    save: () => Promise.resolve({ updatedAt: "t1" }),
    rebase: (server, b, next) => next,
    merge: (m) => m,
    adopt: () => {},
    getBase: () => ({ v: 0 }),
    setBase: () => { if (throwOnce) { throwOnce = false; throw new Error("bug khi đặt nền"); } },
    getStamp: () => "t0",
    setStamp: () => {},
    onState: () => {}
  });
  q.saveNow({ v: 1 });
  await settle();
  assert.equal(logged.length, 1);
  assert.match(String(logged[0][0]), /save-queue/);
});
