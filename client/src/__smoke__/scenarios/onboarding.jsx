// Đường đi của người mới trên một board TRỐNG (smoke-run.mjs bỏ hết thẻ, dây và
// khung của board mẫu): nút thêm thẻ đầu tiên, thanh thao tác của thẻ đang
// chọn (CardSelectBar.jsx), nút hướng dẫn chip ở thanh đáy, và các mẹo theo
// ngữ cảnh (lib/coach-tips.js, CoachTip.jsx) — mỗi mẹo hiện đúng lúc, một lần.
import { act } from "react-dom/test-utils";
import { mountBoard, mouse } from "../harness.jsx";
import { COACH_TIPS_KEY } from "../../lib/coach-tips.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const step = (fn) => act(async () => { await fn(); await wait(40); });
const key = (k) => window.dispatchEvent(new window.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
const tip = () => document.querySelector(".coach-tip")?.dataset.tip ?? null;
const stored = () => JSON.parse(localStorage.getItem(COACH_TIPS_KEY) || "null");
const cardEl = (id) => document.querySelector(`.idea-card[data-id="${id}"]`);
const bar = () => document.querySelector(".sel-bar");
const barBtn = (text) => Array.from(document.querySelectorAll(".sel-bar .qe-btn")).find((b) => b.textContent.includes(text));
const lastPut = () => globalThis.__puts[globalThis.__puts.length - 1];
const selectCard = (id) => step(() => { mouse("mousedown", 5, 5, cardEl(id)); mouse("mouseup", 5, 5); });
// Gõ tên vào ô tiêu đề của thẻ đang sửa (đi qua setter gốc để React nhận).
const typeTitle = (text) => step(() => {
  const input = document.querySelector(".idea-card.quick-edit .qe-title");
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, text);
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
});
const railBtn = (name) => Array.from(document.querySelectorAll(".tool-rail .tool-btn")).find((b) => b.querySelector(".tool-label")?.textContent === name);
const titleOf = (id) => lastPut()?.nodes?.find((n) => n.id === id)?.title;

