// @ts-check
// Thanh công cụ trái hiện tên công cụ bên cạnh icon hay chỉ icon. Lưu
// localStorage, riêng từng máy và chung cho mọi board (như "Cuộn hai ngón" ở
// lib/pointer-input.js): thu gọn một lần là gọn ở mọi board. Workspace state
// của server thì theo từng board, nên không hợp cho lựa chọn này.
//
// Mặc định HIỆN tên: người mới không đoán được 8–12 icon nghĩa là gì, còn người
// đã quen thì thu gọn một lần là xong.

export const RAIL_LABELS_KEY = "boardtools.railLabels";

/** @param {Pick<Storage, "getItem"> | null | undefined} storage */
export function loadRailLabels(storage) {
  // Storage có thể vắng hoặc ném lỗi (chế độ riêng tư): coi như chưa chọn gì.
  try { return storage?.getItem(RAIL_LABELS_KEY) !== "0"; } catch { return true; }
}

/** @param {Pick<Storage, "setItem"> | null | undefined} storage @param {boolean} on */
export function saveRailLabels(storage, on) {
  try { storage?.setItem(RAIL_LABELS_KEY, on ? "1" : "0"); } catch { /* không lưu được thì thôi */ }
}
