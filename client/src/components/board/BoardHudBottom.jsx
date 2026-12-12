import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { msg } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import { BADGE_PALETTE, colorVar } from "../../lib/badges.js";
import FilterPanel from "../FilterPanel.jsx";
import { IconStatus, IconTag, IconPalette, IconStar } from "./icons.jsx";
import { useBoard } from "../../lib/board-context.js";
import { CARD_TYPE_UI, CardTypeIcon, IconCardType } from "./card-type-ui.jsx";
import CardTypeEditor from "./CardTypeEditor.jsx";
import { addCustomCardType, removeCustomCardType, updateCustomCardType } from "../../lib/custom-card-types.js";
import { customCardTypeId } from "../../../../shared/card-types.js";
import { useCoarsePointer } from "../../lib/useCoarsePointer.js";

const TYPE_GROUPS = [
  { id: "progression", label: msg`Tiến trình`, types: ["game", "chapter", "quest-level", "mission", "puzzle"] },
  { id: "spaces", label: msg`Không gian`, types: ["map", "area", "room"] },
  { id: "systems", label: msg`Luật và vật phẩm`, types: ["mechanic", "item"] },
  { id: "cast", label: msg`Nhân vật`, types: ["character", "boss"] },
  { id: "other", label: msg`Khác`, types: ["note"] }
];

