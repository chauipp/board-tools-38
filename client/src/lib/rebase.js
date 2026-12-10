// Ghép thay đổi của mình lên trên bản mới nhất của server, sau khi server từ
// chối một lần lưu vì có người khác lưu trước.
//
// Vì sao cần: mỗi lần lưu là một cú PUT mang TOÀN BỘ board, và server ghi đè cả
// document. Hai người cùng sửa thì người lưu sau đè mất thay đổi của người lưu
// trước — âm thầm, cả trên server lẫn trên màn hình người bị mất khi gói
// board:update phát lại về. Cửa sổ đúng bằng một vòng mạng, nên nó không xảy ra
// mỗi ngày, nhưng khi xảy ra thì không ai biết gì cả.
//
// Cách chữa ở đây KHÔNG phải là "ai lưu trước thắng" — như vậy chỉ đổi người
// mất. Server phát hiện va chạm và trả về bản của nó; phía này tính xem TỪ LÚC
// đồng bộ lần cuối MÌNH đã đổi những gì, rồi đắp đúng chừng ấy thay đổi lên bản
// của server. Hai người sửa hai thẻ khác nhau thì cả hai thay đổi cùng sống.
//
// Toàn bộ file là hàm thuần (board → board), không chạm React, không chạm mạng
// — vì đây là đường dữ liệu, chỗ mà một lỗi tinh vi nghĩa là mất việc của người
// dùng chứ không phải một khung hình xấu.

import { BOARD_COLLECTIONS, BOARD_GAME_DESIGN_FIELDS, BOARD_PLAY_FIELDS, BOARD_THEME_FIELDS } from "../../../shared/board-fields.js";
import { repairLayers } from "./board-layers.js";
import { customCardTypeId, customCardTypeNumber } from "../../../shared/card-types.js";

// Mọi bộ sưu tập trong board đều là mảng các đối tượng có `id`, mỗi bộ đi kèm
// một bộ đếm id kế tiếp. Lấy từ shared (CQ-6): trước đây chép tay ở đây, thêm
// field vào shared mà quên chỗ này thì rebase và hoàn tác bỏ qua field đó.
export const COLLECTIONS = BOARD_COLLECTIONS;

// Thiết lập cấp bảng: không có id, nên chỉ có luật "ai đổi thì người đó thắng".
export const SCALARS = [...BOARD_THEME_FIELDS, "kind", ...BOARD_GAME_DESIGN_FIELDS, ...BOARD_PLAY_FIELDS];

function listOf(board, key) {
  const v = board ? board[key] : null;
  return Array.isArray(v) ? v : [];
}

function byId(list) {
  const m = new Map();
  for (const o of list) if (o && Number.isFinite(o.id)) m.set(o.id, o);
  return m;
}

// So sánh bằng JSON: đủ cho dữ liệu board (số, chuỗi, mảng, đối tượng phẳng) và
// không cần một hàm deepEqual riêng để bảo trì. Thứ tự khoá khác nhau có thể
// cho ra "đã đổi" dù nội dung y hệt — vô hại, chỉ khiến ta khẳng định lại đúng
// giá trị đó. Chiều ngược lại (nội dung khác mà báo giống) thì không xảy ra.
function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Một bộ sưu tập đã đổi những gì giữa `base` (lần đồng bộ cuối) và `next`
 * (bản mình muốn lưu).
 */
export function diffCollection(base, next) {
  const B = byId(base || []);
  const N = byId(next || []);
  const removed = [];
  const added = [];
  const changed = [];
  for (const id of B.keys()) if (!N.has(id)) removed.push(id);
  for (const [id, item] of N) {
    const before = B.get(id);
    if (!before) added.push(item);
    else if (!same(before, item)) changed.push(item);
  }
  return { removed, added, changed };
}

export function diffBoard(base, next) {
  const collections = {};
  for (const { key } of COLLECTIONS) {
    collections[key] = diffCollection(listOf(base, key), listOf(next, key));
  }
  const scalars = {};
  for (const k of SCALARS) {
    const before = base ? base[k] ?? null : null;
    const after = next ? next[k] ?? null : null;
    // So nội dung, không so tham chiếu (R3-4): Game Flow/Balance/Brief là
    // object, và chuẩn hoá lại board cho ra object mới dù nội dung không đổi.
    // So tham chiếu thì mình "thắng" một phần mình không hề đụng, và bản người
    // kia vừa sửa bị ghi đè.
    if (!same(before, after)) scalars[k] = after;
  }
  return { collections, scalars };
}

function maxId(list) {
  let m = 0;
  for (const o of list) if (o && Number.isFinite(o.id) && o.id > m) m = o.id;
  return m;
}

