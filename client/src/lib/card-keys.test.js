import { test } from "node:test";
import assert from "node:assert/strict";
import { cardKeyOf, createCardKeys, remapCardKeys } from "./card-keys.js";

const plan = (pairs) => ({ nodes: new Map(pairs) });

test("card-keys: mặc định key là id", () => {
  assert.equal(cardKeyOf(createCardKeys(), 7), "7");
});

test("card-keys: thẻ đổi id 2 → 3 giữ key cũ; id 2 (giờ là thẻ người kia) nhận key khác", () => {
  const k = createCardKeys();
  remapCardKeys(k, plan([[2, 3]]));
  assert.equal(cardKeyOf(k, 3), "2");
  assert.notEqual(cardKeyOf(k, 2), "2");
  assert.notEqual(cardKeyOf(k, 2), cardKeyOf(k, 3));
});

test("card-keys: đổi id hai lần liên tiếp vẫn giữ key ban đầu, không key nào trùng", () => {
  const k = createCardKeys();
  remapCardKeys(k, plan([[2, 3]]));
  remapCardKeys(k, plan([[3, 4]]));
  assert.equal(cardKeyOf(k, 4), "2");
  const keys = [2, 3, 4, 5].map((id) => cardKeyOf(k, id));
  assert.equal(new Set(keys).size, keys.length);
});

test("card-keys: hai thẻ đổi chéo id (2 → 3, 3 → 4) cùng lúc", () => {
  const k = createCardKeys();
  remapCardKeys(k, plan([[2, 3], [3, 4]]));
  assert.equal(cardKeyOf(k, 3), "2");
  assert.equal(cardKeyOf(k, 4), "3");
  const keys = [2, 3, 4].map((id) => cardKeyOf(k, id));
  assert.equal(new Set(keys).size, 3);
});

test("card-keys: bản đồ rỗng hoặc chỉ đổi bộ khác thì không làm gì", () => {
  const k = createCardKeys();
  remapCardKeys(k, null);
  remapCardKeys(k, { edges: new Map([[1, 2]]) });
  assert.equal(k.map.size, 0);
});
