import { test } from "node:test";
import assert from "node:assert/strict";
import { addCustomCardType, removeCustomCardType, updateCustomCardType } from "./custom-card-types.js";

test("loại thẻ tự tạo: thêm lấy id từ bộ đếm, board cũ thiếu field vẫn chạy", () => {
  const board = addCustomCardType({ nodes: [] }, { name: "Vật phẩm", icon: "gem", color: "dot-3" });
  assert.deepEqual(board.cardTypes, [{ id: 1, name: "Vật phẩm", icon: "gem", color: "dot-3" }]);
  assert.equal(board.nextCardTypeId, 2);
  const next = addCustomCardType(board, { name: "NPC", icon: "eye", color: "dot-1" });
  assert.equal(next.cardTypes[1].id, 2);
});

test("loại thẻ tự tạo: sửa giữ id; xoá thì thẻ mang loại đó về chưa có loại", () => {
  const board = {
    cardTypes: [{ id: 1, name: "A", icon: "gem", color: "dot-3" }, { id: 2, name: "B", icon: "key", color: "dot-1" }],
    nextCardTypeId: 3,
    nodes: [{ id: 1, type: "custom-1", typeFields: { x: "y" } }, { id: 2, type: "custom-2" }, { id: 3, type: "boss" }]
  };
  assert.deepEqual(updateCustomCardType(board, 2, { name: "C", icon: "coin", color: "dot-4" }).cardTypes[1], { id: 2, name: "C", icon: "coin", color: "dot-4" });
  const removed = removeCustomCardType(board, 1);
  assert.deepEqual(removed.cardTypes.map((item) => item.id), [2]);
  assert.deepEqual(removed.nodes, [{ id: 1, typeFields: { x: "y" } }, { id: 2, type: "custom-2" }, { id: 3, type: "boss" }]);
  assert.equal(removed.nextCardTypeId, 3);
});

test("withNodeType: gán loại, bỏ loại gỡ hẳn field, không đổi thì trả lại đúng object cũ", async () => {
  const { withNodeType } = await import("../../../shared/card-types.js");
  const node = { id: 1, type: "boss", typeFields: { phases: 2 } };
  assert.deepEqual(withNodeType(node, "map"), { id: 1, type: "map", typeFields: { phases: 2 } });
  const cleared = withNodeType(node, undefined);
  assert.deepEqual(cleared, { id: 1, typeFields: { phases: 2 } });
  assert.equal("type" in cleared, false);
  assert.equal(withNodeType(node, "boss"), node);
  assert.equal(withNodeType(cleared, undefined), cleared);
});
