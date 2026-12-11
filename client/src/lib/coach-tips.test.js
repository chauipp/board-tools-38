import { test } from "node:test";
import assert from "node:assert/strict";
import { COACH_TIPS_KEY, COACH_TIP_IDS, boardFacts, crossedTips, learnedTips, loadCoachTips, nextQueue, saveCoachTips } from "./coach-tips.js";

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
const facts = (cards, edges = 0, withStatus = 0, statusChips = 2) => ({ cards, edges, withStatus, statusChips });

test("chưa lưu gì, storage vắng hay chứa rác: chưa xem mẹo nào, mẹo đang bật", () => {
  const fresh = { seen: [], off: false };
  assert.deepEqual(loadCoachTips(memoryStorage()), fresh);
  assert.deepEqual(loadCoachTips(null), fresh);
  assert.deepEqual(loadCoachTips(memoryStorage({ [COACH_TIPS_KEY]: "{hỏng" })), fresh);
  assert.deepEqual(loadCoachTips(memoryStorage({ [COACH_TIPS_KEY]: "7" })), fresh);
  assert.deepEqual(loadCoachTips({ getItem: () => { throw new Error("chặn"); } }), fresh);
});

test("lưu rồi đọc lại; id lạ bị bỏ, thứ tự theo danh sách mẹo", () => {
  const storage = memoryStorage();
  saveCoachTips(storage, { seen: ["connect", "edit"], off: true });
  assert.deepEqual(loadCoachTips(storage), { seen: ["edit", "connect"], off: true });
  const odd = memoryStorage({ [COACH_TIPS_KEY]: JSON.stringify({ seen: ["help", "không-có", 3], off: "yes" }) });
  assert.deepEqual(loadCoachTips(odd), { seen: ["help"], off: false });
  assert.doesNotThrow(() => saveCoachTips({ setItem: () => { throw new Error("đầy"); } }, { seen: [], off: false }));
});

test("boardFacts: đếm thẻ, dây, thẻ có trạng thái; chip chỉ tính khi bảng trạng thái mở", () => {
  const board = { nodes: [{ statusId: 1 }, { statusId: null }, {}], edges: [{}], statuses: [{}, {}] };
  assert.deepEqual(boardFacts(board, true), { cards: 3, edges: 1, withStatus: 1, statusChips: 2 });
  assert.equal(boardFacts(board, false).statusChips, 0);
  assert.deepEqual(boardFacts(null, true), { cards: 0, edges: 0, withStatus: 0, statusChips: 0 });
});

test("mẹo tới lượt khi board VỪA vượt mốc: thẻ đầu, thẻ thứ hai, dây đầu, thẻ thứ năm", () => {
  assert.deepEqual(crossedTips(facts(0), facts(1)), ["edit"]);
  assert.deepEqual(crossedTips(facts(1), facts(2)), ["connect"]);
  assert.deepEqual(crossedTips(facts(2), facts(2, 1)), ["status"]);
  assert.deepEqual(crossedTips(facts(2), facts(3)), ["status"]);
  assert.deepEqual(crossedTips(facts(4, 3), facts(5, 3)), ["help"]);
  // Không vượt mốc nào thì không có mẹo nào.
  assert.deepEqual(crossedTips(facts(1), facts(1)), []);
  assert.deepEqual(crossedTips(facts(7, 4), facts(8, 4)), []);
});

test("board cũ mở ra đã qua hết mốc: thêm thẻ không gọi mẹo nào của người mới", () => {
  assert.deepEqual(crossedTips(facts(30, 25, 10), facts(31, 25, 10)), []);
  assert.deepEqual(crossedTips(facts(30, 25, 10), facts(30, 26, 10)), []);
});

test("nhập một lúc nhiều thẻ lên board trống: các mẹo xếp hàng đúng thứ tự", () => {
  assert.deepEqual(crossedTips(facts(0), facts(6)), ["edit", "connect", "status", "help"]);
});

test("mẹo nối không hiện nếu thẻ thứ hai đã đi kèm dây; mẹo trạng thái cần chip đang hiện và chưa thẻ nào có trạng thái", () => {
  // Bấm dấu + tạo thẻ nối tiếp: thẻ thứ hai và dây đầu tiên tới cùng lúc.
  assert.deepEqual(crossedTips(facts(1), facts(2, 1)), ["status"]);
  assert.deepEqual(crossedTips(facts(2), facts(3, 0, 0, 0)), []);
  assert.deepEqual(crossedTips(facts(2, 0, 1), facts(3, 0, 1)), []);
});

test("người dùng tự làm được việc thì mẹo của việc đó thôi không cần", () => {
  assert.deepEqual(learnedTips(facts(2), facts(2, 1)), ["connect"]);
  assert.deepEqual(learnedTips(facts(2, 1), facts(2, 1, 1)), ["status"]);
  assert.deepEqual(learnedTips(facts(2, 1), facts(3, 1)), []);
  // Xoá dây hay bỏ trạng thái không phải là "đã học".
  assert.deepEqual(learnedTips(facts(2, 1, 1), facts(2, 0, 0)), []);
});

test("hàng đợi: không lặp, bỏ mẹo đã xem, giữ mẹo đang hiện ở đầu", () => {
  assert.deepEqual(nextQueue([], ["connect", "edit"], [], []), ["edit", "connect"]);
  assert.deepEqual(nextQueue(["edit"], ["edit", "help"], [], []), ["edit", "help"]);
  assert.deepEqual(nextQueue([], ["edit", "connect"], [], ["edit"]), ["connect"]);
  // Mẹo đang hiện đã nằm trong `seen` (ghi lúc hiện) nhưng không vì thế mà bị gỡ;
  // mẹo tới sau dù đứng trước trong danh sách cũng không chen lên đầu.
  assert.deepEqual(nextQueue(["connect"], ["edit"], [], ["connect"]), ["connect", "edit"]);
  assert.deepEqual(nextQueue(["connect", "help"], [], ["connect"], ["connect"]), ["help"]);
});

test("hàng đợi không đổi thì trả lại đúng mảng cũ", () => {
  const queue = ["edit", "help"];
  assert.equal(nextQueue(queue, [], [], []), queue);
  assert.equal(nextQueue(queue, ["help"], ["status"], []), queue);
  assert.equal(COACH_TIP_IDS.length, 4);
});