// Thứ mình vừa TẠO có thể trùng id với thứ người kia vừa tạo: hai máy cùng đọc
// nextNodeId = 57 rồi cùng cấp id 57 cho hai thẻ khác nhau. Đắp thẳng lên là
// board có hai thẻ id 57 — hỏng nặng hơn hẳn cái lỗi đang chữa. Nên thứ của
// MÌNH được cấp id mới, và mọi chỗ trỏ tới nó phải viết lại theo.
//
// Chỉ tính là va chạm khi server có id đó mà `base` thì không: nếu base cũng có
// thì đó chính là thứ mình đang sửa, không phải thứ mới.
//
// `inherit` (R4-1, review vòng 4): bản đồ đổi id đã dùng cho một bản CŨ hơn của
// chính mình trên cùng bản server — cú PUT đang bay, hoặc bản chờ đứng trước.
// Thứ đã được cấp id ở đó phải giữ đúng id ấy ở đây, và thứ mới khác không được
// lấy id ấy. Thiếu nó thì mỗi bản được đánh số riêng: cú đang bay công bố A là
// thẻ 2, bản chờ sau lại trao số 2 cho B — người kia sửa thẻ 2 thì trúng B.
function planRemap(server, base, delta, inherit) {
  const plan = {};
  for (const { key, counter } of COLLECTIONS) {
    const added = delta.collections[key].added;
    if (!added.length) continue;
    const inherited = inherit?.[key];
    const taken = new Set(byId(listOf(server, key)).keys());
    if (inherited) for (const to of inherited.values()) taken.add(to);
    const baseIds = byId(listOf(base, key));
    // Id dưới bộ đếm của server là id server ĐÃ cấp cho ai đó, kể cả thứ đã bị
    // xoá. Giữ lại một id như thế là tái dùng id: máy khác còn đang cầm cú "xoá
    // thẻ 5" (thẻ cũ) sẽ xoá nhầm thẻ mới của mình mang số 5 (R4-1).
    const serverNext = Number.isFinite(server?.[counter]) ? server[counter] : 1;
    const map = new Map();
    let free = Math.max(
      maxId(listOf(server, key)),
      maxId(added),
      Number.isFinite(server?.[counter]) ? server[counter] - 1 : 0,
      maxTarget(inherited)
    );
    for (const item of added) {
      if (inherited?.has(item.id)) {
        const to = inherited.get(item.id);
        if (to !== item.id) map.set(item.id, to);
        continue;
      }
      if (baseIds.has(item.id) || (!taken.has(item.id) && item.id >= serverNext)) continue;
      free += 1;
      map.set(item.id, free);
    }
    if (map.size) plan[key] = map;
  }
  return plan;
}

function maxTarget(map) {
  let m = 0;
  if (map) for (const to of map.values()) if (to > m) m = to;
  return m;
}

// Bản đồ để bản chờ thừa hưởng từ cú đang bay `flight` (đã ghép lên `server`):
// `plan` của nó, cộng mọi id `flight` mang mà `server` chưa có, ánh xạ vào
// chính nó. Những id đó sắp được công bố dù không bị đổi, nên bản chờ không
// được cấp chúng cho thứ khác (kể cả khi bản chờ đã xoá thứ đang mang chúng).
export function reservePlan(plan, flight, server) {
  const out = {};
  for (const { key } of COLLECTIONS) {
    const onServer = byId(listOf(server, key));
    // Id vừa được cấp lại thì đã nằm trong `plan` (dưới id cũ của nó); id cũ
    // đó trong bản chờ là CÙNG thứ ấy, không phải id mới này.
    const moved = new Set(plan?.[key] ? plan[key].values() : []);
    const map = new Map();
    for (const o of listOf(flight, key)) {
      if (o && Number.isFinite(o.id) && !onServer.has(o.id) && !moved.has(o.id)) map.set(o.id, o.id);
    }
    if (map.size) out[key] = map;
  }
  return combinePlans(out, plan);
}

// Gộp hai bản đồ đổi id (`later` thắng khi cùng khoá). Dùng để bản chờ sau
// thừa hưởng cả bản đồ của cú đang bay lẫn của các bản chờ trước nó.
export function combinePlans(earlier, later) {
  if (!earlier) return later || null;
  if (!later) return earlier;
  const out = {};
  for (const key of new Set([...Object.keys(earlier), ...Object.keys(later)])) {
    out[key] = new Map([...(earlier[key] || []), ...(later[key] || [])]);
  }
  return out;
}

function remapped(plan, key, id) {
  const m = plan[key];
  if (!m) return id;
  const next = m.get(id);
  return next === undefined ? id : next;
}

// Các phần Game Design trỏ tới thẻ bằng mảng `cardIds` chứa id dạng CHUỖI,
// nằm sâu ở nhiều chỗ: từng bước của gameDesignFlow, từng chỉ số của
// gameDesignBalance, và các mục trong `design` của mỗi thẻ (playtest, decision
// log, follow-up…). Đi hết cây và đưa mọi mảng `cardIds` qua `fix`. Trả về CHÍNH
// giá trị cũ khi không có gì đổi, để không sinh ra "thay đổi" giả.
function mapCardIds(value, fix) {
  if (Array.isArray(value)) {
    let out = value;
    value.forEach((v, i) => {
      const w = mapCardIds(v, fix);
      if (w !== v) {
        if (out === value) out = value.slice();
        out[i] = w;
      }
    });
    return out;
  }
  if (!value || typeof value !== "object") return value;
  let out = value;
  for (const [k, v] of Object.entries(value)) {
    const w = k === "cardIds" && Array.isArray(v) ? fix(v) : mapCardIds(v, fix);
    if (w !== v) {
      if (out === value) out = { ...value };
      out[k] = w;
    }
  }
  return out;
}

// Dời `cardIds` của MÌNH theo bản đồ đổi id của thẻ (R3-4, Codex vòng 3).
function remapCardIds(value, plan) {
  const m = plan.nodes;
  if (!m || !m.size) return value;
  return mapCardIds(value, (ids) => {
    let changed = false;
    const out = ids.map((id) => {
      const to = m.get(Number(id));
      if (to === undefined || String(Number(id)) !== String(id)) return id;
      changed = true;
      return String(to);
    });
    return changed ? out : ids;
  });
}

// Các trường cấp bảng có thể có `cardIds` bên trong: mọi field game-design.
// mapCardIds duyệt cả cây và chỉ đụng tới khoá `cardIds`, nên field không có
// tham chiếu thẻ đi qua nguyên vẹn.
export const CARD_REF_SCALARS = BOARD_GAME_DESIGN_FIELDS;

