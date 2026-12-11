// Trạng thái mặc định và bảng mẫu cho board mới.
import { DEFAULT_BOARD_TEXT_LOCALE, boardTextLocale, isBoardTemplate } from "../shared/board-kinds.js";

export const DEFAULT_STATUSES = [
  { id: 1, name: "Ý tưởng mới", color: "st-idea" },
  { id: 2, name: "Đang cân nhắc", color: "st-considering" },
  { id: 3, name: "Đã chọn", color: "st-chosen" },
  { id: 4, name: "Gác lại", color: "st-parked" },
  { id: 5, name: "Đã loại", color: "st-rejected" }
];

export const GAME_DESIGN_STATUSES = [
  { id: 1, name: "Draft", color: "st-idea" },
  { id: 2, name: "Review", color: "st-considering" },
  { id: 3, name: "Ready for dev", color: "st-chosen" },
  { id: 4, name: "In dev", color: "st-parked" },
  { id: 5, name: "Testing", color: "st-rejected" },
  { id: 6, name: "Done", color: "st-done" }
  , { id: 7, name: "Approved", color: "st-done" }, { id: 8, name: "Rejected", color: "st-rejected" }, { id: 9, name: "Archived", color: "st-parked" }
];

// Tên các trạng thái mặc định của Bảng thường bằng tiếng Anh, theo đúng thứ tự
// id của DEFAULT_STATUSES. Bộ của Game Design vốn đã là tiếng Anh.
const DEFAULT_STATUS_NAMES_EN = { 1: "New idea", 2: "Considering", 3: "Chosen", 4: "Parked", 5: "Rejected" };

// Bộ trạng thái của một board mới, theo loại board và ngôn ngữ của người tạo.
export function defaultStatuses(kind, locale = DEFAULT_BOARD_TEXT_LOCALE) {
  if (kind === "game-design") return GAME_DESIGN_STATUSES.map((s) => ({ ...s }));
  const en = boardTextLocale(locale) === "en";
  return DEFAULT_STATUSES.map((s) => ({ ...s, name: en ? DEFAULT_STATUS_NAMES_EN[s.id] : s.name }));
}

// ---------- Bảng mẫu ----------
// Id mẫu theo loại board nằm ở shared/board-kinds.js (BOARD_TEMPLATE_IDS).
// Mỗi mẫu là một hàm nhận `L(vi, en)` (chọn chữ theo ngôn ngữ người tạo) và
// trả { nodes, edges, groups }.
//
// Luật khi sửa mẫu:
// - `type` của thẻ phải là một loại trong shared/card-types.js và `typeFields`
//   chỉ dùng khoá của loại đó; `relation` của dây nối phải có trong
//   RELATION_IDS (shared/game-design-limits.js). board-templates.test.js kiểm
//   cả hai, và cho từng mẫu đi qua validateBoardPayload.
// - `statusId` trỏ vào bộ trạng thái mặc định của loại board đó.
// - Board mới mở ở camera mặc định (không dịch, 100%), nên mọi thứ phải nằm
//   trong vùng nhìn thấy ngay của màn 1280px: x từ 200 (bên trái là thanh
//   công cụ) tới 1260, y từ 80 (bên trên là thanh trên). Thẻ đặt thưa: thẻ có
//   loại cao tới ~230px, thẻ Game rộng 280px và cao ~330px.
const card = (id, x, y, title, desc, extra) => ({ id, title, desc, tagId: null, statusId: null, x, y, ...extra });
const link = (id, from, to, extra) => ({ id, from, fromKind: "node", to, toKind: "node", ...extra });

