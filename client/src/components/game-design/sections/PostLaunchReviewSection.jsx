import { Trans, useLingui } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { CollapsibleSection } from "./ListEditor.jsx";
import { RelatedCards } from "./RelatedCards.jsx";
import { GAME_DESIGN_POST_LAUNCH_LIMITS } from "../../../../../shared/game-design-limits.js";

const REVIEW_TEXT_FIELDS = [
  ["outcome", msg`Outcome`, msg`Kết quả tổng quan sau phát hành…`],
  ["actualMetrics", msg`Actual metrics`, msg`Kết quả metric thực tế, guardrail, lỗi…`],
  ["learnings", msg`Learnings`, msg`Điều team học được…`],
  ["nextDecision", msg`Next decision`, msg`Giữ, tune tiếp, rollback hay sunset…`]
];

export function PostLaunchReviewSection({ review, nodes, canEdit, collapsed, onToggle, onChange }) {
  const { t, i18n } = useLingui();
  const change = (patch) => onChange({ ...review, ...patch });
  return (
    <CollapsibleSection className="gd-post-launch-section" title={t`Post-launch review`} collapsed={collapsed} onToggle={onToggle}>
      {REVIEW_TEXT_FIELDS.map(([field, label, placeholder]) => (
        <label key={field}>
          {i18n._(label)}
          <textarea
            rows={2}
            maxLength={GAME_DESIGN_POST_LAUNCH_LIMITS.text}
            value={review[field]}
            disabled={!canEdit}
            placeholder={i18n._(placeholder)}
            onChange={(event) => change({ [field]: event.target.value })}
          />
        </label>
      ))}
      <label>
        <Trans>Owner</Trans>
        <input maxLength={GAME_DESIGN_POST_LAUNCH_LIMITS.text} value={review.owner} disabled={!canEdit} onChange={(event) => change({ owner: event.target.value })} />
      </label>
      <label>
        <Trans>Ngày review</Trans>
        <input type="date" value={review.reviewDate} disabled={!canEdit} onChange={(event) => change({ reviewDate: event.target.value })} />
      </label>
      <label>
        <Trans>Trạng thái</Trans>
        <select value={review.status} disabled={!canEdit} onChange={(event) => change({ status: event.target.value })}>
          <option value="pending">{t`Pending`}</option>
          <option value="healthy">{t`Healthy`}</option>
          <option value="needs-iteration">{t`Needs iteration`}</option>
          <option value="sunset">{t`Sunset`}</option>
        </select>
      </label>
      <RelatedCards value={review.cardIds} nodes={nodes} canEdit={canEdit} onChange={(cardIds) => change({ cardIds })} label={t`Thẻ liên quan`} />
    </CollapsibleSection>
  );
}
