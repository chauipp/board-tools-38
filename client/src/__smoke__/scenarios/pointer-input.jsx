// Bút và ngón tay đi chung đường Pointer Events với chuột (lib/drag-session.js):
// kéo được thẻ bằng pointerType "touch"/"pen", ngón thứ hai chạm xuống giữa cú
// kéo bị bỏ qua, và `pointercancel` kết thúc lượt kéo gọn gàng — không treo
// listener, không thả nhầm (nối dây/tạo thẻ), không lưu thừa.
import { act } from "react-dom/test-utils";
import { mountBoard, mouse, pointer } from "../harness.jsx";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function run(log) {
  const root = await mountBoard();
  await act(async () => { await wait(50); });
  const card = (id) => document.querySelector(`.idea-card[data-id="${id}"]`);
  // Vị trí ĐANG HIỂN THỊ (toạ độ canvas): __board chỉ là fixture lúc tải, không
  // đi theo các lần sửa; cái được lưu thì soi qua __puts.
  const nodeX = (id) => parseFloat(card(id).style.left);
  const nodeY = (id) => parseFloat(card(id).style.top);
  const nodeCount = () => document.querySelectorAll(".idea-card").length;
  const edgeCount = () => (lastPut() || globalThis.__board).edges.length;
  const lastPut = () => globalThis.__puts[globalThis.__puts.length - 1];
  if (!card(1) || !card(2) || !card(3)) throw new Error("thiếu thẻ 1/2/3 trong fixture");
  const scale = Number((document.querySelector(".canvas")?.style.transform.match(/scale\(([\d.]+)\)/) || [])[1]) || 1;
  // Bắt dính (computeSnap) có thể kéo lệch tối đa 6px màn hình.
  const near = (got, want) => Math.abs(got - want) <= 6 / scale + 0.5;

  // ── 1. Ngón tay kéo thẻ 1; ngón thứ hai chạm thẻ 2 giữa chừng ────────────
  const x1 = nodeX(1), y1 = nodeY(1);
  const x2 = nodeX(2);
  const putsBeforeTouch = globalThis.__puts.length;
  const touch = { pointerType: "touch", pointerId: 11 };
  let downEv;
  await act(async () => {
    downEv = pointer("pointerdown", 100, 100, card(1), touch);
    await wait(10);
  });
  const capturedBy = globalThis.__pointerCaptures.get(11);
  log(`touch pointerdown lên thẻ 1: bắt con trỏ vào ${capturedBy === card(1) ? "thẻ 1" : String(capturedBy?.className || capturedBy)}`);
  if (capturedBy !== card(1)) throw new Error("kéo bằng ngón tay phải setPointerCapture vào đúng thẻ được bấm");
  if (!downEv) throw new Error("không bắn được pointerdown");
  await act(async () => {
    pointer("pointermove", 130, 120, null, touch);
    await wait(30);
    // Ngón thứ hai: chạm thẻ 2 rồi rê đi xa. Không được chọn/kéo thẻ 2, cũng
    // không được kéo lệch thẻ 1.
    pointer("pointerdown", 400, 100, card(2), { pointerType: "touch", pointerId: 12, isPrimary: false });
    pointer("pointermove", 900, 600, null, { pointerType: "touch", pointerId: 12, isPrimary: false });
    await wait(30);
    pointer("pointerup", 900, 600, null, { pointerType: "touch", pointerId: 12, isPrimary: false, button: 0 });
    await wait(10);
    pointer("pointermove", 160, 140, null, touch);
    await wait(30);
  });
  if (globalThis.__puts.length !== putsBeforeTouch) throw new Error("ngón thứ hai nhấc lên đã kết thúc cú kéo của ngón thứ nhất");
  if (card(2).classList.contains("selected")) throw new Error("ngón thứ hai (isPrimary=false) không được chọn thẻ 2");
  await act(async () => { pointer("pointerup", 160, 140, null, touch); await wait(40); });
  const dx = nodeX(1) - x1, dy = nodeY(1) - y1;
  log(`touch kéo thẻ 1 (60,40)px: dời (${dx}, ${dy}) · thẻ 2 x ${x2} → ${nodeX(2)} · PUT thêm ${globalThis.__puts.length - putsBeforeTouch} lần (phải 1) · còn bắt con trỏ: ${globalThis.__pointerCaptures.has(11)}`);
  if (!near(dx, 60 / scale) || !near(dy, 40 / scale)) throw new Error(`kéo bằng ngón tay phải dời thẻ theo đúng ngón ${60 / scale},${40 / scale}: được ${dx},${dy}`);
  if (nodeX(2) !== x2) throw new Error("ngón thứ hai đã kéo lệch thẻ 2");
  if (globalThis.__puts.length - putsBeforeTouch !== 1) throw new Error("một cú kéo bằng ngón tay phải đúng 1 lần lưu");
  if (lastPut().nodes.find((n) => n.id === 1).x !== nodeX(1)) throw new Error("PUT không mang vị trí mới của thẻ 1");
  if (globalThis.__pointerCaptures.has(11)) throw new Error("nhả ngón tay mà con trỏ vẫn bị bắt");

  // ── 2. Bút kéo thẻ 3 ─────────────────────────────────────────────────────
  const x3 = nodeX(3), y3 = nodeY(3);
  const pen = { pointerType: "pen", pointerId: 21 };
  const putsBeforePen = globalThis.__puts.length;
  await act(async () => {
    pointer("pointerdown", 100, 400, card(3), pen);
    pointer("pointermove", 150, 430, null, pen);
    await wait(30);
    pointer("pointermove", 180, 470, null, pen);
    await wait(30);
    pointer("pointerup", 180, 470, null, pen);
    await wait(40);
  });
  const pdx = nodeX(3) - x3, pdy = nodeY(3) - y3;
  log(`bút kéo thẻ 3 (80,70)px: dời (${pdx}, ${pdy}) · PUT thêm ${globalThis.__puts.length - putsBeforePen} lần (phải 1)`);
  if (!near(pdx, 80 / scale) || !near(pdy, 70 / scale)) throw new Error(`kéo bằng bút phải dời thẻ ${80 / scale},${70 / scale}: được ${pdx},${pdy}`);
  if (globalThis.__puts.length - putsBeforePen !== 1) throw new Error("một cú kéo bằng bút phải đúng 1 lần lưu");

  // ── 3. pointercancel giữa cú kéo thẻ: chốt tại chỗ, gỡ listener ─────────
  const putsBeforeCancel = globalThis.__puts.length;
  const cx = nodeX(1), cy = nodeY(1);
  const t2 = { pointerType: "touch", pointerId: 31 };
  await act(async () => {
    pointer("pointerdown", 100, 100, card(1), t2);
    pointer("pointermove", 150, 100, null, t2);
    await wait(30);
    pointer("pointercancel", 0, 0, null, t2);
    await wait(30);
  });
  const atCancel = nodeX(1);
  // Nhịp di sau khi đã huỷ: không còn ai nghe, thẻ phải đứng yên.
  await act(async () => {
    pointer("pointermove", 400, 300, null, t2);
    await wait(30);
    pointer("pointerup", 400, 300, null, t2);
    await wait(30);
  });
  log(`pointercancel giữa cú kéo thẻ: x ${cx} → ${atCancel} lúc huỷ → ${nodeX(1)} sau nhịp di thừa · PUT thêm ${globalThis.__puts.length - putsBeforeCancel} lần (phải 1) · còn bắt con trỏ: ${globalThis.__pointerCaptures.has(31)}`);
  if (atCancel === cx) throw new Error("cú kéo trước pointercancel phải đã dời thẻ (để kiểm việc chốt)");
  if (nodeX(1) !== atCancel || nodeY(1) !== cy) throw new Error("sau pointercancel thẻ vẫn đi theo con trỏ — listener còn treo");
  if (globalThis.__puts.length - putsBeforeCancel !== 1) throw new Error("pointercancel phải chốt cú kéo đúng 1 lần lưu (không mất, không lưu thừa)");
  if (globalThis.__pointerCaptures.has(31)) throw new Error("pointercancel mà con trỏ vẫn bị bắt");

  // ── 4. pointercancel giữa cú kéo dây từ connector: không nối, không tạo thẻ
  const dot = card(2).querySelector(".connector-dot");
  if (!dot) throw new Error("không thấy connector của thẻ 2");
  const nodesBefore = nodeCount();
  const edgesBefore = edgeCount();
  const putsBeforeLink = globalThis.__puts.length;
  globalThis.__hitAt(card(3));
  const t3 = { pointerType: "touch", pointerId: 41 };
  await act(async () => {
    pointer("pointerdown", 500, 100, dot, t3);
    pointer("pointermove", 520, 160, null, t3);
    pointer("pointermove", 560, 260, null, t3);
    await wait(40);
  });
  const draftShown = !!document.querySelector(".edge-layer line.draft, line.draft");
  await act(async () => { pointer("pointercancel", 0, 0, null, t3); await wait(40); });
  globalThis.__hitAt(null);
  const draftAfter = !!document.querySelector("line.draft");
  log(`pointercancel giữa cú kéo dây: dây nháp ${draftShown ? "hiện" : "KHÔNG hiện"} → ${draftAfter ? "VẪN CÒN" : "tắt"} · thẻ ${nodesBefore} → ${nodeCount()} · dây ${edgesBefore} → ${edgeCount()} · PUT thêm ${globalThis.__puts.length - putsBeforeLink}`);
  if (!draftShown) throw new Error("kéo dây bằng ngón tay phải hiện dây nháp");
  if (draftAfter) throw new Error("pointercancel phải bỏ dây nháp");
  if (document.querySelector(".idea-card.drop-target")) throw new Error("pointercancel phải tắt đích thả");
  if (nodeCount() !== nodesBefore || edgeCount() !== edgesBefore) throw new Error("pointercancel không được nối dây hay tạo thẻ nối tiếp");
  if (globalThis.__puts.length !== putsBeforeLink) throw new Error("pointercancel giữa cú kéo dây không được lưu gì");

  // ── 5. Bút vẽ: pointercancel giữa nét thì bỏ nét; nét trọn vẹn thì lưu ───
  const press = (k) => window.dispatchEvent(new window.KeyboardEvent("keydown", { key: k, bubbles: true }));
  await act(async () => { press("p"); await wait(30); });
  const capture = document.querySelector(".ink-capture");
  if (!capture) throw new Error("phím p phải mở mode Vẽ (.ink-capture)");
  const drawingsNow = () => (lastPut()?.drawings || []).length;
  const putsBeforeInk = globalThis.__puts.length;
  const drawingsBeforeInk = drawingsNow();
  const p1 = { pointerType: "pen", pointerId: 51 };
  await act(async () => {
    pointer("pointerdown", 1500, 900, capture, p1);
    for (let i = 1; i <= 6; i++) pointer("pointermove", 1500 + i * 20, 900 + i * 7, null, p1);
    await wait(30);
    pointer("pointercancel", 0, 0, null, p1);
    await wait(30);
    pointer("pointerup", 1700, 980, null, p1);
    await wait(30);
  });
  const putsAfterCancelInk = globalThis.__puts.length - putsBeforeInk;
  const p2 = { pointerType: "pen", pointerId: 52 };
  await act(async () => {
    pointer("pointerdown", 1500, 1100, capture, p2);
    for (let i = 1; i <= 6; i++) pointer("pointermove", 1500 + i * 20, 1100 + i * 7, null, p2);
    await wait(30);
    pointer("pointerup", 1620, 1142, null, p2);
    await wait(60);
  });
  log(`bút vẽ: nét bị pointercancel → PUT thêm ${putsAfterCancelInk} (phải 0) · nét trọn vẹn → nét ${drawingsBeforeInk} → ${drawingsNow()} (phải +1)`);
  if (putsAfterCancelInk !== 0) throw new Error("nét bị pointercancel giữa chừng không được lưu");
  if (drawingsNow() !== drawingsBeforeInk + 1) throw new Error("vẽ một nét bằng bút phải lưu đúng 1 nét");

  // ── 5b. R28-1: lòng bàn tay chạm xuống giữa nét bút. Mỗi loại con trỏ có
  // con trỏ chính riêng, nên ngón tay này cũng isPrimary=true — vẫn phải bị bỏ
  // qua: nét bút không bị đặt lại hay trộn điểm của ngón tay.
  const xSpan = (d) => { const xs = d.pts.filter((_, i) => i % 2 === 0); return Math.max(...xs) - Math.min(...xs); };
  const refSpan = xSpan(lastPut().drawings[lastPut().drawings.length - 1]);
  const p3 = { pointerType: "pen", pointerId: 53 };
  const palm = { pointerType: "touch", pointerId: 54, isPrimary: true };
  const drawingsBeforePalm = drawingsNow();
  await act(async () => {
    pointer("pointerdown", 1500, 1300, capture, p3);
    for (let i = 1; i <= 3; i++) pointer("pointermove", 1500 + i * 20, 1300 + i * 7, null, p3);
    pointer("pointerdown", 300, 1300, capture, palm);
    pointer("pointermove", 320, 1320, null, palm);
    for (let i = 4; i <= 6; i++) pointer("pointermove", 1500 + i * 20, 1300 + i * 7, null, p3);
    pointer("pointerup", 320, 1320, null, palm);
    await wait(30);
    pointer("pointerup", 1620, 1342, null, p3);
    await wait(60);
  });
  const palmStroke = lastPut().drawings[lastPut().drawings.length - 1];
  log(`bút vẽ + lòng bàn tay chạm giữa nét: nét ${drawingsBeforePalm} → ${drawingsNow()} (phải +1) · bề ngang nét ${xSpan(palmStroke)} (nét mẫu ${refSpan})`);
  if (drawingsNow() !== drawingsBeforePalm + 1) throw new Error("lòng bàn tay chạm giữa nét bút: phải lưu đúng 1 nét");
  if (Math.abs(xSpan(palmStroke) - refSpan) > 1) throw new Error("lòng bàn tay chạm giữa nét bút đã trộn/đặt lại nét (R28-1)");
  await act(async () => { press("v"); await wait(30); });

  // ── 6. Chuột vẫn chạy y như cũ sau tất cả những điều trên ─────────────────
  const mx = nodeX(2);
  await act(async () => {
    mouse("mousedown", 400, 100, card(2));
    mouse("mousemove", 450, 100);
    await wait(30);
    mouse("mouseup", 450, 100);
    await wait(40);
  });
  log(`chuột kéo thẻ 2 sau đó: x ${mx} → ${nodeX(2)}`);
  if (!near(nodeX(2) - mx, 50 / scale)) throw new Error("chuột không còn kéo được thẻ sau các cú kéo bằng bút/ngón tay");

  // ── 7. R28-1: ngón tay (isPrimary=true) chạm nền giữa lúc chuột kéo thẻ: không
  // mở lượt quét chọn, không bỏ chọn, cú kéo chuột vẫn đi tiếp.
  const mx2 = nodeX(2);
  const finger = { pointerType: "touch", pointerId: 71, isPrimary: true };
  const viewport = document.querySelector(".viewport");
  await act(async () => {
    mouse("mousedown", 400, 100, card(2));
    mouse("mousemove", 430, 100);
    await wait(30);
    pointer("pointerdown", 1200, 1200, viewport, finger);
    pointer("pointermove", 1300, 1300, null, finger);
    await wait(20);
    pointer("pointerup", 1300, 1300, null, finger);
    await wait(20);
    mouse("mousemove", 460, 100);
    await wait(30);
    mouse("mouseup", 460, 100);
    await wait(40);
  });
  log(`ngón tay chạm nền giữa cú kéo chuột: thẻ 2 x ${mx2} → ${nodeX(2)} · còn chọn: ${card(2).classList.contains("selected")} · khung quét: ${!!document.querySelector(".marquee, .selection-marquee")}`);
  if (!near(nodeX(2) - mx2, 60 / scale)) throw new Error("ngón tay chạm nền đã cắt cú kéo chuột (R28-1)");
  if (!card(2).classList.contains("selected")) throw new Error("ngón tay chạm nền giữa cú kéo chuột đã bỏ chọn thẻ (R28-1)");

  // ── 8. Trình duyệt nuốt mất pointerup của chuột (menu chuột phải trên ô
  // nhập…): nhịp di kế tiếp với buttons = 0 phải bỏ chốt, để bút kéo được thẻ
  // ngay, không phải chờ lần nhả chuột sau.
  await act(async () => {
    pointer("pointerdown", 400, 100, card(2), { button: 2 });
    await wait(10);
    // Không có pointerup. Chuột rê đi, không giữ nút nào.
    pointer("pointermove", 700, 700, null, { buttons: 0 });
    await wait(10);
  });
  const x3b = nodeX(3);
  const penAfter = { pointerType: "pen", pointerId: 81 };
  await act(async () => {
    pointer("pointerdown", 100, 400, card(3), penAfter);
    pointer("pointermove", 140, 400, null, penAfter);
    await wait(30);
    pointer("pointerup", 140, 400, null, penAfter);
    await wait(40);
  });
  log(`pointerup của chuột bị nuốt, chuột rê với buttons=0, rồi bút kéo thẻ 3: x ${x3b} → ${nodeX(3)}`);
  if (!near(nodeX(3) - x3b, 40 / scale)) throw new Error("mất pointerup của chuột: bút vẫn bị chặn sau khi chuột đã rê với buttons=0");

  // ── 9. Thu cạnh phải của khung: thẻ xuống hàng và hoàn tác cùng khung ─────
  const fixture = globalThis.__board;
  const group = { ...fixture.groups[0], w: 800, h: 180 };
  await act(async () => {
    globalThis.__deliver("board:update", {
      ...fixture, groups: [group], nodes: fixture.nodes.map((node, i) => ({ ...node, x: i * 234, y: 0 })),
      updatedAt: new Date(Date.now() + 10000).toISOString()
    });
  });
  const frame = document.querySelector(`.frame-box[data-group-id="${group.id}"]`);
  const eastHandle = () => frame.querySelector('[data-resize-dir="e"]');
  const geometry = () => [frame.style.width, frame.style.height, ...[1, 2, 3].flatMap((id) => [nodeX(id), nodeY(id)])].join(",");
  const beforeResize = geometry();
  if (beforeResize !== "800px,180px,0,0,234,0,468,0") throw new Error("thiếu bố cục ba thẻ cùng hàng để kiểm thu khung");
  const putsBeforeResize = globalThis.__puts.length;
  if (eastHandle()) throw new Error("chưa chọn khung mà đã hiện tay nắm cạnh phải");
  await act(async () => {
    mouse("mousedown", 20, 20, frame);
    mouse("mouseup", 20, 20);
  });
  if (!frame.classList.contains("selected") || !eastHandle()) throw new Error("chọn khung phải hiện tay nắm cạnh phải");
  const right = (group.x + group.w) * scale;
  const end = right - 280 * scale;
  await act(async () => {
    mouse("mousedown", right, 80, eastHandle());
    mouse("mousemove", end, 80);
    await wait(30);
  });
  if (frame.style.width !== "520px" || parseFloat(frame.style.height) <= group.h) throw new Error("đang kéo cạnh phải thì khung phải hẹp lại và cao lên");
  if (nodeY(1) !== nodeY(2) || nodeX(1) >= nodeX(2) || nodeY(3) <= nodeY(2) || nodeX(3) !== nodeX(1)) {
    throw new Error("thẻ 1 và 2 phải giữ thứ tự ở hàng đầu, thẻ 3 phải xuống đầu hàng sau");
  }
  if (globalThis.__puts.length !== putsBeforeResize) throw new Error("chọn khung và kéo khi chưa nhả chuột không được lưu");
  const duringResize = geometry();
  await act(async () => { mouse("mouseup", end, 80); await wait(40); });
  if (geometry() !== duringResize || globalThis.__puts.length !== putsBeforeResize + 1) throw new Error("nhả chuột phải giữ bố cục và lưu đúng một lần");
  await act(async () => {
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }));
    await wait(40);
  });
  if (geometry() !== beforeResize) throw new Error("một lần hoàn tác phải trả khung và ba thẻ về vị trí cũ");
  log(`thu cạnh phải của khung: 800 → 520px, thẻ 3 xuống hàng · Ctrl+Z trả lại bố cục ban đầu`);

  await act(async () => { root.unmount(); });
}