const TEMPLATES = {
  idea: {
    // Một ví dụ nhỏ ai cũng hiểu, chữ trên thẻ chỉ luôn cách dùng: đủ bốn thứ
    // của một board (thẻ, dây nối, khung, trạng thái), không hơn.
    starter: (L) => ({
      groups: [{ id: 1, title: L("Ví dụ: dã ngoại cuối tuần", "Example: weekend picnic"), color: null, x: 220, y: 90, w: 600, h: 480 }],
      nodes: [
        card(1, 415, 150, L("Dã ngoại cuối tuần", "Weekend picnic"), L("Nhấp đúp vào thẻ để sửa chữ.", "Double-click a card to edit its text."), { statusId: 3 }),
        card(2, 260, 390, L("Địa điểm", "Location"), L("Rê chuột lên thẻ rồi kéo dấu + ở cạnh thẻ sang thẻ khác để nối hai thẻ.", "Hover a card, then drag the + on its edge onto another card to connect them."), { statusId: 2 }),
        card(3, 570, 390, L("Đồ ăn", "Food"), L("Kéo một trạng thái ở thanh dưới vào thẻ để gán cho thẻ.", "Drag a status from the bottom bar onto a card to set it."), { statusId: 1 }),
        card(4, 880, 250, L("Cắm trại qua đêm", "Overnight camping"), L("Thẻ này nằm ngoài khung. Kéo nó vào trong, rồi kéo khung: thẻ trong khung đi theo. Xem xong, bạn cứ xoá các thẻ mẫu.", "This card is outside the frame. Drag it in, then drag the frame: cards inside move with it. When you are done, delete the sample cards."), { statusId: 4 })
      ],
      edges: [link(1, 1, 2), link(2, 1, 3, { label: L("chốt trước", "decide first") })]
    })
  },
  "game-design": {
    combat: (L) => ({
      groups: [],
      nodes: [
        card(1, 220, 100, L("Tên game", "Game title"), L("Thẻ Game: cả bảng hướng về thẻ này. Tiến độ tự tính từ các thẻ nối với nó.", "The Game card: the whole board points here. Progress is counted from the cards connected to it."), { type: "game", typeFields: { tagline: L("Một câu nói game này hay ở đâu", "One line on why this game is fun"), genre: "Action" } }),
        card(2, 560, 100, L("Chương 1: Làm quen chiến đấu", "Chapter 1: Learning to fight"), L("Dạy đòn đánh thường và né.", "Teaches the basic attack and the dodge."), { type: "chapter", statusId: 1, typeFields: { chapterNo: "1", unlock: L("Mở từ đầu", "Open from the start") } }),
        card(3, 560, 360, L("Nhân vật chính", "Main character"), L("Người chơi điều khiển.", "Controlled by the player."), { type: "character", statusId: 1, typeFields: { role: L("Chiến binh", "Warrior"), rarity: 3, statHp: 60, statAtk: 70, statSpd: 50 } }),
        card(4, 860, 360, L("Quái thường", "Basic enemy"), L("Kẻ địch gặp nhiều nhất trong chương 1.", "The most common enemy in chapter 1."), { type: "character", statusId: 1, typeFields: { role: L("Kẻ địch", "Enemy"), rarity: 1, statHp: 30, statAtk: 20, statSpd: 40 } }),
        card(5, 860, 100, L("Boss chương 1", "Chapter 1 boss"), L("Kiểm tra mọi thứ người chơi vừa học.", "Tests everything the player has just learned."), { type: "boss", statusId: 1, typeFields: { bossHp: "5000", phases: 2 } }),
        card(6, 220, 470, L("Vòng lặp chiến đấu", "Combat loop"), L("Đọc tình huống → chọn đòn → nhận phản hồi. Ghi luật chiến đấu ở đây.", "Read the situation → pick a move → get feedback. Write the combat rules here."), { type: "note" })
      ],
      edges: [
        link(1, 1, 2, { relation: "unlocks" }),
        link(2, 2, 3, { relation: "depends-on" }),
        link(3, 2, 4, { relation: "depends-on" }),
        link(4, 2, 5, { relation: "unlocks" })
      ]
    }),
    level: (L) => ({
      groups: [],
      nodes: [
        card(1, 220, 100, L("Tên game", "Game title"), L("Thẻ Game: cả bảng hướng về thẻ này. Tiến độ tự tính từ các thẻ nối với nó.", "The Game card: the whole board points here. Progress is counted from the cards connected to it."), { type: "game", typeFields: { tagline: L("Một câu nói game này hay ở đâu", "One line on why this game is fun"), genre: "Adventure" } }),
        card(2, 560, 100, L("Chương 1: Hướng dẫn", "Chapter 1: Tutorial"), L("Người chơi học đi lại và tương tác.", "The player learns to move and interact."), { type: "chapter", statusId: 1, typeFields: { chapterNo: "1", unlock: L("Mở từ đầu", "Open from the start") } }),
        card(3, 860, 100, L("Map 1-1: Làng khởi đầu", "Map 1-1: Starting village"), L("Nơi an toàn để thử điều khiển.", "A safe place to try the controls."), { type: "map", statusId: 1, typeFields: { mapSize: "40×40", mapArea: L("Đồng cỏ", "Grassland") } }),
        card(4, 860, 360, L("Câu đố cánh cổng", "The gate puzzle"), L("Kéo đúng cần gạt để mở cổng ra khỏi làng.", "Pull the right lever to open the gate out of the village."), { type: "puzzle", statusId: 1, typeFields: { difficulty: 2 } }),
        card(5, 560, 360, L("Chương 2: Thử thách", "Chapter 2: Challenge"), L("Kết hợp những gì đã học dưới áp lực.", "Combines what was learned, under pressure."), { type: "chapter", statusId: 1, typeFields: { chapterNo: "2", unlock: L("Qua chương 1", "After chapter 1") } }),
        card(6, 220, 470, L("Map 2-1: Hang đá", "Map 2-1: Stone cave"), L("Đường hẹp, nhiều ngã rẽ.", "Narrow paths with many turns."), { type: "map", statusId: 1, typeFields: { mapSize: "60×60", mapArea: L("Hang động", "Cave") } })
      ],
      edges: [
        link(1, 1, 2, { relation: "unlocks" }),
        link(2, 2, 3, { relation: "depends-on" }),
        link(3, 3, 4, { relation: "depends-on" }),
        link(4, 2, 5, { relation: "unlocks" }),
        link(5, 5, 6, { relation: "depends-on" })
      ]
    }),
    economy: (L) => ({
      groups: [],
      nodes: [
        card(1, 220, 100, L("Tên game", "Game title"), L("Thẻ Game: cả bảng hướng về thẻ này. Tiến độ tự tính từ các thẻ nối với nó.", "The Game card: the whole board points here. Progress is counted from the cards connected to it."), { type: "game", typeFields: { tagline: L("Một câu nói game này hay ở đâu", "One line on why this game is fun"), genre: "RPG" } }),
        card(2, 560, 100, L("Chương 1: Đồng vàng đầu tiên", "Chapter 1: The first coin"), L("Người chơi kiếm và tiêu vàng lần đầu.", "The player earns and spends gold for the first time."), { type: "chapter", statusId: 1, typeFields: { chapterNo: "1", unlock: L("Mở từ đầu", "Open from the start") } }),
        card(3, 560, 360, L("Nguồn thu: vàng", "Income: gold"), L("Vàng đến từ đâu, mỗi lượt chơi được bao nhiêu.", "Where gold comes from and how much each run gives."), { type: "note" }),
        card(4, 860, 360, L("Chỗ tiêu: nâng cấp", "Spending: upgrades"), L("Người chơi tiêu vàng vào đâu, giá tăng thế nào.", "What the player spends gold on and how prices grow."), { type: "note" }),
        card(5, 860, 100, L("Thương nhân", "Merchant"), L("Bán đồ và nâng cấp trong làng.", "Sells items and upgrades in the village."), { type: "character", statusId: 1, typeFields: { role: L("Người bán hàng", "Shopkeeper"), rarity: 2 } }),
        card(6, 220, 470, L("Cần cân bằng", "To balance"), L("Thu và chi trong một giờ chơi: người chơi không được thừa vàng, cũng không được kẹt.", "Income and spending over an hour of play: the player should neither pile up gold nor get stuck."), { type: "note" })
      ],
      edges: [
        link(1, 1, 2, { relation: "unlocks" }),
        link(2, 2, 5, { relation: "depends-on" }),
        link(3, 2, 3, { relation: "depends-on" }),
        link(4, 3, 4, { relation: "unlocks" }),
        link(5, 4, 5, { relation: "depends-on" }),
        link(6, 6, 3, { relation: "depends-on" })
      ]
    })
  }
};

