// Hộp thoại và menu nhỏ ngoài canvas: phải đóng được bằng Esc và bằng cú bấm
// ra ngoài như mọi popover khác (PR B: hộp tạo board, mời thành viên). Dựng
// riêng từng component.
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "@lingui/react";
import { i18n } from "../../lib/i18n.js";
import ToolRail from "../../components/ToolRail.jsx";
import TipLayer from "../../components/TipLayer.jsx";
import InviteModal from "../../components/InviteModal.jsx";
import BoardList from "../../pages/BoardList.jsx";
import CommentsPopover from "../../components/board/CommentsPopover.jsx";
import AuthGate from "../../components/AuthGate.jsx";
import BoardSnapshotsPanel from "../../components/game-design/BoardSnapshotsPanel.jsx";
import Calculator from "../../pages/Calculator.jsx";
import LoginGate from "../../components/LoginGate.jsx";
import CaptureOverlay from "../../components/board/CaptureOverlay.jsx";
import { AuthProvider } from "../../context/AuthContext.jsx";
import DialogHost from "../../components/DialogHost.jsx";
import { confirmDialog, copyDialog, notify } from "../../lib/dialogs.js";

const withI18n = (el) => <I18nProvider i18n={i18n}>{el}</I18nProvider>;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = () => window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
const pointerDownOn = (el) => el.dispatchEvent(new window.PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, pointerId: 1, isPrimary: true, pointerType: "mouse" }));

async function mount(el) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => { root.render(withI18n(el)); await wait(20); });
  return { host, root, done: async () => { await act(async () => { root.unmount(); }); host.remove(); } };
}