// Thanh đáy: đảo nút bật panel lọc (trạng thái, nhãn, bảng màu, yêu thích) và
// đảo nội dung của panel đang mở. Trước là một khối JSX trong IdeaMap.jsx; cây
// DOM và class giữ nguyên.
export default function BoardHudBottom({ anyPanelOn, fancyCards, filterFav, filterStatus, filterTags, filterTypes, handleChipMouseDown, handleColorMouseDown, hasNoStatus, hasNoTag, hasNoType, openBadgeCreate, openBadgeMenu, openPaletteEditor, panels, setFancyCards, setFilterFav, setFilterStatus, setFilterTags, setFilterTypes, togglePanel }) {
  const { store } = useBoard();
  const { board, role } = store;
  const { t, i18n } = useLingui();
  const [openTypeGroup, setOpenTypeGroup] = useState(null);
  const typeGroup = TYPE_GROUPS.find(({ id }) => id === openTypeGroup);
  const hudRef = useRef(null);
  const filterDockRef = useRef(null);
  useLayoutEffect(() => {
    const dock = filterDockRef.current;
    if (!dock) return;
    const sections = Array.from(dock.children).filter((child) => child.classList.contains("filter-panel"));
    const updateDividers = () => {
      const rows = sections.map((section) => section.offsetTop);
      dock.style.setProperty("--filter-dock-width", `${dock.clientWidth}px`);
      sections.forEach((section, index) => {
        section.classList.toggle("filter-row-start", index > 0 && rows[index] > rows[index - 1]);
      });
    };
    updateDividers();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateDividers);
    observer.observe(dock);
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [anyPanelOn, panels.type, panels.status, panels.tag, panels.palette]);
  const coarse = useCoarsePointer();
  // Màn hẹp: thanh đáy (đảo nút + bảng lọc mở phía trên) đứng ngay dưới thanh
  // công cụ trái, cao thấp tuỳ số chip. Ghi chiều cao thật lên .shell
  // (--hud-bottom-h) để responsive.css cắt thanh công cụ dừng trên nó thay vì
  // để bảng lọc đè lên các nút cuối. Màn rộng thì biến này không được dùng.
  useEffect(() => {
    const el = hudRef.current;
    const shell = el?.closest(".shell");
    if (!el || !shell || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => shell.style.setProperty("--hud-bottom-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => { ro.disconnect(); shell.style.removeProperty("--hud-bottom-h"); };
  }, []);
  // Loại thẻ chỉ có ở board Game Design (shared/card-types.js): loại cố định
  // và loại người dùng tự tạo (board.cardTypes, luôn kiểu Gọn).
  const typesOn = board.kind === "game-design";
  const canEdit = role !== "viewer";
  const typePanelOn = typesOn && panels.type;
  const [filterHelpOpen, setFilterHelpOpen] = useState(false);
  const [filterLabelsOpen, setFilterLabelsOpen] = useState(false);
  const filterHelpId = useId();
  const filterActionsId = useId();
  const filterLabelsTitle = filterLabelsOpen ? t`Thu gọn thanh công cụ, chỉ hiện icon` : t`Hiện tên công cụ`;
  const hasFilterHelp = typePanelOn || panels.status || panels.tag || (panels.palette && canEdit);
  const filterHelpButton = (
    <button type="button" className="fb-help-button" aria-label={t`Hướng dẫn bộ lọc`}
      aria-expanded={filterHelpOpen} aria-controls={filterHelpId}
      onClick={() => setFilterHelpOpen((open) => !open)}>
      <span aria-hidden="true">?</span>
    </button>
  );
  const customTypes = board.cardTypes ?? [];
  // Popover tạo/sửa loại tự tạo: { mode: "create" | "edit", def?, x, y } | null.
  const [typeEditor, setTypeEditor] = useState(null);
  const [defaultColorsOpen, setDefaultColorsOpen] = useState(() =>
    window.localStorage.getItem("boardtools.defaultColorsOpen") !== "off"
  );
  const defaultColorsLabel = defaultColorsOpen ? t`Thu gọn bảng màu mặc định` : t`Mở bảng màu mặc định`;

  function toggleDefaultColors() {
    const open = !defaultColorsOpen;
    setDefaultColorsOpen(open);
    window.localStorage.setItem("boardtools.defaultColorsOpen", open ? "on" : "off");
  }

  function openTypeEditor(e, def) {
    e.preventDefault();
    e.stopPropagation();
    if (!canEdit) return;
    const r = e.currentTarget.getBoundingClientRect();
    setTypeEditor(def ? { mode: "edit", def, x: e.clientX, y: e.clientY } : { mode: "create", x: r.left, y: r.bottom + 4 });
  }
  function saveTypeEditor(value) {
    const current = store.boardRef.current;
    store.commit(typeEditor.mode === "edit" ? updateCustomCardType(current, typeEditor.def.id, value) : addCustomCardType(current, value), { from: current });
    setTypeEditor(null);
  }
  function deleteCustomType() {
    const current = store.boardRef.current;
    const { id } = typeEditor.def;
    store.commit(removeCustomCardType(current, id), { from: current });
    setFilterTypes((prev) => { const next = { ...prev }; delete next[customCardTypeId(id)]; return next; });
    setTypeEditor(null);
  }
  return (
    <>
      {/* THANH ĐÁY — đảo nút bật panel, và ngay cạnh nó là đảo nội dung của panel
          đang bật. Panel chỉ sống ở đúng chỗ này: không neo, không nổi, không kéo
          đi đâu được. Đổi lại thì cũng không còn cách nào làm mất nó. */}
      <div className="hud-bottom" data-tip-side="top" ref={hudRef}>
        <div className="island filter-actions">
          <button type="button" className="filter-labels-toggle" aria-expanded={filterLabelsOpen}
            aria-controls={filterActionsId} aria-label={filterLabelsTitle} title={filterLabelsTitle}
            onClick={() => setFilterLabelsOpen((open) => !open)}>
            <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
              <path d={filterLabelsOpen ? "M7.5 2.5 L4 6 L7.5 9.5" : "M4.5 2.5 L8 6 L4.5 9.5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div id={filterActionsId} className={"island-row" + (filterLabelsOpen ? " filter-actions-labeled" : "")}>
            {/* Đứng đầu: trên board Game Design, loại thẻ là thứ lọc và gán nhiều nhất. */}
            {/* Nút mở rộng bật tên cạnh icon. `title` giữ nguyên
                cho tooltip và cho trình đọc màn hình ở dạng chỉ có icon. */}
            {typesOn && <button type="button" className={"island-btn" + (panels.type ? " on" : "")} aria-pressed={!!panels.type} title={t`Loại thẻ`} onClick={() => togglePanel("type")}><IconCardType /><span className="island-label"><Trans>Loại thẻ</Trans></span></button>}
            <button type="button" className={"island-btn" + (panels.status ? " on" : "")} aria-pressed={!!panels.status} title={t`Trạng thái`} onClick={() => togglePanel("status")}><IconStatus /><span className="island-label"><Trans>Trạng thái</Trans></span></button>
            <button type="button" className={"island-btn" + (panels.tag ? " on" : "")} aria-pressed={!!panels.tag} title={t`Nhãn`} onClick={() => togglePanel("tag")}><IconTag /><span className="island-label"><Trans>Nhãn</Trans></span></button>
            <button type="button" className={"island-btn" + (panels.palette ? " on" : "")} aria-pressed={!!panels.palette} title={t`Bảng màu`} onClick={() => togglePanel("palette")}><IconPalette /><span className="island-label"><Trans>Bảng màu</Trans></span></button>
            {/* ★ xuống đây theo ba nút kia: nó cũng là BỘ LỌC. Ở lại đảo trên trái
                thì nó đứng lẫn giữa menu, tên board và tìm kiếm — đúng kiểu trộn
                mà cả nhóm này vừa được dọn cho hết. Khác ba nút bên trái ở chỗ nó
                không mở ra khối nội dung nào, bật là ăn ngay. */}
            <button type="button" className={"island-btn" + (filterFav ? " on" : "")} aria-pressed={!!filterFav} title={t`Chỉ hiện thẻ yêu thích`} onClick={() => setFilterFav((v) => !v)}><IconStar /><span className="island-label"><Trans>Yêu thích</Trans></span></button>
          </div>
        </div>

        {anyPanelOn && (
        <div className="island filter-dock-island">
        {hasFilterHelp && filterHelpButton}
        <div className="filter-dock" ref={filterDockRef}>
        {typePanelOn && (
          <FilterPanel title={t`Loại thẻ`}>
            <div className="ct-filter-groups">
              <div className="fb-chips">
                {TYPE_GROUPS.map(({ id, label, types }) => {
                  const filterIds = id === "other"
                    ? [...types, ...customTypes.map((item) => customCardTypeId(item.id)), "none"]
                    : types;
                  const activeCount = filterIds.filter((type) => filterTypes[type]).length;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={"chip-toggle ct-group-toggle" + (activeCount ? " on" : "")}
                      aria-expanded={openTypeGroup === id}
                      onClick={() => setOpenTypeGroup(openTypeGroup === id ? null : id)}
                    >
                      {i18n._(label)}{activeCount > 0 && <span> · {activeCount}</span>}
                    </button>
                  );
                })}
                <span className="ct-skin-toggle" role="radiogroup" aria-label={t`Kiểu thẻ`}>
                  <button type="button" role="radio" aria-checked={!fancyCards} className={!fancyCards ? "on" : ""} onClick={() => setFancyCards(false)}><Trans>Gọn</Trans></button>
                  <button type="button" role="radio" aria-checked={fancyCards} className={fancyCards ? "on" : ""} onClick={() => setFancyCards(true)}><Trans>Màu mè</Trans></button>
                </span>
              </div>
              {typeGroup && <div className="fb-chips ct-group-types" role="group" aria-label={i18n._(typeGroup.label)}>
              {typeGroup.types.map((id) => (
                <span
                  key={id}
                  className={"chip-toggle ct-type-chip" + (filterTypes[id] ? " on" : "")}
                  style={{ "--ct-color": CARD_TYPE_UI[id].color }}
                  onPointerDown={(e) => handleChipMouseDown(e, "type", id)}
                  onClick={() => setFilterTypes((prev) => ({ ...prev, [id]: !prev[id] }))}
                  title={`${i18n._(CARD_TYPE_UI[id].hint)} — ${t`bấm để lọc, kéo thả vào thẻ để gán loại`}`}
                >
                  <CardTypeIcon type={id} size={13} />
                  {i18n._(CARD_TYPE_UI[id].label)}
                </span>
              ))}
              {openTypeGroup === "other" && customTypes.map((item) => {
                const id = customCardTypeId(item.id);
                return (
                  <span
                    key={id}
                    className={"chip-toggle ct-type-chip" + (filterTypes[id] ? " on" : "")}
                    style={{ "--ct-color": colorVar(item.color) }}
                    onPointerDown={(e) => handleChipMouseDown(e, "type", id)}
                    onContextMenu={(e) => openTypeEditor(e, item)}
                    onClick={() => setFilterTypes((prev) => ({ ...prev, [id]: !prev[id] }))}
                    title={t`Bấm để lọc — kéo thả vào thẻ để gán loại — chuột phải để sửa`}
                  >
                    <CardTypeIcon icon={item.icon} size={13} />
                    {item.name}
                  </span>
                );
              })}
              {openTypeGroup === "other" && canEdit && <button className="fb-add" onClick={(e) => openTypeEditor(e, null)} title={t`Thêm loại thẻ`}>+</button>}
              {openTypeGroup === "other" && hasNoType && (
                <span
                  className={"chip-toggle" + (filterTypes.none ? " on" : "")}
                  onPointerDown={(e) => handleChipMouseDown(e, "type", "none")}
                  onClick={() => setFilterTypes((prev) => ({ ...prev, none: !prev.none }))}
                  title={t`Lọc thẻ chưa có loại — kéo vào thẻ để bỏ loại`}
                >
                  <span className="dot dot-empty"></span>
                  <Trans>Chưa có loại</Trans>
                </span>
              )}
              </div>}
            </div>
          </FilterPanel>
        )}
        {panels.status && (
          <FilterPanel title={t`Trạng thái`}>
            <div className="fb-chips">
              {board.statuses.map((s) => {
                const key = String(s.id);
                return (
                  <span
                    key={key}
                    className={"chip-toggle status" + (filterStatus[key] ? " on" : "")}
                    data-badge-kind="status"
                    data-badge-id={s.id}
                    onPointerDown={(e) => handleChipMouseDown(e, "status", key)}
                    onContextMenu={(e) => openBadgeMenu(e, "status", s)}
                    onClick={() => setFilterStatus((prev) => ({ ...prev, [key]: !prev[key] }))}
                    title={t`Bấm để lọc — kéo thả vào thẻ để gán trạng thái — chuột phải để sửa`}
                  >
                    <span className="dot" style={{ background: colorVar(s.color) }}></span>
                    {s.name}
                  </span>
                );
              })}
              {hasNoStatus && (
                <span
                  className={"chip-toggle status" + (filterStatus["none"] ? " on" : "")}
                  onPointerDown={(e) => handleChipMouseDown(e, "status", "none")}
                  onClick={() => setFilterStatus((prev) => ({ ...prev, none: !prev["none"] }))}
                  title={t`Lọc thẻ chưa có trạng thái`}
                >
                  <span className="dot dot-empty"></span>
                  <Trans>Không trạng thái</Trans>
                </span>
              )}
              <button className="fb-add" onClick={(e) => openBadgeCreate(e, "status")} title={t`Thêm trạng thái`}>+</button>
            </div>
          </FilterPanel>
        )}

        {panels.tag && (
          <FilterPanel title={t`Nhãn`}>
            <div className="fb-chips">
              {board.tags.map((tg) => {
                const key = String(tg.id);
                return (
                  <span
                    key={key}
                    className={"chip-toggle tag" + (filterTags[key] ? " on" : "")}
                    data-badge-kind="tag"
                    data-badge-id={tg.id}
                    onPointerDown={(e) => handleChipMouseDown(e, "tag", key)}
                    onContextMenu={(e) => openBadgeMenu(e, "tag", tg)}
                    onClick={() => setFilterTags((prev) => ({ ...prev, [key]: !prev[key] }))}
                    title={t`Bấm để lọc — kéo thả vào thẻ để gán nhãn — chuột phải để sửa`}
                  >
                    <span className="dot" style={{ background: colorVar(tg.color) }}></span>
                    {tg.name}
                  </span>
                );
              })}
              {hasNoTag && (
                <span
                  className={"chip-toggle tag" + (filterTags["none"] ? " on" : "")}
                  onPointerDown={(e) => handleChipMouseDown(e, "tag", "none")}
                  onClick={() => setFilterTags((prev) => ({ ...prev, none: !prev["none"] }))}
                  title={t`Lọc thẻ chưa gắn nhãn`}
                >
                  <span className="dot dot-empty"></span>
                  <Trans>Không nhãn</Trans>
                </span>
              )}
              <button className="fb-add" onClick={(e) => openBadgeCreate(e, "tag")} title={t`Thêm nhãn`}>+</button>
            </div>
          </FilterPanel>
        )}

        {panels.palette && (
          <FilterPanel title={t`Bảng màu`}>
            <button
              type="button"
              className="palette-default-toggle"
              aria-label={defaultColorsLabel}
              aria-expanded={defaultColorsOpen}
              title={defaultColorsLabel}
              onClick={toggleDefaultColors}
            >
              <span className="palette-default-icon" aria-hidden="true">
                <span /><span /><span /><span />
              </span>
            </button>
            {defaultColorsOpen && <div className="fb-chips" role="group" aria-label={t`Mặc định`}>
              {BADGE_PALETTE.map((token, index) => (
                <button
                  key={token}
                  type="button"
                  className="pal-swatch pal-swatch-default"
                  style={{ background: colorVar(token) }}
                  onPointerDown={(e) => handleColorMouseDown(e, token)}
                  aria-label={t`Màu ${index + 1}`}
                />
              ))}
            </div>}
            <div className="fb-chips palette-custom">
              {board.palette.map((c) => (
                <button
                  key={c.id}
                  className="pal-swatch pal-swatch-custom"
                  style={{ background: colorVar(`pal-${c.id}`) }}
                  onPointerDown={(e) => handleColorMouseDown(e, `pal-${c.id}`)}
                  onClick={(e) => openPaletteEditor(e, c)}
                  title={t`Bấm để sửa màu — kéo thả vào thẻ / dây nối / badge để tô màu`}
                />
              ))}
              <button className="fb-add" onClick={(e) => openPaletteEditor(e, null)} title={t`Thêm màu`}>+</button>
            </div>
          </FilterPanel>
        )}
        <div className="fb-help" id={filterHelpId} hidden={!filterHelpOpen}>
          {(typePanelOn || panels.status || panels.tag) && (
            <span>
              {!canEdit ? <Trans>Bấm chip để lọc thẻ.</Trans>
                : coarse ? <Trans>Chip: chạm để lọc · kéo vào thẻ để gán.</Trans>
                : typePanelOn ? <Trans>Bấm vào loại thẻ để lọc. Kéo loại vào thẻ để gán. Chuột phải chỉ sửa được loại thẻ tự tạo.</Trans>
                : <Trans>Chip: bấm để lọc · kéo vào thẻ để gán · chuột phải để sửa.</Trans>}
            </span>
          )}
          {panels.palette && canEdit && (
            <span><Trans>Ô màu: bấm để sửa · kéo vào thẻ hoặc dây nối để tô.</Trans></span>
          )}
        </div>
        </div>
        </div>
        )}
      </div>
      {typeEditor && (
        <CardTypeEditor
          key={typeEditor.def?.id ?? "new"}
          x={typeEditor.x}
          y={typeEditor.y}
          initial={typeEditor.def}
          submitLabel={typeEditor.mode === "edit" ? t`Lưu` : t`Thêm`}
          onSubmit={saveTypeEditor}
          onClose={() => setTypeEditor(null)}
          onDelete={typeEditor.mode === "edit" ? deleteCustomType : undefined}
        />
      )}
    </>
  );
}
