import { Trans, useLingui } from "@lingui/react/macro";
import { ListEditor } from "./ListEditor.jsx";
import { newId } from "../../../lib/new-id.js";
import { GAME_DESIGN_REVIEW_LIMITS } from "../../../../../shared/game-design-limits.js";

function newReviewComment() {
  return { id: newId("review"), text: "", author: "", resolved: false };
}

export function ReviewSection({ review, canEdit, collapsed, onToggle, onChange }) {
  const { t } = useLingui();
  const change = (patch) => onChange({ ...review, ...patch });
  const reviewFields = <>
    <label>
      <Trans>Outcome</Trans>
      <select value={review.outcome} disabled={!canEdit} onChange={(event) => change({ outcome: event.target.value })}>
        <option value="pending">{t`Chưa review`}</option>
        <option value="approved">{t`Approved`}</option>
        <option value="changes-requested">{t`Changes requested`}</option>
        <option value="rejected">{t`Rejected`}</option>
      </select>
    </label>
    <label>
      <Trans>Reviewer</Trans>
      <input maxLength={GAME_DESIGN_REVIEW_LIMITS.text} value={review.reviewer} disabled={!canEdit} onChange={(event) => change({ reviewer: event.target.value })} />
    </label>
    <label>
      <Trans>Ngày review</Trans>
      <input maxLength={GAME_DESIGN_REVIEW_LIMITS.text} placeholder="YYYY-MM-DD" value={review.date} disabled={!canEdit} onChange={(event) => change({ date: event.target.value })} />
    </label>
  </>;
  return (
    <ListEditor
      className="gd-review-section"
      title={t`Review`}
      count={review.comments.filter((item) => !item.resolved).length}
      items={review.comments}
      itemLabel={t`Yêu cầu`}
      emptyText={t`Chưa có yêu cầu chỉnh sửa.`}
      addLabel={t`Thêm yêu cầu`}
      limit={GAME_DESIGN_REVIEW_LIMITS.comments}
      newItem={newReviewComment}
      identity="text"
      identityLabel={t`Nội dung`}
      canEdit={canEdit}
      collapsed={collapsed}
      onToggle={onToggle}
      onChange={(comments) => change({ comments })}
      before={reviewFields}
      renderItem={(item, patch) => <>
        <label>
          <Trans>Nội dung</Trans>
          <textarea rows={2} maxLength={GAME_DESIGN_REVIEW_LIMITS.text} value={item.text} disabled={!canEdit} onChange={(event) => patch({ text: event.target.value })} />
        </label>
        <label>
          <Trans>Người ghi</Trans>
          <input maxLength={GAME_DESIGN_REVIEW_LIMITS.text} value={item.author} disabled={!canEdit} onChange={(event) => patch({ author: event.target.value })} />
        </label>
        <label className="gd-review-resolved">
          <input type="checkbox" checked={item.resolved} disabled={!canEdit} onChange={(event) => patch({ resolved: event.target.checked })} /> <Trans>Đã xử lý</Trans>
        </label>
      </>}
    />
  );
}
