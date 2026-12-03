import { useEffect, useRef, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import {
  gameDesignType, normalizeABTests, normalizeAcceptanceCriteria, normalizeAnalyticsEvents, normalizeDecisionLog,
  normalizeDelivery, normalizeFollowUpTasks, normalizeGameDesignDetails, normalizeLiveOps, normalizePlaytestSession,
  normalizePostLaunchReview, normalizeReview, normalizeTeamHandoff
} from "../../lib/game-design.js";
import { designNodeToSave, formFromNode } from "../../lib/game-design-form.js";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { SpecSection } from "./sections/SpecSection.jsx";
import { CardVariantSection, RelatedCardSection } from "./sections/CardActionSections.jsx";
import { DETAIL_SECTIONS, DetailSection } from "./sections/DetailSection.jsx";
import { PlaytestSection } from "./sections/PlaytestSection.jsx";
import { DecisionLogSection } from "./sections/DecisionLogSection.jsx";
import { TeamHandoffSection } from "./sections/TeamHandoffSection.jsx";
import { ReviewSection } from "./sections/ReviewSection.jsx";
import { DeliverySection } from "./sections/DeliverySection.jsx";
import { AnalyticsSection } from "./sections/AnalyticsSection.jsx";
import { ABTestsSection } from "./sections/ABTestsSection.jsx";
import { LiveOpsSection } from "./sections/LiveOpsSection.jsx";
import { PostLaunchReviewSection } from "./sections/PostLaunchReviewSection.jsx";
import { FollowUpSection } from "./sections/FollowUpSection.jsx";
import { BalanceLinksSection } from "./sections/BalanceLinksSection.jsx";
import { typeLabel } from "./labels.js";

const ALL_COLLAPSED = {
  examples: true, failureStates: true, tuningParameters: true, playtest: true, decisions: true, handoff: true, review: true,
  delivery: true, analytics: true, abTests: true, liveOps: true, postLaunch: true, followUps: true, balanceLinks: true
};

export default function GameDesignPanel({
  node, nodes, balance, canEdit, onSave, onClose, onOpenBalance, onOpenImpact, onCreateRelated, onDuplicate, outsideRef
}) {
  const { t, i18n } = useLingui();
  const [title, setTitle] = useState(node.title);
  const [desc, setDesc] = useState(node.desc || "");
  const [design, setDesign] = useState({ ...(node.design || {}) });
  const [criteria, setCriteria] = useState(() => normalizeAcceptanceCriteria(node.design?.acceptanceCriteria));
  const [details, setDetails] = useState(() => normalizeGameDesignDetails(node.design));
  const [playtestSession, setPlaytestSession] = useState(() => normalizePlaytestSession(node.design?.playtestSession, nodes));
  const [decisionLog, setDecisionLog] = useState(() => normalizeDecisionLog(node.design?.decisionLog, nodes));
  const [teamHandoff, setTeamHandoff] = useState(() => normalizeTeamHandoff(node.design?.teamHandoff));
  const [review, setReview] = useState(() => normalizeReview(node.design?.review));
  const [delivery, setDelivery] = useState(() => normalizeDelivery(node.design?.delivery));
  const [analyticsEvents, setAnalyticsEvents] = useState(() => normalizeAnalyticsEvents(node.design?.analyticsEvents));
  const [abTests, setABTests] = useState(() => normalizeABTests(node.design?.abTests));
  const [liveOps, setLiveOps] = useState(() => normalizeLiveOps(node.design?.liveOps));
  const [postLaunchReview, setPostLaunchReview] = useState(() => normalizePostLaunchReview(node.design?.postLaunchReview, nodes));
  const [followUpTasks, setFollowUpTasks] = useState(() => normalizeFollowUpTasks(node.design?.followUpTasks, nodes));
  const [relatedType, setRelatedType] = useState("mechanic");
  const [relatedRelation, setRelatedRelation] = useState("depends-on");
  const [collapsedDetails, setCollapsedDetails] = useState(ALL_COLLAPSED);
  const [dirty, setDirty] = useState(false);
  const panelRef = useRef(null);
  const template = gameDesignType(node.type);

  // Nạp form từ thẻ khi đổi sang thẻ khác, và khi thẻ/board đổi lúc form chưa
  // có gì sửa dở. Đang sửa dở (dirty) cùng một thẻ thì KHÔNG nạp lại: `nodes`
  // là mảng mới sau mỗi lần board đổi (kể cả gói board:update của người khác),
  // nạp lại lúc đó là xoá chữ đang gõ. Đọc dirty qua ref để bấm Lưu (dirty về
  // false) không tự kích hoạt một lần nạp nữa.
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  // Thẻ đúng như lúc form nạp nó: Lưu so với bản này để biết trường nào mình
  // đã sửa (R21-4, lib/game-design-form.js).
  const loadedRef = useRef(node);
  // Đổi sang thẻ khác (bấm thẻ trên canvas, mở từ Insights/Impact/Playtest,
  // thẻ vừa nhân bản/tạo) lúc đang sửa dở: lưu phần đang sửa của thẻ cũ trước
  // khi nạp thẻ mới (U-6). Đọc save qua ref: đây là save của lượt render này,
  // form vẫn là của thẻ cũ.
  const saveRef = useRef(null);
  useEffect(() => {
    if (dirtyRef.current && loadedRef.current.id === node.id) return;
    if (dirtyRef.current && canEdit) {
      const previous = nodes.find((item) => item.id === loadedRef.current.id);
      if (previous) saveRef.current(previous);
    }
    loadedRef.current = node;
    const form = formFromNode(node, nodes);
    setTitle(form.title);
    setDesc(form.desc);
    setDesign(form.design);
    setCriteria(form.criteria);
    setDetails(form.details);
    setPlaytestSession(form.playtestSession);
    setDecisionLog(form.decisionLog);
    setTeamHandoff(form.teamHandoff);
    setReview(form.review);
    setDelivery(form.delivery);
    setAnalyticsEvents(form.analyticsEvents);
    setABTests(form.abTests);
    setLiveOps(form.liveOps);
    setPostLaunchReview(form.postLaunchReview);
    setFollowUpTasks(form.followUpTasks);
    setDirty(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- canEdit chỉ chặn lưu khi đổi thẻ; đổi canEdit không phải lý do để nạp lại form.
  }, [node, nodes]);

  // `target`: thẻ đích để ghép (mặc định thẻ đang mở; khi đổi thẻ là thẻ cũ).
  function save(target = node) {
    const form = {
      title, desc, design, criteria, details, playtestSession, decisionLog, teamHandoff, review, delivery,
      analyticsEvents, abTests, liveOps, postLaunchReview, followUpTasks
    };
    const targetTemplate = target === node ? template : gameDesignType(target.type);
    onSave(designNodeToSave({ node: target, loaded: loadedRef.current, form, nodes, fallbackTitle: targetTemplate.label }));
    setDirty(false);
  }
  saveRef.current = save;
  // Nút rời thẻ (Nhân bản, + Tạo & nối, Mở Balance, Impact, ×): lưu phần đang
  // sửa trước (U-6). Nhân bản đọc board mới nhất nên bản sao mang phần vừa sửa.
  const savingFirst = (action) => action && ((...args) => { if (dirty && canEdit) save(); return action(...args); });
  const duplicateCard = savingFirst(onDuplicate);
  const createRelated = savingFirst(onCreateRelated);
  const openBalance = savingFirst(onOpenBalance);
  const openImpact = savingFirst(onOpenImpact);
  const close = savingFirst(onClose);

  // Bấm ra ngoài phải trả lại không gian cho canvas. Nhưng form có dữ liệu cục
  // bộ trước nút Lưu; đóng thẳng sẽ làm mất bài âm thầm. Vì vậy nếu đang sửa,
  // chốt thay đổi trước rồi mới thu inspector.
  function closeFromOutside() {
    if (dirty && canEdit) save();
    onClose();
  }
  useCloseOnOutside(outsideRef || panelRef, closeFromOutside);

  // Mọi sửa đổi trong form đều đánh dấu dirty để closeFromOutside biết cần lưu.
  const edited = (setter) => (value) => { setter(value); setDirty(true); };
  const sectionProps = (key, setter) => ({
    canEdit,
    collapsed: collapsedDetails[key],
    onToggle: () => setCollapsedDetails((current) => ({ ...current, [key]: !current[key] })),
    onChange: edited(setter)
  });
  const otherNodes = nodes.filter((item) => item.id !== node.id);

  return (
    <div className="gd-panel" ref={panelRef}>
      <div className="gd-panel-head">
        <div><span className="gd-kicker">{typeLabel(i18n, template.id)}</span><h2><Trans>Chi tiết thiết kế</Trans></h2></div>
        <div className="gd-panel-actions">
          {openImpact && <button className="btn ghost" type="button" onClick={openImpact}><Trans>Impact</Trans></button>}
          <button aria-label={t`Đóng chi tiết thiết kế`} className="btn ghost icon" onClick={close}>×</button>
        </div>
      </div>
      <label><Trans>Tên thẻ</Trans><input value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} disabled={!canEdit} /></label>
      <label><Trans>Tóm tắt</Trans><textarea value={desc} onChange={(e) => { setDesc(e.target.value); setDirty(true); }} disabled={!canEdit} rows={2} /></label>
      <SpecSection
        template={template}
        design={design}
        criteria={criteria}
        canEdit={canEdit}
        onDesignChange={edited(setDesign)}
        onCriteriaChange={edited(setCriteria)}
      />
      <div className="gd-details">
        {canEdit && <CardVariantSection onDuplicate={duplicateCard} />}
        {canEdit && (
          <RelatedCardSection
            relatedType={relatedType}
            relatedRelation={relatedRelation}
            setRelatedType={setRelatedType}
            setRelatedRelation={setRelatedRelation}
            onCreateRelated={createRelated}
          />
        )}
        {DETAIL_SECTIONS.map((section) => (
          <DetailSection
            key={section.key}
            section={section}
            items={details[section.key]}
            {...sectionProps(section.key, (items) => setDetails((current) => ({ ...current, [section.key]: items })))}
            onAdd={(item) => {
              setDetails((current) => ({ ...current, [section.key]: [...current[section.key], item] }));
              setCollapsedDetails((current) => ({ ...current, [section.key]: false }));
              setDirty(true);
            }}
          />
        ))}
        {node.type === "playtest" && <PlaytestSection session={playtestSession} nodes={otherNodes} {...sectionProps("playtest", setPlaytestSession)} />}
        <DecisionLogSection decisions={decisionLog} nodes={otherNodes} {...sectionProps("decisions", setDecisionLog)} />
        <TeamHandoffSection handoff={teamHandoff} {...sectionProps("handoff", setTeamHandoff)} />
        <ReviewSection review={review} {...sectionProps("review", setReview)} />
        <DeliverySection delivery={delivery} {...sectionProps("delivery", setDelivery)} />
        <AnalyticsSection events={analyticsEvents} {...sectionProps("analytics", setAnalyticsEvents)} />
        <ABTestsSection tests={abTests} {...sectionProps("abTests", setABTests)} />
        <LiveOpsSection liveOps={liveOps} {...sectionProps("liveOps", setLiveOps)} />
        <PostLaunchReviewSection review={postLaunchReview} nodes={otherNodes} {...sectionProps("postLaunch", setPostLaunchReview)} />
        <FollowUpSection tasks={followUpTasks} nodes={otherNodes} {...sectionProps("followUps", setFollowUpTasks)} />
        <BalanceLinksSection
          balance={balance}
          node={node}
          nodes={nodes}
          collapsed={collapsedDetails.balanceLinks}
          onToggle={() => setCollapsedDetails((current) => ({ ...current, balanceLinks: !current.balanceLinks }))}
          onOpenBalance={openBalance}
        />
      </div>
      {canEdit && <button className="btn gd-save" onClick={() => save()}><Trans>Lưu chi tiết</Trans></button>}
    </div>
  );
}