// Field cấp bảng là MỘT id thẻ dạng số: điểm bắt đầu của lớp Chơi.
export const CARD_ID_SCALARS = BOARD_PLAY_FIELDS;

// Dời một field id thẻ của MÌNH theo bản đồ đổi id.
function remapCardId(value, plan) {
  return Number.isFinite(value) ? remapped(plan, "nodes", value) : value;
}

// Khoá cây (`treeLayoutLock`, lib/locked-tree.js) trỏ tới thẻ và khung theo id
// (R4-3, review vòng 4): `groupMembers` là { <id khung>: [id thẻ] },
// `siblingOrder` và `branchDirections` dùng khoá dạng "node:<id>" / "group:<id>"
// (tree-layout.js: edgeKey). Trả về CHÍNH object cũ khi không có gì đổi.
function remapTreeLock(lock, plan) {
  if (!lock || typeof lock !== "object" || Array.isArray(lock)) return lock;
  let changed = false;
  const num = (bucket, id) => {
    const n = typeof id === "number" ? id : Number(id);
    if (!Number.isFinite(n) || String(n) !== String(id)) return id;
    const to = remapped(plan, bucket, n);
    if (to === n) return id;
    changed = true;
    return typeof id === "number" ? to : String(to);
  };
  const itemKey = (k) => {
    const m = typeof k === "string" ? /^(node|group):(.+)$/.exec(k) : null;
    if (!m) return k;
    const to = num(m[1] === "group" ? "groups" : "nodes", m[2]);
    return to === m[2] ? k : `${m[1]}:${to}`;
  };
  const mapObject = (obj, mapKey, mapValue) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [mapKey(k), mapValue(v)]));
  };
  const ids = (fn) => (v) => (Array.isArray(v) ? v.map(fn) : v);
  const next = { ...lock };
  if (lock.groupMembers) next.groupMembers = mapObject(lock.groupMembers, (k) => num("groups", k), ids((id) => num("nodes", id)));
  if (lock.siblingOrder) next.siblingOrder = mapObject(lock.siblingOrder, itemKey, ids(itemKey));
  if (lock.branchDirections) next.branchDirections = mapObject(lock.branchDirections, itemKey, (v) => v);
  return changed ? next : lock;
}

// Viết lại mọi tham chiếu id bên trong MỘT phần tử của mình. Phần tử của server
// không bao giờ đi qua đây: chúng đã nhất quán với nhau rồi, chỉ có phía mình
// mới bị đổi id.
//
// Bản đồ tham chiếu trong board:
//   edge.from/to  → nodes hoặc groups, tuỳ fromKind/toKind
//   node.statusId → statuses ·  node.tagId → tags
//   node.type     → cardTypes, dưới dạng CHUỖI "custom-<id>" (shared/card-types.js)
//   color         → palette, dưới dạng CHUỖI token "pal-<id>" (xem lib/palette.js)
function rewriteRefs(key, item, plan) {
  let out = item;
  const set = (field, value) => {
    if (out[field] === value) return;
    if (out === item) out = { ...item };
    out[field] = value;
  };

  if (Object.prototype.hasOwnProperty.call(item, "color") && typeof item.color === "string") {
    const m = /^pal-(\d+)$/.exec(item.color);
    if (m) {
      const to = remapped(plan, "palette", Number(m[1]));
      if (to !== Number(m[1])) set("color", "pal-" + to);
    }
  }

  if (key === "nodes") {
    // `design` (và mọi trường khác) có thể trỏ tới thẻ qua `cardIds`.
    const refs = remapCardIds(out, plan);
    if (refs !== out) out = refs;
    if (Number.isFinite(item.statusId)) set("statusId", remapped(plan, "statuses", item.statusId));
    if (Number.isFinite(item.tagId)) set("tagId", remapped(plan, "tags", item.tagId));
    // Loại thẻ tự tạo: node.type = "custom-<id>" trỏ vào cardTypes.
    const customType = customCardTypeNumber(item.type);
    if (customType !== null) set("type", customCardTypeId(remapped(plan, "cardTypes", customType)));
  }

  if ((key === "nodes" || key === "groups") && item.treeLayoutLock) {
    set("treeLayoutLock", remapTreeLock(item.treeLayoutLock, plan));
  }

  if (key === "edges") {
    const endpoint = (kindField, idField) => {
      const bucket = (item[kindField] || "node") === "group" ? "groups" : "nodes";
      if (Number.isFinite(item[idField])) set(idField, remapped(plan, bucket, item[idField]));
    };
    endpoint("fromKind", "from");
    endpoint("toKind", "to");
  }

  const selfId = remapped(plan, key, item.id);
  if (selfId !== item.id) set("id", selfId);
  return out;
}

// Ghép MỘT phần tử mình đã sửa vào bản của server, theo từng trường cấp một
// (R3-2, Codex vòng 3). Trước đây phần tử của mình thay nguyên object: mình
// chỉ đổi tên mà người kia vừa dời thẻ và đổi trạng thái thì toạ độ và trạng
// thái lùi về bản cũ của mình.
//
// Luật:
// - Chỉ những trường khác `before` (bản ở lần đồng bộ cuối) mới là thay đổi
//   của mình; mọi trường khác lấy của server.
// - Hai người cùng sửa MỘT trường: bản của mình thắng — cùng luật "người lưu
//   sau thắng" đã có cho cả thẻ.
// - Trường mình xoá (có ở `before`, không có ở `mine`) thì xoá.
// - Trường là object/mảng (media, chi tiết…) được coi là MỘT giá trị, không
//   ghép sâu hơn.
// `mine` đã đi qua rewriteRefs: chỉ trường của mình mang id đã đổi; trường
// lấy từ server giữ id của server, vốn nhất quán với server rồi.
function mergeFields(serverItem, before, mine) {
  const out = { ...serverItem };
  for (const k of changedFields(before, mine)) copyField(out, k, mine);
  return out;
}

