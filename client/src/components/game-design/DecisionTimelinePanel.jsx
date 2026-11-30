import { useMemo, useRef } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { decisionTimeline } from "../../lib/game-design.js";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";

const STATUS_LABELS = { active: msg`Đang áp dụng`, replaced: msg`Đã thay thế` };

export default function DecisionTimelinePanel({ nodes, onOpenCard, onClose, outsideRef }) {
  const { t, i18n } = useLingui();
  const panelRef = useRef(null);
  const items = useMemo(() => decisionTimeline(nodes), [nodes]);
  // lib đặt sẵn "Thẻ <id>" cho thẻ không tên (dùng cả để sắp xếp); ở đây dịch lại.
  const untitled = useMemo(() => new Set((Array.isArray(nodes) ? nodes : []).filter((node) => !node.title).map((node) => String(node.id))), [nodes]);
  useCloseOnOutside(outsideRef || panelRef, onClose);
  return <section className="gd-panel gd-timeline-panel" ref={panelRef} onPointerDown={(event) => event.stopPropagation()}>
    <div className="gd-panel-head"><div><span className="gd-kicker"><Trans>Decision history</Trans></span><h2><Trans>Decisions</Trans></h2></div><button className="btn ghost icon" type="button" onClick={onClose} aria-label={t`Đóng Decisions`}>×</button></div>
    <p className="gd-handoff-help"><Trans>Tổng hợp quyết định từ tất cả card, mới nhất ở trên. Bấm card nguồn để mở spec.</Trans></p>
    <div className="gd-timeline-list">
      {items.length === 0 && <p className="gd-detail-empty"><Trans>Chưa có quyết định nào được ghi lại trên board này.</Trans></p>}
      {items.map((item) => <article className="gd-timeline-item" key={`${item.cardId}-${item.decisionId}`}>
        <div className="gd-timeline-meta"><span>{item.date || t`Chưa có ngày`}</span><span className={`gd-timeline-status status-${item.status}`}>{STATUS_LABELS[item.status] && i18n._(STATUS_LABELS[item.status])}</span></div>
        <strong>{item.decision}</strong>
        {item.owner && <span className="gd-timeline-owner"><Trans>Quyết định bởi {item.owner}</Trans></span>}
        {item.rationale && <p><Trans><b>Lý do:</b> {item.rationale}</Trans></p>}
        {item.evidence && <p><Trans><b>Evidence:</b> {item.evidence}</Trans></p>}
        <button className="btn ghost gd-timeline-card" type="button" onClick={() => onOpenCard(Number(item.cardId))}><Trans>Mở: {untitled.has(String(item.cardId)) ? t`Thẻ ${item.cardId}` : item.cardTitle}</Trans></button>
      </article>)}
    </div>
  </section>;
}
