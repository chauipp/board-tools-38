// Smoke test cho bản đồ ý tưởng: dựng IdeaMap THẬT trong jsdom với API và
// socket giả, rồi kéo một thẻ bằng sự kiện chuột thật.
//
// Vì sao cần: các test trong src/lib chỉ phủ được hàm thuần. Thứ từng làm bản
// đồ giật lại nằm ở chỗ ghép nối — cụ thể là việc ÁP một board:update lại kích
// hoạt việc PHÁT hình học, tạo vòng vọng giữa hai máy và làm thẻ nhảy qua nhảy
// lại giữa vị trí cũ và mới. Không hàm thuần nào bắt được lỗi đó; phải dựng cả
// component lên mới thấy. Kiểm tra cuối cùng trong entry.jsx chốt đúng bất biến
// ấy: nhận board:update thì số gói live:geom phát ra phải bằng 0.
//
// Chạy: npm run test:smoke                       (mọi kịch bản, lần lượt)
//       SMOKE_ONLY=<tên> node smoke-run.mjs       (một kịch bản, có in tên)
//       SMOKE_SCENARIO=<tên> node smoke-run.mjs   (một kịch bản, ngay trong process này)
//
// Không có SMOKE_SCENARIO thì file này là bộ điều phối: chạy lại CHÍNH NÓ cho
// từng kịch bản trong một process con riêng. Mỗi kịch bản vì thế có một JSDOM,
// một bản fixture, một socket giả và một bộ đếm PUT mới tinh — không kịch bản
// nào thừa hưởng rác (listener trên window, React root, timer) của cái trước.
import { JSDOM } from "jsdom";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Thứ tự chạy. Tên phải khớp khoá trong `scenarios` của src/__smoke__/entry.jsx;
// riêng "source-checks" chạy ngay trong file này (đọc file CSS/JSX nguồn).
const SCENARIOS = ["source-checks", "board", "concurrent-nudge", "game-design-panels", "pointer-input", "tree-panel", "workspace", "card-images", "dialogs", "viewer", "layers", "onboarding"];
const SCENARIO = process.env.SMOKE_SCENARIO;

if (!SCENARIO) {
  const only = process.env.SMOKE_ONLY;
  if (only && !SCENARIOS.includes(only)) {
    console.log(`❌ SMOKE FAIL: không có kịch bản "${only}". Có: ${SCENARIOS.join(", ")}`);
    process.exit(1);
  }
  const failed = [];
  for (const name of only ? [only] : SCENARIOS) {
    console.log(`\n▶ ${name}`);
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
      stdio: "inherit",
      env: { ...process.env, SMOKE_SCENARIO: name }
    });
    if (r.status !== 0) failed.push(name);
  }
  if (failed.length) {
    console.log(`\n❌ SMOKE FAIL: ${failed.length} kịch bản hỏng: ${failed.join(", ")}`);
    process.exit(1);
  }
  console.log("\n✅ SMOKE PASS (tất cả kịch bản)");
  process.exit(0);
}
if (!SCENARIOS.includes(SCENARIO)) {
  console.log(`❌ SMOKE FAIL: không có kịch bản "${SCENARIO}". Có: ${SCENARIOS.join(", ")}`);
  process.exit(1);
}

const board = {
  id: "b1", name: "Bảng thử", role: "owner", updatedAt: new Date().toISOString(),
  nodes: [
    { id: 1, title: "Thẻ A", desc: "mô tả", x: 0, y: 0, tagId: 1, statusId: 1 },
    { id: 2, title: "Thẻ B", desc: "", x: 300, y: 0, tagId: null, statusId: null },
    { id: 3, title: "Thẻ C", desc: "**đậm**", x: 0, y: 300, tagId: null, statusId: 2 }
  ],
  edges: [{ id: 1, from: 1, to: 2 }, { id: 2, from: 2, to: 3 }],
  groups: [{ id: 1, title: "Khung", x: -40, y: -40, w: 400, h: 400 }],
  statuses: [{ id: 1, name: "Mới", color: "st-idea" }, { id: 2, name: "Xong", color: "st-chosen" }],
  tags: [{ id: 1, name: "Nhãn", color: "dot-1" }],
  palette: [{ id: 1, hex: "#ff0000" }],
  drawings: [],
  nextNodeId: 4, nextEdgeId: 3, nextGroupId: 2, nextStatusId: 3, nextTagId: 2, nextPaletteId: 2, nextDrawingId: 1,
  view: { panX: 0, panY: 0, scale: 1 }
};