const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// Các trường cấp một (trừ id) mà `a` và `b` khác nhau, kể cả trường chỉ có ở
// một bên. Đây là "thay đổi" theo luật ghép của cả file: mergeFields, applyStep
// và guardChanges cùng duyệt bằng nó.
function changedFields(a, b) {
  const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === "id") continue;
    if (hasOwn(a, k) && hasOwn(b, k) && same(a[k], b[k])) continue;
    out.push(k);
  }
  return out;
}

// Trường `k` của `obj` còn đúng như ở `ref` không. `ref` không có trường đó
// thì `obj` phải để rỗng (null/undefined).
function fieldAsIn(obj, k, ref) {
  return hasOwn(ref, k) ? hasOwn(obj, k) && same(obj[k], ref[k]) : obj[k] == null;
}

// Chép trường `k` từ `source` sang `target`; `source` không có thì xoá (sửa tại chỗ).
function copyField(target, k, source) {
  if (hasOwn(source, k)) target[k] = source[k];
  else delete target[k];
}

/**
 * Đắp thay đổi của mình (base → next) lên bản `server`.
 *
 * Trả về null khi kết quả không lành lặn (id trùng, dây nối trỏ vào hư không).
 * Người gọi phải coi null là "không ghép được, đi đường dự phòng" — thà quay về
 * đúng hành vi cũ còn hơn ghi một board hỏng.
 */
export function rebaseBoard(server, base, next) {
  const out = rebaseBoardDetailed(server, base, next);
  return out ? out.board : null;
}

/**
 * Như rebaseBoard, nhưng trả kèm BẢN ĐỒ ĐỔI ID: `{ board, plan }`, với
 * `plan[<bộ sưu tập>]` là Map id cũ → id mới của những thứ MÌNH vừa tạo mà trùng
 * id với thứ người kia tạo. Người gọi cần nó để dời theo mọi thứ còn đang cầm id
 * cũ (thẻ đang sửa, vùng chọn) — xem lib/useBoardStore.js.
 *
 * `inherit` (tuỳ chọn): bản đồ đổi id của một bản cũ hơn của chính mình trên
 * cùng `server` — xem planRemap. lib/save-queue.js truyền nó khi ghép các bản chờ.
 */
export function rebaseBoardDetailed(server, base, next, inherit = null, guards = null) {
  if (!server || !base || !next) return null;
  const delta = diffBoard(base, next);
  const plan = planRemap(server, base, delta, inherit);
  const out = { ...server };

  for (const { key, counter } of COLLECTIONS) {
    out[key] = rebaseCollection(key, delta.collections[key], { server, base, next, plan });
    // Bộ đếm luôn tiến, không bao giờ lùi: lấy giá trị lớn nhất trong ba nguồn
    // và luôn lớn hơn mọi id đang có. Lùi bộ đếm là lần tạo sau sẽ cấp lại một
    // id đang được dùng.
    // Id thừa hưởng cũng tính: thứ mang id đó có thể đã bị mình xoá ở bản này,
    // nhưng bản cũ hơn đang bay vẫn công bố nó (R4-1).
    out[counter] = Math.max(
      counterOf(server, counter),
      counterOf(next, counter),
      maxId(out[key]) + 1,
      maxTarget(inherit?.[key]) + 1
    );
  }

  // Phần cấp bảng mình đã đổi thì mình thắng, nhưng `cardIds` của mình phải
  // trỏ theo thẻ vừa bị cấp lại id (R3-4) — không thì nó trỏ vào thẻ của người
  // kia. Phần mình không đổi giữ nguyên bản của server, kể cả tham chiếu.
  for (const [k, v] of Object.entries(delta.scalars)) {
    out[k] = CARD_REF_SCALARS.includes(k) ? remapCardIds(v, plan) : CARD_ID_SCALARS.includes(k) ? remapCardId(v, plan) : v;
  }

  // Bước hoàn tác/làm lại có trong bản này: xét lại trên `server` (R12-1),
  // trước khi dọn tham chiếu mồ côi.
  if (guards && guards.length) {
    const guarded = applyGuards(out, plan, server, guards);
    if (guarded) return guarded;
  }

  pruneOrphans(out);
  return isSaneBoard(out) ? { board: out, plan } : null;
}

// Một bộ sưu tập của rebaseBoardDetailed: bản server, bỏ thứ mình xoá, ghép
// thứ mình sửa, chèn thứ mình thêm. Trả mảng mới.
function rebaseCollection(key, d, { server, base, next, plan }) {
  const dropped = new Set(d.removed);
  const list = listOf(server, key).filter((o) => !dropped.has(o.id));
  const pos = new Map(list.map((o, i) => [o.id, i]));
  const before = byId(listOf(base, key));

  for (const raw of d.changed) {
    const item = rewriteRefs(key, raw, plan);
    const at = pos.get(item.id);
    // Người kia XOÁ thứ mình vừa sửa: tôn trọng cú xoá. Dựng lại một thẻ đã bị
    // xoá chỉ vì mình lỡ đổi màu nó là hồi sinh thứ người ta cố ý bỏ đi.
    if (at === undefined) continue;
    list[at] = mergeFields(list[at], before.get(raw.id), item);
  }
  // Thứ mình thêm đứng cạnh hàng xóm của nó trong bản của mình, không bị
  // đẩy xuống cuối (R12-4: Undo dựng lại thẻ đầu của [1, 2] mà gặp 409 thì
  // trước đây lưu thành [2, 1]).
  const nextList = d.added.length ? listOf(next, key).map((o) => rewriteRefs(key, o, plan)) : null;
  for (const raw of d.added) {
    const item = rewriteRefs(key, raw, plan);
    if (pos.has(item.id)) continue;
    pos.set(item.id, -1);
    insertNear(list, item, nextList);
  }
  return list;
}

