import { DESIGN_FIELD_LABELS, gameDesignType, isGameDesignRelation, relationDefinition } from "./types.js";
import { hasGameDesignBrief, normalizeGameDesignBrief } from "./brief.js";
import { hasGameDesignFlow, normalizeGameDesignFlow } from "./flow.js";
import { balanceCurveTable, balanceResult, balanceVariables, normalizeGameDesignBalance } from "./balance.js";
import { normalizeAcceptanceCriteria, normalizeGameDesignDetails, normalizeTechnicalNotes } from "./details.js";
import { hasPlaytestSession, normalizePlaytestSession } from "./playtest.js";
import { normalizeDecisionLog } from "./decisions.js";
import { TEAM_HANDOFF_TEAMS, normalizeTeamHandoff } from "./handoff.js";
import { normalizeReview } from "./review.js";
import { hasDelivery, normalizeDelivery } from "./delivery.js";
import { normalizeAnalyticsEvents } from "./analytics.js";
import { normalizeABTests } from "./ab-tests.js";
import { hasLiveOps, normalizeLiveOps } from "./live-ops.js";
import { hasPostLaunchReview, normalizePostLaunchReview } from "./post-launch.js";
import { normalizeFollowUpTasks } from "./follow-ups.js";

export function exportVersion(board) {
  return typeof board?.updatedAt === "string" && board.updatedAt.trim() ? board.updatedAt.trim() : "unsaved";
}

export function exportPackage(board, exportedAt = new Date().toISOString(), version = exportVersion(board)) {
  return {
    format: "game-design-board-export/v1",
    exportedAt,
    boardName: String(board?.name || "Untitled").trim() || "Untitled",
    boardKind: board?.kind || "game-design",
    version,
    board
  };
}

// ---- Markdown ----
//
// CQ-17: trước là một hàm khoảng 300 dòng. Giờ mỗi section là một hàm nhận
// `lines` và đẩy dòng vào, cùng vài helper định dạng dùng chung. Nội dung xuất
// ra không đổi từng byte (nhãn vẫn trộn Việt/Anh như trước: đổi nhãn là đổi
// file người dùng đang nhận, nên để riêng).

// Tên các thẻ theo id (bỏ id không còn), nối bằng dấu phẩy. "" nếu không có.
function titlesOf(ids, nodeById) {
  return ids.map((id) => nodeById.get(id)?.title).filter(Boolean).join(", ");
}

// [nhãn, giá trị] có giá trị → "Nhãn: giá trị · …".
function inlineFields(pairs) {
  return pairs.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join(" · ");
}

// "đầu — chi tiết", hoặc chỉ "đầu" khi chi tiết rỗng.
function withDetail(head, detail) {
  return `${head}${detail ? ` — ${detail}` : ""}`;
}

// Mỗi [nhãn, giá trị] có giá trị thành "- **Nhãn:** giá trị".
function pushFieldList(lines, pairs) {
  for (const [label, value] of pairs) if (value) lines.push(`- **${label}:** ${value}`);
}

// Tiêu đề in đậm, các dòng, rồi một dòng trống.
function pushBlock(lines, heading, body) {
  lines.push(`**${heading}**`, "", ...body, "");
}

function pushBrief(lines, brief) {
  if (!hasGameDesignBrief(brief)) return;
  lines.push("## Game Context", "");
  for (const [label, value] of [["Genre", brief.genre], ["Target audience", brief.targetAudience], ["Player fantasy", brief.playerFantasy]]) {
    if (value) lines.push(`**${label}**`, "", value, "");
  }
  if (brief.playerJourney.length) {
    pushBlock(lines, "Player journey", brief.playerJourney.map((stage, index) =>
      withDetail(`${index + 1}. **${stage.title}**`, [stage.experience, stage.emotion].filter(Boolean).join(" · "))));
  }
}

function pushFlow(lines, flow, nodeById) {
  if (!hasGameDesignFlow(flow)) return;
  lines.push("## Game Flow", "");
  const references = (cardIds) => {
    const titles = titlesOf(cardIds, nodeById);
    return titles ? `Thẻ: ${titles}` : "";
  };
  if (flow.playerLoop.length) {
    pushBlock(lines, "Player Loop", flow.playerLoop.map((step, index) => withDetail(`${index + 1}. **${step.title}**`, [
      step.action && step.outcome ? `${step.action} → ${step.outcome}` : step.action || step.outcome,
      step.note,
      references(step.cardIds)
    ].filter(Boolean).join(" · "))));
  }
  if (flow.progressionMap.length) {
    pushBlock(lines, "Progression Map", flow.progressionMap.map((milestone, index) => withDetail(`${index + 1}. **${milestone.title}**`, [
      milestone.objective,
      milestone.unlocks && `Mở khóa: ${milestone.unlocks}`,
      milestone.description,
      milestone.emotion,
      references(milestone.cardIds)
    ].filter(Boolean).join(" · "))));
  }
}