// id cho status người dùng tạo tiếp theo: lớn hơn MỌI id có sẵn. Trước đây số
// này được viết tay (9 cho game-design, trong khi bộ status mặc định đã có tới
// id 9 "Archived"), nên status đầu tiên người dùng tạo trùng id với "Archived".
// Tính từ chính danh sách thì thêm/bớt status mặc định không làm lệch nữa.
export function nextStatusIdFor(statuses) {
  return Math.max(0, ...statuses.map((s) => s.id)) + 1;
}

// Nội dung của bảng mẫu `templateId` cho loại board `kind`, bằng ngôn ngữ
// `locale`, kèm các bộ đếm id. Không có mẫu đó (hoặc không chọn mẫu) thì trả
// {}: board mới là bảng trống.
export function boardTemplate(kind, templateId, locale = DEFAULT_BOARD_TEXT_LOCALE) {
  if (!isBoardTemplate(kind, templateId)) return {};
  const en = boardTextLocale(locale) === "en";
  const { nodes, edges, groups } = TEMPLATES[kind][templateId]((vi, enText) => (en ? enText : vi));
  return {
    nodes, edges, groups,
    nextNodeId: nodes.length + 1,
    nextEdgeId: edges.length + 1,
    nextGroupId: groups.length + 1
  };
}