// Xét lại từng bước hoàn tác/làm lại trên bản server. Trả `{ board, plan, notes }`,
// hoặc null nếu kết quả không lành lặn (người gọi rơi về bản ghép thường).
function applyGuards(out, plan, server, guards) {
  let guarded = { ...out };
  let guardedPlan = plan;
  const notes = [];
  // Mỗi bước so với bản server thật; guardChanges phân biệt việc của người
  // kia với việc của chính mình chưa lên server nhờ bản nền lúc bấm và các
  // bước đứng trước nó (R12-8, R12-9).
  guards.forEach((g, i) => {
    guardChanges(guarded, server, g, notes, guards.slice(0, i));
    ({ board: guarded, plan: guardedPlan } = guardAdds(guarded, guardedPlan, server, g, notes));
  });
  pruneOrphans(guarded);
  return isSaneBoard(guarded) ? { board: guarded, plan: guardedPlan, notes } : null;
}

// Cắt tham chiếu mồ côi trên `out` (sửa tại chỗ).
//
// Dây mồ côi. Mình xoá một cái thẻ (nên delta có cả cú xoá thẻ LẪN cú xoá
// những dây nối vào nó), nhưng cùng lúc người kia vừa nối thêm một dây mới vào
// đúng thẻ đó — dây ấy chỉ có trong bản của server nên delta của mình không đụng
// tới, và sau khi thẻ biến mất nó treo lơ lửng. Cắt ở đây, đúng như deleteNode
// vẫn làm khi xoá một thẻ.
//
// Tham chiếu thẻ mồ côi, cùng lý do: mình gắn một thẻ vào bước Player Loop,
// người kia xoá thẻ đó. Server từ chối cả board nếu `cardIds` trỏ vào thẻ không
// còn hoặc lặp id.
function pruneOrphans(out) {
  const nodeIds = new Set(listOf(out, "nodes").map((n) => n.id));
  const groupIds = new Set(listOf(out, "groups").map((g) => g.id));
  out.edges = listOf(out, "edges").filter((e) => {
    const from = (e.fromKind || "node") === "group" ? groupIds : nodeIds;
    const to = (e.toKind || "node") === "group" ? groupIds : nodeIds;
    return from.has(e.from) && to.has(e.to);
  });
  const liveCards = new Set(listOf(out, "nodes").map((n) => String(n.id)));
  const prune = (ids) => {
    const kept = ids.filter((id, i) => liveCards.has(String(id)) && ids.indexOf(id) === i);
    return kept.length === ids.length ? ids : kept;
  };
  out.nodes = mapCardIds(listOf(out, "nodes"), prune);
  for (const k of CARD_REF_SCALARS) if (out[k]) out[k] = mapCardIds(out[k], prune);
  // Lớp Làm / Chơi, cùng lý do: mình thêm một dây vào lớp Chơi đúng lúc người
  // kia bỏ thẻ đầu mút khỏi lớp đó, hay người kia xoá thẻ Bắt đầu. Chỉ gán khi
  // có gì đổi, để board không có dữ liệu lớp không mọc thêm khoá nào.
  const fixed = repairLayers(out);
  if (fixed !== out) {
    out.nodes = fixed.nodes;
    out.edges = fixed.edges;
    if (fixed.playStartId !== out.playStartId) out.playStartId = fixed.playStartId;
  }
}

const counterOf = (board, counter) => (Number.isFinite(board?.[counter]) ? board[counter] : 1);

// Phần tử hiện tại còn y như `ref` không: mọi trường của `ref` giống hệt, và
// trường nào chỉ có ở bản hiện tại thì phải rỗng (null/undefined). Ai đó thêm
// một trường có giá trị (gắn ảnh, viết mô tả…) là đã đụng vào nó.
function untouched(cur, ref) {
  for (const k of Object.keys(ref)) if (!hasOwn(cur, k) || !same(cur[k], ref[k])) return false;
  for (const k of Object.keys(cur)) if (!hasOwn(ref, k) && cur[k] != null) return false;
  return true;
}

/**
 * Áp MỘT bước lịch sử của mình — đi từ `from` tới `to` — lên bản đang có
 * `current` (R5-3, Codex vòng 5). Hoàn tác là applyStep(current, after, before);
 * làm lại là applyStep(current, before, after).
 *
 * Trước đây hoàn tác thay CẢ board bằng bản chụp cũ rồi lưu kèm mốc mới nhất:
 * mọi thứ người khác làm sau bước đó đều bị xoá. Luật bây giờ (chủ dự án chốt
 * 2026-11-29): chỉ đổi những chỗ bản hiện tại còn y như `from`; chỗ nào người
 * khác đã sửa hoặc xoá sau đó thì giữ bản của họ.
 * - Thứ có ở `from` mà không có ở `to` (hoàn tác một cú tạo): bỏ đi nếu chưa ai
 *   đụng vào nó; có người sửa rồi thì giữ.
 * - Thứ có ở `to` mà không có ở `from` (hoàn tác một cú xoá): thêm lại nếu id
 *   đó đang trống.
 * - Thứ có ở cả hai mà khác nhau: theo từng trường cấp một, chỉ trả lại trường
 *   mà bản hiện tại còn giống `from`. Thứ người khác đã xoá thì không dựng lại.
 * - Phần cấp bảng (nền, Game Flow…): cùng luật, theo từng trường.
 * - Bộ đếm id không bao giờ lùi (R5-7b): id đã cấp — kể cả của thứ vừa bị bỏ —
 *   không được cấp lại.
 * Trả null khi kết quả không lành lặn (người gọi coi như không hoàn tác được).
 */
