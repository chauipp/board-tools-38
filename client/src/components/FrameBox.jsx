import { memo, useEffect, useRef, useState } from "react";
import { useLingui } from "@lingui/react/macro";
import { colorVar } from "../lib/badges.js";

const RESIZE_DIRECTIONS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
const DEFAULT_RESIZE_DIRECTIONS = ["se"];

// Cùng lý do như IdeaCard: `h` là object hành động có định danh ổn định, nhờ
// vậy memo() mới chặn được việc mọi khung vẽ lại theo mỗi nhịp kéo/con trỏ.
function FrameBox({ group, canEdit, canTidy, editingTitle, dropTarget, selected, treeSwapState, offLayer, h }) {
  const { t } = useLingui();
  const [title, setTitle] = useState(group.title);
  const doneRef = useRef(false);
  const canResize = canEdit && !group.locked && !offLayer;

  useEffect(() => {
    if (editingTitle) { setTitle(group.title); doneRef.current = false; }
  }, [editingTitle, group.title]);

  return (
    <div
      className={"frame-box" + (offLayer ? " off-layer" : "") + (dropTarget ? " drop-target" : "") + (selected ? " selected" : "") + (group.color ? " tinted" : "")}
      data-group-id={group.id}
      data-tree-swap={treeSwapState}
      data-wob={group.id % 4}
      style={{
        left: group.x, top: group.y, width: group.w, height: group.h,
        // Như IdeaCard: màu chỉ là một token, việc trộn ra nền và viền là của CSS.
        ...(group.color ? { "--tint": colorVar(group.color) } : {})
      }}
      onPointerDown={(e) => h.mouseDown(e, group.id)}
      onContextMenu={(e) => h.contextMenu(e, group.id)}
    >
      <button
        className="icon-btn frame-delete"
        title={t`Xoá khung`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); h.remove(group.id); }}
      >
        ×
      </button>
      {!group.locked && !group.treeLayoutLock && !offLayer && !editingTitle && (
        <button
          type="button"
          className="frame-tidy"
          disabled={!canTidy}
          data-mutating
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); h.tidy(group.id); }}
        >
          {t`Xếp gọn`}
        </button>
      )}
      {editingTitle ? (
        <input
          className="frame-title-input"
          autoFocus
          value={title}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => { if (!doneRef.current) h.saveTitle(group.id, title); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") { doneRef.current = true; h.saveTitle(group.id, title); }
            if (e.key === "Escape") { doneRef.current = true; h.cancelTitle(); }
          }}
        />
      ) : (
        <span className="frame-title" onDoubleClick={() => h.editTitle(group.id)}>
          {group.title || t`Khung`}
        </span>
      )}
      {group.locked && <span className="lock-badge frame-lock">🔒</span>}
      {selected && canEdit && !offLayer && group.locked && <span className="frame-resize-status">{t`Khung đã khóa`}</span>}
      {canResize && (selected ? RESIZE_DIRECTIONS : DEFAULT_RESIZE_DIRECTIONS).map((direction) => (
        <div
          key={direction}
          className="frame-resize-handle"
          data-resize-dir={direction}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            h.resizeMouseDown(e, group.id, direction);
          }}
        />
      ))}
      {/* Handler nằm trên CHÍNH cái chấm, không phải trên cả vùng bao. Trước đây
          nó ở trên .connector-zone — một ô 32px trong suốt — nên mọi cú bấm rơi
          vào ô đó đều thành "nối dây", kể cả khi con trỏ đang ở trên nút × của
          khung. Thẻ (IdeaCard) vốn đã làm đúng cách này; khung thì chưa. */}
      <span className="connector-zone top"><span className="connector-dot" onPointerDown={(e) => h.connectorMouseDown(e, group.id)} onClick={(e) => e.stopPropagation()}>+</span></span>
      <span className="connector-zone right"><span className="connector-dot" onPointerDown={(e) => h.connectorMouseDown(e, group.id)} onClick={(e) => e.stopPropagation()}>+</span></span>
      <span className="connector-zone bottom"><span className="connector-dot" onPointerDown={(e) => h.connectorMouseDown(e, group.id)} onClick={(e) => e.stopPropagation()}>+</span></span>
      <span className="connector-zone left"><span className="connector-dot" onPointerDown={(e) => h.connectorMouseDown(e, group.id)} onClick={(e) => e.stopPropagation()}>+</span></span>
    </div>
  );
}

export default memo(FrameBox);
