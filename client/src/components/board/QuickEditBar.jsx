import { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trans, useLingui } from "@lingui/react/macro";
import { BADGE_PALETTE, colorVar } from "../../lib/badges.js";
import { CARD_LEVELS } from "../../lib/card-levels.js";
import { customCardTypeId } from "../../../../shared/card-types.js";
import { CARD_TYPE_UI, CardTypeIcon, IconCardType } from "./card-type-ui.jsx";
import { IconStar, IconStatus, IconTag } from "./icons.jsx";
import { useFollowCard } from "../../lib/useFollowCard.js";
import { BoardContext } from "../../lib/board-context.js";

// Thanh sửa nhanh của một thẻ: nhấp đúp (hoặc ✎) thì thẻ thành ô sửa tại chỗ và
// thanh này nổi ngay trên nó. Mỗi nút bật ra một bảng chip ngay trên (hoặc ngay
// dưới) CHÍNH nút đó để chọn một chạm.
// Ở lớp nổi của trang (portal), bám theo thẻ qua lib/useFollowCard.js — cùng
// cách với thanh vẽ của thẻ bản vẽ (SketchPaper.jsx).
// Trạng thái/nhãn/loại đi qua nháp của ô sửa (lưu cùng tên, mô tả); màu, bậc,
// yêu thích và xoá có hiệu lực ngay như menu chuột phải.

// Chỉ hai icon chưa có ở chỗ khác; trạng thái, nhãn, sao, loại dùng lại icon
// của thanh đáy (icons.jsx) và của loại thẻ (card-type-ui.jsx).
const I = {
  color: <><path d="M10 3.5a6.5 6.5 0 1 0 0 13c1 0 1.5-.7 1.5-1.4 0-1.2-1-1.3-1-2.3 0-.8.6-1.3 1.4-1.3H14a2.5 2.5 0 0 0 2.5-2.5C16.5 6 13.6 3.5 10 3.5Z" /><circle cx="6.8" cy="9" r="1" fill="currentColor" /><circle cx="9" cy="6.5" r="1" fill="currentColor" /></>,
  level: <><rect x="3" y="4" width="14" height="4" rx="1" /><rect x="5" y="11" width="10" height="3" rx="1" /></>,
  trash: <path d="M4 6h12M8 6V4h4v2M6 6l.8 10h6.4L14 6" />
};
const Icon = ({ id }) => <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{I[id]}</svg>;

