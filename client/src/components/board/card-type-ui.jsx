import { useRef } from "react";
import { msg } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import { cardTypeById, customCardTypeId } from "../../../../shared/card-types.js";
import { colorVar } from "../../lib/badges.js";
import { defaultDoneStatusIds, parseStatusIds } from "../../lib/game-progress.js";

// Phần giao diện của loại thẻ cố định (danh sách ở shared/card-types.js): tên đã
// dịch, màu, icon, và các mảnh thẻ được vẽ thêm theo loại ở hai kiểu Gọn và Màu
// mè. IdeaCard chỉ gọi bốn khe dưới đây (Deco, Head, Lead, Facts); mọi khác
// biệt giữa các loại nằm ở file này và styles/board/card-types.css.

export const CARD_TYPE_UI = {
  "quest-level": { label: msg`Gameplay Level`, hint: msg`Một đoạn chơi có điểm bắt đầu và kết thúc`, color: "#628BEC" },
  "mission": { label: msg`Mission`, hint: msg`Nhiệm vụ trong một Gameplay Level`, color: "#DE8336" },
  "area": { label: msg`Area`, hint: msg`Một vùng chơi trong Chương`, color: "#2DA69E" },
  "room": { label: msg`Room / Space`, hint: msg`Một phòng hoặc không gian trong Area`, color: "#49A368" },
  "mechanic": { label: msg`Mechanic / System`, hint: msg`Luật chơi hoặc hành động dùng chung`, color: "#AD78C8" },
  "item": { label: msg`Item / Tool`, hint: msg`Vật phẩm hoặc công cụ trong game`, color: "#A79049" },
  game: { label: msg`Game`, hint: msg`Tựa game — nơi cả bảng hướng tới`, color: "#E3A455" },
  chapter: { label: msg`Chương`, hint: msg`Một phần lớn của cốt truyện`, color: "#9B8AF0" },
  map: { label: msg`Map`, hint: msg`Một khu vực chơi được`, color: "#3FB98A" },
  puzzle: { label: msg`Puzzle`, hint: msg`Thử thách giải đố`, color: "#E58A3A" },
  character: { label: msg`Nhân vật`, hint: msg`Nhân vật chính hoặc phụ`, color: "#5B9BE8" },
  boss: { label: msg`Boss`, hint: msg`Kẻ địch chốt màn`, color: "#E5484D" },
  note: { label: msg`Ghi chú`, hint: msg`Thẻ thường, không có trường riêng`, color: "#D4B13F" }
};

const CARD_TYPE_FIELD_LABELS = {
  levelGoal: msg`Mục tiêu`,
  levelCompletion: msg`Điều kiện hoàn thành`,
  levelDuration: msg`Thời lượng dự kiến`,
  missionGoal: msg`Mục tiêu`,
  missionReward: msg`Phần thưởng hoặc mở khoá`,
  areaFunction: msg`Công năng`,
  areaSize: msg`Diện tích`,
  roomRole: msg`Vai trò`,
  roomAccess: msg`Cửa / khoá`,
  mechanicTrigger: msg`Kích hoạt`,
  mechanicRule: msg`Luật`,
  mechanicOutcome: msg`Kết quả`,
  itemUse: msg`Công dụng`,
  itemUsage: msg`Cách dùng`,
  tagline: msg`Slogan`,
  genre: msg`Thể loại`,
  platform: msg`Nền tảng`,
  release: msg`Phát hành`,
  progress: msg`Tiến độ (%) — trống là tự tính`,
  doneStatuses: msg`Trạng thái tính là xong`,
  chapterNo: msg`Số chương`,
  unlock: msg`Điều kiện mở`,
  mapSize: msg`Kích thước`,
  mapArea: msg`Khu vực`,
  difficulty: msg`Độ khó (1–5)`,
  role: msg`Vai trò`,
  rarity: msg`Độ hiếm (1–5)`,
  statHp: msg`HP (0–100)`,
  statAtk: msg`ATK (0–100)`,
  statSpd: msg`SPD (0–100)`,
  bossHp: msg`HP`,
  phases: msg`Số giai đoạn (1–5)`
};