if (["tree-panel", "workspace"].includes(SCENARIO)) board.kind = "game-design";
if (SCENARIO === "workspace") {
  board.nodes[0].type = "mechanic";
  board.nodes[0].design = { goal: "Mở sơ hở để phản công", summary: "Cú đỡ tạo nhịp phản công" };
  board.edges[0].relation = "depends-on";
  board.gameDesignBrief = { genre: "Action", targetAudience: "Người chơi mới", playerFantasy: "Đỡ đòn phản công", playerJourney: [{ id: "journey-1", title: "Đối đầu", experience: "Đọc đòn", emotion: "Tập trung" }] };
  board.gameDesignFlow = { playerLoop: [{ id: "loop-1", title: "Phản công", action: "Đỡ đòn", outcome: "Mở sơ hở", note: "Thời gian ngắn", cardIds: ["1"] }], progressionMap: [] };
  board.gameDesignBalance = { metrics: [{ id: "metric-1", key: "cooldown", name: "Thời gian hồi", value: "2.5", min: "1", max: "4", unit: "giây", cardIds: ["1"] }], curves: [] };
}
// Kịch bản `layers` (hai lớp Làm / Chơi): thẻ A thuộc cả hai lớp, phần còn lại
// là dữ liệu kiểu cũ (không field lớp = lớp Làm).
if (SCENARIO === "layers") {
  board.nodes[0].layers = ["work", "play"];
  board.drawings = [
    { id: 1, kind: "line", color: "pen-red", w: 2, pts: [2400, 2300, 2500, 2400] },
    { id: 2, kind: "text", color: "pen-mono", size: 16, pts: [2400, 2500], text: "Play note", layers: ["play"] }
  ];
  board.nextDrawingId = 3;
}
// Kịch bản `viewer`: cùng board, người mở chỉ có quyền xem.
if (SCENARIO === "viewer") board.role = "viewer";
// Kịch bản `onboarding`: board TRỐNG, như lúc người mới vừa tạo xong.
if (SCENARIO === "onboarding") Object.assign(board, { nodes: [], edges: [], groups: [], nextNodeId: 1, nextEdgeId: 1, nextGroupId: 1 });

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: "http://localhost/",
  pretendToBeVisual: true
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.localStorage = window.localStorage;
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });
globalThis.location = window.location;
globalThis.history = window.history;
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.MouseEvent = window.MouseEvent;
// Code của bảng hỏi `el instanceof Element` (lib/useViewportInput.js) như ở trình duyệt.
globalThis.Element = window.Element;
globalThis.Event = window.Event;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom không có ResizeObserver và cũng không có layout thật. Bản thay thế này
// gán một kích thước cố định rồi gọi callback ngay — đủ để kiểm luồng dữ liệu,
// không kiểm được số đo thật (số đo thật thuộc về trình duyệt).
//
// __resize() cho bài kiểm chạy lại observer với số đo khác, tức dựng lại đúng
// tình huống thẻ co/giãn sau khi đã render (lưu thẻ mới xong, ảnh tải xong…).
const observers = new Set();
window.ResizeObserver = globalThis.ResizeObserver = class {
  constructor(cb) { this.cb = cb; this.els = new Set(); observers.add(this); }
  observe(el) {
    this.els.add(el);
    setSize(el, 210, 110);
    this.cb([{ target: el }]);
  }
  unobserve(el) { this.els.delete(el); }
  disconnect() { this.els.clear(); observers.delete(this); }
};
function setSize(el, w, h) {
  Object.defineProperty(el, "offsetWidth", { value: w, configurable: true });
  Object.defineProperty(el, "offsetHeight", { value: h, configurable: true });
}
globalThis.__resize = (el, w, h) => {
  setSize(el, w, h);
  for (const o of observers) if (o.els.has(el)) o.cb([{ target: el }]);
};

// jsdom KHÔNG có document.elementFromPoint (không layout thì không hit-test
// được) — nên tới giờ mọi cú kéo đi qua nó, kể cả kéo badge/màu thả vào thẻ,
// chưa từng chạy được trong smoke test. Bản thay thế trả về phần tử mà bài kiểm
// tự đặt sẵn qua __hitAt().
//
// Nó KHÔNG kiểm được phép hit-test (việc đó thuộc trình duyệt), nhưng kiểm được
// đúng thứ đáng lo ở đây: thả vào một thẻ rồi thì NHỮNG THẺ NÀO nhận. Trả null
// khi chưa đặt gì, giống hệt lúc thả ra vùng trống.
// jsdom 28 có PointerEvent nhưng KHÔNG có setPointerCapture/releasePointerCapture/
// hasPointerCapture. Bản thay thế chỉ GHI LẠI con trỏ nào đang bị phần tử nào
// bắt (không giả lập việc đổi đích sự kiện — listener kéo của app nằm trên
// window nên không cần), để bài kiểm bút/ngón tay soi được qua __pointerCaptures.
const pointerCaptures = new Map(); // pointerId -> Element
window.Element.prototype.setPointerCapture ??= function (id) { pointerCaptures.set(id, this); };
window.Element.prototype.releasePointerCapture ??= function (id) { if (pointerCaptures.get(id) === this) pointerCaptures.delete(id); };
window.Element.prototype.hasPointerCapture ??= function (id) { return pointerCaptures.get(id) === this; };
globalThis.__pointerCaptures = pointerCaptures;

