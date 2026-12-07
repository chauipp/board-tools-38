import { Trans, useLingui } from "@lingui/react/macro";
import { dropsOnSave } from "../../../lib/game-design-form.js";

// Khung dùng chung cho các mục của Chi tiết thiết kế. Mọi mục đều có cùng một
// đầu mục (nút thu/mở + bộ đếm + nút hành động bên phải) và phần lớn là "danh
// sách item, mỗi item vài field" — gom về đây để từng mục chỉ khai báo field.

export function CollapsibleSection({ className, title, count, collapsed, onToggle, actions, bodyClassName = "gd-detail-list", children }) {
  return (
    <section className={className ? `gd-detail-section ${className}` : "gd-detail-section"}>
      <div className="gd-detail-section-head">
        <button className="gd-detail-collapse" type="button" onClick={onToggle} aria-expanded={!collapsed}>
          {collapsed ? "▸" : "▾"} {title}{count !== undefined && <> <span>{count}</span></>}
        </button>
        {actions}
      </div>
      {!collapsed && <div className={bodyClassName}>{children}</div>}
    </section>
  );
}

// Mục có nội dung mà thiếu ô chính sẽ bị bỏ khi lưu (U-7): báo ngay trên mục.
export function DropWarning({ item, identity, identityLabel, blank }) {
  if (!identity || !dropsOnSave(item, identity, blank)) return null;
  return <p className="gd-detail-warning" role="status"><Trans>Điền “{identityLabel}”: mục thiếu ô này sẽ bị bỏ khi lưu.</Trans></p>;
}

// fields: [key, nhãn (msg descriptor của Lingui), "input" | "textarea"]
// `maxLength`: trần chữ của đúng section này trong shared/game-design-limits.js
// (bắt buộc truyền, CQ-8: mặc định viết tay 4000 trước đây không theo section).
export function ItemFields({ fields, item, canEdit, maxLength, onPatch }) {
  const { i18n } = useLingui();
  return fields.map(([field, label, control]) => (
    <label key={field}>
      {i18n._(label)}
      {control === "textarea"
        ? <textarea rows={2} maxLength={maxLength} value={item[field]} disabled={!canEdit} onChange={(event) => onPatch({ [field]: event.target.value })} />
        : <input maxLength={maxLength} value={item[field]} disabled={!canEdit} onChange={(event) => onPatch({ [field]: event.target.value })} />}
    </label>
  ));
}

export function ListEditor({
  className, title, count, items, itemLabel, emptyText, addLabel, limit, newItem,
  canEdit, collapsed, onToggle, onAdd, onChange, before, renderItem, identity, identityLabel
}) {
  // `identity`: ô bắt buộc của mục (U-7). Mục mới tạo cho biết giá trị mặc
  // định, để chúng không bị tính là nội dung người dùng nhập.
  const blank = identity && canEdit ? newItem() : undefined;
  const add = onAdd || ((item) => onChange([...items, item]));
  const replace = (id, patch) => onChange(items.map((item) => item.id === id ? { ...item, ...patch } : item));
  const addButton = canEdit && (
    <button className="btn ghost gd-detail-add" type="button" disabled={items.length >= limit} onClick={() => add(newItem())}>
      + {addLabel}
    </button>
  );
  return (
    <CollapsibleSection className={className} title={title} count={count ?? items.length} collapsed={collapsed} onToggle={onToggle} actions={addButton}>
      {before}
      {items.length === 0 && <p className="gd-detail-empty">{emptyText}</p>}
      {items.map((item, index) => (
        <article className="gd-detail-item" key={item.id}>
          <div className="gd-detail-item-head">
            <strong>{itemLabel} {index + 1}</strong>
            {canEdit && (
              <button className="gd-detail-remove danger" type="button" onClick={() => onChange(items.filter((entry) => entry.id !== item.id))}>
                <Trans>Xóa</Trans>
              </button>
            )}
          </div>
          {canEdit && <DropWarning item={item} identity={identity} identityLabel={identityLabel} blank={blank} />}
          {renderItem(item, (patch) => replace(item.id, patch))}
        </article>
      ))}
    </CollapsibleSection>
  );
}