const ICON_PATHS = {
  "quest-level": <><circle cx="4" cy="10" r="2" /><path d="M6 10h8m0-3h4v6h-4Z" /></>,
  "mission": <path d="M5 17V4h11l-3 3 3 3H5" />,
  "area": <path d="M4 6l6-3 6 3v8l-6 3-6-3Zm0 0 6 4 6-4m-6 4v7" />,
  "room": <><path d="M5 17V3.5h10V17M3.5 17h13" /><circle cx="12" cy="10" r=".6" /></>,
  "mechanic": <path d="M3 8a7 7 0 0 1 12-3l2 2m0-4v4h-4m4 5a7 7 0 0 1-12 3l-2-2m0 4v-4h4" />,
  "item": <><rect x="3" y="3" width="14" height="14" rx="2" /><path d="m10 6 4 4-4 4-4-4Z" /></>,
  game: <><path d="M6.5 6.5h7a4 4 0 0 1 3.9 4.9l-.7 3.1a1.9 1.9 0 0 1-3.3.8L12 13.5H8l-1.4 1.8a1.9 1.9 0 0 1-3.3-.8l-.7-3.1A4 4 0 0 1 6.5 6.5Z" /><path d="M7 9.2v2.6M5.7 10.5h2.6" /><circle cx="13.2" cy="9.8" r=".8" fill="currentColor" stroke="none" /><circle cx="14.6" cy="11.4" r=".8" fill="currentColor" stroke="none" /></>,
  chapter: <><path d="M10 6C8 4.5 5.5 4.3 3.5 4.8V15c2-.5 4.5-.3 6.5 1 2-1.3 4.5-1.5 6.5-1V4.8C14.5 4.3 12 4.5 10 6Z" /><path d="M10 6v10" /></>,
  map: <><path d="M3.5 5.5 7.5 4l5 2 4-1.5v10l-4 1.5-5-2-4 1.5Z" /><path d="M7.5 4v10M12.5 6v10" /></>,
  puzzle: <path d="M4.5 7.5h2.6a1.9 1.9 0 1 1 3.8 0h2.6v2.6a1.9 1.9 0 1 1 0 3.8v2.6h-9Z" />,
  character: <><circle cx="10" cy="7" r="3" /><path d="M4.5 16.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" /></>,
  boss: <><path d="M10 3.5c-3.6 0-6 2.4-6 5.6 0 2 1 3.3 2.2 4v2.4h7.6v-2.4c1.2-.7 2.2-2 2.2-4 0-3.2-2.4-5.6-6-5.6Z" /><circle cx="7.8" cy="9.3" r="1.2" fill="currentColor" stroke="none" /><circle cx="12.2" cy="9.3" r="1.2" fill="currentColor" stroke="none" /><path d="M8.8 13.5v2M11.2 13.5v2" /></>,
  note: <><path d="M4.5 4.5h11v7l-4 4h-7Z" /><path d="M11.5 15.5v-4h4" /></>
};

