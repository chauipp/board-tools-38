import { useRef } from "react";
import { localDate } from "../../lib/game-design/dates.js";
import { Trans, useLingui } from "@lingui/react/macro";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { normalizeABTests, normalizeAnalyticsEvents, normalizeDelivery, normalizeFollowUpTasks, normalizePlaytestSession, normalizePostLaunchReview } from "../../lib/game-design.js";

function title(node, untitled) { return node.title || untitled(node.id); }

export default function GameDesignInsightsPanel({ nodes, onOpenCard, onClose, outsideRef }) {
  const { t } = useLingui();
  // Esc / bấm ra ngoài đóng panel như mọi panel khác của dock (U-11). Ref của
  // dock chỉ được ĐỌC ở đây: gắn nó làm ref của panel thì panel gỡ ra là ref
  // của dock thành null.
  const panelRef = useRef(null);
  useCloseOnOutside(outsideRef || panelRef, onClose);
  // Ngày địa phương, cùng hệ với deadline (P3 ngày giờ).
  const today = localDate();
  const allNodes = Array.isArray(nodes) ? nodes : [];
  const cards = allNodes.map((node) => {
    const delivery = normalizeDelivery(node.design?.delivery);
    const followUps = normalizeFollowUpTasks(node.design?.followUpTasks, allNodes);
    const tests = normalizeABTests(node.design?.abTests);
    const postLaunch = normalizePostLaunchReview(node.design?.postLaunchReview, allNodes);
    return { node, delivery, followUps, tests, postLaunch };
  });
  const blocked = cards.filter((item) => item.delivery.blockerLevel === "blocked");
  const overdue = cards.filter((item) => item.delivery.deadline && item.delivery.deadline < today);
  const pendingTasks = cards.flatMap((item) => item.followUps.filter((task) => !task.done).map((task) => ({ ...task, node: item.node })))
    .sort((a, b) => (a.deadline || "9999-12-31").localeCompare(b.deadline || "9999-12-31"));
  const runningTests = cards.flatMap((item) => item.tests.filter((test) => test.status === "running").map((test) => ({ ...test, node: item.node })));
  const playtests = allNodes.filter((node) => Object.values(normalizePlaytestSession(node.design?.playtestSession, allNodes)).some((value) => Array.isArray(value) ? value.length : value));
  const analytics = allNodes.reduce((count, node) => count + normalizeAnalyticsEvents(node.design?.analyticsEvents).length, 0);
  const needsIteration = cards.filter((item) => item.postLaunch.status === "needs-iteration");
  const open = (node) => onOpenCard(node.id);

  return <aside ref={panelRef} className="gd-panel gd-insights-panel" aria-label={t`Game design insights`}>
    <div className="gd-panel-head"><div><span className="gd-kicker"><Trans>Board health</Trans></span><h2><Trans>Insights</Trans></h2></div><button className="btn ghost icon" type="button" onClick={onClose} aria-label={t`Đóng Insights`}>×</button></div>
    <div className="gd-insight-grid">
      <div><strong>{blocked.length}</strong><span><Trans>Blocked</Trans></span></div><div><strong>{overdue.length}</strong><span><Trans>Quá hạn</Trans></span></div>
      <div><strong>{runningTests.length}</strong><span><Trans>A/B đang chạy</Trans></span></div><div><strong>{playtests.length}</strong><span><Trans>Playtest</Trans></span></div>
      <div><strong>{analytics}</strong><span><Trans>Analytics events</Trans></span></div><div><strong>{needsIteration.length}</strong><span><Trans>Cần lặp lại</Trans></span></div>
    </div>
    <InsightList title={t`Cần xử lý trước`} empty={t`Không có blocker, quá hạn hay follow-up mở.`} items={[
      ...blocked.map((item) => ({ node: item.node, text: item.delivery.blocker || t`Blocked` })),
      ...overdue.map((item) => ({ node: item.node, text: t`Quá hạn ${item.delivery.deadline}` })),
      ...pendingTasks.slice(0, 8).map((item) => ({ node: item.node, text: item.text + (item.deadline ? ` · ${item.deadline}` : "") }))
    ]} onOpen={open} />
    <InsightList title={t`Thử nghiệm đang chạy`} empty={t`Chưa có A/B test ở trạng thái Running.`} items={runningTests.map((item) => ({ node: item.node, text: item.hypothesis }))} onOpen={open} />
    <InsightList title={t`Post-launch cần iteration`} empty={t`Chưa có review cần lặp lại.`} items={needsIteration.map((item) => ({ node: item.node, text: item.postLaunch.nextDecision || item.postLaunch.outcome || t`Needs iteration` }))} onOpen={open} />
  </aside>;
}

function InsightList({ title: label, empty, items, onOpen }) {
  const { t } = useLingui();
  const untitled = (id) => t`Thẻ ${id}`;
  return <section className="gd-insight-list"><h3>{label}</h3>{items.length === 0 ? <p className="gd-help">{empty}</p> : items.map((item, index) => <button className="gd-insight-item" key={`${item.node.id}-${index}`} type="button" onClick={() => onOpen(item.node)}><strong>{title(item.node, untitled)}</strong><span>{item.text}</span></button>)}</section>;
}
