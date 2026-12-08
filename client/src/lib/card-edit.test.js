import test from "node:test";
import assert from "node:assert/strict";
import { cardEditFields, editedCardFields } from "./card-edit.js";
import { mergeRemoteBoard } from "./useLiveSync.js";

const FALLBACK = "Ý tưởng mới";
const node = { id: 1, title: "Old", desc: "d", tagId: 3, statusId: 1, x: 0, y: 0 };

test("editedCardFields: mở rồi lưu ngay → không gửi gì", () => {
  const origin = cardEditFields(node);
  assert.deepEqual(editedCardFields(origin, origin, FALLBACK), {});
});

test("editedCardFields: chỉ đổi tên → chỉ gửi title", () => {
  const origin = cardEditFields(node);
  assert.deepEqual(editedCardFields(origin, { ...origin, title: " New " }, FALLBACK), { title: "New" });
});

test("editedCardFields: đổi trạng thái về trống → gửi statusId null", () => {
  const origin = cardEditFields(node);
  assert.deepEqual(editedCardFields(origin, { ...origin, statusId: null }, FALLBACK), { statusId: null });
});

test("editedCardFields: xoá trắng tên → dùng tên mặc định; khoảng trắng thừa ở mô tả không tính là đổi", () => {
  const origin = cardEditFields({ ...node, desc: "d " });
  assert.deepEqual(editedCardFields(origin, { ...origin, title: "   " }, FALLBACK), { title: FALLBACK });
});

test("cardEditFields: thẻ thiếu trường thì form nhận giá trị rỗng", () => {
  assert.deepEqual(cardEditFields({ id: 1, title: "T" }), { title: "T", desc: "", tagId: null, statusId: null, type: undefined, typeFields: {} });
});

// Đúng ca R3-3 qua đường dữ liệu thật: mở ô sửa thẻ 1 → người kia đổi trạng
// thái và nhích thẻ → mình chỉ đổi tên rồi lưu (cùng phép áp field của
// saveNodeEdit), hoặc bấm Huỷ.
test("R3-3: đổi tên trong lúc người kia đổi trạng thái → lưu giữ trạng thái và toạ độ của họ", () => {
  const local = { nodes: [node], edges: [] };
  const origin = cardEditFields(node);
  const remote = { nodes: [{ ...node, statusId: 2, x: 40 }], edges: [] };
  const board = mergeRemoteBoard(local, remote, 1);
  const fields = editedCardFields(origin, { ...origin, title: "New" }, FALLBACK);
  const saved = board.nodes.map((n) => (n.id === 1 ? { ...n, ...fields } : n));
  assert.deepEqual(saved, [{ ...node, title: "New", statusId: 2, x: 40 }]);
});

test("R3-3: bấm Huỷ sau khi người kia đổi trạng thái → board mang trạng thái của họ", () => {
  const local = { nodes: [node], edges: [] };
  const board = mergeRemoteBoard(local, { nodes: [{ ...node, statusId: 2 }], edges: [] }, 1);
  assert.equal(board.nodes[0].statusId, 2);
});

test("editedCardFields: loại thẻ và trường riêng chỉ gửi khi đổi thật", () => {
  const node = { id: 1, title: "Boss", desc: "", type: "boss", typeFields: { bossHp: "12 000", phases: 2 } };
  const origin = cardEditFields(node);
  const base = { title: "Boss", desc: "", tagId: null, statusId: null };
  // Không có type/typeFields trong draft (board thường): không đụng tới.
  assert.deepEqual(editedCardFields(origin, base, "x"), {});
  // Ô số trả về chuỗi: "2" vẫn là 2, không tính là đổi.
  assert.deepEqual(editedCardFields(origin, { ...base, type: "boss", typeFields: { bossHp: " 12 000 ", phases: "2" } }, "x"), {});
  assert.deepEqual(editedCardFields(origin, { ...base, type: "boss", typeFields: { bossHp: "12 000", phases: "9" } }, "x"), { typeFields: { bossHp: "12 000", phases: 5 } });
  // Bỏ loại thì gửi type undefined, giữ nguyên trường riêng.
  const cleared = editedCardFields(origin, { ...base, type: undefined, typeFields: origin.typeFields }, "x");
  assert.deepEqual(Object.keys(cleared), ["type"]);
  assert.equal(cleared.type, undefined);
});