// Bộ icon cho loại thẻ tự tạo (id ở CUSTOM_CARD_TYPE_ICONS, shared/card-types.js).
const CUSTOM_ICON_PATHS = {
  star: <path d="m10 3.2 2 4.3 4.7.5-3.5 3.2 1 4.6L10 13.5l-4.2 2.3 1-4.6-3.5-3.2 4.7-.5Z" />,
  flag: <><path d="M5 17V3.5" /><path d="M5 4h9l-2 3 2 3H5" /></>,
  sword: <><path d="M15.5 3.5 8 11l1 1 7.5-7.5V3.5Z" /><path d="m6 10 4 4M5 15l2-2M4.5 15.5l-1 1" /></>,
  shield: <path d="M10 3 4.5 5v4.5c0 3.5 2.4 6 5.5 7.5 3.1-1.5 5.5-4 5.5-7.5V5Z" />,
  heart: <path d="M10 16s-6-3.6-6-8a3.3 3.3 0 0 1 6-1.9A3.3 3.3 0 0 1 16 8c0 4.4-6 8-6 8Z" />,
  gem: <><path d="M6 4h8l3 4-7 8.5L3 8Z" /><path d="M3 8h14M8 4 7 8l3 8.5L13 8l-1-4" /></>,
  key: <><circle cx="7" cy="10" r="3" /><path d="M10 10h7M14.5 10v2.5M16.5 10v2" /></>,
  coin: <><circle cx="10" cy="10" r="6.5" /><path d="M10 6.5v7M8 8.2c0-1 4-1 4 .3s-4 1.4-4 2.7 4 1.3 4 .2" /></>,
  flask: <><path d="M8 3.5h4M8.5 3.5v4.2L4.8 14.6A1.5 1.5 0 0 0 6.1 17h7.8a1.5 1.5 0 0 0 1.3-2.4l-3.7-6.9V3.5" /><path d="M6.3 12.5h7.4" /></>,
  chest: <><path d="M3.5 9h13v7h-13ZM3.5 9a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3" /><path d="M9 9v2.5h2V9" /></>,
  door: <><path d="M5 17V3.5h10V17M3.5 17h13" /><circle cx="12.3" cy="10.5" r=".9" fill="currentColor" stroke="none" /></>,
  bolt: <path d="M11 2.8 4.5 11h4.8L8.6 17.2 15.5 9h-4.8Z" />,
  leaf: <><path d="M4 16c0-7 4.5-11 12-12-.3 7.5-4.5 12-12 12Z" /><path d="M4 16 11 9" /></>,
  music: <><path d="M8 15V4.5l8-1.5v10" /><circle cx="6" cy="15" r="2" /><circle cx="14" cy="13" r="2" /></>,
  eye: <><path d="M2.5 10S5.5 4.8 10 4.8 17.5 10 17.5 10 14.5 15.2 10 15.2 2.5 10 2.5 10Z" /><circle cx="10" cy="10" r="2.3" /></>,
  gear: <><circle cx="10" cy="10" r="2.5" /><path d="M10 2.8v2.4M10 14.8v2.4M2.8 10h2.4M14.8 10h2.4M4.9 4.9l1.7 1.7M13.4 13.4l1.7 1.7M4.9 15.1l1.7-1.7M13.4 6.6l1.7-1.7" /></>
};

// Danh sách loại tự tạo của board thành bản đồ "custom-<id>" → loại.
export function customTypeMap(cardTypes) {
  return new Map((cardTypes ?? []).map((item) => [customCardTypeId(item.id), item]));
}

export function CardTypeIcon({ type, icon, size = 14 }) {
  const paths = icon ? CUSTOM_ICON_PATHS[icon] : ICON_PATHS[type];
  if (!paths) return null;
  return (
    <svg className="ct-icon" viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths}
    </svg>
  );
}

export function IconCardType() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="5.6" height="5.6" rx="1" />
      <circle cx="14" cy="5.8" r="2.9" />
      <path d="M5.8 11.2 8.8 16.6H2.8Z" />
      <path d="M14 11 17 14l-3 3-3-3Z" />
    </svg>
  );
}

// `custom`: loại tự tạo của board (luôn kiểu Gọn), null với loại cố định.
function TypeChip({ type, custom }) {
  const { i18n } = useLingui();
  return (
    <span className="ct-chip">
      <CardTypeIcon type={type} icon={custom?.icon} size={12} />
      {custom ? custom.name : i18n._(CARD_TYPE_UI[type].label)}
    </span>
  );
}

// Màu của loại thẻ (biến CSS --ct-color), cho cả loại cố định lẫn tự tạo.
export function cardTypeColor(type, custom) {
  return custom ? colorVar(custom.color) : CARD_TYPE_UI[type]?.color;
}

const field = (node, key) => node.typeFields?.[key];
const filled = (value) => value !== undefined && value !== null && value !== "";