export async function run(log) {
  await mountBoard();
  await step(() => {});
  const fail = (msg) => { throw new Error(msg); };
  // Bảng chỉ có lớp Làm: không có gì bị mờ nên thanh độ mờ không hiện (một điều
  // khiển ít hơn cho người mới). Trường hợp có thứ bị mờ: scenarios/layers.jsx.
  if (document.querySelector(".layer-dim")) fail("ở chế độ Làm không có gì bị mờ nên không được hiện thanh độ mờ");

  if (!document.querySelector(".empty-hint")) fail("board trống phải có khối chào (kiểm sai chỗ)");
  if (tip()) fail("mở board trống không được bật mẹo nào: mẹo chỉ tới khi người dùng làm tới bước đó");

  // Thanh đáy: mỗi nút có tên cạnh icon, và hướng dẫn chip mở theo yêu cầu.
  const hudLabels = Array.from(document.querySelectorAll(".hud-bottom .island-btn .island-label")).map((el) => el.textContent);
  const helpButton = document.querySelector(".hud-bottom .fb-help-button");
  const help = document.querySelector(".hud-bottom .fb-help");
  if (!helpButton || !help?.hidden) fail("hướng dẫn phải ẩn khi thanh đáy vừa mở");
  await step(() => helpButton.click());
  if (help.hidden || helpButton.getAttribute("aria-expanded") !== "true") fail("nút hỏi phải mở hướng dẫn");
  const chipHint = help.textContent;
  log(`thanh đáy: nút "${hudLabels.join('", "')}" · dòng hướng dẫn "${chipHint}"`);
  if (hudLabels.length !== document.querySelectorAll(".hud-bottom .island-btn").length || hudLabels.some((s) => !s.trim())) fail("mỗi nút ở thanh đáy phải có tên cạnh icon");
  for (const must of ["lọc", "kéo vào thẻ", "chuột phải"]) if (!chipHint.includes(must)) fail(`dòng hướng dẫn chip thiếu "${must}"`);
  await step(() => helpButton.click());
  if (!help.hidden) fail("bấm lại nút hỏi phải đóng hướng dẫn");

  // Thẻ đầu tiên. Đang gõ tên thì mẹo đợi; lưu xong mẹo "sửa thẻ" mới hiện, và
  // hiện lên là đã tính là xem rồi.
  await step(() => document.querySelector(".empty-hint button").click());
  if (!document.querySelector(".idea-card.quick-edit")) fail("thẻ đầu tiên phải mở sẵn ô sửa");
  if (tip()) fail("đang gõ tên thẻ thì mẹo phải đợi, không chen vào");
  await typeTitle("Thẻ A");
  await step(() => document.querySelector(".idea-card.quick-edit .save-btn").click());
  log(`sau thẻ đầu tiên: mẹo "${tip()}" · đã xem ${JSON.stringify(stored()?.seen)}`);
  if (tip() !== "edit") fail("lưu thẻ đầu tiên xong phải hiện mẹo sửa thẻ, có: " + tip());
  if (!stored()?.seen.includes("edit")) fail("mẹo đã hiện phải được ghi là đã xem");
  const firstId = Number(document.querySelector(".idea-card").dataset.id);
  if (titleOf(firstId) !== "Thẻ A") fail(`thẻ đầu tiên phải lưu tên vừa gõ, có: "${titleOf(firstId)}"`);

  // Chọn thẻ: thanh thao tác hiện, bốn dấu + hiện sẵn (class solo).
  await selectCard(firstId);
  const names = Array.from(document.querySelectorAll(".sel-bar .qe-btn")).map((b) => b.textContent.replace("▾", "").trim() || b.getAttribute("aria-label"));
  log(`chọn một thẻ: thanh thao tác có ${names.join(" · ")}`);
  if (!bar() || !cardEl(firstId).classList.contains("solo")) fail("chọn một thẻ phải hiện thanh thao tác và đánh dấu thẻ là solo");
  for (const must of ["Sửa", "Nối", "Màu", "Trạng thái"]) if (!barBtn(must)) fail(`thanh thao tác thiếu nút "${must}"`);
  if (cardEl(firstId).querySelectorAll(".connector-dot").length !== 4) fail("thẻ đang chọn phải có đủ bốn dấu + nối thẻ");

  // Màu: mở bảng ô màu, bấm một ô là lưu ngay và bảng đóng lại.
  await step(() => barBtn("Màu").click());
  const swatches = document.querySelectorAll(".sel-bar .qe-pop .qe-sw");
  if (swatches.length < 8) fail("bảng màu của thanh thao tác phải có ô 'không màu' và các ô màu, có " + swatches.length);
  await step(() => swatches[2].click());
  const colored = lastPut()?.nodes?.find((n) => n.id === firstId)?.color;
  log(`đổi màu từ thanh thao tác: thẻ lưu màu "${colored}"`);
  if (!colored || document.querySelector(".sel-bar .qe-pop")) fail("bấm một ô màu phải lưu màu cho thẻ và đóng bảng chọn");
  if (!bar()) fail("đổi màu xong thẻ vẫn đang chọn, thanh thao tác phải còn");

  // ⋯ mở menu chuột phải của thẻ.
  await step(() => document.querySelector('.sel-bar .qe-btn[aria-label]').click());
  if (!document.querySelector(".ctx-menu")) fail("nút ⋯ phải mở menu chuột phải của thẻ");
  await step(() => key("Escape"));
  if (document.querySelector(".ctx-menu")) fail("Esc phải đóng menu vừa mở từ nút ⋯");

  // Sửa: mở ô sửa của thẻ, thanh thao tác nhường chỗ cho thanh sửa nhanh. Người
  // dùng đã tự mở ô sửa thì mẹo sửa thẻ đang hiện xong việc.
  await selectCard(firstId);
  await step(() => barBtn("Sửa").click());
  if (!cardEl(firstId).classList.contains("quick-edit") || bar()) fail("nút Sửa phải mở ô sửa và ẩn thanh thao tác");
  if (document.querySelector(".idea-card.quick-edit .qe-title").value !== "Thẻ A") fail("ô sửa phải mở sẵn tên hiện tại của thẻ");
  await typeTitle("Ý chính");
  await step(() => document.querySelector(".idea-card.quick-edit .save-btn").click());
  log(`đổi tên từ nút Sửa: thẻ lưu tên "${titleOf(firstId)}"`);
  if (titleOf(firstId) !== "Ý chính" || !cardEl(firstId).textContent.includes("Ý chính")) fail("đổi tên từ nút Sửa phải lưu và hiện tên mới");
  if (tip()) fail("đã tự mở ô sửa thẻ thì mẹo sửa thẻ phải thôi, còn: " + tip());

  // Thẻ thứ hai, chưa có dây nào: mẹo nối thẻ.
  // Người mới không biết phím N: đi bằng nút có chữ "Thêm thẻ" trên thanh công
  // cụ, và dòng trạng thái phải nói bước tiếp theo.
  if (!railBtn("Thêm thẻ")) fail("thanh công cụ phải có nút mang chữ \"Thêm thẻ\"");
  await step(() => railBtn("Thêm thẻ").click());
  const capture = document.querySelector(".place-capture");
  if (!capture) fail("nút Thêm thẻ phải bật chế độ đặt thẻ");
  if (!document.querySelector(".mode-hint")?.textContent.includes("Bấm lên bảng")) fail("bật Thêm thẻ thì dòng trạng thái phải nói bấm lên bảng để đặt thẻ");
  await step(() => { mouse("mousedown", 600, 300, capture); mouse("mouseup", 600, 300); });
  await typeTitle("Thẻ B");
  await step(() => document.querySelector(".idea-card.quick-edit .save-btn").click());
  const secondId = Array.from(document.querySelectorAll(".idea-card")).map((el) => Number(el.dataset.id)).find((id) => id !== firstId);
  log(`sau thẻ thứ hai: mẹo "${tip()}"`);
  if (secondId == null || tip() !== "connect") fail("có thẻ thứ hai mà chưa có dây thì phải hiện mẹo nối thẻ, có: " + tip());
  if (titleOf(secondId) !== "Thẻ B") fail(`thẻ thứ hai phải lưu tên vừa gõ, có: "${titleOf(secondId)}"`);

  // Nối từ thanh thao tác: thẻ này là thẻ bắt đầu, bấm thẻ kia là nối xong và
  // chế độ nối tự tắt (khác nút Nối thẻ trên thanh công cụ).
  await selectCard(firstId);
  await step(() => barBtn("Nối").click());
  const linkHint = document.querySelector(".mode-hint")?.textContent ?? "";
  if (!linkHint.includes("muốn nối tới") || bar() || tip()) fail(`bấm Nối phải vào chế độ nối với thẻ bắt đầu đã chọn, ẩn thanh thao tác và mẹo; dòng trạng thái: "${linkHint}"`);
  if (!cardEl(firstId).classList.contains("link-pending")) fail("thẻ bấm Nối phải là thẻ bắt đầu của dây");
  await step(() => cardEl(secondId).click());
  const edges = lastPut()?.edges ?? [];
  log(`nối từ thanh thao tác: ${edges.length} dây (${edges[0]?.from} → ${edges[0]?.to}) · chế độ nối ${document.querySelector(".mode-hint") ? "CÒN BẬT" : "đã tắt"} · mẹo "${tip()}"`);
  if (edges.length !== 1 || edges[0].from !== firstId || edges[0].to !== secondId) fail("bấm thẻ đích phải tạo đúng một dây từ thẻ bắt đầu tới thẻ đó");
  if (document.querySelector(".mode-hint")) fail("nối xong một dây từ thanh thao tác thì chế độ nối phải tự tắt");
  // Dây đầu tiên, chưa thẻ nào có trạng thái: tới lượt mẹo kéo chip trạng thái.
  // Mẹo nối thẻ thì thôi hẳn: người dùng vừa tự nối.
  if (tip() !== "status") fail("có dây đầu tiên thì phải hiện mẹo trạng thái, có: " + tip());

  // Gán trạng thái từ thanh thao tác: lưu ngay, và mẹo trạng thái xong việc.
  await selectCard(secondId);
  await step(() => barBtn("Trạng thái").click());
  await step(() => document.querySelector(".sel-bar .qe-pop .qe-opt").click());
  const statusId = lastPut()?.nodes?.find((n) => n.id === secondId)?.statusId;
  log(`gán trạng thái từ thanh thao tác: thẻ lưu statusId=${statusId} · mẹo "${tip()}" · đã xem ${JSON.stringify(stored()?.seen)}`);
  if (statusId !== 1) fail("bấm một trạng thái phải lưu trạng thái đó cho thẻ");
  if (tip()) fail("đã tự gán trạng thái thì mẹo trạng thái phải thôi");
  for (const id of ["edit", "connect", "status"]) if (!stored()?.seen.includes(id)) fail(`mẹo "${id}" phải được ghi là đã xem`);

  // Chọn hai thẻ: không thanh thao tác, không thẻ nào là solo.
  await step(() => { mouse("mousedown", 5, 5, cardEl(firstId), { ctrlKey: true }); mouse("mouseup", 5, 5, undefined, { ctrlKey: true }); });
  if (document.querySelectorAll(".idea-card.selected").length !== 2) fail("Ctrl+bấm phải thêm thẻ vào vùng chọn (kiểm sai chỗ)");
  if (bar() || document.querySelector(".idea-card.solo")) fail("chọn nhiều thẻ thì không hiện thanh thao tác của một thẻ");
  await step(() => key("Escape"));

  // Xem lại hướng dẫn nhanh (bảng trợ giúp): cả loạt hiện lần lượt, có số thứ tự.
  await step(() => key("?"));
  const replay = document.querySelector(".help-sheet .hs-replay button");
  if (!replay) fail("bảng trợ giúp thiếu nút Xem lại hướng dẫn nhanh");
  await step(() => replay.click());
  if (document.querySelector(".help-sheet")) fail("bấm Xem lại hướng dẫn nhanh phải đóng bảng trợ giúp");
  const seq = [];
  for (let i = 0; i < 4; i++) {
    seq.push(`${document.querySelector(".coach-tip .ct-tag")?.textContent}:${tip()}`);
    await step(() => document.querySelector(".coach-tip .ct-ok").click());
  }
  log(`xem lại hướng dẫn: ${seq.join(" → ")} → ${tip() ?? "hết"}`);
  if (seq.map((s) => s.split(":")[1]).join(",") !== "edit,connect,status,help" || !seq[1].includes("2/4")) fail("xem lại phải hiện đủ bốn mẹo theo thứ tự, có số thứ tự: " + seq.join(" → "));
  if (tip()) fail("xem hết loạt thì không còn mẹo nào");

  // Tắt mẹo: thôi hết, ghi nhớ, và vượt mốc mới cũng không hiện gì.
  await step(() => key("?"));
  await step(() => document.querySelector(".help-sheet .hs-replay button").click());
  await step(() => document.querySelector(".coach-tip .ct-off").click());
  if (tip() || stored()?.off !== true) fail("Tắt mẹo phải ẩn mẹo và ghi nhớ là đã tắt");
  const putsBefore = globalThis.__puts.length;
  for (let i = 0; i < 3; i++) {
    await step(() => key("n"));
    await step(() => { const c = document.querySelector(".place-capture"); mouse("mousedown", 200 + i * 60, 500, c); mouse("mouseup", 200 + i * 60, 500); });
    await step(() => document.querySelector(".idea-card.quick-edit .save-btn").click());
  }
  log(`đã tắt mẹo, thêm 3 thẻ (tổng ${document.querySelectorAll(".idea-card").length}, PUT thêm ${globalThis.__puts.length - putsBefore}): mẹo "${tip()}"`);
  if (document.querySelectorAll(".idea-card").length !== 5) fail("phải có 5 thẻ sau khi thêm 3 (kiểm sai chỗ)");
  if (tip()) fail("đã tắt mẹo thì vượt mốc 5 thẻ cũng không hiện mẹo");
  await step(() => key("?"));
  if (!document.querySelector(".help-sheet .hs-replay .hs-note")?.textContent.includes("đang tắt")) fail("bảng trợ giúp phải nói mẹo đang tắt và cho bật lại");
  await step(() => key("Escape"));

  // Lỗi của một thao tác báo bằng thông báo CỦA APP (lib/dialogs.js), không
  // phải alert của trình duyệt: dán JSON hỏng vào hộp Nhập JSON.
  const realAlert = window.alert;
  let alerts = 0;
  window.alert = () => { alerts += 1; };
  try {
    await step(() => document.querySelector(".island.tl .menubar-trigger").click());
    await step(() => Array.from(document.querySelectorAll(".menubar-dropdown button")).find((b) => b.textContent.trim() === "Nhập JSON").click());
    const area = document.querySelector(".io-drawer textarea");
    if (!area) fail("không mở được hộp Nhập JSON (kiểm sai chỗ)");
    await step(() => {
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(area, "{ không phải JSON");
      area.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
    const putsBeforeImport = globalThis.__puts.length;
    await step(() => Array.from(document.querySelectorAll(".io-drawer button")).find((b) => b.textContent.includes("Nhập vào bản đồ")).click());
    const notice = document.querySelector(".app-notice.error");
    log(`nhập JSON hỏng: ${notice ? `thông báo của app "${notice.textContent.replace("×", "").trim()}"` : "KHÔNG có thông báo"} · alert của trình duyệt: ${alerts}`);
    if (!notice || !notice.textContent.includes("JSON không hợp lệ") || notice.getAttribute("role") !== "alert") fail("JSON hỏng phải báo bằng thông báo của app");
    if (alerts !== 0) fail("JSON hỏng vẫn gọi alert của trình duyệt");
    if (!document.querySelector(".io-drawer")) fail("JSON hỏng thì hộp nhập phải còn mở để sửa");
    if (document.querySelectorAll(".idea-card").length !== 5 || globalThis.__puts.length !== putsBeforeImport) fail("JSON hỏng không được đổi gì trên board");
    await step(() => notice.querySelector(".app-notice-close").click());
    if (document.querySelector(".app-notice")) fail("bấm × phải tắt thông báo");
  } finally {
    window.alert = realAlert;
  }
  return true;
}
