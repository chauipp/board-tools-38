import { useRef } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { usePopoverPosition } from "../../lib/usePopoverPosition.js";
import { BADGE_PALETTE, colorVar } from "../../lib/badges.js";
import { LineSolidIcon, LineDashedIcon, LineUndirectedIcon, LineDirectedIcon, ReverseIcon } from "./icons.jsx";
import { PLAY_UNKNOWN } from "../../lib/play-flow.js";

// `play` (chỉ có ở chế độ Chơi, với dây thuộc lớp Chơi): { label, back,
// onToggleBack } — nhãn số của dây (lib/play-flow.js), nó có đang là dây quay
// lại không, và hàm đổi quay lại ↔ đi tiếp. `onLeaveLayer` + `layerName`: bỏ
// dây khỏi lớp đang xem (chỉ có khi dây thuộc cả hai lớp — không thì đó là xoá).
export default function EdgeMenu({ x, y, edge, play, layerName, onLeaveLayer, onStyleToggle, onArrowToggle, onReverse, onLabel, onColorChange, onDelete, onClose }) {
  const { t } = useLingui();
  const ref = useRef(null);
  const pos = usePopoverPosition(ref, x, y);
  const labelRef = useRef(null);
  // Đóng menu (bấm ra ngoài, Esc) thì lưu nhãn đang gõ (U-8). Không trông vào
  // onBlur được: menu bị gỡ ngay lúc pointerdown, trước khi ô nhập mất focus,
  // và React không chạy onBlur cho phần tử đang bị gỡ.
  function closeMenu() {
    if (labelRef.current) commitLabel(labelRef.current.value);
    onClose();
  }
  useCloseOnOutside(ref, closeMenu, { capture: true });

  // Guard against a redundant second commit: Enter commits immediately, and a
  // later blur (e.g. clicking elsewhere) would otherwise push the same value
  // again. Comparing against the (by-then-updated) `edge.label` prop makes the
  // second call a no-op instead of a duplicate history entry.
  function commitLabel(rawValue) {
    const next = rawValue.trim();
    const prev = (edge.label ?? "").trim();
    if (next === prev) return;
    onLabel(rawValue);
  }

  const isDashed = edge.style === "dashed";
  const isDirected = edge.arrow !== "none";

  return (
    <div className="badge-editor edge-menu" ref={ref} style={pos} onPointerDown={(e) => e.stopPropagation()}>
      <input
        ref={labelRef}
        className="be-name"
        type="text"
        autoFocus
        defaultValue={edge.label ?? ""}
        placeholder={t`Nhãn dây nối…`}
        onKeyDown={(e) => { if (e.key === "Enter") commitLabel(e.currentTarget.value); }}
        onBlur={(e) => commitLabel(e.target.value)}
      />

      {play && (
        <div className="em-section em-play">
          <div className="eyebrow"><Trans>Lớp Chơi</Trans></div>
          <div className="em-play-state">
            {play.back ? <Trans>Dây nối quay lại (không đánh số)</Trans>
              : play.label === PLAY_UNKNOWN ? <Trans>Chưa nối vào luồng</Trans>
                : <Trans>Bước {play.label}</Trans>}
          </div>
          <button type="button" className="btn ghost small em-play-toggle" onClick={() => { play.onToggleBack(!play.back); onClose(); }}>
            {play.back ? <Trans>Đổi thành đi tiếp</Trans> : <Trans>Đổi thành quay lại</Trans>}
          </button>
        </div>
      )}

      {/* Dây quay lại luôn vẽ nét đứt đỏ: không có kiểu nét để chọn. */}
      {!play?.back && <div className="em-section">
        <div className="eyebrow"><Trans>Kiểu nét</Trans></div>
        <div className="em-toggle-group">
          <button className={"em-icon-btn" + (!isDashed ? " on" : "")} onClick={() => isDashed && onStyleToggle()} title={t`Nét liền`}>
            <LineSolidIcon />
          </button>
          <button className={"em-icon-btn" + (isDashed ? " on" : "")} onClick={() => !isDashed && onStyleToggle()} title={t`Nét đứt`}>
            <LineDashedIcon />
          </button>
        </div>
      </div>}

      <div className="em-section">
        <div className="eyebrow"><Trans>Hướng</Trans></div>
        <div className="em-toggle-group">
          {/* Dây chơi là thứ tự đi nên luôn có hướng: chỉ còn nút đảo chiều. */}
          {!play && <button className={"em-icon-btn" + (!isDirected ? " on" : "")} onClick={() => isDirected && onArrowToggle()} title={t`Vô hướng`}>
            <LineUndirectedIcon />
          </button>}
          {!play && <button className={"em-icon-btn" + (isDirected ? " on" : "")} onClick={() => !isDirected && onArrowToggle()} title={t`Có hướng`}>
            <LineDirectedIcon />
          </button>}
          {(isDirected || play) && (
            <button className="em-icon-btn" onClick={onReverse} title={t`Đảo chiều`}>
              <ReverseIcon />
            </button>
          )}
        </div>
      </div>

      <div className="em-section">
        <div className="eyebrow"><Trans>Màu dây nối</Trans></div>
        <div className="be-swatches">
          <button className={"be-swatch dot-empty" + (!edge.color ? " on" : "")} onClick={() => onColorChange(null)} title={t`Mặc định`} />
          {BADGE_PALETTE.map((token, index) => (
            <button key={token} className={"be-swatch" + (edge.color === token ? " on" : "")} style={{ background: colorVar(token) }} onClick={() => onColorChange(token)} title={t`Màu ${index + 1}`} aria-label={t`Màu ${index + 1}`} />
          ))}
        </div>
      </div>

      {onLeaveLayer && <button type="button" className="btn ghost small em-leave-layer" onClick={onLeaveLayer}><Trans>Bỏ khỏi lớp {layerName}</Trans></button>}
      <button className="em-delete" onClick={onDelete}>🗑 <Trans>Xoá dây nối</Trans></button>
    </div>
  );
}
