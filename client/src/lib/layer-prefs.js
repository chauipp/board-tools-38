// @ts-check
// Tuỳ chọn CÁ NHÂN của hai lớp Làm / Chơi: đang xem lớp nào, và lớp còn lại mờ
// đến đâu. Lưu localStorage (như công tắc "Chấm chạy trên dây nối"), không ghi vào
// board: hai người cùng mở một board có thể mỗi người xem một lớp.

import { DEFAULT_LAYER, isBoardLayer } from "../../../shared/board-layers.js";

export const LAYER_MODE_KEY = "boardtools.layerMode";
export const LAYER_DIM_KEY = "boardtools.layerDim";

/** Độ mờ (phần trăm độ đậm còn lại) của lớp không được chọn. */
export const LAYER_DIM_MIN = 8;
export const LAYER_DIM_MAX = 60;
export const LAYER_DIM_DEFAULT = 22;

/** @param {unknown} value */
export function clampLayerDim(value) {
  const n = typeof value === "number" ? value : Number.parseFloat(String(value));
  if (!Number.isFinite(n)) return LAYER_DIM_DEFAULT;
  return Math.min(LAYER_DIM_MAX, Math.max(LAYER_DIM_MIN, Math.round(n)));
}

// Storage có thể vắng hoặc ném lỗi (chế độ riêng tư, hết chỗ): coi như chưa lưu gì.
/** @param {Pick<Storage, "getItem"> | null | undefined} storage @param {string} key */
function read(storage, key) {
  try { return storage ? storage.getItem(key) : null; } catch { return null; }
}

/** @param {Pick<Storage, "setItem"> | null | undefined} storage @param {string} key @param {string} value */
function write(storage, key, value) {
  try { storage?.setItem(key, value); } catch { /* không lưu được thì thôi */ }
}

/** @param {Pick<Storage, "getItem"> | null | undefined} storage */
export function loadLayerMode(storage) {
  const saved = read(storage, LAYER_MODE_KEY);
  return isBoardLayer(saved) ? /** @type {string} */ (saved) : DEFAULT_LAYER;
}

/** @param {Pick<Storage, "setItem"> | null | undefined} storage @param {string} mode */
export function saveLayerMode(storage, mode) {
  write(storage, LAYER_MODE_KEY, isBoardLayer(mode) ? mode : DEFAULT_LAYER);
}

/** @param {Pick<Storage, "getItem"> | null | undefined} storage */
export function loadLayerDim(storage) {
  const saved = read(storage, LAYER_DIM_KEY);
  return saved == null ? LAYER_DIM_DEFAULT : clampLayerDim(saved);
}

/** @param {Pick<Storage, "setItem"> | null | undefined} storage @param {number} dim */
export function saveLayerDim(storage, dim) {
  write(storage, LAYER_DIM_KEY, String(clampLayerDim(dim)));
}
