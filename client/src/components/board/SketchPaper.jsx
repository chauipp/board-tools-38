import { memo, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFollowCard } from "../../lib/useFollowCard.js";
import { Trans, useLingui } from "@lingui/react/macro";
import { SKETCH_H, SKETCH_LIMITS, SKETCH_W, sketchNumberCount, sketchPathD } from "../../../../shared/sketch.js";

// Tờ vẽ bên trong thẻ bản vẽ (node.sketch, xem shared/sketch.js).
//
// Ngoài chế độ vẽ: chỉ là hình SVG, thẻ kéo/chọn/nối dây như thẻ thường.
// Trong chế độ vẽ (`editing`): bắt chuột trên tờ vẽ để vẽ, thanh công cụ nổi
// ngay trên thẻ; mỗi nét vẽ xong là MỘT lần lưu (một bước hoàn tác). Thoát bằng
// Esc, nút Xong, hoặc bấm ra ngoài thẻ.

const SKETCH_COLORS = ["#2B2A24", "#C0392B", "#2E7D5B", "#2F6DB5", "#E3A455", "#F4F1E6"];
const WIDTHS = [2, 3.5, 6];
const NO_STROKES = [];
// Nét tay: bỏ điểm cách điểm trước dưới ngưỡng này (đơn vị tờ vẽ) — chuột bắn
// sự kiện dày hơn mức mắt phân biệt, giữ hết chỉ làm board phình.
const MIN_STEP = 1.2;
const round = (v) => Math.round(v * 10) / 10;

const TOOL_ICONS = {
  pen: <path d="M13.5 3.5 16.5 6.5 7 16H4v-3Z" />,
  eraser: <><path d="m8 16 8.5-8.5-4-4L3 13l3 3h10" /><path d="m6.5 9.5 4 4" /></>,
  line: <path d="M4 16 16 4" />,
  rect: <rect x="3.5" y="5" width="13" height="10" rx="1" />,
  ellipse: <ellipse cx="10" cy="10" rx="6.5" ry="5" />
};

function SketchToolbar({ toolbarRef, paperRef, tool, setTool, color, setColor, width, setWidth, bg, setBg, full, onDone }) {
  const { t } = useLingui();
  useFollowCard(toolbarRef, paperRef.current?.closest(".idea-card") ?? null);
  const toolLabel = { pen: t`Bút`, eraser: t`Tẩy — bấm vào nét để xoá`, line: t`Đường thẳng`, rect: t`Chữ nhật`, ellipse: t`Hình tròn` };
  const bgLabel = { none: t`Trong suốt`, white: t`Trắng`, grid: t`Lưới`, dots: t`Chấm`, dark: t`Tối` };
  const stop = (e) => e.stopPropagation();
  return (
    <div className="sk-toolbar float-bar" ref={toolbarRef} onPointerDown={stop} onDoubleClick={stop} onClick={stop}>
      {Object.keys(TOOL_ICONS).map((id) => (
        <button key={id} type="button" className={"sk-tb" + (tool === id ? " on" : "")} title={toolLabel[id]} aria-label={toolLabel[id]} onClick={() => setTool(id)}>
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{TOOL_ICONS[id]}</svg>
        </button>
      ))}
      <span className="float-sep" />
      {SKETCH_COLORS.map((c) => (
        <button key={c} type="button" className={"sk-sw" + (color === c ? " on" : "")} style={{ background: c }} title={t`Màu nét`} aria-label={t`Màu nét`} onClick={() => setColor(c)} />
      ))}
      <span className="float-sep" />
      {WIDTHS.map((w, i) => (
        <button key={w} type="button" className={"sk-tb" + (width === w ? " on" : "")} title={t`Độ dày nét`} aria-label={t`Độ dày nét`} onClick={() => setWidth(w)}>
          <svg viewBox="0 0 20 20" width="15" height="15"><circle cx="10" cy="10" r={1.6 + i * 1.3} fill="currentColor" /></svg>
        </button>
      ))}
      <span className="float-sep" />
      <span className="sk-lbl"><Trans>Nền</Trans></span>
      <span className="sk-bgsel">
        {Object.keys(bgLabel).map((id) => (
          <button key={id} type="button" className={bg === id ? "on" : ""} onClick={() => setBg(id)}>{bgLabel[id]}</button>
        ))}
      </span>
      {full && <span className="sk-full"><Trans>Tờ vẽ đã đầy</Trans></span>}
      <button type="button" className="float-done" onClick={onDone}><Trans>Xong</Trans></button>
    </div>
  );
}

