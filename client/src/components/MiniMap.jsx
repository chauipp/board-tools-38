import { memo, useRef } from "react";
import { useLingui } from "@lingui/react/macro";
import { colorVar } from "../lib/badges.js";
import { boundsOf, fitTransform, toMini, toCanvas, unionRect, viewRect } from "../lib/minimap.js";
import { startDrag } from "../lib/drag-session.js";

// Khung minimap cố định, không co theo nội dung: một cái hộp đổi kích thước
// theo bảng là một cái hộp nhảy nhót mỗi lần thêm thẻ.
export const MINI_W = 176, MINI_H = 120;

function MiniMap({ shapes, view, viewportSize, onGoTo, onClose }) {
  const { t } = useLingui();
  const ref = useRef(null);

  const content = boundsOf([shapes.groups, shapes.nodes, shapes.inks]);
  const seen = viewRect(view, viewportSize);
  // Gộp vùng nội dung với vùng đang nhìn: lia ra một chỗ trống xa tít thì khung
  // nhìn vẫn phải nằm trong minimap — mất nó là mất luôn thứ duy nhất cho biết
  // "mình đang ở đâu so với đống thẻ kia".
  const area = unionRect(content, seen);
  if (!area) return null;
  const t2 = fitTransform(area, { w: MINI_W, h: MINI_H });

  const box = (r) => {
    const p = toMini(r.x, r.y, t2);
    return { x: p.x, y: p.y, width: Math.max(r.w * t2.scale, 1.5), height: Math.max(r.h * t2.scale, 1.5) };
  };

  // Bấm chỗ nào là đi tới chỗ đó; giữ chuột kéo thì khung nhìn bám theo. Không
  // phân biệt "bấm trong khung nhìn" và "bấm ngoài": cả hai đều là một ý duy
  // nhất — cho tôi nhìn chỗ này.
  // Màn hẹp thu svg nhỏ lại bằng CSS (viewBox giữ nguyên hệ toạ độ MINI_W×MINI_H),
  // nên điểm bấm phải đổi từ pixel màn hình về đơn vị của minimap. jsdom không có
  // layout (rect 0×0): coi như không co giãn.
  function goTo(ev) {
    const rect = ref.current.getBoundingClientRect();
    const sx = rect.width ? MINI_W / rect.width : 1;
    const sy = rect.height ? MINI_H / rect.height : 1;
    onGoTo(toCanvas((ev.clientX - rect.left) * sx, (ev.clientY - rect.top) * sy, t2));
  }

  function onDown(ev) {
    if (ev.button !== 0) return;
    ev.stopPropagation();
    goTo(ev);
    // Không gộp theo khung hình (throttle: false), đúng như bản cũ tự gắn
    // listener: mỗi nhịp di là một lần goTo. pointercancel: dừng tại chỗ.
    startDrag(ev, { onMove: goTo, throttle: false });
  }

  return (
    <div className="minimap" data-tip-side="top" onPointerDown={(e) => e.stopPropagation()}>
      <button className="mini-close" onClick={onClose} title={t`Ẩn bản đồ thu nhỏ`}>×</button>
      <svg ref={ref} width={MINI_W} height={MINI_H} viewBox={`0 0 ${MINI_W} ${MINI_H}`} onPointerDown={onDown}>
        {shapes.groups.map((g) => (
          <rect key={"g" + g.id} className="mini-frame" {...box(g)}
            style={g.color ? { stroke: colorVar(g.color) } : undefined} />
        ))}
        {/* Nét vẽ chỉ là vệt mờ: chúng là chú thích quanh nội dung, không phải
            cái mốc người ta dùng để định vị. */}
        {shapes.inks.map((d) => <rect key={"d" + d.id} className="mini-ink" {...box(d)} />)}
        {shapes.nodes.map((n) => (
          <rect key={"n" + n.id} className="mini-node" rx="1" {...box(n)}
            style={n.color ? { fill: colorVar(n.color) } : undefined} />
        ))}
        <rect className="mini-view" {...box(seen)} />
      </svg>
    </div>
  );
}

export default memo(MiniMap);
