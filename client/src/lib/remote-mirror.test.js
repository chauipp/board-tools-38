import { test } from "node:test";
import assert from "node:assert/strict";
import { createRemoteMirror } from "./remote-mirror.js";
import { boardDiffPacket } from "../../../shared/board-diff.js";

const at = (s) => new Date(Date.UTC(2026, 0, 1, 0, 0, s)).toISOString();

function content(over = {}) {
  return {
    kind: "idea",
    nodes: [{ id: 1, title: "A", x: 0, y: 0 }, { id: 2, title: "B", x: 100, y: 0 }],
    edges: [], groups: [], drawings: [], statuses: [], tags: [], palette: [],
    bg: null, grid: null, pack: null, nextNodeId: 3,
    ...over
  };
}
function full(c, s, extra = {}) { return { ...c, recentSaveIds: [], recentSaveFrom: null, updatedAt: at(s), ...extra }; }
function diff(prev, next, base, s) {
  return JSON.parse(JSON.stringify(boardDiffPacket(prev, next, { baseUpdatedAt: at(base), updatedAt: at(s), recentSaveIds: ["r" + s], recentSaveFrom: at(0) })));
}
const move = (c, id, x) => ({ ...c, nodes: c.nodes.map((n) => (n.id === id ? { ...n, x } : n)) });

function setup({ server } = {}) {
  const delivered = [];
  const fetches = [];
  const timers = [];
  const mirror = createRemoteMirror({
    fetchFull: () => { fetches.push(1); return Promise.resolve(server ? server() : null); },
    deliver: (b) => delivered.push(b),
    setTimer: (fn) => { timers.push(fn); return timers.length; },
    clearTimer: () => {}
  });
  return { mirror, delivered, fetches, timers };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test("remote-mirror: gói phần chênh đúng mốc dựng lại board đầy đủ, đúng hình dạng gói cũ", () => {
  const { mirror, delivered, fetches } = setup();
  const c0 = content();
  mirror.loaded({ id: "b1", name: "N", role: "owner", view: {}, ...full(c0, 1) });
  const c1 = move(c0, 2, 555);
  mirror.receive(diff(c0, c1, 1, 2));
  assert.equal(fetches.length, 0);
  assert.equal(delivered.length, 1);
  assert.deepEqual(delivered[0], { ...c1, recentSaveIds: ["r2"], recentSaveFrom: at(0), updatedAt: at(2) });
  // id/name/role/view của GET không lọt vào board dựng lại.
  assert.equal(Object.hasOwn(delivered[0], "role"), false);
});

test("remote-mirror: gói cũ/lặp bị bỏ, không tải lại", () => {
  const { mirror, delivered, fetches } = setup();
  const c0 = content();
  mirror.loaded(full(c0, 5));
  mirror.receive(diff(content({ bg: "x" }), c0, 3, 4));
  mirror.receive(diff(c0, c0, 4, 5));
  assert.equal(delivered.length, 0);
  assert.equal(fetches.length, 0);
});

test("remote-mirror: lệch mốc (mất một gói) thì tải lại cả board, rồi đắp các gói tiếp theo", async () => {
  const c0 = content(), c1 = move(c0, 1, 10), c2 = move(c1, 2, 20), c3 = move(c2, 1, 30);
  let serverState = full(c2, 3);
  const { mirror, delivered, fetches } = setup({ server: () => ({ id: "b1", role: "owner", ...serverState }) });
  mirror.loaded(full(c0, 1));
  // Gói 1→2 bị mất; gói 2→3 tới: lệch mốc.
  mirror.receive(diff(c1, c2, 2, 3));
  assert.equal(fetches.length, 1);
  // Trong lúc đang tải lại, gói 3→4 tới: giữ lại.
  mirror.receive(diff(c2, c3, 3, 4));
  assert.equal(delivered.length, 0);
  await tick();
  assert.equal(delivered.length, 2);
  assert.equal(delivered[0].updatedAt, at(3));
  assert.equal(Object.hasOwn(delivered[0], "role"), false);
  assert.deepEqual(delivered[1].nodes, c3.nodes);
  assert.equal(fetches.length, 1);
});

test("remote-mirror: gói đầy đủ (restore, server mới khởi động) luôn được nhận và làm gương", () => {
  const { mirror, delivered } = setup();
  const c0 = content();
  mirror.loaded(full(c0, 1));
  const c5 = content({ nodes: [] });
  mirror.receive(full(c5, 5));
  mirror.receive(diff(c5, move({ ...c5, nodes: [{ id: 9, x: 0 }] }, 9, 1), 5, 6));
  assert.equal(delivered.length, 2);
  assert.deepEqual(delivered[1].nodes, [{ id: 9, x: 1 }]);
});

test("remote-mirror: gói dựng trên cú PUT của mình về TRƯỚC phản hồi PUT: đợi phản hồi, không tải lại", () => {
  const { mirror, delivered, fetches } = setup();
  const c0 = content();
  mirror.loaded(full(c0, 1));
  const mine = move(c0, 1, 42);
  const token = mirror.beginSave(at(1));
  // Người kia lưu ngay sau mình (mốc 2 là của mình); gói của họ tới trước phản hồi.
  const theirs = move(mine, 2, 77);
  mirror.receive(diff(mine, theirs, 2, 3));
  assert.equal(delivered.length, 0);
  assert.equal(fetches.length, 0);
  mirror.endSave(token, { ...mine, view: { x: 1 }, clientOnly: 1 }, { ok: true, updatedAt: at(2) });
  assert.equal(fetches.length, 0);
  assert.equal(delivered.length, 1);
  assert.deepEqual(delivered[0].nodes, theirs.nodes);
  // Chỉ field server ghi mới vào gương.
  assert.equal(Object.hasOwn(delivered[0], "clientOnly"), false);
  assert.equal(Object.hasOwn(delivered[0], "view"), false);
});

test("remote-mirror: PUT lỗi mạng (không rõ đã ghi chưa) thì gói lệch mốc làm tải lại", () => {
  const { mirror, fetches } = setup({ server: () => null });
  const c0 = content();
  mirror.loaded(full(c0, 1));
  const token = mirror.beginSave(at(1));
  mirror.receive(diff(c0, move(c0, 2, 1), 2, 3));
  assert.equal(fetches.length, 0);
  mirror.endSave(token, c0, null, Object.assign(new Error("net"), { code: "BOARD_SAVE_FAILED" }));
  assert.equal(fetches.length, 1);
});

test("remote-mirror: 409 mang bản server làm gương; gói kế tiếp đắp lên đó", () => {
  const { mirror, delivered, fetches } = setup();
  const c0 = content();
  mirror.loaded(full(c0, 1));
  const token = mirror.beginSave(at(1));
  const c2 = move(c0, 2, 9);
  mirror.endSave(token, move(c0, 1, 1), null, Object.assign(new Error("conflict"), { code: "CONFLICT", board: full(c2, 2) }));
  mirror.receive(diff(c2, move(c2, 1, 3), 2, 3));
  assert.equal(fetches.length, 0);
  assert.equal(delivered.length, 1);
  assert.deepEqual(delivered[0].nodes, move(c2, 1, 3).nodes);
});

test("remote-mirror: PUT thành công nhưng khai mốc khác gương thì gương thành không rõ → tải lại", () => {
  const { mirror, fetches } = setup({ server: () => null });
  mirror.loaded(full(content(), 1));
  const token = mirror.beginSave(at(0));          // mốc cũ hơn gương
  mirror.endSave(token, content(), { ok: true, updatedAt: at(2) });
  mirror.receive(diff(content(), content({ bg: "x" }), 2, 3));
  assert.equal(fetches.length, 1);
});

test("remote-mirror: phản hồi trùng (duplicate) không đụng gương", () => {
  const { mirror, delivered } = setup();
  const c0 = content();
  mirror.loaded(full(c0, 1));
  const token = mirror.beginSave(at(1));
  mirror.endSave(token, content({ bg: "mine" }), { ok: true, updatedAt: at(1), duplicate: true });
  mirror.receive(diff(c0, move(c0, 1, 5), 1, 2));
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0].bg, null);
});

