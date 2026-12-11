import { useState, useRef } from "react";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { Trans, useLingui } from "@lingui/react/macro";
import { BOARD_SNAPSHOT_LIMITS } from "../../../../shared/board-snapshots.js";
import { confirmDialog } from "../../lib/dialogs.js";

// Theo ngôn ngữ đang chọn trong app, không theo ngôn ngữ trình duyệt (P3).
function timestamp(value, unknown, locale) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? unknown : date.toLocaleString(locale);
}

export default function BoardSnapshotsPanel({ snapshots, loading, canEdit, onCreate, onRestore, onClose, outsideRef }) {
  const { t, i18n } = useLingui();
  const maxSnapshots = BOARD_SNAPSHOT_LIMITS.perBoard;
  // Esc / bấm ra ngoài đóng panel như mọi panel khác của dock (U-11). Ref của
  // dock chỉ được ĐỌC ở đây: gắn nó làm ref của panel thì panel gỡ ra là ref
  // của dock thành null.
  const panelRef = useRef(null);
  useCloseOnOutside(outsideRef || panelRef, onClose);
  const at = (value) => timestamp(value, t`Unknown time`, i18n.locale);
  const [label, setLabel] = useState("");
  const [creating, setCreating] = useState(false);
  const [restoringId, setRestoringId] = useState(null);

  async function create() {
    if (creating) return;
    setCreating(true);
    try {
      await onCreate(label);
      setLabel("");
    } finally {
      setCreating(false);
    }
  }

  async function restore(snapshot) {
    if (restoringId) return;
    const ok = await confirmDialog({
      title: t`Khôi phục bản lưu “${snapshot.label || at(snapshot.createdAt)}”?`,
      message: t`Toàn bộ nội dung hiện tại của bảng sẽ bị thay bằng bản lưu này, với mọi người đang xem.`,
      confirmLabel: t`Khôi phục`,
      danger: true
    });
    if (!ok) return;
    setRestoringId(snapshot.id);
    try {
      await onRestore(snapshot.id);
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <aside ref={panelRef} className="gd-panel snapshot-panel" aria-label={t`Các bản lưu của bảng`}>
      <div className="gd-panel-head"><div><span className="gd-kicker"><Trans>Lịch sử bảng</Trans></span><h2><Trans>Bản lưu</Trans></h2></div><button className="btn ghost icon" type="button" onClick={onClose} aria-label={t`Đóng Bản lưu`}>×</button></div>
      <p className="gd-help"><Trans>Giữ tối đa {maxSnapshots} bản lưu cho bảng. Khôi phục sẽ thay toàn bộ nội dung bảng và đồng bộ cho mọi người đang xem.</Trans></p>
      {canEdit && <div className="snapshot-create">
        <input value={label} maxLength={BOARD_SNAPSHOT_LIMITS.label} placeholder={t`Tên bản lưu, ví dụ: Trước playtest 03`} onChange={(event) => setLabel(event.target.value)} />
        <button className="btn primary" type="button" disabled={creating} onClick={create}>{creating ? t`Đang lưu…` : t`Tạo bản lưu`}</button>
      </div>}
      {loading ? <p className="gd-help"><Trans>Đang tải bản lưu…</Trans></p> : snapshots == null ? <p className="gd-help" role="alert"><Trans>Không tải được danh sách bản lưu. Đóng rồi mở lại panel để thử lại.</Trans></p> : snapshots.length === 0 ? <p className="gd-help"><Trans>Chưa có bản lưu nào. Hãy tạo một bản trước khi thử nghiệm hoặc sửa lớn.</Trans></p> : <div className="snapshot-list">
        {snapshots.map((snapshot) => <article className="snapshot-item" key={snapshot.id}>
          <strong>{snapshot.label || t`Bản lưu không tên`}</strong>
          <span>{at(snapshot.createdAt)}</span>
          <small>{snapshot.createdBy}</small>
          {canEdit && <button className="btn ghost small" type="button" disabled={restoringId === snapshot.id} onClick={() => restore(snapshot)}>{restoringId === snapshot.id ? t`Đang khôi phục…` : t`Khôi phục`}</button>}
        </article>)}
      </div>}
    </aside>
  );
}
