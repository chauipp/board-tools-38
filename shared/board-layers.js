// @ts-check
// Hai lớp của board — dùng chung client (chuẩn hoá, vẽ, tính số dây) và server
// (validation/board.js: kiểm payload), để hai bên không lệch nhau về id lớp hay
// hình dạng dữ liệu.
//
// - Lớp Làm (`work`): board như trước giờ — thứ tự làm việc, dây Phụ thuộc /
//   Mở khóa.
// - Lớp Chơi (`play`): thứ tự người chơi đi qua. Số trên dây chơi KHÔNG lưu,
//   client tính lại (client/src/lib/play-flow.js).
//
// Dữ liệu:
// - `layers` trên thẻ, dây, khung và bản vẽ: mảng id lớp. THIẾU = chỉ lớp Làm, nên board
//   cũ đọc và lưu y như trước, không cần migration.
// - `edge.playBack`: người dùng ghi đè việc dây chơi là dây quay lại (true)
//   hay đi tiếp (false). Thiếu = để phép duyệt tự quyết.
// - `board.playStartId`: id thẻ Bắt đầu của lớp Chơi (null = chưa có).
//
// Không có lớp thứ ba.

export const LAYER_WORK = "work";
export const LAYER_PLAY = "play";
export const BOARD_LAYERS = Object.freeze([LAYER_WORK, LAYER_PLAY]);
export const DEFAULT_LAYER = LAYER_WORK;

const DEFAULT_LAYERS = Object.freeze([DEFAULT_LAYER]);

/** @param {unknown} id */
export function isBoardLayer(id) {
  return typeof id === "string" && BOARD_LAYERS.includes(id);
}

/**
 * `layers` có đúng hình dạng không: mảng 1–2 id lớp, không lặp. Dùng cho server;
 * thiếu field thì người gọi bỏ qua (thiếu = lớp Làm).
 * @param {unknown} value
 */
export function isLayerList(value) {
  return Array.isArray(value) && value.length >= 1 && value.length <= BOARD_LAYERS.length &&
    value.every(isBoardLayer) && new Set(value).size === value.length;
}

/**
 * Các lớp của một thẻ/dây. Thiếu, rỗng hay hỏng đều đọc là chỉ lớp Làm — một
 * thẻ luôn thuộc ít nhất một lớp. Kết quả theo thứ tự BOARD_LAYERS.
 * @param {{ layers?: unknown } | null | undefined} item
 * @returns {readonly string[]}
 */
export function layersOf(item) {
  const raw = item?.layers;
  if (!Array.isArray(raw)) return DEFAULT_LAYERS;
  const out = BOARD_LAYERS.filter((layer) => raw.includes(layer));
  return out.length ? out : DEFAULT_LAYERS;
}

/**
 * @param {{ layers?: unknown } | null | undefined} item
 * @param {string} layer
 */
export function inLayer(item, layer) {
  const raw = item?.layers;
  // Đường nhanh cho board cũ: không có field thì khỏi dựng mảng.
  if (!Array.isArray(raw)) return layer === DEFAULT_LAYER;
  return layersOf(item).includes(layer);
}

/**
 * Giá trị để GHI vào `item.layers`: undefined khi chỉ là lớp Làm (không ghi
 * field, giữ dữ liệu như board cũ), không thì mảng theo thứ tự BOARD_LAYERS.
 * @param {readonly string[]} layers
 * @returns {string[] | undefined}
 */
export function layersValue(layers) {
  const out = BOARD_LAYERS.filter((layer) => layers.includes(layer));
  if (!out.length || (out.length === 1 && out[0] === DEFAULT_LAYER)) return undefined;
  return out;
}

/**
 * Bản sao của `item` thuộc đúng các lớp `layers` (không sửa `item`). Trả CHÍNH
 * `item` khi không có gì đổi.
 * @template {{ layers?: unknown }} T
 * @param {T} item
 * @param {readonly string[]} layers
 * @returns {T}
 */
export function withLayers(item, layers) {
  const value = layersValue(layers);
  const current = layersOf(item);
  const target = value || DEFAULT_LAYERS;
  if (current.length === target.length && current.every((l, i) => l === target[i]) &&
    (value ? Array.isArray(item.layers) : item.layers === undefined)) return item;
  const { layers: _drop, ...rest } = item;
  return /** @type {T} */ (value ? { ...rest, layers: value } : rest);
}

/**
 * Thêm `item` vào `layer` (giữ các lớp đang có).
 * @template {{ layers?: unknown }} T
 * @param {T} item
 * @param {string} layer
 * @returns {T}
 */
export function addLayer(item, layer) {
  return inLayer(item, layer) ? item : withLayers(item, [...layersOf(item), layer]);
}

/**
 * Bỏ `item` khỏi `layer`. Lớp cuối cùng không bỏ được theo cách này: thẻ chỉ
 * thuộc `layer` thì chuyển sang lớp còn lại — nó không bao giờ rơi vào "không
 * lớp nào".
 * @template {{ layers?: unknown }} T
 * @param {T} item
 * @param {string} layer
 * @returns {T}
 */
export function removeLayer(item, layer) {
  if (!inLayer(item, layer)) return item;
  const rest = layersOf(item).filter((l) => l !== layer);
  return withLayers(item, rest.length ? rest : BOARD_LAYERS.filter((l) => l !== layer));
}

/** Lớp còn lại. @param {string} layer */
export function otherLayer(layer) {
  return layer === LAYER_PLAY ? LAYER_WORK : LAYER_PLAY;
}