function pushBalance(lines, balance, nodeById) {
  if (!balance.metrics.length) return;
  lines.push("## Balance Sheet", "");
  const vars = balanceVariables(balance.metrics);
  balance.metrics.forEach((metric) => {
    const calculated = balanceResult(metric, vars);
    const value = calculated.error ? `Lỗi: ${calculated.error}` : calculated.value;
    const cards = titlesOf(metric.cardIds, nodeById);
    const extras = [
      metric.unit,
      metric.min && `Min ${metric.min}`,
      metric.max && `Max ${metric.max}`,
      metric.formula && `Formula: ${metric.formula}`,
      cards && `Cards: ${cards}`
    ].filter(Boolean).join(" · ");
    lines.push(withDetail(`- **${metric.name}** (${metric.key}): ${value ?? ""}`, extras));
  });
  lines.push("");
  if (balance.curves.length) {
    pushBlock(lines, "Progression Curves", balance.curves.map((curve) => {
      const table = balanceCurveTable(curve);
      const range = table.error ? `Lỗi: ${table.error}` : `${curve.start} → ${curve.end} · ${curve.steps} mốc · ${curve.mode}`;
      return `- **${curve.name}** (${curve.metricKey}): ${range}`;
    }));
  }
}

function pushTemplateFields(lines, node, template) {
  for (const field of template.fields) {
    const value = node.design?.[field];
    if (field === "acceptanceCriteria") {
      const criteria = normalizeAcceptanceCriteria(value);
      if (criteria.length) pushBlock(lines, DESIGN_FIELD_LABELS[field], criteria.map((item) => `- [${item.done ? "x" : " "}] ${item.text}`));
      continue;
    }
    if (value) lines.push(`**${DESIGN_FIELD_LABELS[field]}**`, "", value, "");
  }
}

function pushDetails(lines, design) {
  const details = normalizeGameDesignDetails(design);
  if (details.examples.length) {
    pushBlock(lines, "Examples", details.examples.map((item, index) =>
      withDetail(`${index + 1}. **${item.title}**`, [item.scenario, item.expectedResult].filter(Boolean).join(" → "))));
  }
  if (details.failureStates.length) {
    pushBlock(lines, "Failure states", details.failureStates.map((item, index) =>
      withDetail(`${index + 1}. **${item.condition}**`, [item.playerFeedback, item.recovery].filter(Boolean).join(" · "))));
  }
  if (details.tuningParameters.length) {
    pushBlock(lines, "Tuning parameters", details.tuningParameters.map((item) => withDetail(`- **${item.name}**`, [
      item.defaultValue && `Default: ${item.defaultValue}`,
      item.min && `Min: ${item.min}`,
      item.max && `Max: ${item.max}`,
      item.unit && `Unit: ${item.unit}`,
      item.note
    ].filter(Boolean).join(" · "))));
  }
}

function pushNotes(lines, design, handoffTeam) {
  const playerExperience = String(design?.playerExperience || "").trim();
  if (playerExperience) lines.push(`**${DESIGN_FIELD_LABELS.playerExperience}**`, "", playerExperience, "");
  // Ghi chú kỹ thuật chỉ dành cho Dev: bản bàn giao cho Art/Audio bỏ nó đi.
  const technicalNotes = normalizeTechnicalNotes(design?.technicalNotes);
  if (technicalNotes && (!handoffTeam || handoffTeam.id === "dev")) lines.push("**Technical notes**", "", technicalNotes, "");
}

function pushDelivery(lines, design) {
  const delivery = normalizeDelivery(design?.delivery);
  if (!hasDelivery(delivery)) return;
  lines.push("**Delivery**", "");
  pushFieldList(lines, [
    ["Milestone", delivery.milestone],
    ["Assignee", delivery.assignee],
    ["Deadline", delivery.deadline],
    [delivery.blockerLevel === "blocked" ? "Blocker" : "Risk", delivery.blocker]
  ]);
  lines.push("");
}

