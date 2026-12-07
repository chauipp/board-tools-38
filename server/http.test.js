import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { asyncRoute, jsonErrorHandler, pipeToResponse } from "./http.js";
import { createApp } from "./app.js";

function fakeRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test("asyncRoute: handler chạy bình thường thì không đụng vào response", async () => {
  const res = fakeRes();
  const seen = [];
  await asyncRoute(async (req, r, next) => { seen.push(req.x, typeof next); r.json({ ok: true }); }, "lỗi")({ x: 1 }, res, () => {});
  assert.deepEqual(seen, [1, "function"]);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true });
});

test("asyncRoute: CastError thành 404 not_found", async () => {
  const res = fakeRes();
  await asyncRoute(async () => { throw Object.assign(new Error("bad id"), { name: "CastError" }); }, "Không đọc được.")({}, res);
  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { error: "not_found" });
});

test("asyncRoute: lỗi khác thành 500 với đúng câu lỗi của route, không lộ chi tiết", async () => {
  const res = fakeRes();
  await asyncRoute(async () => { throw new Error("mongo down: secret detail"); }, "Không lưu được dữ liệu board.")({}, res);
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { error: "Không lưu được dữ liệu board." });
});

test("asyncRoute: lỗi đồng bộ trong handler cũng bị bắt", async () => {
  const res = fakeRes();
  await asyncRoute(() => { throw new Error("sync"); }, "x")({}, res);
  assert.equal(res.statusCode, 500);
});

test("asyncRoute: onError chạy trước khi trả lỗi, cả với CastError lẫn lỗi khác", async () => {
  for (const [error, status] of [[Object.assign(new Error(), { name: "CastError" }), 404], [new Error("x"), 500]]) {
    const calls = [];
    const res = fakeRes();
    const req = { file: { path: "/tmp/x.pdf" } };
    await asyncRoute(async () => { throw error; }, "Không tải được PDF.", {
      onError: (r, e) => calls.push([r, e, res.body])
    })(req, res);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], req);
    assert.equal(calls[0][1], error);
    assert.equal(calls[0][2], undefined, "chưa trả lỗi lúc onError chạy");
    assert.equal(res.statusCode, status);
  }
});

test("asyncRoute: không lỗi thì onError không chạy", async () => {
  let called = false;
  await asyncRoute(async () => {}, "x", { onError: () => { called = true; } })({}, fakeRes());
  assert.equal(called, false);
});

test("CQ-2: lỗi 500 được log phía server (response vẫn không lộ chi tiết)", async (t) => {
  const logged = [];
  t.mock.method(console, "error", (...args) => logged.push(args));
  const res = fakeRes();
  const error = new Error("mongo down: secret detail");
  await asyncRoute(async () => { throw error; }, "Không lưu được.")({ method: "PUT", originalUrl: "/api/boards/1" }, res);
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { error: "Không lưu được." });
  assert.equal(logged.length, 1);
  assert.ok(logged[0].includes(error));
});

test("CQ-2: handler ném lỗi sau khi đã trả lời thì chuyển cho next, không ghi response lần hai", async (t) => {
  t.mock.method(console, "error", () => {});
  const res = { ...fakeRes(), headersSent: true, status() { throw new Error("headers already sent"); } };
  const error = new Error("late");
  let passed;
  await asyncRoute(async () => { throw error; }, "x")({}, res, (e) => { passed = e; });
  assert.equal(passed, error);
});

test("CQ-3: stream file lỗi giữa chừng không làm sập tiến trình, response bị cắt", async (t) => {
  const { Readable, Writable } = await import("node:stream");
  const warned = [];
  t.mock.method(console, "warn", (...args) => warned.push(args));
  const body = new Readable({ read() {} });
  const res = new Writable({ write(_chunk, _enc, cb) { cb(); } });
  pipeToResponse(body, res);
  body.push("phần đầu");
  body.destroy(new Error("R2 đứt kết nối"));
  await new Promise((resolve) => res.on("close", resolve));
  assert.equal(res.destroyed, true);
  assert.equal(warned.length, 1);
});

async function listen(t, app) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return async (path, init) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, init);
    return { status: res.status, type: res.headers.get("content-type") || "", body: await res.text() };
  };
}

// CQ-31: lỗi của body-parser (JSON hỏng, thân quá lớn) trước đây ra trang HTML
// mặc định của Express. Kiểm trên app thật: express.json chạy trước requireAuth.
test("CQ-31: JSON hỏng gửi tới API thì 400 JSON, không phải trang HTML", async (t) => {
  const request = await listen(t, createApp());
  const res = await request("/api/calculator", { method: "PUT", headers: { "content-type": "application/json" }, body: "{oops" });
  assert.equal(res.status, 400);
  assert.match(res.type, /application\/json/);
  assert.deepEqual(JSON.parse(res.body), { error: "invalid_json" });
});

test("CQ-31: next(e) và thân quá lớn cũng ra JSON; lỗi 500 được log", async (t) => {
  const app = express();
  app.use(express.json({ limit: "10b" }));
  app.post("/echo", (req, res) => res.json(req.body));
  app.get("/boom", (_req, _res, next) => next(new Error("hỏng")));
  app.use(jsonErrorHandler);
  const request = await listen(t, app);
  const big = await request("/echo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ a: "xxxxxxxxxx" }) });
  assert.deepEqual([big.status, JSON.parse(big.body)], [413, { error: "payload_too_large" }]);
  const logged = t.mock.method(console, "error", () => {});
  const boom = await request("/boom");
  assert.deepEqual([boom.status, JSON.parse(boom.body)], [500, { error: "server_error" }]);
  assert.equal(logged.mock.callCount(), 1);
});
