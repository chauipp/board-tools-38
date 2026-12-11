// Hai lớp Làm / Chơi (shared/board-layers.js): chuyển lớp, thanh độ mờ, rê/bấm
// (chuột) và chạm hai lần (cảm ứng) để thêm thẻ/dây vào lớp, tạo mới theo lớp,
// số trên dây chơi, dây quay lại, điểm bắt đầu và "Bỏ khỏi lớp Chơi".
//
// Fixture (smoke-run.mjs): thẻ A (cả hai lớp), B và C (kiểu cũ, không có field
// lớp = lớp Làm); dây 1: A→B, dây 2: B→C, đều kiểu cũ.
import { act } from "react-dom/test-utils";
import { mountBoard, mouse, pointer, setRangeValue } from "../harness.jsx";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (message) => { throw new Error("layers: " + message); };

export async function run(log) {
  await mountBoard();
  await act(async () => { await wait(50); });

  const canvas = () => document.querySelector(".canvas");
  const card = (id) => document.querySelector(`.idea-card[data-id="${id}"]`);
  const edgeHit = (id) => document.querySelector(`.edge-layer .hit[data-edge-id="${id}"]`);
  const edgeG = (id) => edgeHit(id)?.closest("g.edge");
  const badge = (id) => document.querySelector(`.play-badge[data-play-badge="${id}"]`);
  const badgeText = (id) => badge(id)?.querySelector("text")?.textContent ?? null;
  const hint = () => document.querySelector(".layer-add-hint .layer-add-text")?.textContent ?? null;
  const lastPut = () => globalThis.__puts[globalThis.__puts.length - 1];
  const putCount = () => globalThis.__puts.length;
  const layerBtn = (layer) => document.querySelector(`.layer-switch-btn[data-layer="${layer}"]`);
  const settle = async (ms = 60) => { await act(async () => { await wait(ms); }); };
  const click = async (el, opts = {}) => {
    await act(async () => {
      pointer("pointerdown", 10, 10, el, opts);
      pointer("pointerup", 10, 10, el, opts);
      el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, clientX: 10, clientY: 10, button: 0 }));
      await wait(60);
    });
  };
  const hover = async (el) => {
    await act(async () => {
      pointer("pointerover", 10, 10, el);
      el.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body }));
      await wait(20);
    });
  };
  const unhover = async (el) => {
    await act(async () => {
      pointer("pointerout", 10, 10, el, { relatedTarget: document.body });
      el.dispatchEvent(new window.MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
      await wait(20);
    });
  };

  // ── 1. Mặc định: chế độ Làm, không có gì mờ, không lưu gì ───────────────
  if (!layerBtn("work") || !layerBtn("play")) fail("thanh trên phải có công tắc Làm / Chơi");
  if (!canvas().classList.contains("layer-work")) fail("mặc định phải là chế độ Làm");
  if (layerBtn("work").getAttribute("aria-pressed") !== "true") fail("nút Làm phải đang bật");
  for (const id of [1, 2, 3]) if (!card(id).classList.contains("in-work")) fail(`thẻ ${id} phải thuộc lớp Làm`);
  if (!card(1).classList.contains("in-play") || card(2).classList.contains("in-play")) fail("chỉ thẻ A thuộc lớp Chơi lúc đầu");
  if (document.querySelector(".play-badge")) fail("chưa có dây chơi thì không có vòng số");
  if (document.querySelector(".layer-dim")) fail("ở chế độ Làm không có gì bị mờ nên không được hiện thanh độ mờ");

  // ── 2. Chuyển sang chế độ Chơi: tuỳ chọn cá nhân, KHÔNG lưu vào board ────
  await click(layerBtn("play"));
  if (!canvas().classList.contains("layer-play") || canvas().classList.contains("layer-work")) fail("bấm Chơi phải đổi class của .canvas");
  if (localStorage.getItem("boardtools.layerMode") !== "play") fail("chế độ phải được ghi nhớ ở localStorage");
  if (putCount() !== 0) fail("chuyển lớp không được lưu gì lên board");
  log("chuyển sang chế độ Chơi: .canvas.layer-play, ghi nhớ cục bộ, 0 PUT");

  // Thanh độ mờ: 8–60%, mặc định 22%, đổi biến --layer-dim trên .canvas.
  const slider = document.querySelector(".layer-dim input[type=range]");
  if (!slider || slider.min !== "8" || slider.max !== "60" || slider.value !== "22") fail("thanh độ mờ phải là 8–60, mặc định 22");
  if (canvas().style.getPropertyValue("--layer-dim") !== "0.22") fail("--layer-dim mặc định phải là 0.22");
  await act(async () => { setRangeValue(slider, 40); await wait(20); });
  if (canvas().style.getPropertyValue("--layer-dim") !== "0.4") fail("kéo thanh độ mờ phải đổi --layer-dim");
  if (localStorage.getItem("boardtools.layerDim") !== "40") fail("độ mờ phải được ghi nhớ ở localStorage");
  if (putCount() !== 0) fail("đổi độ mờ không được lưu gì lên board");

  // ── 3. Thẻ mờ chỉ thêm vào lớp được: không kéo, không sửa, không menu ────
  const xOf = (id) => card(id).style.left;
  const bLeft = xOf(2);
  await act(async () => {
    mouse("mousedown", 320, 20, card(2));
    mouse("mousemove", 420, 120);
    await wait(30);
    mouse("mouseup", 420, 120);
    await wait(40);
  });
  if (xOf(2) !== bLeft) fail("thẻ mờ không được kéo đi");
  if (card(2).classList.contains("selected")) fail("thẻ mờ không được chọn");
  await act(async () => { card(2).dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true })); await wait(30); });
  if (document.querySelector(".idea-card.quick-edit")) fail("nhấp đúp thẻ mờ không được mở sửa nhanh");
  const menuEv = new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true });
  await act(async () => { card(2).dispatchEvent(menuEv); await wait(30); });
  if (document.querySelector(".color-menu, .badge-editor")) fail("chuột phải lên thẻ mờ không được mở menu");
  if (putCount() !== 0) fail("thao tác bị chặn trên thẻ mờ không được lưu gì");

  // ── 4. Rê vào THẺ mờ: chỉ thẻ đó nổi lên, không dây nào; bấm thì thêm thẻ ──
  await hover(card(3));
  if (!card(3).classList.contains("layer-hot")) fail("rê vào thẻ mờ thì thẻ phải nổi lên");
  if (card(2).classList.contains("layer-hot")) fail("rê vào thẻ C không được làm thẻ B nổi lên");
  if (document.querySelector(".edge-layer .edge.layer-hot")) fail("rê vào thẻ không được chọn dây nào");
  if (hint() !== "Bấm để thêm vào lớp Chơi") fail(`gợi ý sai: "${hint()}"`);
  await click(card(3));
  if (!card(3).classList.contains("in-play")) fail("bấm thẻ mờ phải thêm nó vào lớp Chơi");
  let put = lastPut();
  if (JSON.stringify(put.nodes.find((n) => n.id === 3).layers) !== '["work","play"]') fail("thẻ C phải lưu layers = [work, play]");
  if (put.nodes.find((n) => n.id === 2).layers !== undefined) fail("thêm thẻ C không được đụng tới thẻ B");
  if (put.edges.some((e) => e.layers !== undefined)) fail("thêm thẻ KHÔNG kéo theo dây nào");
  if (card(3).classList.contains("layer-hot") || hint()) fail("thẻ đã vào lớp thì thôi nổi và hết gợi ý");
  await unhover(card(3));
  log("rê + bấm thẻ mờ C: chỉ thẻ C vào lớp Chơi, không dây nào theo");

  // ── 5. Rê vào DÂY mờ: dây và HAI thẻ đầu mút nổi lên; bấm thì thêm cả ba ──
  await hover(edgeHit(1));
  if (!edgeG(1).classList.contains("layer-hot")) fail("rê vào dây mờ thì dây phải nổi lên");
  if (!card(1).classList.contains("layer-hot") || !card(2).classList.contains("layer-hot")) fail("rê vào dây mờ thì hai thẻ đầu mút phải nổi lên");
  if (card(3).classList.contains("layer-hot")) fail("thẻ không phải đầu mút không được nổi lên");
  if (hint() !== "Bấm để thêm dây nối và hai thẻ vào lớp Chơi") fail(`gợi ý dây sai: "${hint()}"`);
  if (document.querySelector(".edge-handle-layer")) fail("dây mờ không được có tay cầm đầu dây");
  await click(edgeHit(1));
  put = lastPut();
  if (JSON.stringify(put.edges.find((e) => e.id === 1).layers) !== '["work","play"]') fail("dây 1 phải lưu layers = [work, play]");
  if (JSON.stringify(put.nodes.find((n) => n.id === 2).layers) !== '["work","play"]') fail("thêm dây phải thêm cả thẻ B (đầu mút)");
  if (put.edges.find((e) => e.id === 2).layers !== undefined) fail("dây 2 không được đổi");
  // Luật 1: dây chơi đầu tiên từ thẻ chưa có dây chơi đi vào → thẻ đó là Bắt đầu.
  if (put.playStartId !== 1) fail(`dây chơi đầu tiên phải tự đặt điểm bắt đầu = thẻ A, nhận ${put.playStartId}`);
  if (badgeText(1) !== "1") fail(`dây A→B phải mang số 1, nhận ${badgeText(1)}`);
  if (!edgeG(1).querySelector(".visible.play")?.getAttribute("marker-end")) fail("dây chơi phải có mũi tên");
  if (!card(1).classList.contains("play-start") || !card(1).querySelector(".play-start-flag")) fail("thẻ A phải mang cờ Bắt đầu");
  if (document.querySelector(".idea-card .play-badge")) fail("không được có huy hiệu số trên thẻ");
  await unhover(edgeHit(1));
  log("rê + bấm dây mờ A→B: dây và thẻ B vào lớp Chơi, A tự thành Bắt đầu, dây mang số 1");

  // ── 6. Cảm ứng: chạm lần đầu để nhắm, chạm lần nữa để thêm ──────────────
  const touch = { pointerType: "touch", pointerId: 7 };
  const before = putCount();
  await click(edgeHit(2), touch);
  if (putCount() !== before) fail("chạm lần đầu chỉ nhắm, chưa thêm");
  if (!edgeG(2).classList.contains("layer-hot")) fail("chạm vào dây mờ phải làm nó nổi lên (không cần hover)");
  if (hint() !== "Chạm lần nữa để thêm dây nối và hai thẻ vào lớp Chơi") fail(`gợi ý cảm ứng sai: "${hint()}"`);
  // Chạm ra chỗ khác thì thôi nhắm.
  await click(card(1), touch);
  if (edgeG(2).classList.contains("layer-hot") || hint()) fail("chạm chỗ khác phải thôi nhắm");
  await click(edgeHit(2), touch);
  await click(edgeHit(2), touch);
  put = lastPut();
  if (JSON.stringify(put.edges.find((e) => e.id === 2).layers) !== '["work","play"]') fail("chạm hai lần phải thêm dây 2 vào lớp Chơi");
  if (badgeText(1) !== "1" || badgeText(2) !== "2") fail(`A→B→C phải là 1, 2 — nhận ${badgeText(1)}, ${badgeText(2)}`);
  log("cảm ứng: chạm để nhắm, chạm lần nữa để thêm; A→B→C mang số 1, 2");

  // ── 7. Tạo mới ở chế độ Chơi: thẻ và dây mới chỉ thuộc lớp Chơi ─────────
  const dot = card(3).querySelector(".connector-zone.right .connector-dot");
  await act(async () => { mouse("mousedown", 215, 355, dot); mouse("mouseup", 215, 355); await wait(80); });
  put = lastPut();
  const made = put.nodes[put.nodes.length - 1];
  const madeEdge = put.edges[put.edges.length - 1];
  if (made.id === 3 || JSON.stringify(made.layers) !== '["play"]') fail("thẻ tạo ở chế độ Chơi phải chỉ thuộc lớp Chơi");
  if (JSON.stringify(madeEdge.layers) !== '["play"]' || madeEdge.from !== 3 || madeEdge.to !== made.id) fail("dây tạo ở chế độ Chơi phải là dây chơi C→thẻ mới");
  if (madeEdge.relation !== undefined) fail("dây chơi không mang relation của lớp Làm");
  // Thẻ mới mở sẵn ô sửa: đóng lại để các bước sau bấm được.
  await act(async () => { document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); document.activeElement?.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(60); });
  if (badgeText(madeEdge.id) !== "3") fail(`dây C→thẻ mới phải mang số 3, nhận ${badgeText(madeEdge.id)}`);

  // Kéo dây từ thẻ mới về B: đóng vòng lặp → dây quay lại, nét đứt đỏ, không số.
  const backDot = card(made.id).querySelector(".connector-zone.left .connector-dot");
  await act(async () => { mouse("mousedown", 500, 100, backDot); mouse("mousemove", 530, 160); await wait(30); });
  globalThis.__hitAt(card(2));
  await act(async () => { mouse("mousemove", 560, 260); mouse("mouseup", 560, 260); await wait(80); });
  globalThis.__hitAt(null);
  put = lastPut();
  const backEdge = put.edges[put.edges.length - 1];
  if (backEdge.from !== made.id || backEdge.to !== 2 || JSON.stringify(backEdge.layers) !== '["play"]') fail("kéo dây ở chế độ Chơi phải tạo dây chơi thẻ mới→B");
  if (!edgeG(backEdge.id).querySelector(".visible.play-back")) fail("dây đóng vòng lặp phải vẽ kiểu quay lại");
  if (badge(backEdge.id)) fail("dây quay lại không có số");
  if (badgeText(1) !== "1" || badgeText(2) !== "2" || badgeText(madeEdge.id) !== "3") fail("thêm dây quay lại không được làm hỏng số của dây khác");

  // Ở chế độ Chơi không nối được tới thẻ ngoài lớp Chơi: bỏ B khỏi lớp ở bước
  // sau; ở đây kiểm đích là KHUNG bị từ chối (dây chơi nối thẻ với thẻ).
  const edgesBefore = put.edges.length;
  await act(async () => { mouse("mousedown", 500, 100, backDot); mouse("mousemove", 530, 160); await wait(30); });
  globalThis.__hitAt(document.querySelector(".frame-box"));
  await act(async () => { mouse("mousemove", 560, 260); mouse("mouseup", 560, 260); await wait(80); });
  globalThis.__hitAt(null);
  if (lastPut().edges.length !== edgesBefore) fail("ở chế độ Chơi không được nối dây tới khung");

  // Bấm vào dây quay lại → menu có "Đổi thành đi tiếp"; đổi xong vòng lặp chưa
  // gỡ nên các dây trong vòng thành "?" kèm băng báo.
  await act(async () => {
    edgeHit(backEdge.id).dispatchEvent(new window.MouseEvent("click", { bubbles: true, clientX: 300, clientY: 300, button: 0 }));
    await wait(40);
  });
  const toggle = document.querySelector(".edge-menu .em-play-toggle");
  if (!toggle || toggle.textContent !== "Đổi thành đi tiếp") fail("bấm dây quay lại phải mở menu có 'Đổi thành đi tiếp'");
  await act(async () => { toggle.click(); await wait(80); });
  put = lastPut();
  if (put.edges.find((e) => e.id === backEdge.id).playBack !== false) fail("đổi thành đi tiếp phải lưu playBack = false");
  if (badgeText(backEdge.id) !== "?" || !badge(backEdge.id).classList.contains("unknown")) fail("vòng lặp chưa gỡ: dây trong vòng phải là ?");
  if (!document.querySelector(".layer-banner")?.textContent.includes("vòng lặp")) fail("phải có băng báo vòng lặp");
  // Đổi lại thành quay lại (menu chuột phải).
  await act(async () => {
    edgeHit(backEdge.id).dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 300, clientY: 300 }));
    await wait(40);
  });
  const toggleBack = document.querySelector(".edge-menu .em-play-toggle");
  if (toggleBack?.textContent !== "Đổi thành quay lại") fail("menu dây đi tiếp phải có 'Đổi thành quay lại'");
  await act(async () => { toggleBack.click(); await wait(80); });
  if (badge(backEdge.id) || badgeText(madeEdge.id) !== "3") fail("đổi lại thành quay lại thì số trở về như cũ");
  if (document.querySelector(".layer-banner")) fail("luồng đã lành thì không còn băng báo");
  log("tạo mới theo lớp, dây quay lại, menu đổi quay lại ↔ đi tiếp");

  // ── 8. Thanh sửa nhanh ở chế độ Chơi ───────────────────────────────────
  await act(async () => { card(2).dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true })); await wait(60); });
  const qeButton = (text) => Array.from(document.querySelectorAll(".qe-bar .qe-layer")).find((b) => b.textContent.includes(text));
  if (!qeButton("Đặt làm điểm bắt đầu") || !qeButton("Bỏ khỏi lớp Chơi")) fail("thanh sửa nhanh ở chế độ Chơi phải có hai nút của lớp Chơi");
  await act(async () => { qeButton("Đặt làm điểm bắt đầu").click(); await wait(80); });
  put = lastPut();
  if (put.playStartId !== 2) fail("'Đặt làm điểm bắt đầu' phải lưu playStartId = thẻ B");
  // B là Bắt đầu: B→C = 1, C→mới = 2, A→B không tới được từ B → "?".
  if (badgeText(2) !== "1" || badgeText(madeEdge.id) !== "2" || badgeText(1) !== "?") fail(`đổi điểm bắt đầu phải tính lại số: ${badgeText(1)}, ${badgeText(2)}, ${badgeText(madeEdge.id)}`);
  if (!qeButton("Bỏ điểm bắt đầu")) fail("thẻ Bắt đầu phải có nút 'Bỏ điểm bắt đầu'");
  await act(async () => { qeButton("Bỏ khỏi lớp Chơi").click(); await wait(100); });
  put = lastPut();
  if (document.querySelector(".idea-card.quick-edit")) fail("'Bỏ khỏi lớp Chơi' phải đóng ô sửa");
  if (put.nodes.find((n) => n.id === 2).layers !== undefined) fail("thẻ B rời lớp Chơi phải về lại lớp Làm (không field)");
  if (put.playStartId !== null) fail("thẻ Bắt đầu rời lớp Chơi thì điểm bắt đầu bị xoá");
  // Dây 1, 2 thuộc cả hai lớp: còn lớp Làm. Dây quay lại (chỉ lớp Chơi) mất.
  if (put.edges.find((e) => e.id === 1).layers !== undefined || put.edges.find((e) => e.id === 2).layers !== undefined) fail("dây của thẻ B phải rời lớp Chơi theo");
  if (put.edges.some((e) => e.id === backEdge.id)) fail("dây chỉ thuộc lớp Chơi nối vào thẻ B phải mất");
  if (card(2).classList.contains("in-play")) fail("thẻ B phải mờ lại ở chế độ Chơi");
  if (badgeText(madeEdge.id) !== "?") fail("không còn điểm bắt đầu thì dây chơi là ?");
  if (!document.querySelector(".layer-banner")?.textContent.includes("chưa có điểm bắt đầu")) fail("phải có băng báo chưa có điểm bắt đầu");
  log("thanh sửa nhanh: đặt điểm bắt đầu, bỏ khỏi lớp Chơi (dây và điểm bắt đầu rời theo)");

  // ── 9. Về chế độ Làm: thẻ/dây chỉ thuộc lớp Chơi mờ đi, băng báo ẩn ─────
  await click(layerBtn("work"));
  if (!canvas().classList.contains("layer-work")) fail("bấm Làm phải về chế độ Làm");
  if (card(made.id).classList.contains("in-work")) fail("thẻ tạo ở chế độ Chơi phải mờ ở chế độ Làm");
  if (edgeG(madeEdge.id).classList.contains("in-work")) fail("dây chơi phải mờ ở chế độ Làm");
  if (!badge(madeEdge.id)?.classList.contains("off-layer")) fail("vòng số của dây chơi mờ theo dây ở chế độ Làm");
  if (document.querySelector(".layer-banner")) fail("băng báo của lớp Chơi chỉ hiện ở chế độ Chơi");
  if (document.querySelector(".qe-bar .qe-layer")) fail("nút lớp Chơi không hiện ở chế độ Làm");
  if (!document.querySelector(".layer-dim")) fail("chế độ Làm đang có thẻ chỉ thuộc lớp Chơi (bị mờ) thì thanh độ mờ phải hiện");
  // Rê + bấm dây chơi ở chế độ Làm: thêm dây và hai thẻ vào lớp Làm.
  await hover(edgeHit(madeEdge.id));
  if (hint() !== "Bấm để thêm dây nối và hai thẻ vào lớp Làm") fail(`gợi ý ở chế độ Làm sai: "${hint()}"`);
  await click(edgeHit(madeEdge.id));
  put = lastPut();
  if (JSON.stringify(put.edges.find((e) => e.id === madeEdge.id).layers) !== '["work","play"]') fail("thêm dây chơi vào lớp Làm");
  if (JSON.stringify(put.nodes.find((n) => n.id === made.id).layers) !== '["work","play"]') fail("thêm dây vào lớp Làm phải kéo theo thẻ đầu mút");
  // Tạo mới ở chế độ Làm: không có field lớp (như board cũ).
  const workDot = card(1).querySelector(".connector-zone.right .connector-dot");
  await act(async () => { mouse("mousedown", 215, 55, workDot); mouse("mouseup", 215, 55); await wait(80); });
  put = lastPut();
  if (put.nodes[put.nodes.length - 1].layers !== undefined || put.edges[put.edges.length - 1].layers !== undefined) fail("thẻ/dây tạo ở chế độ Làm không mang field lớp");
  log("về chế độ Làm: lớp Chơi mờ, thêm ngược vào lớp Làm, tạo mới không mang field lớp");
  return true;
}
