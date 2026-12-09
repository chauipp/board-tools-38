import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeSelection, sanitizeEdgeDraft, sanitizeChat } from "./sanitize-presence.js";
import { CURSOR_CHAT_MAX } from "../../shared/live-events.js";
import { BOARD_LIMITS } from "../validation/board.js";

test("CQ-4: selection chỉ giữ id số hữu hạn và bị cắt theo trần số thẻ", () => {
  assert.deepEqual(sanitizeSelection([1, "2", NaN, 3, null]), [1, 3]);
  assert.deepEqual(sanitizeSelection("x"), []);
  const huge = Array.from({ length: BOARD_LIMITS.nodes + 50 }, (_, i) => i);
  assert.equal(sanitizeSelection(huge).length, BOARD_LIMITS.nodes);
});

test("CQ-4: edge draft chỉ giữ các trường client dùng, bỏ phần thừa", () => {
  const junk = "x".repeat(1_000_000);
  assert.deepEqual(
    sanitizeEdgeDraft({ fromKind: "group", fromId: 7, x: 10, y: 20, junk }),
    { fromKind: "group", fromId: 7, x: 10, y: 20 }
  );
  assert.deepEqual(sanitizeEdgeDraft({ fromId: 3, x: 1, y: 2 }), { fromKind: "node", fromId: 3, x: 1, y: 2 });
  assert.deepEqual(sanitizeEdgeDraft({ fromKind: junk, fromId: 3, x: 1, y: 2 }), { fromKind: "node", fromId: 3, x: 1, y: 2 });
});

test("CQ-4: edge draft thiếu toạ độ hoặc id hợp lệ là buông dây (null)", () => {
  assert.equal(sanitizeEdgeDraft(null), null);
  assert.equal(sanitizeEdgeDraft({ fromId: 1, x: "1", y: 2 }), null);
  assert.equal(sanitizeEdgeDraft({ fromId: "1", x: 1, y: 2 }), null);
});

test("chat con trỏ: một dòng, cắt theo trần, rỗng/không phải chuỗi là null", () => {
  assert.equal(sanitizeChat("  chào cả nhà  "), "chào cả nhà");
  assert.equal(sanitizeChat("a\nb\u0000c"), "a\nb c");
  assert.equal(sanitizeChat("1\n2\n3\n4\n5\n6"), "1\n2\n3\n4");
  assert.equal(sanitizeChat("x".repeat(1000)).length, CURSOR_CHAT_MAX);
  assert.equal(sanitizeChat("   "), null);
  assert.equal(sanitizeChat(null), null);
  assert.equal(sanitizeChat({ a: 1 }), null);
});