// Ảnh bìa của thẻ Game (bố cục "tên đè ảnh"): ảnh thẻ do người dùng chọn (thả
// ảnh vào thẻ, hoặc bấm nút) phủ kín bề ngang thẻ theo tỉ lệ 4:3; tên game và
// thể loại nằm TRÊN ảnh. Chưa có ảnh thì là ô chờ, tên vẫn ở chỗ cũ.
function GameCover({ src, onPick, title, genre }) {
  const { t } = useLingui();
  const inputRef = useRef(null);
  return (
    <div className={"ct-head ct-cover" + (src ? "" : " empty")}>
      {src ? <img src={src} alt="" draggable={false} /> : (
        <div className="ct-cover-empty">
          <CardTypeIcon type="game" size={24} />
          <span><Trans>Thả ảnh bìa vào đây</Trans></span>
          {onPick && (
            <>
              <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}><Trans>Chọn ảnh bìa</Trans></button>
              <input
                ref={inputRef} type="file" accept="image/*" hidden
                onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onPick(file); }}
                aria-label={t`Chọn ảnh bìa`}
              />
            </>
          )}
        </div>
      )}
      {filled(genre) && <span className="ct-cover-genre">{genre}</span>}
      <span className="ct-cover-title">{title}</span>
    </div>
  );
}

// Phần trang trí nằm ngoài luồng chữ (trục cuộn giấy, la bàn, khớp ghép…). Chỉ
// có ở kiểu Màu mè, không bắt sự kiện chuột.
export function CardTypeDeco({ node, fancy }) {
  if (!fancy) return null;
  const no = field(node, "chapterNo");
  switch (node.type) {
    case "chapter":
      return (
        <>
          <span className="ct-deco ct-roll top" aria-hidden="true" />
          <span className="ct-deco ct-roll bottom" aria-hidden="true" />
          <span className="ct-deco ct-seal" aria-hidden="true">{filled(no) ? no : <CardTypeIcon type="chapter" size={18} />}</span>
        </>
      );
    case "map":
      return (
        <svg className="ct-deco ct-compass" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="none" stroke="#4E6B33" strokeWidth="1.2" />
          <path d="M20 4 23 20 20 36 17 20Z" fill="#4E6B33" />
          <path d="M4 20 20 17 36 20 20 23Z" fill="#8FA36A" />
          <path d="M20 4 23 20H17Z" fill="#A3301F" />
        </svg>
      );
    case "puzzle":
      return <><span className="ct-deco ct-knob" aria-hidden="true" /><span className="ct-deco ct-notch" aria-hidden="true" /></>;
    case "note":
      return <><span className="ct-deco ct-tape" aria-hidden="true" /><span className="ct-deco ct-fold" aria-hidden="true" /></>;
    default:
      return null;
  }
}