export function applyStep(current, from, to) {
  if (!current || !from || !to) return null;
  const out = { ...current };
  for (const { key, counter } of COLLECTIONS) {
    out[key] = stepCollection(key, current, from, to);
    out[counter] = Math.max(counterOf(current, counter), counterOf(to, counter), maxId(out[key]) + 1);
  }
  for (const k of SCALARS) {
    const f = from[k] ?? null;
    const t = to[k] ?? null;
    if (same(f, t) || !same(current[k] ?? null, f)) continue;
    out[k] = t;
  }
  pruneOrphans(out);
  return isSaneBoard(out) ? out : null;
}

// Một bộ sưu tập của applyStep. Trả mảng mới.
function stepCollection(key, current, from, to) {
  const F = byId(listOf(from, key));
  const T = byId(listOf(to, key));
  const list = listOf(current, key).slice();
  const pos = new Map(list.map((o, i) => [o.id, i]));
  const drop = new Set();
  for (const [id, f] of F) {
    if (T.has(id)) continue;
    const at = pos.get(id);
    if (at !== undefined && untouched(list[at], f)) drop.add(id);
  }
  // Dựng lại thứ bị xoá đúng chỗ cũ (R12-4, insertNear).
  const toList = listOf(to, key);
  let added = false;
  for (const t of toList) {
    if (F.has(t.id) || pos.has(t.id)) continue;
    insertNear(list, t, toList);
    pos.set(t.id, -1);
    added = true;
  }
  if (added) {
    pos.clear();
    list.forEach((o, i) => pos.set(o.id, i));
  }
  for (const [id, t] of T) {
    const f = F.get(id);
    if (!f || same(f, t)) continue;
    const at = pos.get(id);
    if (at === undefined) continue;
    list[at] = stepFields(list[at], f, t);
  }
  return drop.size ? list.filter((o) => !drop.has(o.id)) : list;
}

// Đổi những trường của `cur` còn y như `from` sang giá trị ở `to`. Trường người
// khác đã đổi sau mình thì giữ bản của họ. Trả `cur` nếu không đổi gì.
function stepFields(cur, f, t) {
  let next = cur;
  for (const k of changedFields(f, t)) {
    if (!fieldAsIn(cur, k, f)) continue;
    if (next === cur) next = { ...cur };
    copyField(next, k, t);
  }
  return next;
}

// ── Xét lại bước hoàn tác/làm lại trên bản server (R12-1, review #12) ──────
//
// Undo/Redo được tính trên MÀN HÌNH, mà màn hình lúc bấm có thể chưa có bản
// mới nhất của người kia. Phép ghép thường lại coi "bỏ thẻ" là thắng. Nên mỗi
// lần ghép một bản chờ có chứa bước đó lên một bản server, bước được xét lại
// trên CHÍNH bản server ấy — kết quả phải như thể Undo được bấm sau khi đã
// nhận bản đó (cùng luật với applyStep). Việc này chạy TRƯỚC pruneOrphans:
// dây người kia nối vào thẻ được giữ lại phải còn nguyên.
//
// `guard` = { from, to, fx? }: phần chênh bước đó đã áp lên màn hình. Phần
// nào của bước KHÔNG áp được trên server được ghi vào `notes` (bộ sưu tập + id)
// để lịch sử bỏ qua nó ở chiều ngược lại (R12-2): Undo không bỏ được thẻ người
// kia đã xoá thì Redo không được dựng lại thẻ đó.

// Chèn `item` vào `list` cạnh hàng xóm của nó trong `ref` (R12-4): sau phần tử
// gần nhất đứng trước nó trong `ref` mà `list` còn giữ; không có thì trước phần
// tử gần nhất đứng sau; không có nữa thì cuối. Thứ tự trong mảng là thứ tự xếp
// chồng của nét vẽ/thẻ; những phần tử còn lại giữ nguyên chỗ.
function insertNear(list, item, ref) {
  const i = ref.findIndex((o) => o.id === item.id);
  let at = -1;
  for (let j = i - 1; i >= 0 && j >= 0 && at < 0; j--) {
    const k = list.findIndex((o) => o.id === ref[j].id);
    if (k >= 0) at = k + 1;
  }
  for (let j = i + 1; i >= 0 && j < ref.length && at < 0; j++) {
    const k = list.findIndex((o) => o.id === ref[j].id);
    if (k >= 0) at = k;
  }
  list.splice(at < 0 ? list.length : at, 0, item);
}

