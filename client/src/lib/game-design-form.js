import {
  normalizeABTests, normalizeAcceptanceCriteria, normalizeAnalyticsEvents, normalizeDecisionLog, normalizeDelivery,
  normalizeFollowUpTasks, normalizeGameDesignDetails, normalizeLiveOps, normalizePlaytestSession, normalizePostLaunchReview,
  normalizeReview, normalizeTeamHandoff, normalizeTechnicalNotes
} from "./game-design.js";
import { sameContent } from "./save-queue.js";

// Form của panel "Chi tiết thiết kế" (GameDesignPanel): nạp từ thẻ, dựng lại
// thẻ khi Lưu. Tách khỏi component để test được không cần DOM.

// State form dựng từ một thẻ.
export function formFromNode(node, nodes) {
  const design = node.design || {};
  return {
    title: node.title,
    desc: node.desc || "",
    design: { ...design },
    criteria: normalizeAcceptanceCriteria(design.acceptanceCriteria),
    details: normalizeGameDesignDetails(node.design),
    playtestSession: normalizePlaytestSession(design.playtestSession, nodes),
    decisionLog: normalizeDecisionLog(design.decisionLog, nodes),
    teamHandoff: normalizeTeamHandoff(design.teamHandoff),
    review: normalizeReview(design.review),
    delivery: normalizeDelivery(design.delivery),
    analyticsEvents: normalizeAnalyticsEvents(design.analyticsEvents),
    abTests: normalizeABTests(design.abTests),
    liveOps: normalizeLiveOps(design.liveOps),
    postLaunchReview: normalizePostLaunchReview(design.postLaunchReview, nodes),
    followUpTasks: normalizeFollowUpTasks(design.followUpTasks, nodes)
  };
}

// Phần thẻ mà form ghi ra: tên, tóm tắt và các khoá của `design`.
function formPayload(form, nodes, fallbackTitle) {
  const criteria = form.criteria.filter((item) => item.text.trim()).map((item) => ({ ...item, text: item.text.trim() }));
  return {
    title: form.title.trim() || fallbackTitle,
    desc: form.desc.trim(),
    design: {
      ...form.design,
      technicalNotes: normalizeTechnicalNotes(form.design.technicalNotes),
      acceptanceCriteria: criteria,
      ...normalizeGameDesignDetails(form.details),
      playtestSession: normalizePlaytestSession(form.playtestSession, nodes),
      decisionLog: normalizeDecisionLog(form.decisionLog, nodes),
      teamHandoff: normalizeTeamHandoff(form.teamHandoff),
      review: normalizeReview(form.review),
      delivery: normalizeDelivery(form.delivery),
      analyticsEvents: normalizeAnalyticsEvents(form.analyticsEvents),
      abTests: normalizeABTests(form.abTests),
      liveOps: normalizeLiveOps(form.liveOps),
      postLaunchReview: normalizePostLaunchReview(form.postLaunchReview, nodes),
      followUpTasks: normalizeFollowUpTasks(form.followUpTasks, nodes)
    }
  };
}

// Thẻ ghi ra khi bấm Lưu (R21-4). Form không nạp lại khi đang sửa dở (R21-1),
// nên lúc Lưu, thẻ `node` hiện hành có thể đã được người khác sửa so với bản
// `loaded` mà form nạp. Chỉ những trường MÌNH đã sửa (khác bản nạp) mới lấy
// từ form; trường còn lại lấy từ thẻ hiện hành, nên tên hay phần thiết kế
// người khác vừa sửa không bị ghi đè bằng giá trị cũ. Hai người sửa cùng một
// trường thì người lưu sau thắng. Đơn vị so là tên, tóm tắt và từng khoá của
// `design` (một mục chi tiết, delivery, review…).
export function designNodeToSave({ node, loaded, form, nodes, fallbackTitle }) {
  const mine = formPayload(form, nodes, fallbackTitle);
  const base = formPayload(formFromNode(loaded, nodes), nodes, fallbackTitle);
  const current = formPayload(formFromNode(node, nodes), nodes, fallbackTitle);
  const pick = (a, b, c, key) => (sameContent(a[key], b[key]) ? c[key] : a[key]);
  const design = { ...node.design };
  for (const key of new Set([...Object.keys(mine.design), ...Object.keys(base.design)])) {
    const value = pick(mine.design, base.design, current.design, key);
    if (value === undefined) delete design[key];
    else design[key] = value;
  }
  return {
    ...node,
    title: pick(mine, base, current, "title"),
    desc: pick(mine, base, current, "desc"),
    design
  };
}

// Cùng ý với designNodeToSave, cho tài liệu cấp board (Game flow, Balance):
// panel không nạp lại khi đang sửa dở (R21-5), nên lúc Lưu chỉ khoá nào mình
// đã sửa (khác bản nạp) mới lấy từ form, khoá còn lại lấy từ bản hiện hành.
// Cả ba bản phải chuẩn hoá cùng một cách trước khi gọi. Đơn vị so là khoá cấp
// một (playerLoop / progressionMap, metrics / curves): hai người cùng sửa một
// danh sách thì người lưu sau thắng.
export function mergeEditedKeys({ mine, loaded, current }) {
  const out = { ...current };
  for (const key of new Set([...Object.keys(mine), ...Object.keys(loaded)])) {
    if (!sameContent(mine[key], loaded[key])) out[key] = mine[key];
  }
  return out;
}

// Mục danh sách có nội dung nhưng thiếu ô chính (`identity`: giả thuyết A/B,
// tên event, quyết định, tên ví dụ…) bị bộ chuẩn hoá bỏ khi lưu, và server cũng
// bắt buộc ô đó. Hàm này cho UI biết để báo TRƯỚC khi mất (U-7). `blank` là một
// mục vừa tạo: giá trị mặc định của nó (vd. status "draft") không tính là nội
// dung người dùng nhập.
export function dropsOnSave(item, identity, blank = {}) {
  if (!item || typeof item !== "object") return false;
  if (typeof item[identity] === "string" && item[identity].trim()) return false;
  return Object.entries(item).some(([key, value]) => {
    if (key === "id" || key === identity) return false;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "string") return value.trim() !== "" && value !== blank[key];
    return false;
  });
}
