// @ts-check
// Cầu vượt người dùng chọn ở giao điểm hai dây — dùng chung client
// (lib/edge-crossings.js: đọc, sửa, vẽ) và server (validation/board.js: kiểm
// payload), để hai bên không lệch nhau về kiểu cầu hay hình dạng dữ liệu.
//
// `edge.bridgeOver` là danh sách các dây mà dây này vượt lên. Mỗi mục là
// `{ id, style }`; một id dạng số trần (bản thử đầu tiên) được đọc là vòm.

/** Kiểu cầu: "cut" viền nền (mặc định), "arc" vòm. */
export const BRIDGE_STYLES = Object.freeze(["cut", "arc"]);
export const DEFAULT_BRIDGE_STYLE = "cut";
export const LEGACY_BRIDGE_STYLE = "arc";
/** Tối đa số mục trong `bridgeOver` của một dây. */
export const BRIDGE_OVER_PER_EDGE = 200;

/** @param {unknown} id */
export function isBridgeId(id) {
  return typeof id === "number" && Number.isFinite(id);
}

/**
 * Một mục `bridgeOver` có đúng hình dạng không: id số trần, hoặc
 * `{ id: số, style?: "cut" | "arc" }` không có khóa lạ.
 * @param {unknown} entry
 */
export function isBridgeEntry(entry) {
  if (isBridgeId(entry)) return true;
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  const { id, style, ...rest } = /** @type {Record<string, unknown>} */ (entry);
  return isBridgeId(id) && (style === undefined || BRIDGE_STYLES.includes(/** @type {string} */ (style))) && !Object.keys(rest).length;
}
