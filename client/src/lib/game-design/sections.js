// Các section của `node.design` mà mỗi section là đúng một khoá, chuẩn hoá bằng
// một hàm riêng. Nguồn duy nhất cho normalize-board.js (lúc nạp board) và
// game-design-form.js (nạp form, dựng thẻ khi Lưu). Trước đây danh sách này
// được viết tay ở ba chỗ (CQ-10): thêm section mà quên một chỗ là dữ liệu mất
// âm thầm lúc nạp hoặc lúc lưu. Thêm section mới thì thêm Ở ĐÂY.
//
// Ngoài bảng này: technicalNotes, acceptanceCriteria (form gọi là `criteria`,
// lọc mục rỗng khi lưu) và các mục chi tiết (normalizeGameDesignDetails trải
// nhiều khoá) có cách nạp/lưu riêng. emptyDesign (cards.js) là mặc định cho
// thẻ mới, không phải danh sách này.
//
// `needsNodes`: bộ chuẩn hoá lọc `cardIds` theo các thẻ còn trên board.
import { normalizePlaytestSession } from "./playtest.js";
import { normalizeDecisionLog } from "./decisions.js";
import { normalizeTeamHandoff } from "./handoff.js";
import { normalizeReview } from "./review.js";
import { normalizeDelivery } from "./delivery.js";
import { normalizeAnalyticsEvents } from "./analytics.js";
import { normalizeFollowUpTasks } from "./follow-ups.js";
import { normalizeABTests } from "./ab-tests.js";
import { normalizeLiveOps } from "./live-ops.js";
import { normalizePostLaunchReview } from "./post-launch.js";

export const DESIGN_SECTIONS = [
  { key: "playtestSession", normalize: normalizePlaytestSession, needsNodes: true },
  { key: "decisionLog", normalize: normalizeDecisionLog, needsNodes: true },
  { key: "teamHandoff", normalize: normalizeTeamHandoff },
  { key: "review", normalize: normalizeReview },
  { key: "delivery", normalize: normalizeDelivery },
  { key: "analyticsEvents", normalize: normalizeAnalyticsEvents },
  { key: "followUpTasks", normalize: normalizeFollowUpTasks, needsNodes: true },
  { key: "abTests", normalize: normalizeABTests },
  { key: "liveOps", normalize: normalizeLiveOps },
  { key: "postLaunchReview", normalize: normalizePostLaunchReview, needsNodes: true }
];

// `source`: object mang các khoá section (node.design, hoặc state của form).
export function normalizeDesignSections(source, nodes) {
  return Object.fromEntries(DESIGN_SECTIONS.map(({ key, normalize, needsNodes }) => [
    key,
    needsNodes ? normalize(source?.[key], nodes) : normalize(source?.[key])
  ]));
}
