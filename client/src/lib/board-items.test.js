import { test } from "node:test";
import assert from "node:assert/strict";
import { newNode, edgesWithoutEndpoints } from "./board-items.js";

test("CQ-39 newNode: field nội dung để trống, extra ghi đè sau cùng", () => {
  assert.deepEqual(newNode(3, "A", 10, 20), { id: 3, title: "A", desc: "", tagId: null, statusId: null, x: 10, y: 20 });
  assert.deepEqual(newNode(3, "A", 10, 20, { w: 420, desc: "x" }).desc, "x");
});

test("CQ-39 edgesWithoutEndpoints: phân biệt thẻ và khung trùng id", () => {
  const edges = [
    { id: 1, from: 1, to: 2 },                                  // thẻ 1 → thẻ 2 (board cũ, không có kind)
    { id: 2, from: 1, fromKind: "group", to: 3, toKind: "node" }, // khung 1 → thẻ 3
    { id: 3, from: 4, to: 1, toKind: "group" },                 // thẻ 4 → khung 1
    { id: 4, from: 5, to: 6 }
  ];
  assert.deepEqual(edgesWithoutEndpoints(edges, { nodeIds: new Set([1]) }).map((e) => e.id), [2, 3, 4]);
  assert.deepEqual(edgesWithoutEndpoints(edges, { groupIds: new Set([1]) }).map((e) => e.id), [1, 4]);
  assert.deepEqual(edgesWithoutEndpoints(edges, { nodeIds: new Set([6]), groupIds: new Set([1]) }).map((e) => e.id), [1]);
  assert.deepEqual(edgesWithoutEndpoints(edges).map((e) => e.id), [1, 2, 3, 4]);
});
