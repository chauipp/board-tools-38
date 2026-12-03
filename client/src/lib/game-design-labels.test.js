// Task 3.3 (i18n panel Game Design): bản dịch nhãn của lib/game-design nằm ở
// components/game-design/labels.js, dùng macro Lingui nên `node --test` không
// nạp thẳng được. Test này đọc mã nguồn của file đó và chốt hai điều:
// 1. msgid của từng nhãn đúng bằng chuỗi trong lib — tức chữ tiếng Việt trên
//    giao diện không đổi, và không id nào bị sót;
// 2. lib/game-design không import Lingui hay bảng nhãn — đường xuất
//    Markdown/JSON vẫn dùng chuỗi thô, ra đúng từng byte như trước.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  BALANCE_TEMPLATES, DESIGN_FIELD_LABELS, GAME_DESIGN_REPORTS, GAME_DESIGN_TYPES, RELATION_OPTIONS, TEAM_HANDOFF_TEAMS
} from "./game-design.js";

const source = readFileSync(new URL("../components/game-design/labels.js", import.meta.url), "utf8");

function table(name) {
  const block = source.match(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\n\\};`));
  assert.ok(block, `labels.js thiếu bảng ${name}`);
  const entries = {};
  for (const [, rawKey, message] of block[1].matchAll(/^\s*("[^"]+"|\w+): msg`([^`]*)`,?$/gm)) {
    entries[rawKey.startsWith('"') ? JSON.parse(rawKey) : rawKey] = message;
  }
  return entries;
}

test("nhãn loại thẻ, field, team, report, template Balance trùng đúng chuỗi lib", () => {
  assert.deepEqual(table("TYPE_LABELS"), Object.fromEntries(GAME_DESIGN_TYPES.map((item) => [item.id, item.label])));
  assert.deepEqual(table("FIELD_LABELS"), DESIGN_FIELD_LABELS);
  assert.deepEqual(table("TEAM_LABELS"), Object.fromEntries(TEAM_HANDOFF_TEAMS.map((item) => [item.id, item.label])));
  assert.deepEqual(table("REPORT_LABELS"), Object.fromEntries(GAME_DESIGN_REPORTS.map((item) => [item.id, item.label])));
  assert.deepEqual(table("REPORT_DESCRIPTIONS"), Object.fromEntries(GAME_DESIGN_REPORTS.map((item) => [item.id, item.description])));
  assert.deepEqual(table("BALANCE_TEMPLATE_LABELS"), Object.fromEntries(BALANCE_TEMPLATES.map((item) => [item.id, item.label])));
  // PR E: loại quan hệ trong ô sửa dây (EditDock) trước đây in thẳng chuỗi lib.
  assert.deepEqual(table("RELATION_LABELS"), Object.fromEntries(RELATION_OPTIONS.map((item) => [item.id, item.label])));
  assert.deepEqual(table("RELATION_DESCRIPTIONS"), Object.fromEntries(RELATION_OPTIONS.map((item) => [item.id, item.description])));
});

test("lib/game-design không dùng Lingui: file xuất giữ chuỗi thô", () => {
  const dir = new URL("./game-design/", import.meta.url);
  const files = [new URL("./game-design.js", import.meta.url), ...readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => new URL(f, dir))];
  for (const file of files) {
    const code = readFileSync(file, "utf8");
    assert.doesNotMatch(code, /@lingui|labels\.js/, `${file.pathname} không được dịch chuỗi`);
  }
});
