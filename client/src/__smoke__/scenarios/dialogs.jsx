// Hộp thoại và menu nhỏ ngoài canvas: phải đóng được bằng Esc và bằng cú bấm
// ra ngoài như mọi popover khác (PR B: hộp tạo board, mời thành viên, menu
// thêm thẻ Game Design trên thanh công cụ). Dựng riêng từng component.
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "@lingui/react";
import { i18n } from "../../lib/i18n.js";
import ToolRail from "../../components/ToolRail.jsx";
import InviteModal from "../../components/InviteModal.jsx";
import BoardList from "../../pages/BoardList.jsx";
import CommentsPopover from "../../components/board/CommentsPopover.jsx";
import AuthGate from "../../components/AuthGate.jsx";
import BoardSnapshotsPanel from "../../components/game-design/BoardSnapshotsPanel.jsx";
import Calculator from "../../pages/Calculator.jsx";
import LoginGate from "../../components/LoginGate.jsx";
import CaptureOverlay from "../../components/board/CaptureOverlay.jsx";
import { AuthProvider } from "../../context/AuthContext.jsx";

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
  // Menu thêm thẻ Game Design trên thanh công cụ: trước đây chỉ đóng khi bấm
  // lại đúng nút đó hoặc chọn một loại thẻ.
  const rail = await mount(<ToolRail mode="select" tool="pen" placeTool={null} canEdit linkMode={false} gameDesign
    onGameTemplate={() => {}} onMode={() => {}} onTool={() => {}} onPlace={() => {}} onToggleLink={() => {}} onCapture={() => {}} />);
  const gdBtn = () => rail.host.querySelector('.tool-btn[title="Thêm thẻ Game Design"]');
  const menuOpen = () => !!rail.host.querySelector(".tool-gd-menu");
  if (!gdBtn()) throw new Error("không thấy nút Thêm thẻ Game Design trên thanh công cụ");
  await act(async () => { gdBtn().click(); });
  if (!menuOpen()) throw new Error("bấm nút Thêm thẻ Game Design không mở menu");
  await act(async () => { pointerDownOn(document.body); });
  if (menuOpen()) throw new Error("menu Thêm thẻ Game Design không đóng khi bấm ra ngoài");
  await act(async () => { gdBtn().click(); });
  await act(async () => { esc(); });
  if (menuOpen()) throw new Error("menu Thêm thẻ Game Design không đóng bằng Esc");
  await act(async () => { gdBtn().click(); });
  const otherTool = Array.from(rail.host.querySelectorAll(".tool-btn")).find((b) => b !== gdBtn() && !b.disabled);
  await act(async () => { pointerDownOn(otherTool); otherTool.click(); });
  if (menuOpen()) throw new Error("menu Thêm thẻ Game Design không đóng khi bấm sang nút khác trên thanh");
  await rail.done();
  log("menu Thêm thẻ Game Design: đóng khi bấm ra ngoài, bấm nút khác trên thanh, và Esc");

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
    const newBtn = () => Array.from(list.host.querySelectorAll("button")).find((b) => b.textContent.includes("+ Board mới"));
    const modal = () => list.host.querySelector(".board-create-modal");
    await act(async () => { newBtn().click(); });
    if (!modal()) throw new Error("bấm + Board mới không mở hộp tạo board");
    await act(async () => { esc(); });
    if (modal()) throw new Error("hộp Tạo board mới không đóng bằng Esc");
    await act(async () => { newBtn().click(); });
    await act(async () => { pointerDownOn(modal().querySelector(".board-kind")); });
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
  globalThis.fetch = async (url, opts) => {
    if (String(url).endsWith("/api/boards") && opts?.method === "POST") return { ok: false, status: createReply.status, json: async () => ({ error: createReply.error }) };
    if (String(url).endsWith("/api/boards")) return { ok: true, status: 200, json: async () => [] };
    return fetchBeforeList(url, opts);
  };
  const realPrompt = window.prompt;
  window.prompt = () => "Board thử";
  try {
    const list = await mount(<MemoryRouter><BoardList /></MemoryRouter>);
    const create = async () => {
      await act(async () => { Array.from(list.host.querySelectorAll("button")).find((b) => b.textContent.includes("+ Board mới")).click(); });
      await act(async () => { Array.from(list.host.querySelectorAll(".board-create-modal button")).find((b) => b.textContent.includes("Tạo board")).click(); await wait(30); });
    };
    await create();
    const text1 = list.host.textContent;
    log(`U-22: tạo board khi đã chạm trần: ${text1.includes("tối đa số board") ? "báo đúng lý do" : "KHÔNG nói lý do"}${text1.includes("thử tải lại trang") ? " · vẫn bảo tải lại trang" : ""}`);
    if (!text1.includes("tối đa số board") || text1.includes("thử tải lại trang")) throw new Error("U-22: tạo board khi đã chạm trần không nói đúng lý do");
    createReply = { status: 429, error: "too_many_boards" };
    await create();
    if (!list.host.textContent.includes("quá nhiều board")) throw new Error("U-22: tạo board quá nhanh (429) không nói đúng lý do");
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

  // U-23: tải danh sách lỗi thì phải nói là lỗi, không giả làm danh sách rỗng
  // ("Chưa có snapshot", "Chưa mời ai") — người dùng tưởng mình mất dữ liệu.
  const snap = await mount(<BoardSnapshotsPanel snapshots={null} loading={false} canEdit onCreate={() => {}} onRestore={() => {}} onClose={() => {}} />);
  const snapText = snap.host.textContent;
  log(`U-23: tải snapshot lỗi: ${snapText.includes("Chưa có snapshot") ? "HIỆN 'Chưa có snapshot'" : snapText.includes("Không tải được") ? "báo lỗi tải" : "không báo gì"}`);
  if (snapText.includes("Chưa có snapshot") || !snapText.includes("Không tải được")) throw new Error("U-23: tải snapshot lỗi mà panel báo như chưa có snapshot nào");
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
