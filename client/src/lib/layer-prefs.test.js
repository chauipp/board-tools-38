import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LAYER_DIM_DEFAULT, LAYER_DIM_KEY, LAYER_DIM_MAX, LAYER_DIM_MIN, LAYER_MODE_KEY,
  clampLayerDim, loadLayerDim, loadLayerMode, saveLayerDim, saveLayerMode
} from "./layer-prefs.js";

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}

test("mặc định: lớp Làm, độ mờ 22%, khoảng 8–60%", () => {
  const storage = memoryStorage();
  assert.equal(loadLayerMode(storage), "work");
  assert.equal(loadLayerDim(storage), 22);
  assert.deepEqual([LAYER_DIM_MIN, LAYER_DIM_MAX, LAYER_DIM_DEFAULT], [8, 60, 22]);
});

test("lưu rồi đọc lại; giá trị lạ về mặc định, độ mờ bị kẹp vào khoảng", () => {
  const storage = memoryStorage();
  saveLayerMode(storage, "play");
  saveLayerDim(storage, 40);
  assert.equal(storage.data[LAYER_MODE_KEY], "play");
  assert.equal(storage.data[LAYER_DIM_KEY], "40");
  assert.equal(loadLayerMode(storage), "play");
  assert.equal(loadLayerDim(storage), 40);
  assert.equal(loadLayerMode(memoryStorage({ [LAYER_MODE_KEY]: "third" })), "work");
  assert.equal(loadLayerDim(memoryStorage({ [LAYER_DIM_KEY]: "abc" })), 22);
  assert.equal(clampLayerDim(1), 8);
  assert.equal(clampLayerDim(99), 60);
  assert.equal(clampLayerDim("33.6"), 34);
});

test("storage vắng hoặc ném lỗi không làm hỏng gì", () => {
  const broken = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } };
  assert.equal(loadLayerMode(broken), "work");
  assert.equal(loadLayerDim(null), 22);
  saveLayerMode(broken, "play");
  saveLayerDim(undefined, 30);
});