let hitTarget = null;
window.document.elementFromPoint = () => hitTarget;
globalThis.__hitAt = (el) => { hitTarget = el; };

globalThis.__board = board;
let persistedBoard = structuredClone(board);
globalThis.__persistedBoard = () => structuredClone(persistedBoard);
globalThis.__puts = [];
globalThis.__uploads = [];
globalThis.__gets = [];
globalThis.__workspaceWrites = [];
let workspaceState = SCENARIO === "workspace" ? { miniOpen: false, outlineOpen: true, inspector: { type: "tree", kind: "node", id: 1 }, camera: { x: 300, y: 200, scale: 1.2 } } : {};
globalThis.__setWorkspaceState = (next) => { workspaceState = structuredClone(next); };

// Bản mà "server" đang giữ — chính là thân của lần PUT được nhận gần nhất. Cần
// nó để dựng được một cú 409 THẬT: bản server trả về lúc va chạm phải là bản
// nền của client CỘNG thay đổi của người kia, chứ không phải bản client vừa gửi
// (bản đó đã chứa sẵn thay đổi của client, dùng nó thì bài kiểm tự đúng).
let lastAccepted = structuredClone(board);
let pendingConflict = null;
// __conflictOnce(mutate): cú PUT KẾ TIẾP bị từ chối 409, kèm bản server đã được
// `mutate` sửa — đúng cảnh "có người lưu chen vào giữa".
globalThis.__conflictOnce = (mutate) => { pendingConflict = mutate; };

globalThis.fetch = async (url, opts = {}) => {
  const method = opts.method || "GET";
  if (url.includes("/workspace/")) {
    if (method === "PATCH") { const { changes } = JSON.parse(opts.body); globalThis.__workspaceWrites.push(changes); workspaceState = { ...workspaceState, ...changes }; }
    return json({ version: 1, state: workspaceState });
  }
  if (url.includes("/api/auth/me")) return json({ user: { name: "Tôi", email: "toi@example.com" } });
  if (url.includes("/api/boards/b1/files") && method === "POST") {
    globalThis.__uploads.push(url);
    const file = opts.body.get("file");
    return json({ fileId: "99999999-8888-7777-6666-555555555555.png", name: file.name || "image.png", size: file.size });
  }
  // Đếm GET board: gói board:update dạng phần chênh lệch mốc làm client tải lại
  // cả board (lib/remote-mirror.js) — kịch bản đếm được số lần đó.
  if (url.includes("/api/boards/b1") && method === "GET") { globalThis.__gets.push(url); return json(SCENARIO === "workspace" ? structuredClone(persistedBoard) : board); }
  if (url.includes("/api/boards/b1") && method === "PUT") {
    const body = JSON.parse(opts.body);
    globalThis.__puts.push(body);
    if (pendingConflict) {
      const mutate = pendingConflict;
      pendingConflict = null;
      const server = mutate(structuredClone(lastAccepted));
      // Cùng hình dạng với server thật (boardPayload trong server/boards.js):
      // không có id/name/role/view.
      delete server.id; delete server.name; delete server.role; delete server.view;
      delete server.clientId; delete server.baseUpdatedAt;
      server.updatedAt = new Date().toISOString();
      lastAccepted = structuredClone(server);
      if (SCENARIO === "workspace") persistedBoard = { ...persistedBoard, ...structuredClone(server) };
      return { ok: false, status: 409, json: async () => ({ error: "conflict", board: server }) };
    }
    lastAccepted = structuredClone(body);
    if (SCENARIO === "workspace") persistedBoard = { ...persistedBoard, ...structuredClone(body) };
    return json({ ok: true, updatedAt: new Date().toISOString() });
  }
  return json({});
};
function json(body) { return { ok: true, status: 200, json: async () => body }; }

// Chốt chặn "có gì đó treo", không phải hạn mức hiệu năng. Cả bộ hiện chạy chừng
// 62 giây, và phần lớn con số đó là CHỜ THẬT chứ không phải tính toán: mấy cử chỉ
// giữ tay (bắt hình, khép nét gấp khúc) mỗi lần chốt là 900ms đồng hồ treo, mà
// một nét gấp khúc bốn cạnh thì chốt bốn lần. Để gấp đôi thời gian thật: rộng để
// máy chậm không báo động giả, mà vẫn đủ chặt để một vòng lặp vô hạn lộ ra trong
// vòng hai phút thay vì treo mãi.
setTimeout(() => { console.log("⏱  QUÁ HẠN — có gì đó treo"); process.exit(2); }, 120000).unref();

