// Panel Game Flow và Chi tiết thiết kế, dựng riêng từng component (không qua
// IdeaMap) để không phụ thuộc màn đăng nhập hay thao tác canvas.
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import GameDesignFlowPanel from "../../components/game-design/GameDesignFlowPanel.jsx";
import GameDesignPanel from "../../components/game-design/GameDesignPanel.jsx";
import GameDesignBalancePanel from "../../components/game-design/GameDesignBalancePanel.jsx";
import GameDesignBriefPanel from "../../components/game-design/GameDesignBriefPanel.jsx";
import { GAME_DESIGN_BRIEF_LIMITS } from "../../../../shared/game-design-limits.js";
import BoardSnapshotsPanel from "../../components/game-design/BoardSnapshotsPanel.jsx";
import GameDesignInsightsPanel from "../../components/game-design/GameDesignInsightsPanel.jsx";
import GameDesignImpactPanel from "../../components/game-design/GameDesignImpactPanel.jsx";
import PlaytestComparisonPanel from "../../components/game-design/PlaytestComparisonPanel.jsx";
import { createRef, lazy, Suspense } from "react";
import DevHandoffPanel from "../../components/game-design/DevHandoffPanel.jsx";
import GameDesignReportsPanel from "../../components/game-design/GameDesignReportsPanel.jsx";
import DecisionTimelinePanel from "../../components/game-design/DecisionTimelinePanel.jsx";
import { lazyPanel } from "../../lib/lazy-panel.jsx";
import { I18nProvider } from "@lingui/react";
import { MemoryRouter } from "react-router-dom";
import BoardTopBar from "../../components/board/BoardTopBar.jsx";
import { BoardContext } from "../../lib/board-context.js";
import RouteErrorBoundary from "../../components/RouteErrorBoundary.jsx";
import { i18n, activateLocale } from "../../lib/i18n.js";

// Các panel dùng Lingui (task 3.3) nên phải nằm trong I18nProvider như ở app.
const withI18n = (el) => <I18nProvider i18n={i18n}>{el}</I18nProvider>;