function pushAnalytics(lines, design) {
  const events = normalizeAnalyticsEvents(design?.analyticsEvents);
  if (!events.length) return;
  pushBlock(lines, "Analytics events", events.map((event) => withDetail(`- **${event.eventName}**`,
    inlineFields([["Trigger", event.trigger], ["Properties", event.properties], ["KPI", event.kpi], ["Owner", event.owner]]))));
}

const AB_TEST_STATUS = { draft: "Draft", running: "Running", concluded: "Concluded", rejected: "Rejected" };

function pushABTests(lines, design) {
  const tests = normalizeABTests(design?.abTests);
  if (!tests.length) return;
  pushBlock(lines, "A/B test hypotheses", tests.map((item) => withDetail(`- **${item.hypothesis}**`, inlineFields([
    ["Control", item.control],
    ["Variant", item.variant],
    ["Primary metric", item.primaryMetric],
    ["Success criteria", item.successCriteria],
    ["Segment", item.segment],
    ["Status", AB_TEST_STATUS[item.status]]
  ]))));
}

const LIVE_OPS_STATUS = { planned: "Planned", running: "Running", paused: "Paused", full: "Full rollout", "rolled-back": "Rolled back" };

function pushLiveOps(lines, design) {
  const liveOps = normalizeLiveOps(design?.liveOps);
  if (!hasLiveOps(liveOps)) return;
  lines.push("**Live tuning & rollout**", "");
  pushFieldList(lines, [
    ["Version", liveOps.version],
    ["Feature flag", liveOps.featureFlag],
    ["Rollout", liveOps.rolloutPercent && `${liveOps.rolloutPercent}%`],
    ["Audience", liveOps.audience],
    ["Status", LIVE_OPS_STATUS[liveOps.status]],
    ["Tuning notes", liveOps.tuningNotes],
    ["Rollback plan", liveOps.rollbackPlan]
  ]);
  lines.push("");
}

const POST_LAUNCH_STATUS = { pending: "Pending", healthy: "Healthy", "needs-iteration": "Needs iteration", sunset: "Sunset" };

function pushPostLaunch(lines, design, ctx) {
  const review = normalizePostLaunchReview(design?.postLaunchReview, ctx.allNodes);
  if (!hasPostLaunchReview(review)) return;
  lines.push("**Post-launch review**", "");
  pushFieldList(lines, [
    ["Status", POST_LAUNCH_STATUS[review.status]],
    ["Outcome", review.outcome],
    ["Actual metrics", review.actualMetrics],
    ["Learnings", review.learnings],
    ["Next decision", review.nextDecision],
    ["Owner", review.owner],
    ["Review date", review.reviewDate],
    ["Related cards", titlesOf(review.cardIds, ctx.nodeById)]
  ]);
  lines.push("");
}

function pushFollowUps(lines, design, ctx) {
  const tasks = normalizeFollowUpTasks(design?.followUpTasks, ctx.allNodes);
  if (!tasks.length) return;
  pushBlock(lines, "Follow-up tasks", tasks.map((task) => withDetail(`- [${task.done ? "x" : " "}] ${task.text}`,
    inlineFields([["Owner", task.owner], ["Deadline", task.deadline], ["Cards", titlesOf(task.cardIds, ctx.nodeById)]]))));
}

const HANDOFF_STATUS = { "handed-off": "Đã bàn giao", ready: "Sẵn sàng bàn giao" };

function pushHandoff(lines, design, handoffTeam) {
  if (!handoffTeam) return;
  const handoff = normalizeTeamHandoff(design?.teamHandoff)[handoffTeam.id];
  const fields = [
    ["Trạng thái", HANDOFF_STATUS[handoff.status] || "Bản nháp"],
    ["Người nhận", handoff.owner],
    ["Ngày bàn giao", handoff.handedOffAt],
    ...(handoffTeam.id === "dev" ? [["Ghi chú bàn giao", handoff.notes]] : [
      ["Brief", handoff.brief],
      ["Requirements", handoff.requirements],
      ["Reference", handoff.references],
      ["Format", handoff.format],
      ["Naming convention", handoff.naming]
    ])
  ];
  lines.push(`**${handoffTeam.label} handoff**`, "");
  pushFieldList(lines, fields);
  lines.push("");
}

function pushReview(lines, design) {
  const review = normalizeReview(design?.review);
  if (review.outcome === "pending" && !review.comments.length) return;
  pushBlock(lines, "Review", [
    `- **Outcome:** ${review.outcome}`,
    review.reviewer && `- **Reviewer:** ${review.reviewer}`,
    review.date && `- **Date:** ${review.date}`,
    ...review.comments.filter((item) => !item.resolved).map((item) => withDetail(`- [ ] ${item.text}`, item.author))
  ].filter(Boolean));
}

