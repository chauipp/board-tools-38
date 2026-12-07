import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_HISTORY } from "./history.js";
import {
  emptyCalcHistory, recordCalc, undoCalc, redoCalc, revertTyping,
  findStat, duelPreview, simulateDuel, DUEL_MAX_ROUNDS
} from "./calculator.js";

test("CQ-36 lịch sử bàn tính: ghi, hoàn tác, làm lại", () => {
  let h = recordCalc(emptyCalcHistory(), "v1");
  h = recordCalc(h, "v2");
  const u = undoCalc(h, "v3");
  assert.equal(u.state, "v2");
  assert.deepEqual(u.history, { past: ["v1"], future: ["v3"] });
  const r = redoCalc(u.history, "v2");
  assert.equal(r.state, "v3");
  assert.deepEqual(r.history, { past: ["v1", "v2"], future: [] });
  assert.equal(undoCalc(emptyCalcHistory(), "x"), null);
  assert.equal(redoCalc(emptyCalcHistory(), "x"), null);
  assert.deepEqual(recordCalc(u.history, "v2b").future, [], "thao tác mới xoá hàng làm lại");
});

test("CQ-36 lịch sử bàn tính: giữ tối đa MAX_HISTORY bước, bỏ bước cũ nhất", () => {
  let h = emptyCalcHistory();
  for (let i = 0; i < MAX_HISTORY + 5; i++) h = recordCalc(h, i);
  assert.equal(h.past.length, MAX_HISTORY);
  assert.equal(h.past[0], 5);
});

test("CQ-36 revertTyping: phần gõ dở vào hàng làm lại, past giữ nguyên", () => {
  const h = { past: ["a"], future: ["z"] };
  assert.deepEqual(revertTyping(h, "typed"), { past: ["a"], future: ["typed", "z"] });
});

const stats = (hpA, hpB, atkA, atkB, armorA = 0, armorB = 0, extra = []) => [
  { name: "Máu", a: hpA, b: hpB },
  { name: "Giáp", a: armorA, b: armorB },
  { name: "Tấn công", a: atkA, b: atkB },
  ...extra
];

test("CQ-36 findStat: bỏ dấu, loại từ trong excludes", () => {
  const list = [{ name: "Xuyên giáp" }, { name: "GIÁP" }];
  assert.equal(findStat(list, ["giap"], ["xuyen"]).name, "GIÁP");
  assert.equal(findStat(list, ["mau"]), undefined);
});

test("CQ-36 simulateDuel: các kết quả", () => {
  assert.deepEqual(simulateDuel([{ name: "Máu", a: 1, b: 1 }]), { kind: "cannotSimulate" });
  assert.deepEqual(simulateDuel(stats(10, 10, 5, 5, 5, 5)), { kind: "stalemate" });
  assert.deepEqual(simulateDuel(stats(10, 10, 5, 5)), { kind: "draw", rounds: 2 });
  assert.deepEqual(simulateDuel(stats(10, 10, 5, 3)), { kind: "aWins", rounds: 2, hp: 4 });
  assert.deepEqual(simulateDuel(stats(10, 10, 3, 5)), { kind: "bWins", rounds: 2, hp: 4 });
  assert.deepEqual(simulateDuel(stats(1e9, 1e9, 1, 1)), { kind: "timeout", rounds: DUEL_MAX_ROUNDS });
});

test("CQ-36 duelPreview: xuyên giáp trừ vào giáp đối phương", () => {
  const p = duelPreview(stats(10, 10, 5, 5, 4, 4, [{ name: "Xuyên giáp", a: 3, b: 0 }]));
  assert.equal(p.dmgToB, 4);
  assert.equal(p.dmgToA, 1);
});
