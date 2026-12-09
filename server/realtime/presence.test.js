import { test } from "node:test";
import assert from "node:assert/strict";
import { registerPresence, PRESENCE_HANDLERS } from "./presence.js";
import { SOCKET_EVENTS } from "../../shared/live-events.js";

// io/socket giả: ghi lại mọi gói phát ra dưới dạng [kênh, sự kiện, payload].
// Kênh: "self" (socket.emit), "room-others" (socket.to(room)), "io:<đích>"
// (io.to(đích)); thêm hậu tố "~" khi đi đường volatile.
function fakeIo() {
  const sent = [];
  let onConnection;
  const io = {
    on: (event, fn) => { if (event === "connection") onConnection = fn; },
    to: (target) => ({
      emit: (ev, data) => sent.push([`io:${target}`, ev, data]),
      volatile: { emit: (ev, data) => sent.push([`io:${target}~`, ev, data]) }
    })
  };
  registerPresence(io);
  function connect(id, { boardId = "b1", role = "editor", email = id } = {}) {
    const handlers = {};
    const socket = {
      id,
      data: { boardId, role, user: { email } },
      join: () => {},
      on: (ev, fn) => { handlers[ev] = fn; },
      emit: (ev, data) => sent.push([`self:${id}`, ev, data]),
      to: () => ({ emit: (ev, data) => sent.push([`others:${id}`, ev, data]) }),
      volatile: { to: () => ({ emit: (ev, data) => sent.push([`others:${id}~`, ev, data]) }) }
    };
    onConnection(socket);
    return { fire: (ev, payload) => handlers[ev](payload), handlers };
  }
  return { sent, connect, clear: () => { sent.length = 0; } };
}

test("CQ-18: mỗi kết nối gắn đủ handler của bảng cùng disconnect", () => {
  const { connect } = fakeIo();
  const a = connect("a", { boardId: "reg" });
  assert.deepEqual(Object.keys(a.handlers).sort(), [...Object.keys(PRESENCE_HANDLERS), "disconnect"].sort());
  assert.equal(Object.keys(PRESENCE_HANDLERS).length, 10);
  a.fire("disconnect");
});

test("CQ-18: vào phòng thì nhận presence:sync, người khác nhận presence:join", () => {
  const net = fakeIo();
  const a = net.connect("a", { boardId: "join" });
  const sync = net.sent.find(([ch, ev]) => ch === "self:a" && ev === SOCKET_EVENTS.PRESENCE_SYNC);
  assert.deepEqual(sync[2].map((p) => p.socketId), ["a"]);
  assert.ok(net.sent.some(([ch, ev]) => ch === "others:a" && ev === SOCKET_EVENTS.PRESENCE_JOIN));
  a.fire("disconnect");
});

test("CQ-18: live:ink chặn viewer, editor được relay kèm socketId do server gắn", () => {
  const net = fakeIo();
  const viewer = net.connect("v", { boardId: "ink", role: "viewer" });
  const editor = net.connect("e", { boardId: "ink" });
  net.clear();
  const ink = { strokeId: 3, cancel: true, socketId: "giả" };
  viewer.fire(SOCKET_EVENTS.LIVE_INK, ink);
  assert.equal(net.sent.length, 0);
  editor.fire(SOCKET_EVENTS.LIVE_INK, ink);
  const [ch, ev, data] = net.sent.at(-1);
  assert.equal(ch, "others:e");
  assert.equal(ev, SOCKET_EVENTS.LIVE_INK);
  assert.equal(data.socketId, "e");
  viewer.fire("disconnect");
  editor.fire("disconnect");
});

test("CQ-18: ghim rồi người được ghim rời phòng thì người ghim được thả ra", () => {
  const net = fakeIo();
  const a = net.connect("a", { boardId: "follow" });
  const b = net.connect("b", { boardId: "follow" });
  net.clear();
  a.fire(SOCKET_EVENTS.FOLLOW_UPDATE, { targetId: "b" });
  assert.ok(net.sent.some(([ch, ev, d]) => ch === "io:board:follow" && ev === SOCKET_EVENTS.FOLLOW_UPDATE && d.followingId === "b"));
  assert.ok(net.sent.some(([ch, ev, d]) => ch === "io:b" && ev === SOCKET_EVENTS.FOLLOW_WATCHED && d.count === 1));

  net.clear();
  b.fire(SOCKET_EVENTS.VIEW_UPDATE, { panX: 1, panY: 2, scale: 1, w: 800, h: 600 });
  assert.ok(net.sent.some(([ch, ev]) => ch === "io:a~" && ev === SOCKET_EVENTS.VIEW_UPDATE), "view chỉ đi tới người đang ghim");

  net.clear();
  b.fire("disconnect");
  assert.ok(net.sent.some(([, ev, d]) => ev === SOCKET_EVENTS.FOLLOW_UPDATE && d.socketId === "a" && d.followingId === null));
  assert.ok(net.sent.some(([ch, ev]) => ch === "others:b" && ev === SOCKET_EVENTS.PRESENCE_LEAVE));
  a.fire("disconnect");
});

test("CQ-18: edge-draft buông dây (null) đi đường tin cậy, đang kéo thì volatile", () => {
  const net = fakeIo();
  const a = net.connect("a", { boardId: "draft" });
  net.clear();
  a.fire(SOCKET_EVENTS.EDGE_DRAFT_UPDATE, { fromKind: "node", fromId: 1, x: 5, y: 6 });
  a.fire(SOCKET_EVENTS.EDGE_DRAFT_UPDATE, null);
  assert.deepEqual(net.sent.map(([ch]) => ch), ["others:a~", "others:a"]);
  a.fire("disconnect");
});

test("chat con trỏ: relay cho người khác trong phòng và lưu vào peer để người mới thấy", () => {
  const net = fakeIo();
  const a = net.connect("a", { boardId: "chat" });
  net.clear();
  a.fire(SOCKET_EVENTS.CURSOR_CHAT, "  xin chào  ");
  const out = net.sent.find(([ch, ev]) => ch === "others:a" && ev === SOCKET_EVENTS.CURSOR_CHAT);
  assert.deepEqual(out[2], { socketId: "a", chat: "xin chào" });
  net.clear();
  net.connect("b", { boardId: "chat" });
  const sync = net.sent.find(([ch, ev]) => ch === "self:b" && ev === SOCKET_EVENTS.PRESENCE_SYNC);
  assert.equal(sync[2].find((p) => p.socketId === "a").chat, "xin chào");
  a.fire(SOCKET_EVENTS.CURSOR_CHAT, null);
  a.fire("disconnect");
});