// Phần bỏ đi và phần đổi trường của bước. Sửa `out` tại chỗ.
//
// "Người kia đã đổi" một chỗ nghĩa là giá trị trên server khác MỌI giá trị mà
// chính mình từng có ở chỗ đó trước bước này: `from`, `guard.base` (bản nền lúc
// bấm), và các trạng thái của những bước hoàn tác/làm lại trước nó (`prior`:
// from, to, base của từng bước). Server có thể đang giữ bất kỳ giá trị nào
// trong số đó tuỳ cú lưu nào của mình đã vào:
// - R12-9: PUT đổi tên A → B còn đang bay khi bấm Undo về A — server vẫn A,
//   bằng bản nền;
// - R12-8: Undo hai lần C → B → A trước 409 — server vẫn C, bằng `from` của
//   bước trước;
// - cú PUT dời thẻ (x=9) của mình vào SAU khi đã bấm Undo việc dời rồi Undo
//   việc tạo thẻ — server x=9, bằng `from` của bước Undo việc dời.
// - R12-11: cú PUT đổi tên B của mình đã ghi mà phản hồi còn trễ; người kia
//   lưu chen (dời thẻ khác) — server B, bằng một bản mình đã gửi TRƯỚC bước
//   này (`guard.sent`).
// Không có `base`/`prior`/`sent` (người gọi cũ) thì chỉ so với `from`.
function guardChanges(out, server, guard, notes, prior = []) {
  const { from, to, base, sent = [] } = guard;
  const own = [base, ...prior.flatMap((p) => [p.from, p.to, p.base]), ...sent].filter(Boolean);
  for (const { key } of COLLECTIONS) {
    const F = byId(listOf(from, key));
    const T = byId(listOf(to, key));
    const S = byId(listOf(server, key));
    const G = base ? byId(listOf(base, key)) : null;
    const O = own.map((b) => byId(listOf(b, key)));
    const ownItems = (id) => O.map((m) => m.get(id)).filter(Boolean);
    let list = listOf(out, key);
    let copied = false;
    const edit = () => { if (!copied) { list = list.slice(); copied = true; } return list; };
    for (const [id, f] of F) {
      if (T.has(id)) continue;
      const s = S.get(id);
      // Server không còn nó: người kia đã xoá (bước này không bỏ được gì), hoặc
      // nó là thứ mình tạo mà chưa lên server (bản nền cũng không có), hoặc
      // chính mình đã bỏ nó ở một trạng thái trước bước này mà server đã nhận
      // (R12-12: Undo tạo thẻ 3 đã ghi nhưng phản hồi trễ, rồi Redo → Undo —
      // server vắng thẻ 3 là do lần Undo đầu, không phải người kia). Chỉ ghi
      // "không áp được" (R12-2) khi không trạng thái nào của mình thiếu nó.
      if (!s) {
        const ownGone = O.some((m, i) => own[i] !== base && !m.has(id));
        if ((!G || G.has(id)) && !ownGone) notes.push({ guard, key, id });
        continue;
      }
      if (untouched(s, f) || ownItems(id).some((o) => untouched(s, o)) || list.some((o) => o.id === id)) continue;
      // Người kia đã đổi nó sau mình: giữ bản server, đúng chỗ trên server.
      insertNear(edit(), s, listOf(server, key));
      notes.push({ guard, key, id });
    }
    for (const [id, t] of T) {
      const f = F.get(id);
      const s = S.get(id);
      if (!f || !s || same(f, t)) continue;
      const i = list.findIndex((o) => o.id === id);
      if (i < 0) continue;
      const cur = list[i];
      const mine = [f, ...ownItems(id)];
      let next = cur;
      for (const k of changedFields(f, t)) {
        if (mine.some((o) => fieldAsIn(s, k, o))) continue;
        // Người kia đã đổi trường này: bước không áp được nó (R12-7) — chiều
        // ngược lại cũng không được đụng tới nó.
        notes.push({ guard, key, id, field: k });
        // Chỉ khi bản gửi đi còn đúng giá trị bước này đặt: thao tác mới hơn
        // của chính mình thì giữ.
        if (!fieldAsIn(cur, k, t)) continue;
        if (next === cur) next = { ...cur };
        copyField(next, k, s);
      }
      if (next !== cur) edit()[i] = next;
    }
    if (copied) out[key] = list;
  }
  for (const k of SCALARS) {
    const f = from[k] ?? null;
    const t = to[k] ?? null;
    const s = server[k] ?? null;
    if (same(f, t) || same(s, f) || own.some((b) => same(s, b[k] ?? null))) continue;
    notes.push({ guard, key: null, id: null, field: k });
    if (!same(out[k] ?? null, t)) continue;
    out[k] = server[k];
  }
}

// Phần dựng lại của bước. Thứ được dựng lại mang id X là CHÍNH thứ đã bị xoá,
// không phải thứ mới — id không bao giờ được cấp lại (R5-7b). Phép ghép thì coi
// nó như thứ mình vừa tạo và dời nó sang id khác (X trùng id trên server, hoặc
// X dưới bộ đếm của server — luật R4-1 cho thứ mới). Ở đây trả nó về X:
// - server CHƯA có X: bản dời id quay về X;
// - server ĐÃ có X: chính thứ đó đã được dựng lại (thường là người kia cũng vừa
//   Undo đúng việc xoá ấy) — bỏ bản dời id, khỏi ra hai bản. Những gì mình đã
//   sửa tiếp trên bản đó (khác bản bước dựng lại) được gộp vào X, theo luật
//   mergeFields như mọi lần sửa.
// Mọi tham chiếu trỏ về X, và `plan` thôi dời X. Trả `{ board, plan }`.
function guardAdds(out, plan, server, guard, notes) {
  if (!hasRemap(plan)) return { board: out, plan };
  const { from, to } = guard;
  const back = {};
  const dropped = {};
  const folded = {};
  for (const { key } of COLLECTIONS) {
    const moved = plan[key];
    if (!moved || !moved.size) continue;
    const F = byId(listOf(from, key));
    const S = byId(listOf(server, key));
    const here = byId(listOf(out, key));
    for (const t of listOf(to, key)) {
      if (F.has(t.id)) continue;
      const nid = moved.get(t.id);
      if (nid === undefined || nid === t.id) continue;
      // Chỉ thứ ĐÃ TỪNG lên server mới chắc là "chính nó": id chưa từng lên
      // server (thứ mình tạo, cú lưu chưa kịp vào) thì server có thể đã cấp nó
      // cho thứ khác — khi đó để phép ghép cấp id mới như mọi thứ mới (R12-10).
      // `guard.seen` (lib/save-queue.js) là mọi id từng có trong một bản nền.
      if (guard.seen && !guard.seen[key]?.has(t.id)) continue;
      if (S.has(t.id)) {
        const copy = here.get(nid);
        if (copy && here.has(t.id) && !untouched({ ...copy, id: t.id }, t)) {
          (folded[key] ||= new Map()).set(t.id, mergeFields(here.get(t.id), t, { ...copy, id: t.id }));
        }
        (dropped[key] ||= new Set()).add(nid);
        notes.push({ guard, key, id: t.id });
      } else if (here.has(t.id)) continue;
      (back[key] ||= new Map()).set(nid, t.id);
    }
  }
  if (!hasRemap(back)) return { board: out, plan };
  let board = { ...out };
  for (const key of Object.keys(dropped)) board[key] = listOf(board, key).filter((o) => !dropped[key].has(o.id));
  for (const key of Object.keys(folded)) board[key] = listOf(board, key).map((o) => folded[key].get(o.id) || o);
  board = remapBoard(board, back);
  const nextPlan = {};
  for (const [key, m] of Object.entries(plan)) {
    nextPlan[key] = back[key] ? new Map([...m].filter(([, nid]) => !back[key].has(nid))) : m;
  }
  return { board, plan: nextPlan };
}

