// Hai lớp Làm / Chơi (shared/board-layers.js): chuyển lớp, thanh độ mờ, rê/bấm
// (chuột) và chạm hai lần (cảm ứng) để thêm thẻ vào lớp, tạo dây riêng theo lớp,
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
  const frameOff = () => document.querySelector(".frame-box").classList.contains("off-layer");
  const lineOff = () => document.querySelector(".ink-layer path").classList.contains("off-layer");
  const noteOff = () => document.querySelector(".ink-layer text").classList.contains("off-layer");
  if (frameOff() || lineOff() || !noteOff()) fail("ở Làm chỉ ghi chú Chơi mờ");
  if (!document.querySelector(".layer-dim")) fail("ở chế độ Làm đang có ghi chú chỉ thuộc lớp Chơi (bị mờ) thì thanh độ mờ phải hiện");

  // ── 2. Chuyển sang chế độ Chơi: tuỳ chọn cá nhân, KHÔNG lưu vào board ────
  await click(layerBtn("play"));
  if (!canvas().classList.contains("layer-play") || canvas().classList.contains("layer-work")) fail("bấm Chơi phải đổi class của .canvas");
  if (localStorage.getItem("boardtools.layerMode") !== "play") fail("chế độ phải được ghi nhớ ở localStorage");
  if (putCount() !== 0) fail("chuyển lớp không được lưu gì lên board");
  if (!edgeG(1)?.classList.contains("off-layer") || !edgeG(2)?.classList.contains("off-layer")) fail("dây Làm phải hiện mờ ở chế độ Chơi");
  if (!frameOff() || !lineOff() || noteOff()) fail("ở Chơi khung và nét Làm mờ, ghi chú Chơi hiện rõ");
  await hover(edgeHit(1));
  await click(edgeHit(1));
  if (putCount() !== 0 || hint() || edgeG(1).querySelector(".visible.hot, .visible.selected")) fail("dây mờ không được tương tác hay thêm sang lớp Chơi");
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

  const touch = { pointerType: "touch", pointerId: 7 };
  const before = putCount();
  await click(card(2), touch);
  if (putCount() !== before || !card(2).classList.contains("layer-hot")) fail("chạm lần đầu chỉ nhắm thẻ B");
  await click(card(2), touch);
  if (lastPut().edges.some((edge) => edge.layers !== undefined) || !edgeG(1).classList.contains("off-layer")) fail("thêm thẻ B phải giữ dây Làm ở trạng thái mờ");

  async function connect(from, to) {
    const dot = card(from).querySelector(".connector-zone.right .connector-dot");
    await act(async () => { mouse("mousedown", 215, 55, dot); mouse("mousemove", 270, 110); await wait(30); });
    globalThis.__hitAt(card(to));
    await act(async () => { mouse("mousemove", 320, 160); mouse("mouseup", 320, 160); await wait(80); });
    globalThis.__hitAt(null);
    return lastPut().edges.at(-1).id;
  }
  const ab = await connect(1, 2);
  const bc = await connect(2, 3);
  put = lastPut();
  if (ab <= 2 || bc <= ab || put.edges.slice(0, 2).some((edge) => edge.layers !== undefined)) fail("dây Làm phải giữ nguyên khi tạo dây Chơi cùng chiều");
  if (put.playStartId !== 1 || badgeText(ab) !== "1" || badgeText(bc) !== "2") fail("dây Chơi mới phải lập luồng A→B→C");
  const motionOf = (id) => Array.from(edgeG(id).querySelectorAll(".edge-motion-dot animateMotion"));
  const hasPairs = (id) => {
    const motion = motionOf(id);
    return motion.length >= 2 && motion.length % 2 === 0 &&
      motion[0].getAttribute("begin") === "0s" && motion[1].getAttribute("begin") === "0.24s" &&
      motion[0].getAttribute("dur") === motion[1].getAttribute("dur");
  };
  if (!hasPairs(1) || !hasPairs(ab)) fail("dây Làm và Chơi đều có cặp chấm cách nhau 0,24 giây");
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
  if (badgeText(ab) !== "1" || badgeText(bc) !== "2" || badgeText(madeEdge.id) !== "3") fail("thêm dây quay lại không được làm hỏng số của dây khác");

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
  if (badgeText(bc) !== "1" || badgeText(madeEdge.id) !== "2" || badgeText(ab) !== "?") fail("đổi điểm bắt đầu phải tính lại số");
  if (!qeButton("Bỏ điểm bắt đầu")) fail("thẻ Bắt đầu phải có nút 'Bỏ điểm bắt đầu'");
  await act(async () => { qeButton("Bỏ khỏi lớp Chơi").click(); await wait(100); });
  put = lastPut();
  if (document.querySelector(".idea-card.quick-edit")) fail("'Bỏ khỏi lớp Chơi' phải đóng ô sửa");
  if (put.nodes.find((n) => n.id === 2).layers !== undefined) fail("thẻ B rời lớp Chơi phải về lại lớp Làm (không field)");
  if (put.playStartId !== null) fail("thẻ Bắt đầu rời lớp Chơi thì điểm bắt đầu bị xoá");
  if (put.edges.some((edge) => edge.id === ab || edge.id === bc)) fail("dây Chơi nối vào B phải mất");
  if (put.edges.slice(0, 2).some((edge) => edge.layers !== undefined)) fail("dây Làm của B phải giữ lớp cũ");
  if (put.edges.some((e) => e.id === backEdge.id)) fail("dây chỉ thuộc lớp Chơi nối vào thẻ B phải mất");
  if (card(2).classList.contains("in-play")) fail("thẻ B phải mờ lại ở chế độ Chơi");
  if (badgeText(madeEdge.id) !== "?") fail("không còn điểm bắt đầu thì dây chơi là ?");
  if (!document.querySelector(".layer-banner")?.textContent.includes("chưa có điểm bắt đầu")) fail("phải có băng báo chưa có điểm bắt đầu");
  log("thanh sửa nhanh: đặt điểm bắt đầu, bỏ khỏi lớp Chơi (dây và điểm bắt đầu rời theo)");

  // Về chế độ Làm: thẻ và dây Chơi hiện mờ.
  await click(layerBtn("work"));
  if (!canvas().classList.contains("layer-work")) fail("bấm Làm phải về chế độ Làm");
  if (card(made.id).classList.contains("in-work")) fail("thẻ tạo ở chế độ Chơi phải mờ ở chế độ Làm");
  if (!edgeG(1) || !edgeG(2) || !edgeG(madeEdge.id)?.classList.contains("off-layer") || !badge(madeEdge.id)?.classList.contains("off-layer")) fail("dây Chơi và vòng số hiện mờ ở chế độ Làm");
  if (!hasPairs(madeEdge.id) || !hasPairs(1)) fail("đổi chế độ giữ nhịp chấm của dây ở cả hai lớp");
  if (document.querySelector(".layer-banner, .qe-bar .qe-layer")) fail("điều khiển lớp Chơi phải ẩn ở chế độ Làm");
  if (!document.querySelector(".layer-dim")) fail("chế độ Làm đang có thẻ chỉ thuộc lớp Chơi (bị mờ) thì thanh độ mờ phải hiện");
  await hover(card(made.id));
  if (hint() !== "Bấm để thêm vào lớp Làm") fail("gợi ý ở chế độ Làm sai");
  await click(card(made.id));
  put = lastPut();
  if (JSON.stringify(put.nodes.find((n) => n.id === made.id).layers) !== '["work","play"]') fail("thẻ Chơi phải thêm được vào Làm");
  if (JSON.stringify(put.edges.find((e) => e.id === madeEdge.id).layers) !== '["play"]' || !edgeG(madeEdge.id).classList.contains("off-layer")) fail("dây Chơi không theo thẻ vào lớp Làm");
  // Tạo mới ở chế độ Làm: không có field lớp (như board cũ).
  const workDot = card(1).querySelector(".connector-zone.right .connector-dot");
  await act(async () => { mouse("mousedown", 215, 55, workDot); mouse("mouseup", 215, 55); await wait(80); });
  put = lastPut();
  if (put.nodes[put.nodes.length - 1].layers !== undefined || put.edges[put.edges.length - 1].layers !== undefined) fail("thẻ/dây tạo ở chế độ Làm không mang field lớp");
  log("về chế độ Làm: thêm được thẻ Chơi, dây Chơi vẫn mờ");
  return true;
}
