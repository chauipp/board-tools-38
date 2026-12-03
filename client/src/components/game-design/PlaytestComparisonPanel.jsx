import { useRef } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { playtestComparison } from "../../lib/game-design.js";

export default function PlaytestComparisonPanel({ nodes, onOpenCard, onClose, outsideRef }) {
  const { t } = useLingui();
  // Esc / bấm ra ngoài đóng panel như mọi panel khác của dock (U-11). Ref của
  // dock chỉ được ĐỌC ở đây: gắn nó làm ref của panel thì panel gỡ ra là ref
  // của dock thành null.
  const panelRef = useRef(null);
  useCloseOnOutside(outsideRef || panelRef, onClose);
  const rows = playtestComparison(nodes);
  // lib đặt sẵn "Thẻ <id>" cho thẻ không tên; ở đây dịch lại.
  const untitled = new Set((Array.isArray(nodes) ? nodes : []).filter((node) => !node.title).map((node) => String(node.id)));
  return <section ref={panelRef} className="gd-panel gd-insights-panel"><div className="gd-panel-head"><div><span className="gd-kicker"><Trans>Research</Trans></span><h2><Trans>Playtest comparison</Trans></h2></div><button aria-label={t`Đóng so sánh playtest`} className="btn ghost icon" type="button" onClick={onClose}>×</button></div>
    {rows.length === 0 ? <p className="gd-help"><Trans>Chưa có playtest session có dữ liệu.</Trans></p> : rows.map((row) => <article className="gd-insight-list" key={row.nodeId}><button className="gd-insight-item" type="button" onClick={() => onOpenCard(row.nodeId)}><strong>{untitled.has(String(row.nodeId)) ? t`Thẻ ${row.nodeId}` : row.title}</strong><span>{[row.testDate, row.buildVersion, row.playerGroup].filter(Boolean).join(" · ") || t`Chưa có metadata`}</span></button>{[["objective", t`Objective`, row.objective], ["hypothesis", t`Hypothesis`, row.hypothesis], ["metrics", t`Metrics`, row.metrics], ["observations", t`Observations`, row.observations], ["problems", t`Problems`, row.problemsFound], ["feedback", t`Feedback`, row.playerFeedback]].filter(([, , value]) => value).map(([key, label, value]) => <p className="gd-help" key={key}><strong>{label}:</strong> {value}</p>)}</article>)}
  </section>;
}
