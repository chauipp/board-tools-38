import { test } from "node:test";
import assert from "node:assert/strict";
import { newId } from "./new-id.js";

test("CQ-22: newId dùng crypto.randomUUID khi có", (t) => {
  t.mock.method(globalThis.crypto, "randomUUID", () => "uuid-1");
  assert.equal(newId("flow"), "uuid-1");
});

test("CQ-22: không có crypto.randomUUID (HTTP qua IP LAN) vẫn sinh được id, không trùng trong cùng mili giây", (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true });
  t.after(() => Object.defineProperty(globalThis, "crypto", original));
  t.mock.method(Date, "now", () => 1700000000000);
  const ids = new Set(Array.from({ length: 50 }, () => newId("metric")));
  assert.equal(ids.size, 50);
  for (const id of ids) assert.match(id, /^metric-1700000000000-[a-z0-9]+$/);
});