function SketchPaper({ nodeId, sketch, editing, canDraw, onEnter, onExit, onSave }) {
  const { t } = useLingui();
  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState(SKETCH_COLORS[0]);
  const [width, setWidth] = useState(WIDTHS[1]);
  const [live, setLive] = useState(null); // nét đang vẽ, cùng dạng với nét đã lưu
  const [full, setFull] = useState(false);
  const paperRef = useRef(null);
  const toolbarRef = useRef(null);
  const liveRef = useRef(null);
  const strokes = sketch?.strokes ?? NO_STROKES;
  const bg = sketch?.bg ?? "none";

  // Trong lúc vẽ: Esc thoát; mọi phím tắt một chữ của bảng (P, V, N, Delete…)
  // bị chặn ở pha capture để không đổi mode hay xoá chính thẻ đang vẽ. Ctrl/⌘
  // vẫn đi qua nên Ctrl+Z hoàn tác từng nét như bình thường. Bấm ra ngoài thẻ
  // cũng là thoát.
  useEffect(() => {
    if (!editing) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onExit(); return; }
      if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    };
    const onDown = (e) => {
      const card = paperRef.current?.closest(".idea-card");
      if (card && !card.contains(e.target) && !toolbarRef.current?.contains(e.target)) onExit();
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [editing, onExit]);

  useEffect(() => { if (!editing) { setFull(false); setTool("pen"); } }, [editing]);

  function toPaper(e) {
    const r = paperRef.current.getBoundingClientRect();
    return [round((e.clientX - r.left) / r.width * SKETCH_W), round((e.clientY - r.top) / r.height * SKETCH_H)];
  }

  function save(nextStrokes, nextBg = bg) {
    onSave(nodeId, { bg: nextBg, strokes: nextStrokes });
  }

  function handlePointerDown(e) {
    if (!editing) return;
    e.stopPropagation();
    if (e.button !== 0) return;
    if (tool === "eraser") {
      const index = Number(e.target.getAttribute?.("data-i"));
      if (Number.isInteger(index) && e.target.classList.contains("sk-stroke")) save(strokes.filter((_, i) => i !== index));
      return;
    }
    if (strokes.length >= SKETCH_LIMITS.strokes) { setFull(true); return; }
    const [x, y] = toPaper(e);
    const stroke = { k: tool, c: color, w: width, p: [x, y, x, y] };
    liveRef.current = stroke;
    setLive(stroke);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e) {
    const stroke = liveRef.current;
    if (!stroke) return;
    const [x, y] = toPaper(e);
    let p;
    if (stroke.k === "pen") {
      const n = stroke.p.length;
      if (Math.hypot(x - stroke.p[n - 2], y - stroke.p[n - 1]) < MIN_STEP || n >= SKETCH_LIMITS.numbersPerStroke) return;
      // Nét tay bắt đầu bằng hai điểm trùng nhau (để chấm một cái cũng thành
      // nét); điểm thật đầu tiên thay chỗ điểm trùng đó.
      p = n === 4 && stroke.p[0] === stroke.p[2] && stroke.p[1] === stroke.p[3] ? [stroke.p[0], stroke.p[1], x, y] : [...stroke.p, x, y];
    } else {
      p = [stroke.p[0], stroke.p[1], x, y];
    }
    const next = { ...stroke, p };
    liveRef.current = next;
    setLive(next);
  }

  function handlePointerUp() {
    const stroke = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (!stroke) return;
    const [x1, y1, x2, y2] = stroke.p;
    // Hình kéo chưa ra hình thì bỏ (bấm nhầm); nét tay chấm một cái thì giữ.
    if (stroke.k !== "pen" && Math.abs(x2 - x1) < 1 && Math.abs(y2 - y1) < 1) return;
    if (sketchNumberCount(sketch) + stroke.p.length > SKETCH_LIMITS.numbers) { setFull(true); return; }
    save([...strokes, stroke]);
  }

  // Nét đã lưu chỉ dựng lại khi tờ vẽ đổi; trong lúc kéo bút, mỗi nhịp chuột
  // chỉ vẽ lại nét đang vẽ.
  const savedPaths = useMemo(() => strokes.map((s, i) => (
    <path key={i} data-i={i} className="sk-stroke" d={sketchPathD(s)} stroke={s.c} strokeWidth={s.w} />
  )), [strokes]);
  return (
    <>
      <div
        ref={paperRef}
        // Nhấp đúp trên tờ vẽ là việc của tờ vẽ (vào chế độ vẽ), không phải của
        // thẻ (sửa nhanh) — xem isInteractiveTarget.
        data-own-dblclick=""
        className={"sk-paper sk-bg-" + bg + (editing ? " editing" : "") + (editing && tool === "eraser" ? " erase" : "")}
        onDoubleClick={canDraw && !editing ? (e) => { e.stopPropagation(); onEnter(nodeId); } : undefined}
      >
        <svg
          viewBox={`0 0 ${SKETCH_W} ${SKETCH_H}`}
          preserveAspectRatio="none"
          onPointerDown={handlePointerDown}
          onPointerMove={editing ? handlePointerMove : undefined}
          onPointerUp={editing ? handlePointerUp : undefined}
          onPointerCancel={editing ? () => { liveRef.current = null; setLive(null); } : undefined}
        >
          {savedPaths}
          {live && <path className="sk-stroke" d={sketchPathD(live)} stroke={live.c} strokeWidth={live.w} />}
        </svg>
        {canDraw && !editing && (
          <button
            type="button"
            className="sk-draw-btn"
            title={t`Vẽ trong thẻ (hoặc nhấp đúp vào tờ vẽ)`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onEnter(nodeId); }}
          >✎ <Trans>Vẽ</Trans></button>
        )}
      </div>
      {editing && createPortal(
        <SketchToolbar
          toolbarRef={toolbarRef} paperRef={paperRef}
          tool={tool} setTool={setTool}
          color={color} setColor={setColor}
          width={width} setWidth={setWidth}
          bg={bg} setBg={(next) => save(strokes, next)}
          full={full}
          onDone={onExit}
        />,
        document.body
      )}
    </>
  );
}

export default memo(SketchPaper);
