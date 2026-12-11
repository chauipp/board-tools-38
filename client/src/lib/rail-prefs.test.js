import { test } from "node:test";
import assert from "node:assert/strict";
import { RAIL_LABELS_KEY, loadRailLabels, saveRailLabels } from "./rail-prefs.js";

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}

test("mặc định hiện tên công cụ; giá trị lạ cũng coi là hiện", () => {
  assert.equal(loadRailLabels(memoryStorage()), true);
  assert.equal(loadRailLabels(memoryStorage({ [RAIL_LABELS_KEY]: "abc" })), true);
  assert.equal(loadRailLabels(null), true);
});

test("thu gọn rồi mở lại: lưu và đọc lại đúng", () => {
  const storage = memoryStorage();
  saveRailLabels(storage, false);
  assert.equal(storage.data[RAIL_LABELS_KEY], "0");
  assert.equal(loadRailLabels(storage), false);
  saveRailLabels(storage, true);
  assert.equal(loadRailLabels(storage), true);
});

test("storage ném lỗi: không vỡ, về mặc định", () => {
  const broken = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } };
  assert.equal(loadRailLabels(broken), true);
  assert.doesNotThrow(() => saveRailLabels(broken, false));
});
