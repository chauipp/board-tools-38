// Nhãn giao diện cho các hằng số của lib/game-design (task 3.3, i18n).
//
// lib/game-design giữ chuỗi tiếng Việt THÔ: chúng còn đi vào dữ liệu lưu
// (tiêu đề thẻ mới = tên loại thẻ) và vào file xuất Markdown/JSON, hai thứ
// này phải giữ nguyên từng byte dù người dùng chọn ngôn ngữ nào. lib cũng
// chạy thẳng bằng `node --test`, không qua Babel, nên không dùng macro Lingui
// ở đó được. Vì vậy bản dịch chỉ áp ở lúc render, qua các bảng dưới đây.
//
// Quy ước: msgid = đúng chuỗi trong lib (có test so hai bên,
// lib/game-design-labels.test.js). Không có trong bảng thì hiện chuỗi lib.
import { msg } from "@lingui/core/macro";
import { gameDesignType } from "../../lib/game-design.js";

// GAME_DESIGN_TYPES[].label
export const TYPE_LABELS = {
  pillar: msg`Game Pillar`,
  "core-loop": msg`Core Loop`,
  mechanic: msg`Mechanic / System`,
  character: msg`Character / Unit`,
  "skill-item": msg`Skill / Item`,
  "quest-level": msg`Gameplay Level`,
  mission: msg`Mission`,
  area: msg`Area`,
  room: msg`Room / Space`,
  item: msg`Item / Tool`,
  "ui-ux": msg`UI / UX`,
  playtest: msg`Playtest`
};

// DESIGN_FIELD_LABELS
export const FIELD_LABELS = {
  goal: msg`Mục tiêu người chơi`,
  rules: msg`Luật hoạt động`,
  inputs: msg`Input / điều khiển`,
  outputs: msg`Kết quả / phần thưởng`,
  edgeCases: msg`Trường hợp đặc biệt`,
  dependencies: msg`Phụ thuộc / liên kết`,
  owner: msg`Người phụ trách`,
  priority: msg`Ưu tiên`,
  acceptanceCriteria: msg`Acceptance criteria`,
  playerExperience: msg`Trải nghiệm người chơi`
};

// RELATION_OPTIONS[].label / .description (lib/game-design/types.js)
export const RELATION_LABELS = {
  "depends-on": msg`Phụ thuộc`,
  unlocks: msg`Mở khóa`,
  replaces: msg`Thay thế`,
  "conflicts-with": msg`Xung đột`
};
export const RELATION_DESCRIPTIONS = {
  "depends-on": msg`Nguồn cần đích hoàn tất hoặc tồn tại trước.`,
  unlocks: msg`Nguồn mở ra hoặc cho phép sử dụng đích.`,
  replaces: msg`Nguồn thay cho phiên bản hoặc giải pháp ở đích.`,
  "conflicts-with": msg`Hai thẻ không nên cùng được áp dụng.`
};

// TEAM_HANDOFF_TEAMS[].label
export const TEAM_LABELS = {
  dev: msg`Dev`,
  art: msg`Art`,
  audio: msg`Audio`
};

// GAME_DESIGN_REPORTS[].label / .description
export const REPORT_LABELS = {
  gdd: msg`GDD tổng hợp`,
  mechanics: msg`Mechanics catalogue`,
  "level-economy": msg`Level & economy`,
  "playtest-decisions": msg`Playtest & decisions`,
  delivery: msg`Delivery report`
};
export const REPORT_DESCRIPTIONS = {
  gdd: msg`Context, flow, balance và toàn bộ game design cards.`,
  mechanics: msg`Mechanic, character/unit và skill/item.`,
  "level-economy": msg`Quest/level và các card được liên kết từ balance sheet.`,
  "playtest-decisions": msg`Playtest sessions cùng các card có decision log.`,
  delivery: msg`Các card có milestone, blocker hoặc follow-up task.`
};

// BALANCE_TEMPLATES[].label (chỉ tên nút; tên chỉ số của template là dữ
// liệu được thêm vào board, không dịch).
export const BALANCE_TEMPLATE_LABELS = {
  combat: msg`Combat`,
  "xp-level": msg`XP & Level`,
  "drop-rate": msg`Drop rate`,
  "currency-flow": msg`Currency flow`
};

// Lỗi/cảnh báo mà lib/game-design/balance.js trả về dưới dạng chuỗi. File xuất
// Markdown chèn nguyên chuỗi lỗi ("Lỗi: …") nên lib không đổi; ở giao diện thì
// nhận lại chuỗi theo mẫu và dịch. Mẫu không khớp (lib đổi câu) thì hiện chuỗi
// gốc — vẫn đúng tiếng Việt, chỉ thiếu bản dịch.
const BALANCE_TEXT = [
  [/^Nhập điểm đầu, điểm cuối và ít nhất 2 mốc hợp lệ\.$/, () => msg`Nhập điểm đầu, điểm cuối và ít nhất 2 mốc hợp lệ.`],
  [/^Curve mũ cần điểm đầu và điểm cuối lớn hơn 0\.$/, () => msg`Curve mũ cần điểm đầu và điểm cuối lớn hơn 0.`],
  [/^Công thức chỉ nhận số, key, \+ - \* \/ và ngoặc\.$/, () => msg`Công thức chỉ nhận số, key, + - * / và ngoặc.`],
  [/^Ngoặc không khớp\.$/, () => msg`Ngoặc không khớp.`],
  [/^Thiếu giá trị trong công thức\.$/, () => msg`Thiếu giá trị trong công thức.`],
  [/^Kết quả không hợp lệ\.$/, () => msg`Kết quả không hợp lệ.`],
  [/^Công thức không hợp lệ\.$/, () => msg`Công thức không hợp lệ.`],
  [/^Chưa có giá trị cho (.+)\.$/, ([, token]) => msg`Chưa có giá trị cho ${token}.`],
  [/^Tối thiểu đang lớn hơn tối đa\.$/, () => msg`Tối thiểu đang lớn hơn tối đa.`],
  [/^Kết quả thấp hơn tối thiểu \((.+)\)\.$/, ([, min]) => msg`Kết quả thấp hơn tối thiểu (${min}).`],
  [/^Kết quả vượt tối đa \((.+)\)\.$/, ([, max]) => msg`Kết quả vượt tối đa (${max}).`],
  [/^Drop rate nên nằm trong khoảng 0–100%\.$/, () => msg`Drop rate nên nằm trong khoảng 0–100%.`],
  [/^Tổng (\d+) drop\/rate là (.+)%, không phải 100%\.$/, ([, count, total]) => msg`Tổng ${count} drop/rate là ${total}%, không phải 100%.`],
  [/^Economy flow ước tính: (.+) mỗi lượt \((.+) vào \/ (.+) ra\)\.$/, ([, net, earned, spent]) => msg`Economy flow ước tính: ${net} mỗi lượt (${earned} vào / ${spent} ra).`]
];

export function balanceText(i18n, text) {
  if (!text) return text;
  for (const [pattern, describe] of BALANCE_TEXT) {
    const match = pattern.exec(text);
    if (match) return i18n._(describe(match));
  }
  return text;
}

// Tra bảng theo id; không có thì trả chuỗi gốc của lib.
export function label(i18n, table, id, fallback) {
  return table[id] ? i18n._(table[id]) : fallback;
}

export function typeLabel(i18n, type) {
  const template = gameDesignType(type);
  return label(i18n, TYPE_LABELS, template.id, template.label);
}
