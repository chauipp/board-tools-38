import { Trans, useLingui } from "@lingui/react/macro";
import { DESIGN_FIELD_LABELS } from "../../../lib/game-design.js";
import { FIELD_LABELS, label } from "../labels.js";
import { GAME_DESIGN_TECHNICAL_NOTES_LIMIT } from "../../../../../shared/game-design-limits.js";

// Phần spec chính của thẻ: các field theo loại thẻ, acceptance criteria và hai
// ô ghi chú luôn có. onDesignChange/onCriteriaChange đã tự đánh dấu dirty.
export function SpecSection({ template, design, criteria, canEdit, onDesignChange, onCriteriaChange }) {
  const { t, i18n } = useLingui();
  const setField = (field) => (e) => onDesignChange((p) => ({ ...p, [field]: e.target.value }));
  const patchCriterion = (id, patch) => onCriteriaChange((prev) => prev.map((criterion) => criterion.id === id ? { ...criterion, ...patch } : criterion));
  return <>
    {template.fields.map((field) => (
      <label key={field}>{label(i18n, FIELD_LABELS, field, DESIGN_FIELD_LABELS[field])}
        {field === "priority" ? (
          <select value={design[field] || "medium"} onChange={setField(field)} disabled={!canEdit}>
            <option value="low">{t`Thấp`}</option><option value="medium">{t`Vừa`}</option><option value="high">{t`Cao`}</option>
          </select>
        ) : field === "acceptanceCriteria" ? (
          <div className="gd-criteria">
            {criteria.map((item, index) => (
              <div className="gd-criterion-row" key={item.id}>
                <input
                  className="gd-criterion-toggle"
                  type="checkbox"
                  checked={item.done}
                  disabled={!canEdit}
                  aria-label={t`Hoàn thành tiêu chí: ${item.text || t`dòng ${index + 1}`}`}
                  onChange={(e) => patchCriterion(item.id, { done: e.target.checked })}
                />
                <input
                  className="gd-criterion-text"
                  value={item.text}
                  placeholder={t`Tiêu chí nghiệm thu`}
                  disabled={!canEdit}
                  onChange={(e) => patchCriterion(item.id, { text: e.target.value })}
                />
                <button
                  className="gd-criterion-remove danger"
                  type="button"
                  disabled={!canEdit}
                  onClick={() => onCriteriaChange((prev) => prev.filter((criterion) => criterion.id !== item.id))}
                >
                  <Trans>Xóa</Trans>
                </button>
              </div>
            ))}
            {canEdit && (
              <button
                className="btn ghost gd-add-criterion"
                type="button"
                onClick={() => onCriteriaChange((prev) => [...prev, { id: `ac-${Date.now()}-${prev.length + 1}`, text: "", done: false }])}
              >
                <Trans>+ Thêm tiêu chí</Trans>
              </button>
            )}
          </div>
        ) : <textarea rows={2} value={design[field] || ""} onChange={setField(field)} disabled={!canEdit} />}
      </label>
    ))}
    <label><Trans>Technical notes cho dev</Trans>
      <textarea
        rows={3}
        maxLength={GAME_DESIGN_TECHNICAL_NOTES_LIMIT}
        value={design.technicalNotes || ""}
        disabled={!canEdit}
        placeholder={t`Ràng buộc kỹ thuật, event cần track, lưu ý triển khai…`}
        onChange={setField("technicalNotes")}
      />
    </label>
    <label><Trans>Trải nghiệm người chơi / cảm xúc mong muốn</Trans>
      <textarea
        rows={2}
        maxLength={GAME_DESIGN_TECHNICAL_NOTES_LIMIT}
        value={design.playerExperience || ""}
        disabled={!canEdit}
        placeholder={t`Ví dụ: Căng thẳng nhưng công bằng; cảm giác làm chủ khi né đúng lúc…`}
        onChange={setField("playerExperience")}
      />
    </label>
  </>;
}
