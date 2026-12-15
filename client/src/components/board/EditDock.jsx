import { useId, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { BADGE_PALETTE, colorVar } from "../../lib/badges.js";
import { lazyPanel } from "../../lib/lazy-panel.jsx";
import { useBoard } from "../../lib/board-context.js";

// Snapshot panel được tải riêng khi dock cần hiển thị.
const BoardSnapshotsPanel = lazyPanel(() => import("../game-design/BoardSnapshotsPanel.jsx"));
const COLLAPSED_KEY = "boardtools.editDockCollapsed";

// Dock bên phải cho snapshots và thao tác hàng loạt trên vùng chọn.
export default function EditDock({ applyColorToSelection, applyToSelection, createSnapshot, deleteSelection, duplicateSelection, editDockRef, groupSelectedCards, hasDashableSelected, setDrawingsDashed, setSnapshotsOpen, snapshots, snapshotsLoading, snapshotsOpen, tidySelection, treeUI }) {
  const { store, selection } = useBoard();
  const { board, restoreSnapshot, role } = store;
  const { clearSelection, selectedDrawingIds, selectedEdgeIds, selectedGroupIds, selectedIds } = selection;
  const { t } = useLingui();
  const contentId = useId();
  const [collapsed, setCollapsed] = useState(() => window.localStorage.getItem(COLLAPSED_KEY) === "true");
  const canEdit = role !== "viewer";
  const hasColorable = selectedIds.size + selectedGroupIds.size + selectedDrawingIds.size > 0;
  const bulkBar = canEdit && (hasColorable || selectedEdgeIds.size > 0);
  if (treeUI || !(snapshotsOpen || bulkBar || (canEdit && collapsed))) return null;

  const toggleLabel = collapsed ? t`Mở bảng bên phải` : t`Thu gọn bảng bên phải`;
  function toggleDock() {
    window.localStorage.setItem(COLLAPSED_KEY, String(!collapsed));
    setCollapsed(!collapsed);
  }

  return (
    <aside className={collapsed ? "edit-dock collapsed" : "edit-dock"} ref={editDockRef} onPointerDown={(e) => e.stopPropagation()}>
      <div className="edit-dock-head">
        {!collapsed && <span><Trans>Công cụ chỉnh sửa</Trans></span>}
        <button type="button" className="edit-dock-toggle" onClick={toggleDock} title={toggleLabel} aria-label={toggleLabel} aria-expanded={!collapsed} aria-controls={contentId}>
          <span aria-hidden="true">{collapsed ? "‹" : "›"}</span>
        </button>
      </div>
      <div id={contentId} className="edit-dock-content" hidden={collapsed}>
        {!collapsed && snapshotsOpen && <BoardSnapshotsPanel snapshots={snapshots} loading={snapshotsLoading} canEdit={canEdit} onCreate={createSnapshot} onRestore={restoreSnapshot} onClose={() => setSnapshotsOpen(false)} outsideRef={editDockRef} />}
          {/* Quét trúng cả khung/nét vẽ cũng cần edit dock; nút chỉ có nghĩa
              với thẻ thì tự ẩn khi không có thẻ nào trong vùng chọn. */}
        {!collapsed && bulkBar && (
          <div className="bulk-bar">
          <span className="bb-count mono">
            {selectedIds.size > 0 && <Trans>{selectedIds.size} thẻ</Trans>}
            {selectedIds.size > 0 && selectedGroupIds.size > 0 && " · "}
            {selectedGroupIds.size > 0 && <Trans>{selectedGroupIds.size} khung</Trans>}
            {(selectedIds.size > 0 || selectedGroupIds.size > 0) && selectedDrawingIds.size > 0 && " · "}
            {selectedDrawingIds.size > 0 && <Trans>{selectedDrawingIds.size} nét vẽ</Trans>}
            {hasColorable && selectedEdgeIds.size > 0 && " · "}
            {selectedEdgeIds.size > 0 && <Trans>{selectedEdgeIds.size} dây nối</Trans>}
          </span>
          {selectedIds.size > 0 && (
            <>
              <select value="" onChange={(e) => { if (e.target.value !== "") applyToSelection({ statusId: e.target.value === "none" ? null : Number(e.target.value) }); }}>
                <option value="">{t`Trạng thái…`}</option>
                <option value="none">{t`Không trạng thái`}</option>
                {board.statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select value="" onChange={(e) => { if (e.target.value !== "") applyToSelection({ tagId: e.target.value === "none" ? null : Number(e.target.value) }); }}>
                <option value="">{t`Nhãn…`}</option>
                <option value="none">{t`Không nhãn`}</option>
                {board.tags.map((tg) => <option key={tg.id} value={tg.id}>{tg.name}</option>)}
              </select>
            </>
          )}
          {/* Ô màu áp cho CẢ thẻ lẫn khung đang chọn — cả hai đều nhận cùng
              một `color` token, nên một hàng màu là đủ cho mọi thứ đang chọn. */}
          {hasColorable && <div className="bb-swatches">
            <button className="be-swatch dot-empty" onClick={() => applyColorToSelection(null)} title={t`Không màu`} />
            {BADGE_PALETTE.map((token, index) => (
              <button key={token} className="be-swatch" style={{ background: colorVar(token) }} onClick={() => applyColorToSelection(token)} title={t`Màu ${index + 1}`} aria-label={t`Màu ${index + 1}`} />
            ))}
          </div>}
          {/* NÉT LIỀN / NÉT ĐỨT cho cả vùng chọn. Cử chỉ bấm hai lần đã làm
              được việc này, nhưng nó đòi nhắm TRÚNG một cái nét — với một nét
              mảnh giữa một đám vừa quét thì đó là việc khó chịu. Ở đây thì
              không phải nhắm gì cả.
              Hai nút đặt giá trị TƯỜNG MINH chứ không phải một nút lật: vùng
              chọn có thể đang nửa liền nửa đứt, mà "lật" một tập lẫn lộn thì
              không có nghĩa gì rõ ràng. */}
          {hasDashableSelected && (
            <>
              <button className="bb-clear" onClick={() => setDrawingsDashed(selectedDrawingIds, false)}><Trans>Nét liền</Trans></button>
              <button className="bb-clear" onClick={() => setDrawingsDashed(selectedDrawingIds, true)}><Trans>Nét đứt</Trans></button>
            </>
          )}
          {selectedIds.size >= 2 && (
            <>
              <button className="bb-clear" onClick={groupSelectedCards}><Trans>Gom vào khung</Trans></button>
              <button className="bb-clear" onClick={tidySelection}><Trans>Xếp gọn</Trans></button>
              <button className="bb-clear" onClick={duplicateSelection}><Trans>Nhân bản</Trans></button>
            </>
          )}
          <button className="bb-clear danger" onClick={deleteSelection}><Trans>Xoá</Trans></button>
          <span className="bb-sep" />
          <button className="bb-clear" onClick={clearSelection}><Trans>Bỏ chọn</Trans></button>
          </div>
        )}
      </div>
    </aside>
  );
}