// Dòng đầu thẻ, trên tiêu đề. Gọn: chip loại thẻ. Màu mè: tiêu đề nhỏ theo loại.
// `coverSrc`: ảnh thẻ (ảnh bìa của thẻ Game), `onPickImage(file)`: chọn ảnh từ
// máy — chỉ có khi được sửa.
export function CardTypeHead({ node, fancy, custom, coverSrc, onPickImage }) {
  const { i18n, t } = useLingui();
  if (!fancy) return <div className="ct-head"><TypeChip type={node.type} custom={custom} /></div>;
  if (node.type === "game") return <GameCover src={coverSrc} onPick={onPickImage} title={node.title} genre={field(node, "genre")} />;
  if (node.type === "quest-level") {
    return <div className="ct-head ct-level-label">{i18n._(CARD_TYPE_UI[node.type].label)}</div>;
  }
  if (EXTENDED_CARD_TYPES.has(node.type)) {
    return <div className="ct-head ct-kicker ct-extended-head"><CardTypeIcon type={node.type} size={16} />{i18n._(CARD_TYPE_UI[node.type].label)}</div>;
  }
  const label = i18n._(CARD_TYPE_UI[node.type].label);
  switch (node.type) {
    case "chapter": {
      const no = field(node, "chapterNo");
      return <div className="ct-head ct-kicker">{filled(no) ? `${label} ${no}` : label}</div>;
    }
    case "map":
    case "puzzle":
      return <div className="ct-head ct-kicker"><CardTypeIcon type={node.type} size={12} />{node.type === "map" ? t`Bản đồ` : label}</div>;
    case "character": {
      // Hồ sơ nhân vật: ảnh chân dung kẹp ghim, nhãn hồ sơ kèm độ hiếm, con dấu vai trò.
      const rarity = field(node, "rarity"), role = field(node, "role");
      return (
        <div className="ct-head ct-dossier">
          <span className="ct-photo" aria-hidden="true"><span className="ct-clip" /><span className="ct-pic">{(node.title || "?").trim().charAt(0).toUpperCase() || "?"}</span></span>
          <span className="ct-dossier-info">
            <span className="ct-kicker">{t`Hồ sơ`}{filled(rarity) && <span className="ct-rarity" title={t`Độ hiếm`}> · {"★".repeat(rarity)}</span>}</span>
            {filled(role) && <span className="ct-stamp">{role}</span>}
          </span>
        </div>
      );
    }
    case "boss":
      return <div className="ct-head ct-hazard"><span>{t`Nguy hiểm`}</span><span>{label}</span></div>;
    default:
      return null;
  }
}

// Ô nhỏ đứng trước tiêu đề, trong cùng hàng. Hiện chỉ Boss có (đầu lâu).
export function CardTypeLead({ node, fancy }) {
  if (!fancy || node.type !== "boss") return null;
  return <span className="ct-skull" aria-hidden="true"><CardTypeIcon type="boss" size={20} /></span>;
}

// Thông tin riêng của loại, dưới phần mô tả.
// Tiến độ thẻ Game: số gõ tay nếu có, không thì tự tính từ `auto` ({ done, total }).
function gameProgressOf(node, auto) {
  const manual = node.typeFields?.progress;
  if (filled(manual)) return { pct: manual, auto: false };
  if (!auto || auto.total === 0) return null;
  return { pct: Math.round((auto.done / auto.total) * 100), auto: true, done: auto.done, total: auto.total };
}

const EXTENDED_CARD_TYPES = new Set(["quest-level", "mission", "area", "room", "mechanic", "item"]);