export async function run(log) {
  // Game Flow là inspector cấp board, nên thử riêng phần form: thêm một bước
  // Player Loop, nhập dữ liệu, chọn card reference và lưu phải trả đúng shape.
  const flowHost = document.createElement("div");
  document.body.append(flowHost);
  const flowRoot = createRoot(flowHost);
  let savedFlow = null;
  await act(async () => {
    flowRoot.render(withI18n(<GameDesignFlowPanel flow={null} nodes={[{ id: 1, title: "Dash" }]} canEdit onSave={(flow) => { savedFlow = flow; }} onClose={() => {}} />));
  });
  const flowAdd = flowHost.querySelector(".gd-flow-add");
  await act(async () => { flowAdd.click(); });
  const flowTitle = flowHost.querySelector("input");
  const inputSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  await act(async () => {
    inputSetter.call(flowTitle, "Khám phá");
    flowTitle.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  const reference = flowHost.querySelector("select[multiple]");
  reference.options[0].selected = true;
  await act(async () => { reference.dispatchEvent(new window.Event("change", { bubbles: true })); flowHost.querySelector(".gd-save").click(); });
  if (!savedFlow?.playerLoop?.length || savedFlow.playerLoop[0].title !== "Khám phá" || savedFlow.playerLoop[0].cardIds[0] !== "1") {
    throw new Error("Game Flow panel không lưu được bước Player Loop và card reference");
  }
  await act(async () => { flowHost.querySelector(".gd-flow-collapse").click(); });
  if (flowHost.querySelector(".gd-flow-item")) throw new Error("Game Flow không thu được section Player Loop");
  log(`Game flow: lưu ${savedFlow.playerLoop.length} bước · reference=${savedFlow.playerLoop[0].cardIds.join(",")}`);
  await act(async () => { flowRoot.unmount(); });
  flowHost.remove();

  const viewerHost = document.createElement("div");
  document.body.append(viewerHost);
  const viewerRoot = createRoot(viewerHost);
  await act(async () => {
    viewerRoot.render(withI18n(<GameDesignFlowPanel flow={savedFlow} nodes={[{ id: 1, title: "Dash" }]} canEdit={false} onSave={() => { throw new Error("viewer không được lưu Game Flow"); }} onClose={() => {}} />));
  });
  if (!viewerHost.querySelector("input")?.disabled || viewerHost.querySelector(".gd-flow-add, .gd-save, .gd-journey-remove")) {
    throw new Error("viewer Game Flow còn control chỉnh sửa");
  }
  await act(async () => { viewerRoot.unmount(); });
  viewerHost.remove();

  // Trần của nút thêm (review PR #8/#9): đủ 20 bước loop / 30 mốc progression
  // thì nút "+ Thêm …" phải tắt — bấm được mục thứ 21 là người dùng nhập xong
  // rồi mất nó lúc lưu, vì normalizer cắt về đúng trần.
  const capHost = document.createElement("div");
  document.body.append(capHost);
  const capRoot = createRoot(capHost);
  const fullFlow = (loops, steps) => ({
    playerLoop: Array.from({ length: loops }, (_, i) => ({ id: "l" + i, title: "Bước " + (i + 1), action: "", outcome: "", note: "", cardIds: [] })),
    progressionMap: Array.from({ length: steps }, (_, i) => ({ id: "p" + i, title: "Mốc " + (i + 1), objective: "", unlocks: "", description: "", emotion: "", cardIds: [] }))
  });
  const capAdds = () => Array.from(capHost.querySelectorAll(".gd-flow-add"));
  await act(async () => { capRoot.render(withI18n(<GameDesignFlowPanel flow={fullFlow(19, 29)} nodes={[]} canEdit onSave={() => {}} onClose={() => {}} />)); });
  if (capAdds().length !== 2 || capAdds().some((b) => b.disabled)) throw new Error("dưới trần mà nút thêm Game Flow đã bị tắt");
  await act(async () => { capRoot.render(withI18n(<GameDesignFlowPanel flow={fullFlow(20, 30)} nodes={[]} canEdit onSave={() => {}} onClose={() => {}} />)); });
  if (!capAdds().every((b) => b.disabled)) throw new Error("đủ 20 bước / 30 mốc mà nút thêm Game Flow vẫn bấm được");
  log("Game flow: nút thêm tắt đúng ở trần 20 bước / 30 mốc");
  await act(async () => { capRoot.unmount(); });
  capHost.remove();

  // Chi tiết spec nằm trong từng thẻ GD: ba section phải thêm/sửa/xóa, thu gọn
  // được và khi lưu phải trả về shape có cấu trúc. Kiểm riêng panel để không
  // phụ thuộc vào màn đăng nhập hay thao tác canvas.
  const detailsHost = document.createElement("div");
  document.body.append(detailsHost);
  const detailsRoot = createRoot(detailsHost);
  const detailNode = { id: "detail-card", title: "Dash", desc: "", type: "mechanic", design: {} };
  let savedDetails = null;
  await act(async () => {
    detailsRoot.render(withI18n(<GameDesignPanel node={detailNode} nodes={[detailNode]} canEdit onSave={(next) => { savedDetails = next; }} onClose={() => {}} />));
  });
  const detailAdd = Array.from(detailsHost.querySelectorAll(".gd-detail-add")).find((button) => button.textContent.includes("ví dụ"));
  await act(async () => { detailAdd.click(); });
  const detailInput = detailsHost.querySelector(".gd-detail-item input");
  const detailInputSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  await act(async () => {
    detailInputSetter.call(detailInput, "Đòn lướt qua bẫy");
    detailInput.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  const failureAdd = Array.from(detailsHost.querySelectorAll(".gd-detail-add")).find((button) => button.textContent.includes("failure state"));
  await act(async () => { failureAdd.click(); });
  const failureSection = Array.from(detailsHost.querySelectorAll(".gd-detail-section")).find((section) => section.textContent.includes("Failure States"));
  // Bấm "Thêm" tự mở section ra (section mặc định thu gọn), nên không bấm
  // thu/mở ở đây nữa — bấm thì lại thu nó vào và nút Xóa biến mất.
  if (!failureSection.querySelector(".gd-detail-remove")) throw new Error("thêm failure state mà section không tự mở ra");
  await act(async () => { failureSection.querySelector(".gd-detail-remove").click(); });
  if (failureSection.querySelector(".gd-detail-item")) throw new Error("Game Design details không xóa được failure state");
  await act(async () => { detailsHost.querySelector(".gd-save").click(); });
  if (savedDetails?.design?.examples?.[0]?.title !== "Đòn lướt qua bẫy") {
    throw new Error("Game Design panel không lưu được Example");
  }
  // Tìm theo tên chứ không lấy section đầu tiên: phía trên Examples còn các
  // khối "Biến thể card", "Tạo card liên quan" (chỉ hiện khi sửa được).
  const detailSection = Array.from(detailsHost.querySelectorAll(".gd-detail-section")).find((section) => section.textContent.includes("Examples"));
  await act(async () => { detailSection.querySelector(".gd-detail-collapse").click(); });
  if (detailSection.querySelector(".gd-detail-list")) throw new Error("Game Design details không thu được section");
  await act(async () => { detailsRoot.unmount(); });
  detailsHost.remove();

  const detailViewerHost = document.createElement("div");
  document.body.append(detailViewerHost);
  const detailViewerRoot = createRoot(detailViewerHost);
  await act(async () => {
    detailViewerRoot.render(withI18n(<GameDesignPanel node={savedDetails} nodes={[savedDetails]} canEdit={false} onSave={() => { throw new Error("viewer không được lưu details"); }} onClose={() => {}} />));
  });
  await act(async () => { detailViewerHost.querySelector(".gd-detail-collapse").click(); });
  // "Mở Balance" mượn class .gd-detail-add cho giống nút nhưng chỉ là điều
  // hướng sang bảng Balance, viewer vẫn được bấm — không tính là control sửa.
  const viewerEditControls = Array.from(detailViewerHost.querySelectorAll(".gd-detail-add, .gd-detail-remove, .gd-save"))
    .filter((el) => el.textContent.trim() !== "Mở Balance");
  if (!detailViewerHost.querySelector(".gd-detail-item input")?.disabled || viewerEditControls.length) {
    throw new Error("viewer Game Design details còn control chỉnh sửa");
  }
  log("Game Design details: lưu Example, thu section, viewer read-only");
  await act(async () => { detailViewerRoot.unmount(); });
  detailViewerHost.remove();

  // R21-5: Game flow và Balance đang sửa dở thì board đổi (gói board:update
  // của người khác: `flow`/`balance` và `nodes` là object mới) KHÔNG được nạp
  // lại form; Lưu chỉ ghi phần mình đã sửa, giữ phần người khác vừa sửa.
  const setInput = (el, value) => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(el, value);
    el.dispatchEvent(new window.Event("input", { bubbles: true }));
  };
  const step = { id: "s1", title: "Đánh", action: "", outcome: "", note: "", cardIds: [] };
  const mark = (title) => ({ id: "m1", title, objective: "", unlocks: "", description: "", emotion: "", cardIds: [] });
  const flow0 = { playerLoop: [step], progressionMap: [mark("Mốc 1")] };
  const reloadHost = document.createElement("div");
  document.body.append(reloadHost);
  const reloadRoot = createRoot(reloadHost);
  let reloadSaved = null;
  const renderFlow = (flow) => reloadRoot.render(withI18n(<GameDesignFlowPanel flow={flow} nodes={[{ id: 1, title: "Dash" }]} canEdit onSave={(next) => { reloadSaved = next; }} onClose={() => {}} />));
  await act(async () => { renderFlow(flow0); });
  const loopTitle = () => reloadHost.querySelector(".gd-flow-item input");
  await act(async () => { setInput(loopTitle(), "Đánh mạnh"); });
  await act(async () => { renderFlow({ ...flow0, progressionMap: [mark("Mốc của peer")] }); });
  if (loopTitle().value !== "Đánh mạnh") throw new Error(`R21-5: Game flow nạp lại form khi board đổi, mất chữ đang gõ (còn "${loopTitle().value}")`);
  await act(async () => { reloadHost.querySelector(".gd-save").click(); });
  if (reloadSaved?.playerLoop?.[0]?.title !== "Đánh mạnh" || reloadSaved?.progressionMap?.[0]?.title !== "Mốc của peer") {
    throw new Error(`R21-5: Game flow lưu sai: ${JSON.stringify({ loop: reloadSaved?.playerLoop?.[0]?.title, map: reloadSaved?.progressionMap?.[0]?.title })}`);
  }
  await act(async () => { reloadRoot.unmount(); });
  reloadHost.remove();

  const metric = { id: "hp", key: "hp", name: "HP", value: "100", min: "", max: "", unit: "", formula: "", cardIds: [] };
  const curve = { id: "c1", name: "Level", metricKey: "hp", start: "1", end: "10", steps: 10, mode: "linear" };
  const balance0 = { metrics: [metric], curves: [] };
  const balanceHost = document.createElement("div");
  document.body.append(balanceHost);
  const balanceRoot = createRoot(balanceHost);
  let balanceSaved = null;
  const renderBalance = (balance) => balanceRoot.render(withI18n(<GameDesignBalancePanel balance={balance} nodes={[{ id: 1, title: "Dash" }]} canEdit onSave={(next) => { balanceSaved = next; }} onClose={() => {}} />));
  await act(async () => { renderBalance(balance0); });
  const nameInput = () => Array.from(balanceHost.querySelectorAll(".gd-detail-item input")).find((el) => el.value === "HP" || el.value === "HP mới");
  await act(async () => { setInput(nameInput(), "HP mới"); });
  await act(async () => { renderBalance({ ...balance0, curves: [curve] }); });
  if (nameInput()?.value !== "HP mới") throw new Error("R21-5: Balance nạp lại form khi board đổi, mất chữ đang gõ");
  const balanceSave = Array.from(balanceHost.querySelectorAll("button")).find((b) => b.classList.contains("gd-save"));
  await act(async () => { balanceSave.click(); });
  if (balanceSaved?.metrics?.[0]?.name !== "HP mới" || balanceSaved?.curves?.length !== 1) {
    throw new Error(`R21-5: Balance lưu sai: ${JSON.stringify({ name: balanceSaved?.metrics?.[0]?.name, curves: balanceSaved?.curves?.length })}`);
  }
  await act(async () => { balanceRoot.unmount(); });
  balanceHost.remove();
  log("R21-5: Game flow, Balance giữ phần đang sửa khi board đổi; Lưu giữ phần người khác vừa sửa");

  // U-4: Game brief cùng mẫu R21-5 — board đổi (gói board:update của người
  // khác dựng lại `gameDesignBrief` mới) không được xoá chữ đang gõ; Lưu chỉ
  // ghi khoá mình sửa, giữ khoá người khác vừa sửa.
  const briefHost = document.createElement("div");
  document.body.append(briefHost);
  const briefRoot = createRoot(briefHost);
  let briefSaved = null;
  const brief0 = { genre: "Action", targetAudience: "", playerFantasy: "", playerJourney: [] };
  const renderBrief = (brief) => briefRoot.render(withI18n(<GameDesignBriefPanel brief={brief} canEdit onSave={(next) => { briefSaved = next; }} onClose={() => {}} />));
  await act(async () => { renderBrief(brief0); });
  const genreInput = () => briefHost.querySelector("input");
  await act(async () => { setInput(genreInput(), "Roguelite"); });
  await act(async () => { renderBrief({ ...brief0, targetAudience: "Peer audience" }); });
  if (genreInput().value !== "Roguelite") throw new Error(`U-4: Game brief nạp lại form khi board đổi, mất chữ đang gõ (còn "${genreInput().value}")`);
  await act(async () => { briefHost.querySelector(".gd-save").click(); });
  if (briefSaved?.genre !== "Roguelite" || briefSaved?.targetAudience !== "Peer audience") {
    throw new Error(`U-4: Game brief lưu sai: ${JSON.stringify({ genre: briefSaved?.genre, audience: briefSaved?.targetAudience })}`);
  }
  // U-1: ô nhập có trần độ dài của server; đủ số giai đoạn thì nút thêm tắt.
  const fullJourney = Array.from({ length: GAME_DESIGN_BRIEF_LIMITS.stages }, (_, i) => ({ id: `s${i}`, title: `G${i}`, experience: "", emotion: "" }));
  await act(async () => { renderBrief({ ...brief0, playerJourney: fullJourney, genre: "Full" }); });
  const lengths = Array.from(briefHost.querySelectorAll("input, textarea")).map((el) => el.maxLength);
  if (lengths.slice(0, 3).some((n) => n !== GAME_DESIGN_BRIEF_LIMITS.text) || lengths.slice(3).some((n) => n !== GAME_DESIGN_BRIEF_LIMITS.stageText)) {
    throw new Error(`U-1: ô của Game brief thiếu maxLength theo trần server: ${JSON.stringify([...new Set(lengths)])}`);
  }
  if (!briefHost.querySelector(".gd-add-journey")?.disabled) throw new Error("U-1: đủ giai đoạn mà nút + Thêm giai đoạn vẫn bấm được");
  await act(async () => { briefRoot.unmount(); });
  briefHost.remove();
  log("U-1, U-4: Game brief có trần độ dài/số giai đoạn; giữ phần đang sửa khi board đổi");

  // U-6: panel Chi tiết thiết kế đang sửa dở thì mọi đường rời thẻ phải lưu
  // trước: đổi sang thẻ khác (bấm thẻ trên canvas, mở từ Insights…), Nhân bản
  // thẻ (bản sao phải mang phần vừa sửa), + Tạo & nối, Mở Balance, Impact, ×.
  const gdA = { id: 21, title: "Thẻ A", desc: "", type: "mechanic", design: {} };
  const gdB = { id: 22, title: "Thẻ B", desc: "", type: "mechanic", design: {} };
  const u6Host = document.createElement("div");
  document.body.append(u6Host);
  const u6Root = createRoot(u6Host);
  const u6Log = [];
  const renderU6 = (node) => u6Root.render(withI18n(<GameDesignPanel node={node} nodes={[gdA, gdB]} canEdit
    onSave={(next) => u6Log.push(["save", next.id, next.title])} onClose={() => u6Log.push(["close"])}
    onDuplicate={() => u6Log.push(["duplicate"])} onCreateRelated={() => u6Log.push(["related"])}
    onOpenBalance={() => u6Log.push(["balance"])} onOpenImpact={() => u6Log.push(["impact"])} />));
  const u6Title = () => u6Host.querySelector("label input");
  const u6Button = (text) => Array.from(u6Host.querySelectorAll("button")).find((b) => b.textContent.trim() === text);
  const u6Cases = [
    ["đổi sang thẻ khác", async () => { renderU6(gdB); }],
    ["Nhân bản thẻ", async () => { u6Button("Nhân bản thẻ").click(); }],
    ["+ Tạo & nối", async () => { u6Button("+ Tạo & nối").click(); }],
    ["Impact", async () => { u6Button("Impact").click(); }],
    ["×", async () => { u6Button("×").click(); }]
  ];
  for (const [label, act0] of u6Cases) {
    await act(async () => { renderU6(gdA); });
    u6Log.length = 0;
    await act(async () => { setInput(u6Title(), `A sửa (${label})`); });
    await act(act0);
    const first = u6Log[0];
    if (!first || first[0] !== "save" || first[1] !== gdA.id || first[2] !== `A sửa (${label})`) {
      throw new Error(`U-6: ${label} bỏ phần đang sửa của thẻ (log: ${JSON.stringify(u6Log)})`);
    }
    // Về lại thẻ A sạch cho ca sau.
    await act(async () => { renderU6(gdB); });
    await act(async () => { renderU6(gdA); });
  }
  await act(async () => { u6Root.unmount(); });
  u6Host.remove();
  log("U-6: Chi tiết thiết kế lưu phần đang sửa trước khi đổi thẻ, nhân bản, tạo & nối, Impact, ×");

  // U-7: mục có nội dung nhưng thiếu ô chính (ở đây: A/B test thiếu Giả
  // thuyết) bị bộ chuẩn hoá bỏ khi lưu — server cũng bắt buộc ô đó. Không được
  // bỏ trong im lặng: mục phải báo trước, ngay trên màn hình.
  const u7Host = document.createElement("div");
  document.body.append(u7Host);
  const u7Root = createRoot(u7Host);
  const u7Node = { id: 31, title: "AB", desc: "", type: "mechanic", design: {} };
  await act(async () => { u7Root.render(withI18n(<GameDesignPanel node={u7Node} nodes={[u7Node]} canEdit onSave={() => {}} onClose={() => {}} />)); });
  const abAdd = Array.from(u7Host.querySelectorAll(".gd-detail-add")).find((b) => b.textContent.includes("hypothesis"));
  await act(async () => { abAdd.click(); });
  if (!u7Host.querySelector(".gd-ab-tests-section .gd-detail-item")) await act(async () => { u7Host.querySelector(".gd-ab-tests-section .gd-detail-collapse").click(); });
  const abItem = u7Host.querySelector(".gd-ab-tests-section .gd-detail-item");
  if (abItem.querySelector(".gd-detail-warning")) throw new Error("U-7: mục A/B test trống đã báo thiếu ô — mục trống chưa có gì để mất");
  const controlInput = abItem.querySelectorAll("input")[0];
  await act(async () => { setInput(controlInput, "Nút xanh"); });
  const warning = abItem.querySelector(".gd-detail-warning");
  if (!warning || !warning.textContent.includes("Giả thuyết")) throw new Error("U-7: A/B test thiếu Giả thuyết sẽ bị bỏ khi lưu mà không báo gì");
  const hypothesis = abItem.querySelector("textarea");
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(hypothesis, "Nút xanh tăng CTR");
  await act(async () => { hypothesis.dispatchEvent(new window.Event("input", { bubbles: true })); });
  if (abItem.querySelector(".gd-detail-warning")) throw new Error("U-7: đã điền Giả thuyết mà vẫn còn cảnh báo");
  await act(async () => { u7Root.unmount(); });
  u7Host.remove();
  log("U-7: mục thiếu ô chính báo trước rằng sẽ bị bỏ khi lưu");

  // U-11: bốn panel (Snapshots, Insights, Impact, Playtest) gắn `outsideRef`
  // (ref của chính <aside className="edit-dock">) làm ref của CHÍNH chúng. Panel
  // gỡ ra thì React đặt ref đó về null, và aside của dock không gắn lại (ref
  // của nó không đổi) — từ đó dock không còn "bấm ra ngoài thì lưu và đóng".
  // Bốn panel này cũng phải đóng được bằng Esc như mọi panel khác của dock.
  const u11Board = { kind: "game-design", nodes: [{ id: 1, title: "A", type: "mechanic", design: {} }], edges: [] };
  const u11Panels = [
    ["Snapshots", (props) => <BoardSnapshotsPanel snapshots={[]} loading={false} canEdit onCreate={() => {}} onRestore={() => {}} {...props} />],
    ["Insights", (props) => <GameDesignInsightsPanel nodes={u11Board.nodes} onOpenCard={() => {}} {...props} />],
    ["Impact", (props) => <GameDesignImpactPanel board={u11Board} initialCardId={1} onOpenCard={() => {}} {...props} />],
    ["Playtest", (props) => <PlaytestComparisonPanel nodes={u11Board.nodes} onOpenCard={() => {}} {...props} />]
  ];
  for (const [name, Panel] of u11Panels) {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const dockRef = createRef();
    let closed = 0;
    const renderDock = (open) => root.render(withI18n(<aside className="edit-dock" ref={dockRef}>{open && <Panel outsideRef={dockRef} onClose={() => { closed += 1; }} />}</aside>));
    await act(async () => { renderDock(true); });
    await act(async () => { window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    if (closed === 0) throw new Error(`U-11: panel ${name} không đóng bằng Esc`);
    await act(async () => { renderDock(false); });
    if (!dockRef.current || !dockRef.current.classList.contains("edit-dock")) throw new Error(`U-11: đóng panel ${name} làm mất ref của dock (ref = ${dockRef.current})`);
    await act(async () => { root.unmount(); });
    host.remove();
  }
  log("U-11: Snapshots, Insights, Impact, Playtest đóng bằng Esc và không làm mất ref của dock");

  // Mọi panel của dock phải DỰNG được (render không ném lỗi). Lỗi render ở một
  // panel là trắng cả trang, và vì panel đang mở được lưu vào workspace, nó mở
  // lại — trắng trang — ở MỌI lần vào board sau đó (Reports, sau PR D: hook đọc
  // `markdown` trước khi khai báo).
  const sweepBoard = { kind: "game-design", name: "B", nodes: [{ id: 1, title: "A", type: "mechanic", design: {} }, { id: 2, title: "B", type: "quest-level", design: {} }], edges: [{ id: 1, from: 1, to: 2, relation: "depends-on" }], gameDesignBrief: null, gameDesignFlow: null, gameDesignBalance: null };
  const sweep = [
    ["Reports", () => <GameDesignReportsPanel board={sweepBoard} boardName="B" onClose={() => {}} />],
    ["Dev handoff", () => <DevHandoffPanel board={sweepBoard} boardName="B" selectedIds={new Set()} onClose={() => {}} />],
    ["Decision timeline", () => <DecisionTimelinePanel nodes={sweepBoard.nodes} onOpenCard={() => {}} onClose={() => {}} />],
    ["Insights", () => <GameDesignInsightsPanel nodes={sweepBoard.nodes} onOpenCard={() => {}} onClose={() => {}} />],
    ["Impact", () => <GameDesignImpactPanel board={sweepBoard} initialCardId={1} onOpenCard={() => {}} onClose={() => {}} />],
    ["Playtest", () => <PlaytestComparisonPanel nodes={sweepBoard.nodes} onOpenCard={() => {}} onClose={() => {}} />],
    ["Snapshots", () => <BoardSnapshotsPanel snapshots={[]} loading={false} canEdit onCreate={() => {}} onRestore={() => {}} onClose={() => {}} />],
    ["Brief", () => <GameDesignBriefPanel brief={null} canEdit onSave={() => {}} onClose={() => {}} />],
    ["Flow", () => <GameDesignFlowPanel flow={null} nodes={sweepBoard.nodes} canEdit onSave={() => {}} onClose={() => {}} />],
    ["Balance", () => <GameDesignBalancePanel balance={null} nodes={sweepBoard.nodes} canEdit onSave={() => {}} onClose={() => {}} />],
    ["Chi tiết thiết kế", () => <GameDesignPanel node={sweepBoard.nodes[0]} nodes={sweepBoard.nodes} canEdit onSave={() => {}} onClose={() => {}} />]
  ];
  for (const [name, Panel] of sweep) {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    try {
      await act(async () => { root.render(withI18n(<Panel />)); });
    } catch (e) {
      throw new Error(`panel ${name} không dựng được: ${e.message}`);
    }
    if (!host.textContent.trim()) throw new Error(`panel ${name} dựng ra rỗng`);
    // CQ-24: không truyền outsideRef thì panel phải tự dùng ref của chính nó.
    // Trước đây Reports và Dev handoff đọc `undefined.current` ở MỌI lần bấm
    // chuột trên trang (lỗi trong listener, không làm hỏng render).
    const listenerErrors = [];
    const onError = (event) => { listenerErrors.push(event.error?.message || event.message); event.preventDefault(); };
    window.addEventListener("error", onError);
    await act(async () => { document.body.dispatchEvent(new window.Event("pointerdown", { bubbles: true })); });
    window.removeEventListener("error", onError);
    if (listenerErrors.length) throw new Error(`CQ-24: bấm ra ngoài panel ${name} ném lỗi: ${listenerErrors[0]}`);
    await act(async () => { root.unmount(); });
    host.remove();
  }
  log(`dựng được cả ${sweep.length} panel của dock, bấm ra ngoài không ném lỗi`);

  // Error boundary của dock: một panel ném lỗi khi render chỉ được hỏng CHÍNH
  // nó — board và các phần khác vẫn hiện, panel lỗi hiện thông báo + nút đóng
  // (đóng = xoá inspector khỏi workspace, nên lần sau vào board không mở lại).
  // Trước đây một lỗi như vậy làm trắng cả trang (Reports, #37).
  const Broken = lazyPanel(() => Promise.resolve({ default: function BrokenPanel() { throw new Error("panel hỏng thử"); } }));
  const boundaryHost = document.createElement("div");
  document.body.append(boundaryHost);
  const boundaryRoot = createRoot(boundaryHost);
  let closedBroken = 0;
  const realConsoleError = console.error;
  console.error = () => {};
  try {
    await act(async () => {
      boundaryRoot.render(withI18n(<aside className="edit-dock"><div className="sibling-ok">phần khác của board</div><Broken onClose={() => { closedBroken += 1; }} /></aside>));
      await new Promise((r) => setTimeout(r, 30));
    });
  } catch (e) {
    console.error = realConsoleError;
    throw new Error(`panel lỗi làm hỏng cả cây giao diện (không có error boundary): ${e.message}`);
  }
  console.error = realConsoleError;
  if (!boundaryHost.querySelector(".sibling-ok")) throw new Error("panel lỗi làm mất phần khác của board");
  const fallback = boundaryHost.querySelector(".gd-panel-error");
  if (!fallback) throw new Error("panel lỗi không hiện thông báo lỗi");
  await act(async () => { fallback.querySelector("button").click(); });
  if (closedBroken !== 1) throw new Error("nút đóng của panel lỗi không gọi onClose");
  await act(async () => { boundaryRoot.unmount(); });
  boundaryHost.remove();
  log("error boundary: panel lỗi chỉ hỏng chính nó, hiện thông báo + nút đóng");

  // CQ-28: chunk của một trang lazy tải lỗi (deploy mới khi tab đang mở, mất
  // mạng) thì hiện thông báo + nút tải lại, không trắng cả app.
  const routeHost = document.createElement("div");
  document.body.append(routeHost);
  const routeRoot = createRoot(routeHost);
  const BrokenPage = lazy(() => Promise.reject(new Error("Failed to fetch dynamically imported module")));
  console.error = () => {};
  try {
    await act(async () => {
      routeRoot.render(withI18n(<MemoryRouter><RouteErrorBoundary><Suspense fallback={null}><BrokenPage /></Suspense></RouteErrorBoundary></MemoryRouter>));
      await new Promise((r) => setTimeout(r, 30));
    });
  } catch (e) {
    console.error = realConsoleError;
    throw new Error(`CQ-28: chunk trang tải lỗi làm hỏng cả cây giao diện: ${e.message}`);
  }
  console.error = realConsoleError;
  const routeAlert = routeHost.querySelector('[role="alert"]');
  if (!routeAlert || !routeAlert.querySelector("button")) throw new Error("CQ-28: chunk trang tải lỗi mà không hiện thông báo + nút tải lại");
  log(`CQ-28: chunk trang tải lỗi → "${routeAlert.querySelector("p").textContent.slice(0, 40)}…" + nút "${routeAlert.querySelector("button").textContent}"`);
  await act(async () => { routeRoot.unmount(); });
  routeHost.remove();

  // P3: jsdom không có navigator.clipboard — đúng như trang chạy không HTTPS.
  // Bấm "Sao chép Markdown" lúc đó không được báo "Đã sao chép".
  const handoffHost = document.createElement("div");
  document.body.append(handoffHost);
  const handoffRoot = createRoot(handoffHost);
  const hoBoard = { kind: "game-design", nodes: [{ id: 1, title: "A", type: "mechanic", design: {} }], edges: [], gameDesignBrief: null };
  await act(async () => { handoffRoot.render(withI18n(<DevHandoffPanel board={hoBoard} boardName="B" selectedIds={new Set()} onClose={() => {}} />)); });
  const copyBtn = () => Array.from(handoffHost.querySelectorAll("button")).find((b) => /sao chép|Sao chép/.test(b.textContent));
  await act(async () => { copyBtn().click(); await new Promise((r) => setTimeout(r, 20)); });
  log(`không có clipboard API, bấm Sao chép Markdown: nút ghi "${copyBtn().textContent}"`);
  if (copyBtn().textContent.includes("Đã sao chép")) throw new Error("không có clipboard API mà vẫn báo Đã sao chép");
  await act(async () => { handoffRoot.unmount(); });
  handoffHost.remove();

  // Task 3.3: chuỗi của panel Game Design đi qua Lingui. Bật `en` thì chữ trên
  // panel (kể cả nhãn lấy từ lib/game-design: tên loại thẻ, nhãn field, lỗi
  // công thức Balance) phải ra tiếng Anh, rồi trả về `vi` thì đúng chữ cũ.
  const localeHost = document.createElement("div");
  document.body.append(localeHost);
  const localeRoot = createRoot(localeHost);
  const localeNode = { id: 7, title: "", desc: "", type: "mechanic", design: {} };
  const brokenBalance = { metrics: [{ id: "x", key: "x", name: "X", value: "", min: "", max: "", unit: "", formula: "(1", cardIds: [] }], curves: [] };
  const renderLocale = () => localeRoot.render(withI18n(<>
    <GameDesignPanel node={localeNode} nodes={[localeNode]} canEdit onSave={() => {}} onClose={() => {}} />
    <GameDesignBalancePanel balance={brokenBalance} nodes={[]} canEdit onSave={() => {}} onClose={() => {}} />
    <BoardSnapshotsPanel snapshots={[]} loading={false} canEdit onCreate={() => {}} onRestore={() => {}} onClose={() => {}} />
  </>));
  const startLocale = i18n.locale;
  const expectText = (label, pairs) => {
    const text = localeHost.textContent;
    const missing = pairs.filter((s) => !text.includes(s));
    if (missing.length) throw new Error(`i18n ${label}: thiếu ${JSON.stringify(missing)}`);
  };
  try {
    await act(async () => { activateLocale("en"); renderLocale(); });
    expectText("en", ["Design details", "Mechanic / System", "Player goal", "Save details", "Examples", "+ Add example", "Mismatched parentheses.", "Save Balance sheet", "Create snapshot"]);
    if (/Chi tiết thiết kế|Lưu chi tiết|Ngoặc không khớp|Tạo snapshot/.test(localeHost.textContent)) throw new Error("i18n en: panel Game Design còn chữ tiếng Việt");
    if (localeHost.querySelector(".gd-add-criterion")?.textContent.trim() !== "+ Add criterion") throw new Error("i18n en: nút thêm tiêu chí chưa dịch");
    await act(async () => { activateLocale("vi"); });
    expectText("vi", ["Chi tiết thiết kế", "Mechanic / System", "Mục tiêu người chơi", "Lưu chi tiết", "Examples", "+ Thêm ví dụ", "Ngoặc không khớp.", "Lưu Balance sheet", "Tạo snapshot"]);
  } finally {
    await act(async () => { activateLocale(startLocale); });
  }
  log("i18n: panel Game Design hiện tiếng Anh khi bật en, về đúng chữ tiếng Việt khi bật lại vi");
  await act(async () => { localeRoot.unmount(); });
  localeHost.remove();

  // CQ-9: chín nút panel game-design dựng từ một danh sách. Mỗi nút có title,
  // và nút nào cũng bỏ chọn dây trước khi mở panel. Trước đây nút Playtests
  // thiếu cả hai, nên inspector của dây vẫn nằm cạnh panel vừa mở.
  const tbCalls = [];
  const tbSpy = (name) => (value) => tbCalls.push([name, value]);
  const tbHost = document.createElement("div");
  document.body.append(tbHost);
  const tbRoot = createRoot(tbHost);
  const tbContext = {
    store: { board: { kind: "game-design", nodes: [], edges: [], groups: [] }, boardName: "B", role: "owner", lastUpdatedAtRef: { current: null } },
    selection: { setSelectedEdgeIds: tbSpy("edges") },
    camera: { setView: () => {}, view: { panX: 0, panY: 0, scale: 1 } }
  };
  const tbSetters = Object.fromEntries(["setBriefOpen", "setFlowOpen", "setBalanceOpen", "setHandoffOpen", "setDecisionTimelineOpen", "setInsightsOpen", "setImpactCardId", "setPlaytestsOpen", "setReportsOpen"].map((name) => [name, tbSpy(name)]));
  await act(async () => {
    tbRoot.render(withI18n(<MemoryRouter><BoardContext.Provider value={tbContext}>
      <BoardTopBar activeFilterCount={0} matches={[]} search="" toolsOpen workspace={{ update: () => {} }} {...tbSetters} />
    </BoardContext.Provider></MemoryRouter>));
  });
  const tbButtons = [...tbHost.querySelectorAll("#game-design-toolbar .gd-brief-trigger")];
  const tbUntitled = tbButtons.filter((b) => !b.title).map((b) => b.textContent);
  if (tbButtons.length !== 9) throw new Error(`CQ-9: cần 9 nút panel game-design, có ${tbButtons.length}`);
  if (tbUntitled.length) throw new Error(`CQ-9: nút panel thiếu title: ${tbUntitled.join(", ")}`);
  for (const button of tbButtons) {
    tbCalls.length = 0;
    await act(async () => { button.click(); });
    const [first, second] = tbCalls;
    if (first?.[0] !== "edges" || first[1].size !== 0) throw new Error(`CQ-9: nút ${button.textContent} không bỏ chọn dây trước khi mở panel`);
    if (!second || tbCalls.length !== 2) throw new Error(`CQ-9: nút ${button.textContent} không mở đúng một panel (${JSON.stringify(tbCalls.map((c) => c[0]))})`);
  }
  const tbPlaytests = tbButtons.find((b) => b.textContent === "Playtests");
  tbCalls.length = 0;
  await act(async () => { tbPlaytests.click(); });
  if (tbCalls[1]?.[0] !== "setPlaytestsOpen" || tbCalls[1][1] !== true) throw new Error("CQ-9: nút Playtests không mở panel Playtests");
  log(`CQ-9: ${tbButtons.length} nút panel game-design đều có title, bỏ chọn dây rồi mở đúng một panel (kể cả Playtests)`);
  await act(async () => { tbRoot.unmount(); });
  tbHost.remove();

  return true;
}