// Bẫy CSS-vs-attribute của hình khối (Task 5): nếu rule `.ink-layer path`
// khai lại `fill` thì trong SVG, CSS thắng presentation attribute, nên mọi
// hình tô đặc mà InkLayer gán `fill` tường minh trên <path> sẽ biến thành
// chỉ-viền. Bài kiểm `getAttribute("fill")` trong entry.jsx KHÔNG bắt được
// lỗi này: nó chạy trong jsdom, đọc lại đúng attribute InkLayer vừa gán, chứ
// không phải kết quả cascade — mà smoke-run.mjs này cũng không nạp CSS nào
// vào jsdom nên cascade thật cũng không có ở đó để soi. Cách duy nhất là đọc
// trực tiếp FILE CSS thật, và việc đó chỉ làm được ở đây (chạy trong node),
// không làm được trong entry.jsx (chạy trong bundle jsdom).
//
// Mấy bài này là kịch bản "source-checks": chỉ cần chạy một lần cho cả bộ.
if (SCENARIO === "source-checks") {
  const fs = await import("node:fs");
  // idea-map.css đã tách thành styles/board/*.css. Ghép lại theo ĐÚNG thứ tự
  // @import trong board/index.css (cũng là thứ tự Vite gộp khi build) — các bài
  // kiểm thứ tự nguồn bên dưới cần đọc đúng một chuỗi CSS liền mạch như trước.
  const cssIndex = new URL("./src/styles/board/index.css", import.meta.url);
  const cssParts = [...fs.readFileSync(cssIndex, "utf8").matchAll(/^@import\s+["']([^"']+)["'];/gm)].map((m) => m[1]);
  if (cssParts.length === 0) {
    console.log("\n❌ SMOKE FAIL: không đọc được dòng `@import` nào trong styles/board/index.css — không ghép được CSS thì mọi bài kiểm CSS dưới đây vô nghĩa");
    process.exit(1);
  }
  const css = cssParts.map((p) => fs.readFileSync(new URL(p, cssIndex), "utf8")).join("");
  // Tìm rule chọn ĐÚNG ".ink-layer path" — không phải ".ink-layer path.erasing".
  // Chỉ lấy DÒNG CUỐI trước "{": rule này có một ghi chú nhiều dòng đứng ngay
  // trên nó, và split("}") gộp cả ghi chú vào cùng một khối với selector.
  let body = null;
  for (const block of css.split("}")) {
    const open = block.indexOf("{");
    if (open < 0) continue;
    const lastLine = block.slice(0, open).split("\n").pop().trim();
    const selectors = lastLine.split(",").map((s) => s.trim());
    if (selectors.includes(".ink-layer path")) { body = block.slice(open + 1); break; }
  }
  if (body === null) {
    console.log("\n❌ SMOKE FAIL: không tìm thấy rule `.ink-layer path` trong styles/board/*.css — rule bị đổi tên hay xoá thì bài kiểm fill-vs-CSS này vô nghĩa mà vẫn xanh");
    process.exit(1);
  }
  if (/fill\s*:/.test(body)) {
    console.log("\n❌ SMOKE FAIL: rule `.ink-layer path` trong styles/board/*.css khai `fill` — trong SVG, CSS thắng presentation attribute, nên dòng này sẽ làm mọi hình khối tô đặc biến thành chỉ-viền; bài kiểm getAttribute(\"fill\") trong entry.jsx chạy trong jsdom (không nạp CSS) không bắt được lỗi này");
    process.exit(1);
  }
  console.log("  ·", "CSS: rule `.ink-layer path` không khai `fill` (đúng — fill do InkLayer gán tường minh trên từng <path>)");

  // Cùng lý do như trên, một lớp lỗi khác mà jsdom không bắt được: THỨ TỰ NGUỒN.
  // `.tool-btn` và `.shape-pick`/`.fill-pick` đều là selector MỘT class nên độ
  // đặc hiệu bằng nhau, và khi đó cái đứng SAU thắng. Nếu `.shape-pick` đứng
  // trước `.tool-btn` thì `width: 34px` của `.tool-btn` đè mất bề rộng 22px,
  // track của `.tool-grid` bị min-content đội lên 34px, và cột phải của bảng
  // chọn hình bị cắt khỏi panel 62px. Lỗi thuần layout + cascade: jsdom không
  // tính cả hai thứ đó, nên chỉ đọc thứ tự trong file mới chốt được.
  const iBtn = css.indexOf(".tool-btn {");
  const iPick = css.search(/^\.shape-pick,\s*\.fill-pick,\s*\.dash-pick,\s*\.erase-pick\s*\{/m);
  if (iBtn < 0 || iPick < 0) {
    console.log("\n❌ SMOKE FAIL: không tìm thấy rule `.tool-btn` hoặc `.shape-pick, .fill-pick, .dash-pick, .erase-pick` trong styles/board/*.css — rule bị đổi tên, hoặc có nút MỚI trong .tool-grid chưa được thêm vào rule thu 22px; cả hai đều làm bài kiểm thứ tự nguồn này vô nghĩa mà vẫn xanh");
    process.exit(1);
  }
  if (iPick < iBtn) {
    console.log("\n❌ SMOKE FAIL: `.shape-pick, .fill-pick, .dash-pick, .erase-pick` đứng TRƯỚC `.tool-btn` trong styles/board/*.css — cùng độ đặc hiệu một class nên `.tool-btn { width: 34px }` sẽ đè mất bề rộng 22px, và cột phải của bảng chọn hình ở khu 4 bị cắt khỏi panel");
    process.exit(1);
  }
  console.log("  ·", "CSS: `.shape-pick/.fill-pick/.dash-pick/.erase-pick` đứng sau `.tool-btn` (đúng — cùng độ đặc hiệu thì thứ tự nguồn quyết định)");

  // Thanh công cụ chia thành khung rời: bao ngoài .tool-rail bỏ pointer-events
  // để khoảng hở giữa hai khung không nuốt cú bấm xuống canvas, và .tool-group
  // PHẢI bật lại. Thiếu dòng bật lại thì cả thanh công cụ hết bấm được — mà
  // smoke test không thấy, vì nó dispatch sự kiện THẲNG vào phần tử chứ không
  // đi qua phép hit-test (jsdom không có hit-test).
  // Cùng lý do, mặt kính (nền/viền/đổ bóng) đã dời từ .tool-rail sang
  // .tool-group; thiếu nó thì thanh công cụ trong suốt, jsdom cũng không thấy.
  const railRule = css.match(/^\.tool-rail\s*\{([^}]*)\}/m);
  const groupRule = css.match(/^\.tool-group\s*\{([^}]*)\}/m);
  const chromeRule = css.match(/^\.tool-group,\s*\.tool-options\s*\{([^}]*)\}/m);
  if (!railRule || !groupRule || !chromeRule) {
    console.log("\n❌ SMOKE FAIL: không tìm thấy đủ ba rule `.tool-rail`, `.tool-group`, `.tool-group, .tool-options` trong styles/board/*.css — rule bị đổi tên thì các bài kiểm dưới đây vô nghĩa mà vẫn xanh");
    process.exit(1);
  }
  if (/pointer-events\s*:\s*none/.test(railRule[1]) && !/pointer-events\s*:\s*auto/.test(groupRule[1])) {
    console.log("\n❌ SMOKE FAIL: `.tool-rail` khai `pointer-events: none` mà `.tool-group` không bật lại `auto` — cả thanh công cụ sẽ không bấm được. Smoke test không bắt được vì nó dispatch sự kiện thẳng vào nút, không qua hit-test");
    process.exit(1);
  }
  if (!/background\s*:/.test(chromeRule[1])) {
    console.log("\n❌ SMOKE FAIL: rule `.tool-group, .tool-options` không khai `background` — mặt kính đã dời khỏi `.tool-rail` nên thiếu dòng này là thanh công cụ trong suốt, trôi trên canvas");
    process.exit(1);
  }
  console.log("  ·", "CSS: `.tool-group` bật lại pointer-events và mang mặt kính (nền/viền/đổ bóng)");

  // Cử chỉ trên bảng đi qua Pointer Events. Thiếu `touch-action: none` trên
  // .viewport thì kéo bằng ngón tay/bút bị trình duyệt hiểu là cuộn/phóng
  // trang: nó bắn pointercancel ngay sau vài pixel và cú kéo nào cũng đứt.
  // jsdom không nạp CSS nên kịch bản pointer-input không thấy được lỗi này.
  const viewportRule = css.match(/^\.viewport\s*\{([^}]*)\}/m);
  if (!viewportRule || !/touch-action\s*:\s*none/.test(viewportRule[1])) {
    console.log("\n❌ SMOKE FAIL: rule `.viewport` trong styles/board/*.css không khai `touch-action: none` — kéo thẻ/vẽ/quét chọn bằng ngón tay hay bút sẽ bị trình duyệt cướp thành cuộn/phóng trang (pointercancel giữa cú kéo)");
    process.exit(1);
  }
  console.log("  ·", "CSS: `.viewport` khai touch-action: none (kéo bằng ngón tay/bút không bị cướp thành cuộn trang)");

  // Cùng loại "chỉ đọc được từ nguồn" như mấy bài CSS trên, nhưng lý do khác:
  // đây là bài kiểm HIỆU NĂNG, mà hiệu năng thì jsdom không đo được — nó không
  // có layout, không có paint, và một component thiếu memo vẫn cho ra đúng cây
  // DOM ấy, chỉ tốn thêm thời gian. Không có bài kiểm nào ở tầng DOM bắt được.
  //
  // Vì sao đáng canh: InkLayer render lại ở MỌI khung hình trong lúc có người vẽ
  // (`draft` đổi mỗi nhịp chuột của mình, `liveStrokes` đổi mỗi gói của người
  // khác). Nếu Stroke/TextEl không memo thì mỗi lượt đó dựng lại chuỗi `d` cho
  // TOÀN BỘ nét đã lưu — đo được 28.8µs cho một nét bút 120 điểm, tức 500 nét
  // ngốn 14.4ms/khung hình trên ngân sách 16.7ms. Bỏ memo đi là bảng vẽ nhiều
  // nét giật đúng lúc đang vẽ, mà mọi test khác vẫn xanh.
  const ink = fs.readFileSync(new URL("./src/components/InkLayer.jsx", import.meta.url), "utf8");
  for (const name of ["Stroke", "TextEl"]) {
    if (!new RegExp(`const ${name}\\s*=\\s*memo\\(`).test(ink)) {
      console.log(`\n❌ SMOKE FAIL: \`${name}\` trong InkLayer.jsx không còn bọc memo() — cả lớp vẽ render lại mỗi khung hình lúc đang vẽ, nên mọi nét đã lưu sẽ dựng lại chuỗi path ở từng khung (28.8µs/nét bút; 500 nét = 14.4ms trên ngân sách 16.7ms). jsdom không đo được hiệu năng nên không bài kiểm DOM nào bắt được lỗi này`);
      process.exit(1);
    }
  }
  console.log("  ·", "InkLayer: Stroke và TextEl đều bọc memo (nét đã lưu không dựng lại path ở mỗi khung hình lúc đang vẽ)");

  // Chồng lớp trên vỏ board (U-3, U-12, U-13, U-14, U-16). jsdom không có
  // layout nên không bài kiểm DOM nào thấy được một phần tử bị phần tử khác che;
  // các lỗi này được đo bằng Chromium thật (elementFromPoint) lúc sửa. Ở đây
  // chỉ chốt rằng các rule sửa chúng vẫn còn trong CSS đã ghép.
  const LAYOUT_RULES = [
    ["U-3", /\.hud-bottom > \.island:first-child \{ flex-shrink: 0; \}/, "đảo nút ở đáy co lại khi đảo nhãn rộng, ★ và nút bảng màu bị đè"],
    ["U-12", /\.island:has\(\.presence-menu, \.menubar-dropdown\) \{ z-index: 80; \}/, "menu tài khoản/☰ mở ra nằm dưới dock"],
    ["U-13", /\.peer-menu \{ right: 0; left: auto;/, "menu peer neo trái, tràn ra ngoài mép phải màn hình"],
    ["U-14", /\.shell:has\(\.gd-tools-row\) \.focus-banner \{ top: 104px; \}/, "banner Đang tập trung nằm dưới thanh công cụ GD"],
    ["U-16", /\.shell:has\(\.minimap\) \.edit-dock:not\(\.collapsed\) \{ bottom: var\(--minimap-clear\); \}/, "dock mở che hết minimap"],
    ["U-16", /\.shell:has\(\.edit-dock:not\(\.collapsed\)\) \.outline-panel \{ right: calc\(12px \+ var\(--edit-dock-w\) \+ 8px\); \}/, "dock mở che hết mục lục"],
    ["U-19", /\.shell\.readonly \.canvas \.idea-card a, \.shell\.readonly \.canvas \.cmt-pill, \.shell\.readonly \.canvas \.card-pdf \{ pointer-events: auto; \}/, "người chỉ xem không cuộn được PDF, không bấm được link / bình luận"],
    ["màn hẹp", /\.menubar-dropdown\.wide \{ position: fixed; top: 58px; left: 12px; right: 12px;/, "menu Giao diện tràn mép phải ở màn hẹp"],
    // Điện thoại (đo bằng Chromium 375×740 / 360×640 / 740×360 lúc sửa).
    ["điện thoại", /\.hud-bottom \{ left: 12px; right: auto; bottom: 62px;/, "khung thanh đáy ở màn rộng đi từ 100px tới cách mép phải 262px, tức chỉ còn vài px ở điện thoại: đảo lọc bị ép lại, đè lên minimap/nút zoom"],
    ["điện thoại", /\.hud-bottom::before, \.hud-bottom::after \{ display: none; \}/, "hai miếng đệm canh giữa của thanh đáy còn nằm trong cột ở điện thoại, đẩy đảo lọc lệch khỏi mép trái"],
    ["điện thoại", /\.shell \{ --rail-bottom-clear: calc\(62px \+ var\(--hud-bottom-h, 48px\) \+ 10px\); \}/, "bảng lọc mở ở thanh đáy che các nút cuối của thanh công cụ trái (mode Vẽ)"],
    ["điện thoại", /\.float-bar \{[^}]*max-width: calc\(100vw - 16px\); flex-wrap: wrap;/, "thanh sửa nhanh rộng ~445px tràn khỏi màn 375px, bị đẩy ra ngoài mép trái"],
    ["màn thấp", /\.menubar-dropdown \{ max-height: calc\(100vh - 66px\); overflow-y: auto;/, "menu Giao diện cao ~516px bị màn 360px (điện thoại xoay ngang) cắt mất nửa dưới"]
  ];
  const cssFlat = css.replace(/\s+/g, " ");
  for (const [code, re, why] of LAYOUT_RULES) {
    if (!re.test(cssFlat)) {
      console.log(`\n❌ SMOKE FAIL: ${code}: mất rule ${re} trong styles/board/*.css — ${why}`);
      process.exit(1);
    }
  }
  // Thanh nổi bám thẻ rộng hơn màn hình thì phải giữ mép TRÁI trong màn hình:
  // kẹp phải (min) trước, kẹp trái (max) sau. Đảo thứ tự là left âm (-78px ở
  // 375px) và nút đầu thanh nằm ngoài màn hình.
  const follow = fs.readFileSync(new URL("./src/lib/useFollowCard.js", import.meta.url), "utf8");
  if (!/Math\.max\(EDGE, Math\.min\(/.test(follow)) {
    console.log("\n❌ SMOKE FAIL: useFollowCard.js: vị trí thanh nổi phải là Math.max(EDGE, Math.min(…)) — kẹp trái sau cùng, không thì thanh rộng hơn màn hình bị đẩy ra ngoài mép trái");
    process.exit(1);
  }
  // Chữ tiếng Việt có dấu chưa qua Lingui trong JSX (PR E). i18n-check chỉ so
  // catalog với những chuỗi ĐÃ bọc t``/<Trans>/msg``; chuỗi viết thẳng vào JSX
  // thì nó không thấy, và bản tiếng Anh hiện nguyên tiếng Việt. Dò: nội dung
  // chữ giữa hai thẻ, thuộc tính title/aria-label/placeholder/alt (cả dạng
  // "…" lẫn {`…`}), và chuỗi "…" đứng sau ?, :, (, , trong biểu thức — sau khi
  // che comment, <Trans>…</Trans> và t`…`/msg`…`.
  //
  // CQ-25: chữ giữa hai thẻ có xen biểu thức ("Tiêu chí {done}/{total}") từng
  // lọt vì mẫu cũ không cho `{` trong đoạn chữ. Giờ che các biểu thức {…} không
  // chứa JSX trước (che từ trong ra, nên lồng nhau cũng hết), rồi mới dò chữ.
  {
    const VI = /[À-ÃÈ-ÊÌÍÒ-ÕÙÚÝà-ãè-êìíò-õùúýĂăĐđĨĩŨũƠơƯư\u1EA0-\u1EF9]/;
    const jsxFiles = [];
    const walk = (dir) => {
      for (const f of fs.readdirSync(dir)) {
        const full = new URL(f, dir.href.endsWith("/") ? dir : new URL(dir.href + "/"));
        if (fs.statSync(full).isDirectory()) { if (f !== "__smoke__") walk(new URL(full.href + "/")); }
        else if (f.endsWith(".jsx")) jsxFiles.push(full);
      }
    };
    walk(new URL("./src/", import.meta.url));
    const raw = [];
    for (const file of jsxFiles) {
      let src = fs.readFileSync(file, "utf8");
      src = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`])\/\/[^\n]*/g, (m, a) => a + " ".repeat(m.length - a.length));
      const masked = src
        .replace(/<Trans\b[^>]*>[\s\S]*?<\/Trans>/g, (m) => m.replace(/[^\n]/g, " "))
        .replace(/\b(t|msg)`(?:[^`\\]|\\.)*`/g, (m) => m.replace(/[^\n]/g, " "));
      const where = (i) => `${file.pathname.split("/src/").pop()}:${src.slice(0, i).split("\n").length}`;
      for (const m of masked.matchAll(/\b(title|aria-label|placeholder|alt)="([^"]*)"/g)) if (VI.test(m[2])) raw.push(`${where(m.index)} ${m[1]}="${m[2]}"`);
      for (const m of masked.matchAll(/\b(title|aria-label|placeholder|alt)=\{`([^`]*)`\}/g)) if (VI.test(m[2])) raw.push(`${where(m.index)} ${m[1]}={\`${m[2]}\`}`);
      let text = masked;
      for (let prev = ""; prev !== text;) { prev = text; text = text.replace(/\{[^{}<]*\}/g, (m) => m.replace(/[^\n]/g, " ")); }
      for (const m of text.matchAll(/>([^<>]+)</g)) if (VI.test(m[1])) raw.push(`${where(m.index)} "${m[1].trim().replace(/\s+/g, " ")}"`);
      for (const m of masked.matchAll(/[?:(,]\s*"([^"\n]*)"/g)) if (VI.test(m[1])) raw.push(`${where(m.index)} "${m[1]}"`);
    }
    // Nút chỉ có một ký hiệu (× ✎ ↶ ↷ ☰ + −) mà không có aria-label/title thì
    // trình đọc màn hình chỉ đọc được "nút" hay "nhân" (PR E).
    const unnamed = [];
    for (const file of jsxFiles) {
      const src = fs.readFileSync(file, "utf8");
      for (const m of src.matchAll(/<button\b((?:[^>]|=>)*?)>\s*([×✎↶↷☰+−])\s*<\/button>/g)) {
        if (!/aria-label|title=/.test(m[1])) unnamed.push(`${file.pathname.split("/src/").pop()}:${src.slice(0, m.index).split("\n").length} "${m[2]}"`);
      }
    }
    if (unnamed.length) {
      console.log(`\n❌ SMOKE FAIL: ${unnamed.length} nút chỉ có ký hiệu mà không có aria-label/title:\n  ${unnamed.join("\n  ")}`);
      process.exit(1);
    }
    console.log("  ·", "JSX: mọi nút chỉ có ký hiệu đều có aria-label/title");
    if (raw.length) {
      console.log(`\n❌ SMOKE FAIL: ${raw.length} chuỗi tiếng Việt viết thẳng vào JSX, chưa qua Lingui (bản tiếng Anh sẽ hiện nguyên):\n  ${raw.join("\n  ")}`);
      process.exit(1);
    }
    console.log("  ·", `JSX: không còn chuỗi tiếng Việt nào chưa qua Lingui (${jsxFiles.length} file)`);

    // CQ-8: trần độ dài và số mục của panel game-design phải lấy từ
    // shared/game-design-limits.js, nơi server cũng đọc. Số viết tay mà lệch
    // với server là client cho gõ/thêm thứ server sẽ từ chối khi lưu.
    // `maxLength` dưới 100 (vd. 3 chữ số của % rollout) là ràng buộc UI, bỏ qua.
    const literalLimits = [];
    for (const file of jsxFiles.filter((f) => f.pathname.includes("/components/game-design/"))) {
      const src = fs.readFileSync(file, "utf8");
      const where = (i) => `${file.pathname.split("/src/").pop()}:${src.slice(0, i).split("\n").length}`;
      for (const m of src.matchAll(/\bmaxLength=\{(\d+)\}|\bmaxLength = (\d+)/g)) if (Number(m[1] ?? m[2]) >= 100) literalLimits.push(`${where(m.index)} ${m[0]}`);
      for (const m of src.matchAll(/\blimit(?:=\{|: )(\d+)/g)) literalLimits.push(`${where(m.index)} ${m[0]}`);
      for (const m of src.matchAll(/\.length >= (\d+)/g)) literalLimits.push(`${where(m.index)} ${m[0]}`);
    }
    if (literalLimits.length) {
      console.log(`\n❌ SMOKE FAIL: ${literalLimits.length} trần viết tay trong panel game-design, phải lấy từ shared/game-design-limits.js:\n  ${literalLimits.join("\n  ")}`);
      process.exit(1);
    }
    console.log("  ·", "Panel game-design: trần độ dài và số mục đều lấy từ shared/game-design-limits.js");
  }
  console.log("  ·", `CSS chồng lớp: ${LAYOUT_RULES.length} rule (U-3, U-12, U-13, U-14, U-16, U-19, menu Giao diện ở màn hẹp) còn nguyên`);
  console.log("\n✅ SMOKE PASS");
  process.exit(0);
}

// Đếm lượt render THẬT của từng thẻ (P-2): React gọi hook của DevTools sau mỗi
// commit, kể cả bản production. Thẻ bọc memo() bị bỏ qua thì fiber giữ NGUYÊN
// object props cũ, nên props đổi danh tính nghĩa là hàm IdeaCard đã chạy. Nhận
// thẻ theo hình props (node + h + observeCard), không theo tên hàm. Phải cài
// TRƯỚC khi nạp bundle: react-dom chỉ đọc hook lúc khởi động.
const cardProps = new Map();
const cardRenders = new Map();
globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
  supportsFiber: true,
  isDisabled: false,
  renderers: new Map(),
  inject() { return 1; },
  checkDCE() {},
  onScheduleFiberRoot() {},
  onCommitFiberUnmount() {},
  onPostCommitFiberRoot() {},
  onCommitFiberRoot(_id, root) {
    const stack = [root.current];
    while (stack.length) {
      const f = stack.pop();
      const p = f.memoizedProps;
      if (p && p.node && p.h && p.observeCard && cardProps.get(p.node.id) !== p) {
        cardProps.set(p.node.id, p);
        cardRenders.set(p.node.id, (cardRenders.get(p.node.id) || 0) + 1);
      }
      if (f.sibling) stack.push(f.sibling);
      if (f.child) stack.push(f.child);
    }
  }
};
globalThis.__cardRenders = {
  reset() { cardRenders.clear(); },
  counts() { return Object.fromEntries(cardRenders); }
};

const { scenarios } = await import("./smoke-dist/smoke.js");
const run = scenarios[SCENARIO];
try {
  await run((m) => console.log("  ·", m));
  console.log("\n✅ SMOKE PASS");
  process.exit(0);
} catch (e) {
  console.log("\n❌ SMOKE FAIL:", e.message);
  console.log(e.stack);
  process.exit(1);
}
