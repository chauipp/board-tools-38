// Kiểm catalog Lingui (M-5): mọi chuỗi trong code phải có trong
// src/locales/*/messages.po, và bản `en` phải có bản dịch cho từng chuỗi.
// Thiếu thì bản build hiện mã thông điệp thô (vd. "x1E_Kt") thay cho chữ;
// bản dev không lộ vì vẫn hiện chữ gốc, nên phải chặn ở `verify`.
//
// Chạy `lingui extract` rồi trả catalog về đúng như cũ: không để lại thay đổi
// nào trong cây làm việc (dòng tham chiếu `#:` đổi theo mỗi lần dời code, so cả
// file thì lần sửa nào cũng đỏ). Sửa khi đỏ: `npm run i18n:extract`, dịch các
// chuỗi `en` còn trống, commit cả hai file.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const LOCALES = ["vi", "en"];
const file = (locale) => `${root}src/locales/${locale}/messages.po`;

// msgid → msgstr (đã gộp các dòng nối tiếp). Bỏ qua header (msgid rỗng).
function entries(po) {
  const out = new Map();
  for (const block of po.split(/\n\s*\n/)) {
    const read = (key) => {
      const m = block.match(new RegExp(`^${key} ((?:".*"\\n?)+)`, "m"));
      return m ? m[1].trim().split("\n").map((line) => JSON.parse(line)).join("") : null;
    };
    const id = read("msgid");
    if (id) out.set(id, read("msgstr") ?? "");
  }
  return out;
}

const committed = Object.fromEntries(LOCALES.map((l) => [l, readFileSync(file(l), "utf8")]));
let extracted;
try {
  execFileSync("npx", ["lingui", "extract", "--clean"], { cwd: root, stdio: "pipe" });
  extracted = Object.fromEntries(LOCALES.map((l) => [l, readFileSync(file(l), "utf8")]));
} finally {
  for (const l of LOCALES) writeFileSync(file(l), committed[l]);
}

const problems = [];
for (const l of LOCALES) {
  const have = entries(committed[l]);
  const need = entries(extracted[l]);
  const missing = [...need.keys()].filter((id) => !have.has(id));
  const stale = [...have.keys()].filter((id) => !need.has(id));
  if (missing.length) problems.push(`${l}: ${missing.length} chuỗi chưa có trong catalog: ${missing.slice(0, 5).map((s) => JSON.stringify(s)).join(", ")}${missing.length > 5 ? "…" : ""}`);
  if (stale.length) problems.push(`${l}: ${stale.length} chuỗi không còn trong code: ${stale.slice(0, 5).map((s) => JSON.stringify(s)).join(", ")}${stale.length > 5 ? "…" : ""}`);
  if (l !== "vi") {
    const untranslated = [...have].filter(([id, str]) => need.has(id) && !str).map(([id]) => id);
    if (untranslated.length) problems.push(`${l}: ${untranslated.length} chuỗi chưa dịch: ${untranslated.slice(0, 5).map((s) => JSON.stringify(s)).join(", ")}${untranslated.length > 5 ? "…" : ""}`);
  }
}

if (problems.length) {
  console.error("✖ i18n: catalog lệch với code\n  " + problems.join("\n  ") + "\n  Sửa: npm run i18n:extract (trong client/), dịch chuỗi en còn trống, commit catalog.");
  process.exit(1);
}
console.log(`✔ i18n: catalog khớp code (${entries(committed.vi).size} chuỗi, en dịch đủ)`);