function pushPlaytest(lines, node, ctx) {
  if (node.type !== "playtest") return;
  const session = normalizePlaytestSession(node.design?.playtestSession, ctx.allNodes);
  if (!hasPlaytestSession(session)) return;
  lines.push("**Playtest session**", "");
  pushFieldList(lines, [
    ["Objective", session.objective],
    ["Hypothesis", session.hypothesis],
    ["Build/version", session.buildVersion],
    ["Player group", session.playerGroup],
    ["Date", session.testDate],
    ["Observations", session.observations],
    ["Metrics", session.metrics],
    ["Player feedback", session.playerFeedback],
    ["Problems found", session.problemsFound],
    ["Related cards", titlesOf(session.cardIds, ctx.nodeById)]
  ]);
  lines.push("");
}

function pushDecisions(lines, design, ctx) {
  const decisions = normalizeDecisionLog(design?.decisionLog, ctx.allNodes);
  if (!decisions.length) return;
  pushBlock(lines, "Decision log", decisions.map((item, index) => withDetail(`${index + 1}. **${item.decision}**`, inlineFields([
    ["Status", item.status === "replaced" ? "Replaced" : "Active"],
    ["Rationale", item.rationale],
    ["Evidence", item.evidence],
    ["Alternatives", item.alternatives],
    ["Owner", item.owner],
    ["Date", item.date],
    ["Related cards", titlesOf(item.cardIds, ctx.nodeById)]
  ]))));
}

function pushCard(lines, node, ctx) {
  const template = gameDesignType(node.type);
  const design = node.design;
  lines.push(`### ${node.title} — ${template.label}`, "");
  if (node.desc) lines.push(node.desc, "");
  pushTemplateFields(lines, node, template);
  pushDetails(lines, design);
  pushNotes(lines, design, ctx.handoffTeam);
  pushDelivery(lines, design);
  pushAnalytics(lines, design);
  pushABTests(lines, design);
  pushLiveOps(lines, design);
  pushPostLaunch(lines, design, ctx);
  pushFollowUps(lines, design, ctx);
  pushHandoff(lines, design, ctx.handoffTeam);
  pushReview(lines, design);
  pushPlaytest(lines, node, ctx);
  pushDecisions(lines, design, ctx);
}

function pushRelations(lines, board, selectedNodeIds, nodeById) {
  const inSelection = (id) => !selectedNodeIds || selectedNodeIds.has(String(id));
  const relations = (board.edges || []).filter((edge) => isGameDesignRelation(edge.relation) && inSelection(edge.from) && inSelection(edge.to));
  if (!relations.length) return;
  lines.push("## Quan hệ", "");
  for (const edge of relations) {
    const from = nodeById.get(String(edge.from));
    const to = nodeById.get(String(edge.to));
    if (from && to) lines.push(`- ${from.title} — ${relationDefinition(edge.relation).label} → ${to.title}`);
  }
  lines.push("");
}

// `options.team`: id team (TEAM_HANDOFF_TEAMS) để xuất bản bàn giao cho team
// đó. `options.nodeIds`: chỉ xuất các thẻ này, và chỉ quan hệ giữa chúng.
export function gameDesignMarkdown(board, options = {}) {
  const lines = [`# ${board.name}`, "", `**Export version:** ${exportVersion(board)}`, ""];
  const selectedNodeIds = Array.isArray(options.nodeIds) ? new Set(options.nodeIds.map((id) => String(id))) : null;
  const allNodes = board.nodes || [];
  const ctx = {
    allNodes: board.nodes,
    nodeById: new Map(allNodes.map((node) => [String(node.id), node])),
    handoffTeam: TEAM_HANDOFF_TEAMS.find((team) => team.id === options.team) || null
  };
  pushBrief(lines, normalizeGameDesignBrief(board.gameDesignBrief));
  pushFlow(lines, normalizeGameDesignFlow(board.gameDesignFlow, board.nodes), ctx.nodeById);
  pushBalance(lines, normalizeGameDesignBalance(board.gameDesignBalance, board.nodes), ctx.nodeById);
  lines.push("## Game Design", "");
  for (const node of allNodes) {
    if (!selectedNodeIds || selectedNodeIds.has(String(node.id))) pushCard(lines, node, ctx);
  }
  pushRelations(lines, board, selectedNodeIds, ctx.nodeById);
  return lines.join("\n");
}