export async function run(log) {
  // Stub fetch chung trả {} cho route lạ; danh sách board và thành viên là mảng.
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => ((/\/api\/boards$|\/members$/.test(String(url))) && (!opts || !opts.method || opts.method === "GET"))
    ? { ok: true, status: 200, json: async () => [] }
    : realFetch(url, opts);
  // Menu template Game Design đã bị gỡ; kiểm tra rail không mount lại menu đó
  // và giữ các lối thêm thẻ thường, nối ý tưởng.
  const rail = await mount(<ToolRail mode="select" tool="pen" placeTool={null} canEdit linkMode={false}
    onMode={() => {}} onTool={() => {}} onPlace={() => {}} onToggleLink={() => {}} onCapture={() => {}} />);
  if (rail.host.querySelector(".tool-gd-wrap, .tool-gd-menu, [title='Thêm thẻ Game Design']")) {
    throw new Error("thanh công cụ vẫn mount menu template Game Design đã gỡ");
  }
  if (!rail.host.querySelector('[title^="Thêm thẻ"]')) throw new Error("thanh công cụ thiếu nút thêm thẻ thường");
  if (!rail.host.querySelector('[title^="Nối thẻ"]')) throw new Error("thanh công cụ thiếu nút nối thẻ");
  await rail.done();
  log("thanh công cụ: menu template Game Design đã gỡ; thêm thẻ thường và nối ý tưởng vẫn có");

  // Tooltip chung (TipLayer): đọc `title` sẵn có của nút. Rê chuột → title được
  // cất (tooltip gốc không hiện chồng), nút chỉ có icon nhận aria-label thay
  // thế, tooltip tách phím tắt ra ô riêng; rời đi thì trả lại nguyên trạng.
  // Nhấn giữ bằng ngón tay → hiện tên và KHÔNG bấm nút.
  {
    let clicks = 0;
    const tipHost = await mount(<><TipLayer /><button className="tip-probe" title="Bút (P)" onClick={() => { clicks += 1; }}><svg /></button></>);
    const probe = tipHost.host.querySelector(".tip-probe");
    const pointer = (type, target, pointerType) => target.dispatchEvent(new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType, clientX: 5, clientY: 5 }));
    const tip = () => document.querySelector(".tip");
    await act(async () => { pointer("pointerover", probe, "mouse"); });
    if (probe.hasAttribute("title") || probe.getAttribute("aria-label") !== "Bút (P)") throw new Error("đang rê chuột: title phải được cất và nút icon phải có aria-label thay thế");
    if (tip()) throw new Error("tooltip không được bật ngay tức khắc khi chuột vừa lướt qua");
    await act(async () => { await wait(420); });
    const shown = { text: tip()?.querySelector("span")?.textContent, key: tip()?.querySelector("kbd")?.textContent };
    log(`tooltip chung: rê chuột lên nút "Bút (P)" → "${shown.text}" + phím "${shown.key}"`);
    if (shown.text !== "Bút" || shown.key !== "P") throw new Error("tooltip phải hiện tên nút và tách phím tắt ra ô riêng, có " + JSON.stringify(shown));
    await act(async () => { pointer("pointerover", document.body, "mouse"); });
    if (tip() || probe.getAttribute("title") !== "Bút (P)" || probe.hasAttribute("aria-label")) throw new Error("rời chuột: tooltip phải tắt và title phải được trả lại nguyên vẹn");
    await act(async () => { probe.click(); });
    if (clicks !== 1) throw new Error("tooltip không được cản cú bấm chuột thường");
    await act(async () => { pointer("pointerdown", probe, "touch"); await wait(520); });
    if (tip()?.querySelector("span")?.textContent !== "Bút") throw new Error("nhấn giữ trên màn cảm ứng phải hiện tên nút");
    await act(async () => { pointer("pointerup", probe, "touch"); probe.click(); });
    if (clicks !== 1) throw new Error("nhấn giữ để xem tên thì không được bấm luôn nút đó");
    await act(async () => { pointer("pointerdown", probe, "touch"); pointer("pointerup", probe, "touch"); probe.click(); });
    if (clicks !== 2) throw new Error("chạm nhanh vẫn phải bấm nút như thường");
    await tipHost.done();
    if (tip()) throw new Error("gỡ TipLayer mà tooltip còn lại trên trang");
    log("tooltip chung: rời chuột trả lại title; nhấn giữ hiện tên mà không bấm; chạm nhanh vẫn bấm");
  }

  // Mời thành viên: bấm nền đã đóng được, Esc thì chưa.
  let inviteClosed = 0;
  const invite = await mount(<InviteModal boardId="b1" onClose={() => { inviteClosed += 1; }} />);
  await act(async () => { esc(); });
  if (inviteClosed === 0) throw new Error("hộp Mời thành viên không đóng bằng Esc");
  await invite.done();
  log("hộp Mời thành viên: đóng bằng Esc");

  // Hộp Tạo board mới: không có Esc, không có bấm nền.
  try {
    const list = await mount(<MemoryRouter><BoardList /></MemoryRouter>);
    const newBtn = () => Array.from(list.host.querySelectorAll("button")).find((b) => b.textContent.includes("+ Bảng mới"));
    const modal = () => list.host.querySelector(".board-create-modal");
    await act(async () => { newBtn().click(); });
    if (!modal()) throw new Error("bấm + Board mới không mở hộp tạo board");
    await act(async () => { esc(); });
    if (modal()) throw new Error("hộp Tạo board mới không đóng bằng Esc");
    await act(async () => { newBtn().click(); });
    await act(async () => { pointerDownOn(modal().querySelector(".board-create-card")); });
    if (!modal()) throw new Error("bấm vào trong hộp Tạo board mới lại đóng hộp");
    await act(async () => { pointerDownOn(modal()); });
    if (modal()) throw new Error("hộp Tạo board mới không đóng khi bấm nền");
    await list.done();
  } finally {
    globalThis.fetch = realFetch;
  }
  log("hộp Tạo board mới: đóng bằng Esc và bấm nền, bấm trong hộp thì không đóng");

  // U-19: người chỉ xem mở được bình luận (nút 💬 bấm được trên thẻ), nhưng
  // popover phải chỉ đọc: không ô viết, không nút xoá — gửi lên là 403.
  const comments = [{ text: "Cần sửa", author: "An", at: new Date().toISOString() }];
  const ro = await mount(<CommentsPopover x={100} y={100} comments={comments} canEdit={false} onAdd={() => { throw new Error("viewer không được thêm bình luận"); }} onDelete={() => { throw new Error("viewer không được xoá bình luận"); }} onClose={() => {}} />);
  if (!ro.host.textContent.includes("Cần sửa")) throw new Error("U-19: popover bình luận chỉ đọc không hiện bình luận");
  if (ro.host.querySelector("textarea, .cmt-delete, .save-btn")) throw new Error("U-19: popover bình luận của người chỉ xem vẫn có ô viết / nút xoá / nút gửi");
  await ro.done();
  const rw = await mount(<CommentsPopover x={100} y={100} comments={comments} onAdd={() => true} onDelete={() => {}} onClose={() => {}} />);
  if (!rw.host.querySelector("textarea") || !rw.host.querySelector(".cmt-delete")) throw new Error("popover bình luận của người sửa được phải có ô viết và nút xoá");
  await rw.done();
  log("U-19: popover bình luận chỉ đọc với người chỉ xem, đủ ô viết/nút xoá với người sửa được");

  // U-21: server lỗi (5xx) hay mất mạng lúc hỏi "tôi là ai" không có nghĩa là
  // chưa đăng nhập. Trước đây người đang đăng nhập bị đưa ra màn đăng nhập,
  // không một lời; đăng nhập lại thì báo "Đăng nhập thất bại".
  let meStatus = 503;
  const fetchBeforeAuth = globalThis.fetch;
  globalThis.fetch = async (url, opts) => String(url).includes("/api/auth/me")
    ? (meStatus === 200 ? { ok: true, status: 200, json: async () => ({ user: { name: "Tôi", email: "toi@example.com" } }) } : { ok: false, status: meStatus, json: async () => ({ error: "db_down" }) })
    : fetchBeforeAuth(url, opts);
  try {
    const gate = await mount(<AuthProvider><AuthGate><div className="app-ok">ĐÃ VÀO</div></AuthGate></AuthProvider>);
    await act(async () => { await wait(30); });
    const loginShown = !!gate.host.querySelector("form, .login-gate, input[type=password]");
    const retry = Array.from(gate.host.querySelectorAll("button")).find((b) => /thử lại/i.test(b.textContent));
    log(`U-21: /api/auth/me trả 503: ${loginShown ? "HIỆN MÀN ĐĂNG NHẬP" : "không hiện màn đăng nhập"} · nút Thử lại ${retry ? "có" : "không có"}`);
    if (loginShown) throw new Error("U-21: server lỗi lúc kiểm phiên đăng nhập mà vẫn hiện màn đăng nhập");
    if (!retry) throw new Error("U-21: server lỗi lúc kiểm phiên đăng nhập mà không có thông báo + nút Thử lại");
    meStatus = 200;
    await act(async () => { retry.click(); await wait(30); });
    if (!gate.host.querySelector(".app-ok")) throw new Error("U-21: bấm Thử lại khi server đã lành mà không vào được app");
    await gate.done();
    // Ngược lại: 401 (thật sự chưa đăng nhập) vẫn là màn đăng nhập.
    meStatus = 401;
    const gate401 = await mount(<AuthProvider><AuthGate><div className="app-ok">ĐÃ VÀO</div></AuthGate></AuthProvider>);
    await act(async () => { await wait(30); });
    if (gate401.host.querySelector(".app-ok") || /thử lại/i.test(gate401.host.textContent) || !gate401.host.querySelector("input")) throw new Error("U-21: 401 (chưa đăng nhập) phải hiện màn đăng nhập");
    await gate401.done();
  } finally {
    globalThis.fetch = fetchBeforeAuth;
  }
  log("U-21: lỗi server lúc kiểm phiên → báo lỗi + Thử lại, không đẩy ra màn đăng nhập");

  // U-22: tạo board khi đã chạm trần (403 board_limit_reached) hay tạo quá
  // nhanh (429 too_many_boards) phải nói đúng lý do, không phải "thử tải lại
  // trang"; và báo lỗi tắt được, không treo mãi trên trang.
  const fetchBeforeList = globalThis.fetch;
  let createReply = { status: 403, error: "board_limit_reached" };
  const createdKinds = [];
  const createdNames = [];
  globalThis.fetch = async (url, opts) => {
    if (String(url).endsWith("/api/boards") && opts?.method === "POST") { createdKinds.push(JSON.parse(opts.body).kind); createdNames.push(JSON.parse(opts.body).name); }
    if (String(url).endsWith("/api/boards") && opts?.method === "POST") return { ok: false, status: createReply.status, json: async () => ({ error: createReply.error }) };
    if (String(url).endsWith("/api/boards")) return { ok: true, status: 200, json: async () => [] };
    return fetchBeforeList(url, opts);
  };
  // Tên board gõ ngay trong hộp tạo board. Không còn window.prompt: gọi tới nó
  // là lỗi.
  const realPrompt = window.prompt;
  window.prompt = () => { throw new Error("hộp Tạo board không được gọi window.prompt nữa"); };
  try {
    const list = await mount(<MemoryRouter><BoardList /></MemoryRouter>);
    const create = async (kindLabel, name) => {
      await act(async () => { Array.from(list.host.querySelectorAll("button")).find((b) => b.textContent.includes("+ Bảng mới")).click(); });
      const nameInput = list.host.querySelector(".board-create-name input");
      if (!nameInput) throw new Error("hộp Tạo board thiếu ô tên board");
      if (name != null) await act(async () => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(nameInput, name);
        nameInput.dispatchEvent(new window.Event("input", { bubbles: true }));
      });
      if (kindLabel) await act(async () => { Array.from(list.host.querySelectorAll(".board-kind")).find((b) => b.textContent.includes(kindLabel)).click(); });
      await act(async () => { Array.from(list.host.querySelectorAll(".board-create-modal button")).find((b) => b.textContent.includes("Tạo bảng")).click(); await wait(30); });
    };
    await create(null, "  Board thử  ");
    const text1 = list.host.textContent;
    log(`U-22: tạo board khi đã chạm trần: ${text1.includes("tối đa số bảng") ? "báo đúng lý do" : "KHÔNG nói lý do"}${text1.includes("thử tải lại trang") ? " · vẫn bảo tải lại trang" : ""}`);
    if (!text1.includes("tối đa số bảng") || text1.includes("thử tải lại trang")) throw new Error("U-22: tạo board khi đã chạm trần không nói đúng lý do");
    createReply = { status: 429, error: "too_many_boards" };
    // Tạo lỗi thì tên vừa gõ còn nguyên trong ô khi mở hộp lần nữa; xoá trắng
    // tên thì board mang tên mặc định.
    await act(async () => { Array.from(list.host.querySelectorAll("button")).find((b) => b.textContent.includes("+ Bảng mới")).click(); });
    const keptName = list.host.querySelector(".board-create-name input").value;
    await act(async () => { esc(); });
    if (keptName.trim() !== "Board thử") throw new Error(`tạo board lỗi làm mất tên đã gõ: "${keptName}"`);
    await create("Game Design", "");
    if (createdKinds.join() !== "idea,game-design") throw new Error(`hộp Tạo board gửi sai loại board: ${createdKinds.join()}`);
    log(`hộp Tạo board gửi tên: ${JSON.stringify(createdNames)}`);
    if (createdNames.join("|") !== "Board thử|Bảng mới") throw new Error(`hộp Tạo board gửi sai tên board: ${JSON.stringify(createdNames)}`);
    if (!list.host.textContent.includes("quá nhiều bảng")) throw new Error("U-22: tạo board quá nhanh (429) không nói đúng lý do");
    const dismiss = list.host.querySelector(".board-action-error button");
    if (!dismiss) throw new Error("U-22: báo lỗi tạo board không có nút tắt");
    await act(async () => { dismiss.click(); });
    if (list.host.querySelector(".board-action-error")) throw new Error("U-22: bấm tắt mà báo lỗi vẫn còn");
    await list.done();
  } finally {
    globalThis.fetch = fetchBeforeList;
    window.prompt = realPrompt;
  }
  log("U-22: danh sách board báo đúng lý do khi không tạo được board, báo lỗi tắt được");

  // ── Hộp thoại và thông báo CỦA APP (lib/dialogs.js + DialogHost) ──────────
  // Thay window.confirm / alert / prompt. Từ đây trở xuống, gọi tới hộp của
  // trình duyệt khi đã có DialogHost là lỗi.
  const native = { confirm: window.confirm, alert: window.alert, prompt: window.prompt };
  let nativeCalls = 0;
  window.confirm = () => { nativeCalls += 1; return true; };
  window.alert = () => { nativeCalls += 1; };
  window.prompt = () => { nativeCalls += 1; return null; };
  const dialogBox = () => document.querySelector(".app-dialog");
  const dialogBtn = (kind) => dialogBox()?.querySelector(`[data-dialog-${kind}]`);
  const notices = () => Array.from(document.querySelectorAll(".app-notice"));
  // Phím thật đi từ phần tử đang focus lên window, không bắn thẳng vào window.
  const pressKey = (key) => (document.activeElement || document.body).dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  try {
    // Chưa có DialogHost trên trang: lùi về hộp của trình duyệt, câu hỏi không bị nuốt.
    if ((await confirmDialog({ title: "Hỏi thử" })) !== true || nativeCalls !== 1) throw new Error("chưa có DialogHost thì confirmDialog phải lùi về window.confirm");
    notify("Báo thử");
    if (nativeCalls !== 2) throw new Error("chưa có DialogHost thì notify phải lùi về window.alert");
    nativeCalls = 0;

    const dlg = await mount(<DialogHost />);
    let answer = null;
    const ask = async (options) => {
      answer = null;
      await act(async () => { confirmDialog(options).then((v) => { answer = v; }); await wait(20); });
    };
    // Việc không hoàn tác được: focus nằm ở Hủy, nút xác nhận mang chữ của việc đó.
    await ask({ title: "Xoá thật?", message: "Không hoàn tác được.", confirmLabel: "Xoá hẳn", danger: true });
    if (!dialogBox() || dialogBox().getAttribute("role") !== "alertdialog" || dialogBox().getAttribute("aria-modal") !== "true") throw new Error("confirmDialog phải mở hộp role=alertdialog, aria-modal");
    if (!dialogBox().textContent.includes("Xoá thật?") || !dialogBox().textContent.includes("Không hoàn tác được.")) throw new Error("hộp hỏi lại thiếu tiêu đề hoặc lời giải thích");
    if (dialogBtn("confirm").textContent !== "Xoá hẳn" || !dialogBtn("confirm").classList.contains("danger")) throw new Error("nút xác nhận phải mang chữ của việc sắp làm và kiểu nguy hiểm");
    if (dialogBtn("cancel").textContent !== "Hủy") throw new Error("nút hủy phải là \"Hủy\"");
    if (document.activeElement !== dialogBtn("cancel")) throw new Error("việc không hoàn tác được: focus phải nằm ở nút Hủy lúc hộp mở");
    // Esc = không. Phím không được lọt xuống phím tắt của board (nghe ở window).
    let leaked = 0;
    const onLeak = () => { leaked += 1; };
    window.addEventListener("keydown", onLeak);
    await act(async () => { pressKey("Delete"); pressKey("Escape"); await wait(20); });
    window.removeEventListener("keydown", onLeak);
    if (leaked !== 0) throw new Error(`hộp thoại đang mở mà ${leaked} phím vẫn lọt xuống phím tắt của board`);
    if (dialogBox() || answer !== false) throw new Error("Esc phải đóng hộp hỏi lại với câu trả lời là không");
    // Việc thường: focus ở nút xác nhận; Tab xoay vòng trong hộp; bấm xác nhận = có.
    await ask({ title: "Đổi loại?" });
    if (document.activeElement !== dialogBtn("confirm") || dialogBtn("confirm").textContent !== "Đồng ý") throw new Error("việc thường: focus phải ở nút xác nhận, chữ mặc định \"Đồng ý\"");
    await act(async () => { pressKey("Tab"); });
    if (document.activeElement !== dialogBtn("cancel")) throw new Error("Tab trong hộp thoại phải sang nút còn lại");
    await act(async () => { pressKey("Tab"); });
    if (document.activeElement !== dialogBtn("confirm")) throw new Error("Tab ở nút cuối phải quay về nút đầu, không lọt ra trang");
    await act(async () => { dialogBtn("confirm").click(); await wait(20); });
    if (dialogBox() || answer !== true) throw new Error("bấm nút xác nhận phải đóng hộp với câu trả lời là có");
    // Bấm nền = không; bấm trong hộp thì không đóng.
    await ask({ title: "Bấm nền?" });
    await act(async () => { pointerDownOn(dialogBox()); await wait(10); });
    if (!dialogBox()) throw new Error("bấm vào trong hộp hỏi lại không được đóng hộp");
    await act(async () => { pointerDownOn(document.querySelector(".app-dialog-overlay")); await wait(20); });
    if (dialogBox() || answer !== false) throw new Error("bấm nền phải đóng hộp hỏi lại với câu trả lời là không");
    // Hai câu hỏi liên tiếp: hỏi lần lượt, không chồng lên nhau, không mất câu nào.
    const answers = [];
    await act(async () => {
      confirmDialog({ title: "Câu một" }).then((v) => answers.push(["một", v]));
      confirmDialog({ title: "Câu hai" }).then((v) => answers.push(["hai", v]));
      await wait(20);
    });
    if (document.querySelectorAll(".app-dialog").length !== 1 || !dialogBox().textContent.includes("Câu một")) throw new Error("hai câu hỏi liên tiếp phải hiện lần lượt");
    await act(async () => { dialogBtn("confirm").click(); await wait(20); });
    if (!dialogBox()?.textContent.includes("Câu hai")) throw new Error("trả lời câu một xong phải hiện câu hai");
    await act(async () => { dialogBtn("cancel").click(); await wait(20); });
    if (JSON.stringify(answers) !== '[["một",true],["hai",false]]') throw new Error(`trả lời hai câu hỏi liên tiếp sai: ${JSON.stringify(answers)}`);

    // Thông báo: hiện ra, cùng một câu không lặp dòng, bấm × thì tắt.
    await act(async () => { notify("Ảnh vượt giới hạn 30MB."); notify("Ảnh vượt giới hạn 30MB."); notify("Đã chép.", { tone: "info" }); await wait(20); });
    if (notices().length !== 2) throw new Error(`cùng một câu thông báo không được lặp dòng (đang có ${notices().length})`);
    if (notices()[0].getAttribute("role") !== "alert" || notices()[1].getAttribute("role") !== "status") throw new Error("thông báo lỗi phải là role=alert, thông báo thường là role=status");
    if (dialogBox()) throw new Error("thông báo không được mở hộp thoại chặn thao tác");
    await act(async () => { notices()[0].querySelector(".app-notice-close").click(); await wait(20); });
    if (notices().length !== 1 || !notices()[0].textContent.includes("Đã chép.")) throw new Error("bấm × phải tắt đúng thông báo đó");
    await act(async () => { notices()[0].querySelector(".app-notice-close").click(); await wait(20); });

    // Hộp đưa chữ ra để chép: ô chỉ đọc, đã chọn sẵn cả dòng.
    let copied = null;
    await act(async () => { copyDialog({ title: "Chép liên kết", value: "http://x/idea-map/b1?card=7" }).then((v) => { copied = v; }); await wait(20); });
    const valueInput = dialogBox()?.querySelector("input");
    if (!valueInput || !valueInput.readOnly || valueInput.value !== "http://x/idea-map/b1?card=7") throw new Error("hộp chép phải có ô chỉ đọc chứa đúng dòng cần chép");
    if (document.activeElement !== valueInput || valueInput.selectionEnd - valueInput.selectionStart !== valueInput.value.length) throw new Error("hộp chép phải focus và chọn sẵn cả dòng");
    await act(async () => { pressKey("Escape"); await wait(20); });
    if (dialogBox() || copied !== false) throw new Error("Esc phải đóng hộp chép");

    // DialogHost rời trang lúc hộp đang mở: câu hỏi được trả lời "không", không treo.
    await ask({ title: "Còn đó không?" });
    await dlg.done();
    await act(async () => { await wait(20); });
    if (answer !== false || dialogBox()) throw new Error("DialogHost rời trang thì câu hỏi đang mở phải được trả lời là không");
    if (nativeCalls !== 0) throw new Error("đã có DialogHost mà vẫn gọi hộp của trình duyệt");
    log("hộp thoại của app: hỏi lại (Esc, bấm nền, Tab, focus, lần lượt), thông báo, hộp chép; không phím nào lọt xuống board");

    // Danh sách board: nút "⋯" có chữ thay hai nút "⇄" và "×"; đổi loại và xoá
    // hỏi lại bằng hộp của app.
    const fetchBeforeRows = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, opts) => {
      const method = opts?.method || "GET";
      if (String(url).endsWith("/api/boards") && method === "GET") {
        return { ok: true, status: 200, json: async () => [
          { id: "b1", name: "Bảng A", kind: "idea", role: "owner" },
          { id: "b2", name: "Bảng B", kind: "idea", role: "viewer" }
        ] };
      }
      if (/\/api\/boards(\/|$)/.test(String(url)) && method !== "GET") {
        calls.push({ method, url: String(url).replace(/^.*\/api/, ""), body: opts.body ? JSON.parse(opts.body) : null });
        return { ok: true, status: method === "POST" ? 201 : 200, json: async () => (method === "POST" ? { id: "n1" } : { ok: true }) };
      }
      return fetchBeforeRows(url, opts);
    };
    try {
      const page = await mount(<><DialogHost /><MemoryRouter><BoardList /></MemoryRouter></>);
      await act(async () => { await wait(30); });
      const rowButtons = () => Array.from(page.host.querySelectorAll(".board-row-menu > button"));
      const menuItems = () => Array.from(page.host.querySelectorAll('.board-row-menu-list [role="menuitem"]'));
      const item = (text) => menuItems().find((b) => b.textContent === text);
      if (rowButtons().length !== 1) throw new Error(`chỉ board mình làm chủ mới có nút "⋯" (đang có ${rowButtons().length})`);
      if (Array.from(page.host.querySelectorAll("button")).some((b) => ["⇄", "×"].includes(b.textContent.trim()))) throw new Error("dòng board không còn nút chỉ có biểu tượng ⇄ / ×");
      if (rowButtons()[0].getAttribute("aria-label") !== 'Thao tác với bảng "Bảng A"' || rowButtons()[0].getAttribute("aria-expanded") !== "false") throw new Error("nút ⋯ phải có nhãn nói rõ board nào và aria-expanded");
      const openMenu = async () => { await act(async () => { rowButtons()[0].click(); await wait(20); }); };
      await openMenu();
      if (menuItems().map((b) => b.textContent).join("|") !== "Chuyển thành Game Design|Xoá bảng") throw new Error(`menu ⋯ sai mục: ${menuItems().map((b) => b.textContent).join("|")}`);
      if (document.activeElement !== menuItems()[0]) throw new Error("mở menu ⋯ thì focus phải vào mục đầu");
      await act(async () => { pressKey("ArrowDown"); });
      if (document.activeElement !== menuItems()[1]) throw new Error("mũi tên xuống phải sang mục kế trong menu ⋯");
      await act(async () => { pressKey("Escape"); await wait(20); });
      if (menuItems().length || document.activeElement !== rowButtons()[0]) throw new Error("Esc phải đóng menu ⋯ và trả focus về nút");
      await openMenu();
      await act(async () => { pointerDownOn(page.host.querySelector(".board-row-name")); await wait(20); });
      if (menuItems().length) throw new Error("bấm ra ngoài phải đóng menu ⋯");

      // Xoá: hỏi lại bằng hộp của app; Hủy thì không gọi server.
      await openMenu();
      await act(async () => { item("Xoá bảng").click(); await wait(20); });
      if (menuItems().length) throw new Error("chọn một mục thì menu ⋯ phải đóng");
      if (!dialogBox()?.textContent.includes('Xoá bảng "Bảng A"?') || !dialogBtn("confirm").classList.contains("danger")) throw new Error("xoá board phải hỏi lại bằng hộp của app, có tên board");
      await act(async () => { dialogBtn("cancel").click(); await wait(30); });
      if (calls.length || !page.host.textContent.includes("Bảng A")) throw new Error("Hủy mà board vẫn bị xoá");
      if (document.activeElement !== rowButtons()[0]) throw new Error("đóng hộp hỏi lại thì focus phải về nút ⋯ của dòng đó, không rơi ra đầu trang");
      // Đổi loại: hỏi lại, đồng ý thì gọi server và dòng đổi nhãn loại.
      await openMenu();
      await act(async () => { item("Chuyển thành Game Design").click(); await wait(20); });
      if (!dialogBox()?.textContent.includes('Chuyển "Bảng A" thành Game Design?')) throw new Error("đổi loại board phải hỏi lại bằng hộp của app");
      await act(async () => { dialogBtn("confirm").click(); await wait(40); });
      if (JSON.stringify(calls) !== '[{"method":"PATCH","url":"/boards/b1/kind","body":{"kind":"game-design"}}]') throw new Error(`đổi loại gọi server sai: ${JSON.stringify(calls)}`);
      await openMenu();
      if (!item("Chuyển thành Bảng thường")) throw new Error("đổi loại xong thì mục trong menu phải đổi chiều");
      await act(async () => { item("Xoá bảng").click(); await wait(20); });
      await act(async () => { dialogBtn("confirm").click(); await wait(40); });
      if (calls.length !== 2 || calls[1].method !== "DELETE" || calls[1].url !== "/boards/b1") throw new Error(`xoá board gọi server sai: ${JSON.stringify(calls)}`);
      if (page.host.textContent.includes("Bảng A") || !page.host.textContent.includes("Bảng B")) throw new Error("xoá xong thì đúng dòng đó phải rời danh sách");
      await page.done();
      if (nativeCalls !== 0) throw new Error("danh sách board vẫn gọi hộp của trình duyệt");
      log("danh sách board: menu ⋯ có chữ (đổi loại, xoá), hỏi lại bằng hộp của app, Hủy thì không gọi server");

      // Bảng mẫu trong hộp tạo board: mặc định bảng trống; mẫu theo loại board;
      // đổi loại thì bỏ mẫu của loại kia; gửi kèm ngôn ngữ đang dùng.
      const createWith = async (steps) => {
        calls.length = 0;
        const fresh = await mount(<MemoryRouter><BoardList /></MemoryRouter>);
        await act(async () => { Array.from(fresh.host.querySelectorAll("button")).find((b) => b.textContent.includes("+ Bảng mới")).click(); });
        const opts = () => Array.from(fresh.host.querySelectorAll(".board-start-opt"));
        const picked = () => opts().filter((b) => b.getAttribute("aria-checked") === "true").map((b) => b.dataset.template).join();
        await steps({
          opts, picked,
          note: () => fresh.host.querySelector(".board-start-note").textContent,
          pick: async (id) => { await act(async () => { opts().find((b) => b.dataset.template === id).click(); }); },
          kind: async (label) => { await act(async () => { Array.from(fresh.host.querySelectorAll(".board-kind")).find((b) => b.textContent.includes(label)).click(); }); }
        });
        await act(async () => { Array.from(fresh.host.querySelectorAll(".board-create-modal button")).find((b) => b.textContent.includes("Tạo bảng")).click(); await wait(30); });
        await fresh.done();
        return calls[0]?.body;
      };
      const blank = await createWith(async ({ opts, picked }) => {
        if (opts().map((b) => b.dataset.template).join() !== "blank,starter") throw new Error(`Bảng thường phải có: bảng trống + bảng mẫu (đang có ${opts().map((b) => b.dataset.template).join()})`);
        if (picked() !== "blank") throw new Error("mặc định phải là bảng trống");
      });
      if (blank.template !== "" || blank.kind !== "idea" || blank.locale !== "vi") throw new Error(`tạo bảng trống gửi sai: ${JSON.stringify(blank)}`);
      const starter = await createWith(async ({ pick, picked, note }) => {
        const before = note();
        await pick("starter");
        if (picked() !== "starter" || note() === before) throw new Error("chọn bảng mẫu phải đổi lựa chọn và dòng mô tả");
      });
      if (starter.template !== "starter" || starter.kind !== "idea") throw new Error(`tạo bảng mẫu gửi sai: ${JSON.stringify(starter)}`);
      const level = await createWith(async ({ pick, kind, opts, picked }) => {
        await pick("starter");
        await kind("Game Design");
        if (picked() !== "blank") throw new Error("đổi loại board phải bỏ mẫu của loại kia");
        if (opts().map((b) => b.dataset.template).join() !== "blank,combat,level,economy") throw new Error(`Game Design phải có ba mẫu (đang có ${opts().map((b) => b.dataset.template).join()})`);
        await pick("level");
      });
      if (level.template !== "level" || level.kind !== "game-design") throw new Error(`tạo board Game Design từ mẫu gửi sai: ${JSON.stringify(level)}`);
      log("hộp tạo board: bảng trống mặc định, bảng mẫu theo loại board, gửi kèm template + locale");
    } finally {
      globalThis.fetch = fetchBeforeRows;
    }

    // Khôi phục bản lưu: hỏi lại bằng hộp của app, và cú bấm trong hộp không
    // được tính là "bấm ra ngoài" mà đóng panel Bản lưu phía sau.
    let restored = [], snapClosed = 0;
    const snapPanel = await mount(<><DialogHost /><BoardSnapshotsPanel
      snapshots={[{ id: "s1", label: "Trước playtest", createdAt: "2026-12-01T00:00:00.000Z", createdBy: "a@example.com" }]}
      loading={false} canEdit onCreate={() => {}} onRestore={async (id) => { restored.push(id); }} onClose={() => { snapClosed += 1; }}
    /></>);
    const restoreBtn = () => Array.from(snapPanel.host.querySelectorAll(".snapshot-item button")).find((b) => b.textContent === "Khôi phục");
    await act(async () => { restoreBtn().click(); await wait(20); });
    if (!dialogBox()?.textContent.includes("Khôi phục bản lưu “Trước playtest”?")) throw new Error("khôi phục bản lưu phải hỏi lại bằng hộp của app");
    await act(async () => { pointerDownOn(dialogBtn("cancel")); dialogBtn("cancel").click(); await wait(20); });
    if (restored.length || snapClosed) throw new Error("Hủy khôi phục mà vẫn khôi phục, hoặc panel Bản lưu bị đóng theo");
    await act(async () => { restoreBtn().click(); await wait(20); });
    await act(async () => { pointerDownOn(dialogBtn("confirm")); dialogBtn("confirm").click(); await wait(30); });
    if (restored.join() !== "s1" || snapClosed) throw new Error(`đồng ý khôi phục phải gọi đúng một lần và giữ panel mở (gọi: ${restored.join()}, đóng: ${snapClosed})`);
    await snapPanel.done();
    if (nativeCalls !== 0) throw new Error("panel Bản lưu vẫn gọi hộp của trình duyệt");
    log("bản lưu: khôi phục hỏi lại bằng hộp của app, panel phía sau không bị đóng");
  } finally {
    Object.assign(window, native);
  }

  // U-23: tải danh sách lỗi thì phải nói là lỗi, không giả làm danh sách rỗng
  // ("Chưa có bản lưu", "Chưa mời ai") — người dùng tưởng mình mất dữ liệu.
  const snap = await mount(<BoardSnapshotsPanel snapshots={null} loading={false} canEdit onCreate={() => {}} onRestore={() => {}} onClose={() => {}} />);
  const snapText = snap.host.textContent;
  log(`U-23: tải snapshot lỗi: ${snapText.includes("Chưa có bản lưu") ? "HIỆN 'Chưa có bản lưu'" : snapText.includes("Không tải được") ? "báo lỗi tải" : "không báo gì"}`);
  if (snapText.includes("Chưa có bản lưu") || !snapText.includes("Không tải được")) throw new Error("U-23: tải snapshot lỗi mà panel báo như chưa có snapshot nào");
  await snap.done();
  const fetchBeforeMembers = globalThis.fetch;
  globalThis.fetch = async (url, opts) => String(url).endsWith("/members") ? { ok: false, status: 500, json: async () => ({}) } : fetchBeforeMembers(url, opts);
  try {
    const inv = await mount(<InviteModal boardId="b1" onClose={() => {}} />);
    await act(async () => { await wait(30); });
    const invText = inv.host.textContent;
    log(`U-23: tải thành viên lỗi: ${invText.includes("Chưa mời ai") ? "HIỆN 'Chưa mời ai'" : invText.includes("Không tải được") ? "báo lỗi tải" : "không báo gì"}`);
    if (invText.includes("Chưa mời ai") || !invText.includes("Không tải được")) throw new Error("U-23: tải danh sách thành viên lỗi mà hộp mời báo như chưa mời ai");
    await inv.done();
  } finally {
    globalThis.fetch = fetchBeforeMembers;
  }
  log("U-23: snapshot và thành viên tải lỗi thì báo lỗi, không giả làm danh sách rỗng");

  // U-25: Calculator bắt Ctrl+Z ở cả trang. Đang gõ trong một ô thì Ctrl+Z phải
  // lùi phần vừa gõ của ô đó — trước đây: trang trống lịch sử thì không làm gì
  // (và chặn luôn undo của trình duyệt); vừa thêm dòng thì xoá cả dòng.
  const fetchBeforeCalc = globalThis.fetch;
  globalThis.fetch = async (url, opts) => String(url).includes("/api/calculator")
    ? { ok: true, status: 200, json: async () => (opts?.method === "PUT" ? { ok: true } : { budget: 100, nextStatId: 2, stats: [{ id: 1, name: "HP", cost: 1, a: 0, b: 0 }], savedAt: null }) }
    : fetchBeforeCalc(url, opts);
  try {
    const calc = await mount(<MemoryRouter><Calculator /></MemoryRouter>);
    await act(async () => { await wait(30); });
    const nameInputs = () => Array.from(calc.host.querySelectorAll(".ledger input[type=text]"));
    const typeInto = async (el, value) => {
      await act(async () => {
        el.dispatchEvent(new window.FocusEvent("focusin", { bubbles: true }));
        el.focus();
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(el, value);
        el.dispatchEvent(new window.Event("input", { bubbles: true }));
      });
    };
    const ctrlZ = async (el) => { await act(async () => { el.dispatchEvent(new window.KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true })); await wait(10); }); };
    // Ca 1: trang mới, gõ tên rồi Ctrl+Z ngay trong ô.
    await typeInto(nameInputs()[0], "HP tối đa");
    await ctrlZ(nameInputs()[0]);
    log(`U-25: trang mới, gõ "HP tối đa" rồi Ctrl+Z trong ô: ô còn "${nameInputs()[0].value}"`);
    if (nameInputs()[0].value !== "HP") throw new Error("U-25: Ctrl+Z trong ô không lùi phần vừa gõ");
    // Ca 2: thêm một dòng, gõ tên dòng mới, Ctrl+Z: chỉ lùi tên, dòng vẫn còn.
    await act(async () => { Array.from(calc.host.querySelectorAll("button")).find((b) => b.textContent.includes("+ Thêm chỉ số")).click(); });
    const rowsBefore = nameInputs().length;
    await typeInto(nameInputs()[rowsBefore - 1], "Giáp");
    await ctrlZ(nameInputs()[rowsBefore - 1]);
    log(`U-25: thêm dòng, gõ "Giáp" rồi Ctrl+Z: ${nameInputs().length} dòng (trước ${rowsBefore}) · ô cuối "${nameInputs()[nameInputs().length - 1]?.value}"`);
    if (nameInputs().length !== rowsBefore) throw new Error("U-25: Ctrl+Z khi đang gõ trong dòng mới xoá luôn cả dòng");
    await calc.done();
  } finally {
    globalThis.fetch = fetchBeforeCalc;
  }
  log("U-25: Ctrl+Z trong ô của Calculator lùi phần vừa gõ của ô đó");

  // P3 đăng nhập: (1) script Google bị chặn / mất mạng thì KHÔNG được hiện
  // "Đăng nhập thất bại" ngay khi mở trang — người dùng chưa làm gì, và đăng
  // nhập bằng mật khẩu vẫn dùng được; (2) đang chờ server sau khi chọn tài khoản
  // Google thì phải có trạng thái đang đăng nhập.
  const fetchBeforeLogin = globalThis.fetch;
  let releaseGoogle;
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes("/api/auth/me")) return { ok: false, status: 401, json: async () => ({}) };
    if (String(url).includes("/api/auth/google")) { await new Promise((r) => { releaseGoogle = r; }); return { ok: false, status: 500, json: async () => ({}) }; }
    return fetchBeforeLogin(url, opts);
  };
  try {
    document.querySelectorAll('script[src*="accounts.google.com/gsi"]').forEach((el) => el.remove());
    delete window.google;
    const login = await mount(<AuthProvider><LoginGate /></AuthProvider>);
    await act(async () => { await wait(20); });
    await act(async () => { document.querySelector('script[src*="accounts.google.com/gsi"]')?.dispatchEvent(new window.Event("error")); await wait(20); });
    const t1 = login.host.textContent;
    log(`đăng nhập: script Google không tải được: ${t1.includes("Đăng nhập thất bại") ? "HIỆN 'Đăng nhập thất bại' ngay" : "không báo thất bại"} · ${t1.includes("mật khẩu") ? "vẫn mời dùng mật khẩu" : "?"}`);
    if (t1.includes("Đăng nhập thất bại")) throw new Error("script Google không tải được mà hiện 'Đăng nhập thất bại' khi người dùng chưa làm gì");
    if (!t1.includes("Không tải được đăng nhập Google")) throw new Error("script Google không tải được mà không nói gì về nút Google");
    await login.done();

    let googleCallback = null;
    window.google = { accounts: { id: { initialize: ({ callback }) => { googleCallback = callback; }, renderButton: () => {} } } };
    const login2 = await mount(<AuthProvider><LoginGate /></AuthProvider>);
    await act(async () => { await wait(20); });
    if (!googleCallback) throw new Error("LoginGate không khởi tạo Google Sign-In (kiểm sai chỗ)");
    let pending;
    await act(async () => { pending = googleCallback({ credential: "x.eyJlbWFpbCI6ImFAYi5jIn0.y" }); await wait(20); });
    const busy = login2.host.textContent.includes("Đang đăng nhập");
    log(`đăng nhập Google, đang chờ server: ${busy ? "có trạng thái đang đăng nhập" : "KHÔNG có trạng thái nào"}`);
    await act(async () => { releaseGoogle?.(); await pending; await wait(20); });
    if (!busy) throw new Error("đang chờ server sau khi chọn tài khoản Google mà không có trạng thái đang đăng nhập");
    await login2.done();
  } finally {
    globalThis.fetch = fetchBeforeLogin;
    delete window.google;
  }
  log("đăng nhập: Google không tải được thì không báo thất bại; chờ server thì hiện đang đăng nhập");

  // PR E trợ năng: hộp thoại phải là role="dialog" aria-modal, đưa focus vào
  // trong, và Tab không được lọt ra board phía sau.
  const checkDialog = async (name, el) => {
    const dlg = document.querySelector('[role="dialog"][aria-modal="true"]');
    if (!dlg) throw new Error(`${name}: không có role="dialog" aria-modal="true"`);
    if (!dlg.contains(document.activeElement)) throw new Error(`${name}: mở ra mà focus không ở trong hộp`);
    const focusables = Array.from(dlg.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]"));
    const last = focusables[focusables.length - 1];
    last.focus();
    await act(async () => { last.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true })); });
    if (document.activeElement !== focusables[0]) throw new Error(`${name}: Tab ở phần tử cuối không quay về phần tử đầu của hộp (focus lọt ra ngoài)`);
    void el;
  };
  const fetchBeforeA11y = globalThis.fetch;
  globalThis.fetch = async (url, opts) => String(url).endsWith("/members") ? { ok: true, status: 200, json: async () => [] } : fetchBeforeA11y(url, opts);
  try {
    const inv = await mount(<InviteModal boardId="b1" onClose={() => {}} />);
    await act(async () => { await wait(30); });
    await checkDialog("hộp Mời thành viên", inv.host);
    await inv.done();
  } finally {
    globalThis.fetch = fetchBeforeA11y;
  }
  const cap = await mount(<CaptureOverlay captureOpen captureText="" confirmCapture={() => {}} setCaptureOpen={() => {}} setCaptureText={() => {}} />);
  await act(async () => { await wait(20); });
  await checkDialog("hộp Nhập nhanh", cap.host);
  await cap.done();
  log("trợ năng: hộp Mời thành viên và Nhập nhanh là dialog, giữ focus bên trong");
  return true;
}
