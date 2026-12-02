import { useEffect, useMemo, useState, useRef } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { dependencyImpact, normalizeDelivery } from "../../lib/game-design.js";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";

function cardTitle(node, untitled) { return node?.title || untitled(node?.id); }

export default function GameDesignImpactPanel({ board, initialCardId, onOpenCard, onClose, outsideRef }) {
  // Esc / bấm ra ngoài đóng panel như mọi panel khác của dock (U-11). Ref của
  // dock chỉ được ĐỌC ở đây: gắn nó làm ref của panel thì panel gỡ ra là ref
  // của dock thành null.
  const panelRef = useRef(null);
  useCloseOnOutside(outsideRef || panelRef, onClose);
  // useMemo: không có thì board thiếu `nodes` cho ra một mảng MỚI mỗi lượt
  // render, và nodeById bên dưới dựng lại ở mọi lượt (L-1).
  const { t } = useLingui();
  const untitled = (id) => t`Thẻ ${id}`;
  const boardNodes = board?.nodes;
  const nodes = useMemo(() => (Array.isArray(boardNodes) ? boardNodes : []), [boardNodes]);
  const nodeById = useMemo(() => new Map(nodes.map((node) => [String(node.id), node])), [nodes]);
  // Thẻ người dùng chọn trong ô select. Chỉ đặt lại khi panel được mở cho một
  // thẻ khác (initialCardId đổi), KHÔNG theo `nodes`: mảng đó mới sau mỗi lần
  // board đổi, đặt lại theo nó là ô select nhảy về thẻ cũ giữa lúc đang xem.
  // Thẻ đang chọn bị xoá thì rơi về thẻ đầu tiên.
  const [pickedId, setPickedId] = useState(() => String(initialCardId ?? ""));
  useEffect(() => { if (initialCardId != null) setPickedId(String(initialCardId)); }, [initialCardId]);
  const cardId = nodeById.has(pickedId) ? pickedId : String(nodes[0]?.id ?? "");
  const setCardId = setPickedId;
  const impact = useMemo(() => dependencyImpact(board, cardId), [board, cardId]);
  const open = (id) => onOpenCard(nodeById.get(String(id))?.id);
  return <section ref={panelRef} className="gd-panel gd-impact-panel" aria-label={t`Dependency impact map`}>
    <div className="gd-panel-head"><div><span className="gd-kicker"><Trans>Dependency map</Trans></span><h2><Trans>Impact</Trans></h2></div><button className="btn ghost icon" type="button" onClick={onClose} aria-label={t`Đóng Impact`}>×</button></div>
    <p className="gd-handoff-help"><Trans>Xem thay đổi của một card sẽ chạm tới những card và milestone nào. Chỉ phân tích relation <code>depends-on</code>.</Trans></p>
    <label><Trans>Card đang phân tích</Trans><select value={cardId} onChange={(event) => setCardId(event.target.value)}>{nodes.map((node) => <option key={node.id} value={String(node.id)}>{cardTitle(node, untitled)}</option>)}</select></label>
    {!nodes.length ? <p className="gd-help"><Trans>Chưa có card để phân tích.</Trans></p> : <>
      <div className="gd-insight-grid gd-impact-summary"><div><strong>{impact.upstreamIds.length}</strong><span><Trans>Prerequisites</Trans></span></div><div><strong>{impact.downstreamIds.length}</strong><span><Trans>Downstream</Trans></span></div><div><strong>{impact.milestoneIds.length}</strong><span><Trans>Milestones</Trans></span></div><div><strong>{impact.riskIds.length}</strong><span><Trans>At risk</Trans></span></div></div>
      {impact.hasCycle && <p className="gd-balance-warning">⚠ <Trans>Card này nằm trong dependency cycle; hãy phá vòng lặp trước khi chốt scope.</Trans></p>}
      <ImpactList title={t`Cần có trước`} empty={t`Không có prerequisite trực tiếp hoặc gián tiếp.`} ids={impact.upstreamIds} nodeById={nodeById} onOpen={open} />
      <ImpactList title={t`Bị ảnh hưởng downstream`} empty={t`Không có card downstream bị ảnh hưởng.`} ids={impact.downstreamIds} nodeById={nodeById} onOpen={open} />
      <ImpactList title={t`Milestone bị ảnh hưởng`} empty={t`Không có milestone downstream.`} ids={impact.milestoneIds} nodeById={nodeById} onOpen={open} detail={(node) => normalizeDelivery(node.design?.delivery).milestone} />
      <ImpactList title={t`Delivery risk`} empty={t`Không có blocker, risk hay deadline quá hạn downstream.`} ids={impact.riskIds} nodeById={nodeById} onOpen={open} detail={(node) => { const delivery = normalizeDelivery(node.design?.delivery); return delivery.blocker || (delivery.deadline ? t`Deadline ${delivery.deadline}` : t`Blocked dependency`); }} />
    </>}
  </section>;
}

function ImpactList({ title, empty, ids, nodeById, onOpen, detail }) {
  const { t } = useLingui();
  const untitled = (id) => t`Thẻ ${id}`;
  return <section className="gd-insight-list"><h3>{title}</h3>{ids.length === 0 ? <p className="gd-help">{empty}</p> : ids.map((id) => { const node = nodeById.get(id); return <button className="gd-insight-item" key={id} type="button" onClick={() => onOpen(id)}><strong>{cardTitle(node, untitled)}</strong>{detail && <span>{detail(node)}</span>}</button>; })}</section>;
}