test("remote-mirror: gói tới trước khi tải xong board thì được đắp ngay sau khi tải", () => {
  const { mirror, delivered, fetches } = setup();
  const c0 = content(), c1 = move(c0, 1, 1);
  mirror.receive(diff(c0, c1, 1, 2));
  assert.equal(delivered.length, 0);
  mirror.loaded(full(c0, 1));
  assert.equal(delivered.length, 1);
  assert.equal(fetches.length, 0);
});

test("remote-mirror: tải lại hỏng thì hẹn thử lại", async () => {
  const delivered = [];
  const timers = [];
  let calls = 0;
  const mirror = createRemoteMirror({
    fetchFull: () => { calls++; return calls === 1 ? Promise.reject(new Error("net")) : Promise.resolve(full(content({ bg: "z" }), 9)); },
    deliver: (b) => delivered.push(b),
    setTimer: (fn) => { timers.push(fn); return 1; }
  });
  mirror.loaded(full(content(), 1));
  mirror.receive(diff(content(), content({ bg: "y" }), 5, 6));
  await tick();
  assert.equal(calls, 1);
  assert.equal(timers.length, 1);
  timers[0]();
  await tick();
  assert.equal(calls, 2);
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0].bg, "z");
});

test("remote-mirror: tải lại được mà vẫn không lấp được lệch thì hẹn giờ, không tải liên tục; quá số lần thì thôi (R30-1)", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  // Server trả một bản CŨ hơn gói đang chờ (restore snapshot đua với một PUT):
  // mỗi lần tải về, gói vẫn lệch mốc.
  const { mirror, fetches, timers } = setup({ server: () => full(content({ bg: "old" }), 4) });
  mirror.loaded(full(content(), 1));
  mirror.receive(diff(content(), content({ bg: "y" }), 5, 6));
  for (let i = 0; i < 5; i++) await tick();
  // Lần tải đầu không lấp được lệch: KHÔNG tải ngay lần nữa, chỉ hẹn giờ.
  assert.equal(fetches.length, 1);
  assert.equal(timers.length, 1);
  let fired = 0;
  while (fired < timers.length && fired < 20) {
    timers[fired++]();
    for (let i = 0; i < 5; i++) await tick();
  }
  assert.equal(fetches.length, 5, "dừng sau MAX_RESYNC_RETRIES lần");
  assert.equal(mirror.peek().buffered, 0, "bỏ gói không lấp được");
  // CQ-29: bỏ thì đếm và để lại dấu, không im lặng.
  assert.equal(mirror.stats.dropped, 1);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments[0]), /bỏ 1 gói/);
  // Gói kế tiếp đắp đúng mốc của bản đã tải thì vẫn chạy bình thường.
  mirror.receive(diff(content({ bg: "old" }), content({ bg: "new" }), 4, 7));
  await tick();
  assert.equal(fetches.length, 5);
  assert.equal(mirror.peek().state.bg, "new");
});