export function GameplayLevelArt() {
  return (
    <svg className="ct-level-art" viewBox="0 0 126 82" aria-hidden="true">
      <path d="M1 61 23 52 45 61v8l-22 9-22-9Zm40-20 22-9 22 9v8l-22 9-22-9Zm40-20 22-9 22 9v8l-22 9-22-9Z" fill="#75489e" />
      <path d="m1 61 22-9 22 9-22 9Zm40-20 22-9 22 9-22 9Zm40-20 22-9 22 9-22 9Z" fill="#bc90eb" />
      <path d="m23 70 22-9v8l-22 9Zm40-20 22-9v8l-22 9Zm40-20 22-9v8l-22 9Z" fill="#9567c3" />
      <circle cx="23" cy="60" r="4" fill="#f4e4ff" />
      <path d="M103 20V1l14 6-14 6" fill="#dfbfff" stroke="#dfbfff" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function GameplayLevelDuration({ node }) {
  const { i18n } = useLingui();
  const duration = field(node, "levelDuration");
  if (!filled(duration)) return null;
  return (
    <div className="ct-level-duration" title={i18n._(CARD_TYPE_FIELD_LABELS.levelDuration)}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M10 5v5l3 2" /></svg>
      <span>{duration}</span>
    </div>
  );
}

export function CardTypeFacts({ node, fancy, autoProgress }) {
  const { t, i18n } = useLingui();
  const f = (key) => field(node, key);
  if (EXTENDED_CARD_TYPES.has(node.type)) {
    const level = fancy && node.type === "quest-level";
    const fields = cardTypeById(node.type).fields.filter(({ key }) => filled(f(key)) && !(level && key === "levelDuration"));
    if (!fields.length) return null;
    return (
      <dl className={"ct-facts ct-extended-facts" + (level ? " ct-level-facts" : "")}>
        {fields.map(({ key }) => (
          <div key={key}>
            <dt>
              {level && (
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  {key === "levelGoal" ? <><circle cx="10" cy="10" r="6" /><path d="M10 2v4m0 8v4M2 10h4m8 0h4" /></> : <path d="M4 18V3c5-4 8 4 13 0v9c-5 4-8-4-13 0" />}
                </svg>
              )}
              {i18n._(CARD_TYPE_FIELD_LABELS[key])}
            </dt>
            <dd>{f(key)}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (!fancy) {
    const progress = node.type === "game" ? gameProgressOf(node, autoProgress) : null;
    const facts = {
      game: [f("genre"), f("platform"), f("release"), progress ? `${progress.pct}%` : null],
      chapter: [f("unlock")],
      map: [f("mapSize"), f("mapArea")],
      puzzle: [filled(f("difficulty")) ? t`Độ khó ${f("difficulty")}/5` : null],
      character: [f("role")],
      boss: [filled(f("bossHp")) ? `HP ${f("bossHp")}` : null, filled(f("phases")) ? t`${f("phases")} giai đoạn` : null],
      note: []
    }[node.type].filter(filled);
    if (!facts.length) return null;
    return <div className="ct-facts">{facts.map((fact, i) => <span key={i}>{fact}</span>)}</div>;
  }
  switch (node.type) {
    case "game": {
      // Tên và thể loại đã nằm trên ảnh bìa (GameCover); ở đây là phần còn lại.
      const progress = gameProgressOf(node, autoProgress);
      const hasRelease = filled(f("release")), hasPlatform = filled(f("platform"));
      if (!filled(f("tagline")) && !progress && !hasRelease && !hasPlatform) return null;
      return (
        <div className="ct-facts">
          {filled(f("tagline")) && <p className="ct-tagline">{f("tagline")}</p>}
          {(hasPlatform || hasRelease) && (
            <div className="ct-game-row">
              <span>{hasPlatform ? f("platform") : null}</span>
              <span>{hasRelease ? <><Trans>Phát hành</Trans> <b>{f("release")}</b></> : null}</span>
            </div>
          )}
          {progress && (
            <div
              className="ct-game-row"
              title={progress.auto ? t`Tự tính: số thẻ đã xong / tổng số thẻ nối với thẻ Game (không tính Ghi chú và thẻ chưa có trạng thái)` : t`Số gõ tay; để trống ô Tiến độ thì tự tính`}
            >
              <span><Trans>Tiến độ</Trans> <b>{progress.pct}%</b></span>
              {progress.auto && <span><Trans>{progress.done}/{progress.total} thẻ xong</Trans></span>}
            </div>
          )}
          {progress && <div className="ct-meter"><i style={{ width: `${progress.pct}%` }} /></div>}
        </div>
      );
    }
    case "chapter":
      return filled(f("unlock")) ? <div className="ct-facts ct-unlock">{f("unlock")}</div> : null;
    case "map":
      return (
        <div className="ct-facts">
          <svg className="ct-route" viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true">
            <path d="M6 26C40 6 70 32 104 18S160 4 186 14" fill="none" stroke="#A3301F" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />
            <circle cx="6" cy="26" r="3.5" fill="#3A4A26" />
            <path d="m181 9 10 10m0-10-10 10" stroke="#A3301F" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
          {(filled(f("mapSize")) || filled(f("mapArea"))) && (
            <div className="ct-map-row">
              {filled(f("mapSize")) ? <span className="ct-coord">⌗ {f("mapSize")}</span> : <span />}
              {filled(f("mapArea")) && <span className="ct-stamp">{f("mapArea")}</span>}
            </div>
          )}
        </div>
      );
    case "puzzle":
      if (!filled(f("difficulty"))) return null;
      return (
        <div className="ct-facts ct-diff" title={t`Độ khó ${f("difficulty")}/5`}>
          {t`Độ khó`}
          {[1, 2, 3, 4, 5].map((i) => <span key={i} className={"ct-piece" + (i > f("difficulty") ? " off" : "")}><CardTypeIcon type="puzzle" size={15} /></span>)}
        </div>
      );
    case "character": {
      // Vai trò đã nằm ở con dấu trên đầu hồ sơ; ở đây chỉ còn chỉ số.
      const stats = [["HP", "statHp"], ["ATK", "statAtk"], ["SPD", "statSpd"]].filter(([, key]) => filled(f(key)));
      if (!stats.length) return null;
      return (
        <div className="ct-facts">
          {stats.map(([label, key]) => (
            <div key={key} className="ct-stat">
              <span>{label}</span>
              <span className="ct-bar"><i style={{ width: `${f(key)}%` }} /></span>
              <span>{f(key)}</span>
            </div>
          ))}
        </div>
      );
    }
    case "boss": {
      const phases = f("phases");
      if (!filled(f("bossHp")) && !filled(phases)) return null;
      return (
        <div className="ct-facts">
          <div className="ct-hp-label">
            <span>{filled(f("bossHp")) ? `HP ${f("bossHp")}` : "HP"}</span>
            {filled(phases) && <span>{t`${phases} giai đoạn`}</span>}
          </div>
          <div className="ct-hp">{Array.from({ length: filled(phases) ? phases : 1 }, (_, i) => <i key={i} />)}</div>
        </div>
      );
    }
    default:
      return null;
  }
}

// Chọn trạng thái nào tính là "xong" khi thẻ Game tự tính tiến độ. Chưa chọn
// gì thì các trạng thái đoán theo tên (Done, Approved…) hiện là đang bật.
function DoneStatusPicker({ label, value, statuses, onChange }) {
  const picked = parseStatusIds(value);
  const active = new Set(picked.length ? picked : defaultDoneStatusIds(statuses));
  const toggle = (id) => {
    const next = new Set(active);
    if (next.has(id)) next.delete(id); else next.add(id);
    onChange([...next].join(","));
  };
  return (
    <div className="ct-done-picker">
      <span>{label}</span>
      <div>
        {statuses.map((s) => (
          <button key={s.id} type="button" className={"qe-opt" + (active.has(s.id) ? " on" : "")} onClick={() => toggle(s.id)}>
            <span className="dot" style={{ background: colorVar(s.color) }} />{s.name}
          </button>
        ))}
      </div>
    </div>
  );
}

// Các ô trường riêng của loại cố định trong ô sửa thẻ (chỉ board Game Design).
// Chọn loại nằm trên thanh sửa nhanh (QuickEditBar.jsx); loại tự tạo không có
// trường riêng.
export function CardTypeFieldInputs({ type, typeFields, setTypeFields, onKeyDown, statuses }) {
  const { i18n } = useLingui();
  const def = cardTypeById(type);
  if (!def || def.fields.length === 0) return null;
  return (
    <div className="ct-edit-fields">
      {def.fields.map((spec) => spec.key === "doneStatuses" ? (
        <DoneStatusPicker key={spec.key} label={i18n._(CARD_TYPE_FIELD_LABELS[spec.key])} value={typeFields.doneStatuses} statuses={statuses ?? []} onChange={(v) => setTypeFields({ ...typeFields, doneStatuses: v })} />
      ) : (
        <label key={spec.key}>
          <span>{i18n._(CARD_TYPE_FIELD_LABELS[spec.key])}</span>
          <input
            type={spec.kind === "number" ? "number" : "text"}
            min={spec.min}
            max={spec.kind === "number" ? spec.max : undefined}
            maxLength={spec.kind === "text" ? spec.max : undefined}
            value={typeFields[spec.key] ?? ""}
            onChange={(e) => setTypeFields({ ...typeFields, [spec.key]: e.target.value })}
            onKeyDown={onKeyDown}
          />
        </label>
      ))}
    </div>
  );
}
