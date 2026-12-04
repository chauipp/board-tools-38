import { Trans, useLingui } from "@lingui/react/macro";
import { ListEditor } from "./ListEditor.jsx";
import { RelatedCards } from "./RelatedCards.jsx";
import { newId } from "../../../lib/new-id.js";
import { GAME_DESIGN_FOLLOW_UP_LIMITS } from "../../../../../shared/game-design-limits.js";

function newFollowUpTask() {
  return { id: newId("follow-up"), text: "", owner: "", deadline: "", done: false, cardIds: [] };
}

export function FollowUpSection({ tasks, nodes, canEdit, collapsed, onToggle, onChange }) {
  const { t } = useLingui();
  return (
    <ListEditor
      title={t`Follow-up tasks`}
      count={tasks.filter((task) => !task.done).length}
      items={tasks}
      itemLabel={t`Việc`}
      emptyText={t`Chưa có việc follow-up.`}
      addLabel={t`Thêm việc`}
      limit={GAME_DESIGN_FOLLOW_UP_LIMITS.tasks}
      newItem={newFollowUpTask}
      identity="text"
      identityLabel={t`Công việc`}
      canEdit={canEdit}
      collapsed={collapsed}
      onToggle={onToggle}
      onChange={onChange}
      renderItem={(task, patch) => <>
        <label className="gd-review-resolved">
          <input type="checkbox" checked={task.done} disabled={!canEdit} onChange={(event) => patch({ done: event.target.checked })} /> <Trans>Hoàn thành</Trans>
        </label>
        <label>
          <Trans>Công việc</Trans>
          <input maxLength={GAME_DESIGN_FOLLOW_UP_LIMITS.text} value={task.text} disabled={!canEdit} onChange={(event) => patch({ text: event.target.value })} />
        </label>
        <label>
          <Trans>Owner</Trans>
          <input maxLength={GAME_DESIGN_FOLLOW_UP_LIMITS.text} value={task.owner} disabled={!canEdit} onChange={(event) => patch({ owner: event.target.value })} />
        </label>
        <label>
          <Trans>Deadline</Trans>
          <input type="date" value={task.deadline} disabled={!canEdit} onChange={(event) => patch({ deadline: event.target.value })} />
        </label>
        <RelatedCards value={task.cardIds} nodes={nodes} canEdit={canEdit} onChange={(cardIds) => patch({ cardIds })} label={t`Thẻ liên quan`} />
      </>}
    />
  );
}