// Bảng chọn căn giữa theo nút, nhưng không bao giờ tràn ra ngoài màn hình:
// thanh nằm sát mép thì bảng tự trượt vào trong (--qe-shift). Đo mỗi khung hình
// vì thanh bám theo thẻ và có thể dịch chuyển trong lúc bảng đang mở.
const EDGE = 8;
export function QePop({ children }) {
  const ref = useRef(null);
  useEffect(() => {
    let frame, shift = 0;
    const tick = () => {
      const el = ref.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const left = r.left - shift;
        let next = 0;
        if (left < EDGE) next = EDGE - left;
        else if (left + r.width > window.innerWidth - EDGE) next = window.innerWidth - EDGE - (left + r.width);
        next = Math.round(next);
        if (next !== shift) { shift = next; el.style.setProperty("--qe-shift", `${shift}px`); }
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, []);
  return <div className="qe-pop" ref={ref}>{children}</div>;
}

export default function QuickEditBar({ node, cardEl, statuses, tags, palette, customTypes, typesOn, statusId, setStatusId, tagId, setTagId, type, setType, h, onDone }) {
  const { t, i18n } = useLingui();
  const [open, setOpen] = useState(null);
  const barRef = useRef(null);
  // Lớp Làm / Chơi (lib/useBoardLayers.js). Đọc thẳng context, không qua
  // useBoard(): thanh này cũng được dựng ở nơi không có board (thẻ mẫu).
  const layers = useContext(BoardContext)?.layers ?? null;
  const isPlayStart = !!layers && layers.startId === node.id;

  useFollowCard(barRef, cardEl);

  // Bấm ra nền bảng: đang mở bảng chọn thì đóng bảng, không thì coi như bấm Xong
  // (lưu rồi thoát). Chỉ nền trống — bấm sang thẻ khác, nút ✎, Thêm ý tưởng… đã có
  // đường riêng tự lưu phần đang sửa, thêm một cú lưu nữa ở đây là đua với chúng.
  // Pha capture vì thẻ và bảng gọi stopPropagation trên pointerdown; đọc
  // open/onDone qua ref để listener chỉ gắn một lần.
  const latest = useRef({});
  latest.current = { open, onDone };
  useEffect(() => {
    const onDown = (e) => {
      const { classList } = e.target;
      if (e.button !== 0 || !(classList?.contains("viewport") || classList?.contains("canvas"))) return;
      if (latest.current.open) setOpen(null);
      else latest.current.onDone();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [cardEl]);

  const status = statuses.find((s) => s.id === statusId);
  const tag = tags.find((tg) => tg.id === tagId);
  const custom = customTypes.find((c) => customCardTypeId(c.id) === type);
  const known = type && (CARD_TYPE_UI[type] || custom);
  const toggle = (name) => setOpen((cur) => (cur === name ? null : name));
  const pick = (setter, value) => { setter(value); setOpen(null); };
  const colors = [...BADGE_PALETTE, ...palette.map((p) => `pal-${p.id}`)];
  const level = node.level ?? 3;
  const stop = (e) => e.stopPropagation();

  const menus = {
    status: (
      <div className="qe-chips">
        {statuses.map((s) => (
          <button key={s.id} type="button" className={"qe-opt" + (statusId === s.id ? " on" : "")} onClick={() => pick(setStatusId, s.id)}>
            <span className="dot" style={{ background: colorVar(s.color) }} />{s.name}
          </button>
        ))}
        <button type="button" className={"qe-opt" + (statusId == null ? " on" : "")} onClick={() => pick(setStatusId, null)}><Trans>Không trạng thái</Trans></button>
      </div>
    ),
    tag: (
      <div className="qe-chips">
        {tags.map((tg) => (
          <button key={tg.id} type="button" className={"qe-opt tag" + (tagId === tg.id ? " on" : "")} onClick={() => pick(setTagId, tg.id)}>
            <span className="dot" style={{ background: colorVar(tg.color) }} />{tg.name}
          </button>
        ))}
        <button type="button" className={"qe-opt tag" + (tagId == null ? " on" : "")} onClick={() => pick(setTagId, null)}><Trans>Không nhãn</Trans></button>
      </div>
    ),
    type: (
      <div className="qe-chips">
        {Object.keys(CARD_TYPE_UI).map((id) => (
          <button key={id} type="button" className={"qe-opt" + (type === id ? " on" : "")} style={{ "--ct-color": CARD_TYPE_UI[id].color }} onClick={() => pick(setType, id)}>
            <CardTypeIcon type={id} size={13} />{i18n._(CARD_TYPE_UI[id].label)}
          </button>
        ))}
        {customTypes.map((c) => (
          <button key={c.id} type="button" className={"qe-opt" + (type === customCardTypeId(c.id) ? " on" : "")} style={{ "--ct-color": colorVar(c.color) }} onClick={() => pick(setType, customCardTypeId(c.id))}>
            <CardTypeIcon icon={c.icon} size={13} />{c.name}
          </button>
        ))}
        <button type="button" className={"qe-opt" + (!known ? " on" : "")} onClick={() => pick(setType, undefined)}><Trans>Chưa có loại</Trans></button>
      </div>
    ),
    color: (
      <div className="qe-sws">
        <button type="button" className={"qe-sw none" + (!node.color ? " on" : "")} title={t`Không màu`} aria-label={t`Không màu`} onClick={() => { h.applyColor(node.id, null); setOpen(null); }} />
        {colors.map((c) => (
          <button key={c} type="button" className={"qe-sw" + (node.color === c ? " on" : "")} style={{ background: colorVar(c) }} aria-label={c} onClick={() => { h.applyColor(node.id, c); setOpen(null); }} />
        ))}
      </div>
    ),
    level: (
      <div className="qe-chips nowrap">
        {CARD_LEVELS.map((l) => (
          <button key={l} type="button" className={"qe-opt" + (level === l ? " on" : "")} onClick={() => { h.applyLevel(node.id, l); setOpen(null); }}><Trans>Bậc {l}</Trans></button>
        ))}
      </div>
    )
  };
  // Mỗi nút có bảng chọn của riêng nó, đặt trong cùng một khung với nút: bảng
  // căn giữa theo nút và bật ra phía ngoài thẻ (lên trên khi thanh ở trên thẻ).
  const anchor = (name, button) => (
    <span className="qe-anchor">
      {button}
      {open === name && <QePop>{menus[name]}</QePop>}
    </span>
  );

  return createPortal(
    <div className="qe-bar float-bar" ref={barRef} onPointerDown={stop} onDoubleClick={stop} onClick={stop}>
      {anchor("status", (
        <button type="button" className={"qe-btn" + (open === "status" ? " open" : "")} onClick={() => toggle("status")}>
          {status ? <><span className="dot" style={{ background: colorVar(status.color) }} />{status.name}</> : <><IconStatus /><Trans>Trạng thái</Trans></>}
          <span className="qe-caret">▾</span>
        </button>
      ))}
      {anchor("tag", (
        <button type="button" className={"qe-btn" + (open === "tag" ? " open" : "")} onClick={() => toggle("tag")}>
          {tag ? <><span className="dot" style={{ background: colorVar(tag.color) }} />{tag.name}</> : <><IconTag /><Trans>Nhãn</Trans></>}
          <span className="qe-caret">▾</span>
        </button>
      ))}
      {typesOn && anchor("type", (
        <button type="button" className={"qe-btn" + (open === "type" ? " open" : "")} onClick={() => toggle("type")}>
          {known ? <><CardTypeIcon type={type} icon={custom?.icon} size={14} />{custom ? custom.name : i18n._(CARD_TYPE_UI[type].label)}</> : <><IconCardType /><Trans>Loại</Trans></>}
          <span className="qe-caret">▾</span>
        </button>
      ))}
      <span className="float-sep" />
      {anchor("color", (
        <button type="button" className={"qe-btn" + (open === "color" ? " open" : "")} title={t`Màu thẻ`} aria-label={t`Màu thẻ`} onClick={() => toggle("color")}>
          {node.color ? <span className="dot big" style={{ background: colorVar(node.color) }} /> : <Icon id="color" />}
        </button>
      ))}
      {anchor("level", (
        <button type="button" className={"qe-btn" + (open === "level" ? " open" : "")} title={t`Bậc thẻ`} aria-label={t`Bậc thẻ`} onClick={() => toggle("level")}>
          <Icon id="level" /><span className="qe-caret">▾</span>
        </button>
      ))}
      <button type="button" className={"qe-btn" + ((node.favorites ?? []).length ? " on" : "")} title={t`Yêu thích`} aria-label={t`Yêu thích`} onClick={() => h.toggleFavorite(node.id)}><IconStar /></button>
      {/* Chế độ Chơi: đặt thẻ này làm điểm bắt đầu của luồng chơi (số trên dây
          tính từ đây), hoặc bỏ nó khỏi lớp Chơi. Cả hai có hiệu lực ngay như
          màu và bậc; "Bỏ khỏi lớp Chơi" lưu phần đang sửa rồi đóng ô sửa, vì
          thẻ vừa rời lớp thì mờ đi và không sửa tại chỗ được nữa. */}
      {layers?.isPlay && (
        <>
          <span className="float-sep" />
          <button type="button" className={"qe-btn qe-layer" + (isPlayStart ? " on" : "")} aria-pressed={isPlayStart} onClick={() => layers.setStart(isPlayStart ? null : node.id)}>
            ▶ {isPlayStart ? <Trans>Bỏ điểm bắt đầu</Trans> : <Trans>Đặt làm điểm bắt đầu</Trans>}
          </button>
          <button type="button" className="qe-btn qe-layer" onClick={() => { onDone(); layers.removeNode(node.id); }}><Trans>Bỏ khỏi lớp Chơi</Trans></button>
        </>
      )}
      <span className="float-sep" />
      <button type="button" className="qe-btn danger" title={t`Xoá`} aria-label={t`Xoá`} onClick={() => h.remove(node.id)}><Icon id="trash" /></button>
      <button type="button" className="float-done" onClick={onDone}><Trans>Xong</Trans></button>
    </div>,
    document.body
  );
}
