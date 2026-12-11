import { Trans, useLingui } from "@lingui/react/macro";
import { BADGE_PALETTE, colorVar } from "../../lib/badges.js";
import { lazyPanel } from "../../lib/lazy-panel.jsx";
import { useBoard } from "../../lib/board-context.js";

// Snapshot panel được tải riêng khi dock cần hiển thị.
const BoardSnapshotsPanel = lazyPanel(() => import("../game-design/BoardSnapshotsPanel.jsx"));

// Dock bên phải cho snapshots và thao tác hàng loạt trên vùng chọn.
export default function EditDock({ applyColorToSelection, applyToSelection, createSnapshot, deleteSelection, duplicateSelection, editDockRef, groupSelectedCards, hasDashableSelected, setDrawingsDashed, setSnapshotsOpen, snapshots, snapshotsLoading, snapshotsOpen, tidySelection, treeUI }) {
  const { store, selection } = useBoard();
  const { board, restoreSnapshot, role } = store;
  const { clearSelection, selectedDrawingIds, selectedGroupIds, selectedIds } = selection;
  const { t } = useLingui();
  const bulkBar = role !== "viewer" && (selectedIds.size + selectedGroupIds.size >= 2 || selectedGroupIds.size >= 1 || selectedDrawingIds.size >= 1);
  return (
    <>
      {!treeUI && (snapshotsOpen || bulkBar) && (
        <aside className="edit-dock" ref={editDockRef}>
          {snapshotsOpen && <BoardSnapshotsPanel snapshots={snapshots} loading={snapshotsLoading} canEdit={role !== "viewer"} onCreate={createSnapshot} onRestore={restoreSnapshot} onClose={() => setSnapshotsOpen(false)} outsideRef={editDockRef} />}
          {/* Quét trúng cả khung/nét vẽ cũng cần edit dock; nút chỉ có nghĩa
              với thẻ thì tự ẩn khi không có thẻ nào trong vùng chọn. */}
          {bulkBar && (
            <div className="bulk-bar" onPointerDown={(e) => e.stopPropagation()}>
          <span className="bb-count mono">
            {selectedIds.size > 0 && <Trans>{selectedIds.size} thẻ</Trans>}
            {selectedIds.size > 0 && selectedGroupIds.size > 0 && " · "}
            {selectedGroupIds.size > 0 && <Trans>{selectedGroupIds.size} khung</Trans>}
            {(selectedIds.size > 0 || selectedGroupIds.size > 0) && selectedDrawingIds.size > 0 && " · "}
            {selectedDrawingIds.size > 0 && <Trans>{selectedDrawingIds.size} nét vẽ</Trans>}
          </span>
          {selectedIds.size >= 2 && (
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
          <div className="bb-swatches">
            <button className="be-swatch dot-empty" onClick={() => applyColorToSelection(null)} title={t`Không màu`} />
            {BADGE_PALETTE.map((token, index) => (
              <button key={token} className="be-swatch" style={{ background: colorVar(token) }} onClick={() => applyColorToSelection(token)} title={t`Màu ${index + 1}`} aria-label={t`Màu ${index + 1}`} />
            ))}
          </div>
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
        </aside>
      )}
    </>
  );
}