/**
 * Đổi id trong một bản board theo bản đồ đổi id `plan` (của rebaseBoardDetailed),
 * kèm mọi tham chiếu. Dùng cho các bản trong lịch sử hoàn tác (R5-3): chúng chụp
 * thứ mình vừa tạo dưới id cũ, mà id cũ giờ có thể là thẻ của người khác. Bộ đếm
 * được nâng để không cấp lại id đích.
 */
export function remapBoard(board, plan) {
  if (!board || !hasRemap(plan)) return board;
  const out = { ...board };
  for (const { key, counter } of COLLECTIONS) {
    // Mọi bộ sưu tập, kể cả bộ không có id nào đổi: dây trỏ tới thẻ, thẻ trỏ
    // tới trạng thái/nhãn, màu trỏ tới bảng màu.
    out[key] = listOf(board, key).map((item) => rewriteRefs(key, item, plan));
    out[counter] = Math.max(counterOf(board, counter), maxTarget(plan[key]) + 1, maxId(out[key]) + 1);
  }
  for (const k of CARD_REF_SCALARS) if (out[k]) out[k] = remapCardIds(out[k], plan);
  for (const k of CARD_ID_SCALARS) if (Number.isFinite(out[k])) out[k] = remapCardId(out[k], plan);
  return out;
}

/**
 * `next` với bộ đếm id không thấp hơn của `current` (R5-7b). Nhập JSON thay cả
 * board bằng một bản có thể cũ hơn: hạ bộ đếm là lần tạo sau cấp lại id của thứ
 * đã bị xoá, và máy khác còn cầm id đó sẽ đụng nhầm.
 */
export function keepCounters(next, current) {
  if (!next || !current) return next;
  const out = { ...next };
  for (const { key, counter } of COLLECTIONS) {
    out[counter] = Math.max(counterOf(next, counter), counterOf(current, counter), maxId(listOf(next, key)) + 1);
  }
  return out;
}

// Id mới của một phần tử sau khi ghép (hoặc chính id đó nếu không bị đổi).
// `plan` là bản đồ do rebaseBoardDetailed trả về; null/thiếu nghĩa là không đổi gì.
export function remapId(plan, key, id) {
  return plan ? remapped(plan, key, id) : id;
}

// Bản đồ có thật sự đổi id nào không.
export function hasRemap(plan) {
  return !!plan && Object.values(plan).some((m) => m && m.size > 0);
}

/**
 * Chốt chặn cuối trước khi một board ghép được đem đi lưu: id không trùng, và
 * mọi dây nối đều còn hai đầu. Rẻ (một lượt quét), và nó là thứ cho phép đường
 * dự phòng tồn tại — có nó thì kết quả ghép không bao giờ tệ hơn hành vi cũ.
 */
export function isSaneBoard(board) {
  if (!board) return false;
  for (const { key } of COLLECTIONS) {
    const list = listOf(board, key);
    const seen = new Set();
    for (const o of list) {
      if (!o || !Number.isFinite(o.id)) return false;
      if (seen.has(o.id)) return false;
      seen.add(o.id);
    }
  }
  const nodeIds = new Set(listOf(board, "nodes").map((n) => n.id));
  const groupIds = new Set(listOf(board, "groups").map((g) => g.id));
  for (const e of listOf(board, "edges")) {
    const from = (e.fromKind || "node") === "group" ? groupIds : nodeIds;
    const to = (e.toKind || "node") === "group" ? groupIds : nodeIds;
    if (!from.has(e.from) || !to.has(e.to)) return false;
  }
  return true;
}

// Dời một tập id (vùng chọn) theo bản đồ đổi id. Trả về CHÍNH Set cũ khi không
// có id nào đổi — vùng chọn là deps của nhiều effect, đừng báo "đã đổi" oan.
export function remapIdSet(prev, plan, key) {
  const m = plan ? plan[key] : null;
  if (!m || !m.size || !prev || !prev.size) return prev;
  let changed = false;
  const next = new Set();
  for (const id of prev) {
    const to = m.get(id);
    if (to !== undefined) changed = true;
    next.add(to === undefined ? id : to);
  }
  return changed ? next : prev;
}
