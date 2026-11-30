// Hai người sửa gần như đồng thời (review PR #7, vòng 2): mình nhích thẻ 1 bằng
// phím mũi tên — cú lưu hẹn giờ 500ms — và gói board:update của người kia (dời
// thẻ 2) về TRƯỚC khi timer nổ. Trước bản sửa, timer gửi board cũ kèm mốc mới,
// server chấp nhận và thẻ 2 lùi về chỗ cũ sau khi tải lại.
import { act } from "react-dom/test-utils";
import { mountBoard, mouse } from "../harness.jsx";

export async function run(log) {
  const root = await mountBoard();
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  const card = (id) => document.querySelector(`.idea-card[data-id="${id}"]`);
  if (!card(1) || !card(2)) throw new Error("thiếu thẻ 1/2 trong fixture");

  // Chọn thẻ 1 (bấm-không-kéo).
  await act(async () => {
    mouse("mousedown", 100, 100, card(1));
    mouse("mouseup", 100, 100);
    await new Promise((r) => setTimeout(r, 30));
  });
  if (!card(1).classList.contains("selected")) throw new Error("không chọn được thẻ 1");
  const putsBefore = globalThis.__puts.length;
  const x1Before = globalThis.__board.nodes.find((n) => n.id === 1).x;

  // Nhích thẻ 1 sang phải 1 đơn vị: chỉ hẹn lưu, chưa PUT.
  await act(async () => {
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await new Promise((r) => setTimeout(r, 30));
  });
  if (globalThis.__puts.length !== putsBefore) throw new Error("nhích phím phải hẹn giờ, chưa được PUT ngay");

  // Người kia lưu: thẻ 2 sang x = 777. Gói về trong lúc timer còn chờ.
  const remote = {
    ...globalThis.__board,
    nodes: globalThis.__board.nodes.map((n) => (n.id === 2 ? { ...n, x: 777 } : n)),
    updatedAt: new Date(Date.now() + 10000).toISOString()
  };
  delete remote.id; delete remote.name; delete remote.role; delete remote.view;
  await act(async () => {
    globalThis.__deliver("board:update", remote);
    await new Promise((r) => setTimeout(r, 30));
  });
  // Màn hình: giữ cú nhích của mình VÀ nhận thay đổi của người kia.
  if (card(2).style.left !== "777px") throw new Error("không áp thay đổi của người kia lên màn hình: " + card(2).style.left);
  if (card(1).style.left !== (x1Before + 1) + "px") throw new Error("cú nhích chưa lưu bị mất khỏi màn hình khi board:update về: " + card(1).style.left);

  // Chờ timer nổ rồi xem cú PUT.
  await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
  const put = globalThis.__puts[globalThis.__puts.length - 1];
  if (globalThis.__puts.length === putsBefore) throw new Error("cú nhích không được lưu");
  const n1 = put.nodes.find((n) => n.id === 1), n2 = put.nodes.find((n) => n.id === 2);
  log(`nhích + board:update đồng thời: PUT mang thẻ 1 x=${n1.x} (phải ${x1Before + 1}) · thẻ 2 x=${n2.x} (phải 777) · mốc ${put.baseUpdatedAt === remote.updatedAt ? "mới" : "cũ"}`);
  if (n1.x !== x1Before + 1) throw new Error("PUT làm mất cú nhích của mình");
  if (n2.x !== 777) throw new Error("PUT gửi board cũ: thay đổi của người kia bị lùi về " + n2.x);

  // ── Cùng ca đó, nhưng gói của người kia là PHẦN CHÊNH (shared/board-diff.js) ──
  // Đặt bản gương bằng một gói đầy đủ có mốc biết trước: nội dung = bản server
  // đang giữ (thân PUT vừa rồi).
  const strip = (b) => { const c = { ...b }; for (const k of ["id", "name", "role", "view", "clientId", "baseUpdatedAt", "saveId"]) delete c[k]; return c; };
  const t0 = Date.now();
  const v1 = new Date(t0 + 20000).toISOString();
  const v2 = new Date(t0 + 21000).toISOString();
  const serverV1 = { ...strip(put), recentSaveIds: [], recentSaveFrom: null, updatedAt: v1 };
  const getsBefore = globalThis.__gets.length;
  await act(async () => {
    globalThis.__deliver("board:update", serverV1);
    await new Promise((r) => setTimeout(r, 30));
  });
  const x1Mid = Number.parseFloat(card(1).style.left);
  const puts2 = globalThis.__puts.length;
  await act(async () => {
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await new Promise((r) => setTimeout(r, 30));
  });
  if (globalThis.__puts.length !== puts2) throw new Error("nhích phím phải hẹn giờ, chưa được PUT ngay (lần 2)");
  const geomBefore = globalThis.__emitted.filter(([ev]) => ev === "live:geom").length;
  const moved2 = { ...serverV1.nodes.find((n) => n.id === 2), x: 888 };
  await act(async () => {
    globalThis.__deliver("board:update", {
      diff: 1, baseUpdatedAt: v1, updatedAt: v2,
      set: {}, lists: { nodes: { upsert: [moved2] } },
      recentSaveIds: [], recentSaveFrom: null
    });
    await new Promise((r) => setTimeout(r, 30));
  });
  if (globalThis.__gets.length !== getsBefore) throw new Error("gói phần chênh đúng mốc mà vẫn tải lại cả board");
  if (card(2).style.left !== "888px") throw new Error("không áp gói phần chênh của người kia: " + card(2).style.left);
  if (card(1).style.left !== (x1Mid + 1) + "px") throw new Error("cú nhích chưa lưu bị mất khi gói phần chênh về: " + card(1).style.left);
  const geomAfter = globalThis.__emitted.filter(([ev]) => ev === "live:geom").length - geomBefore;
  if (geomAfter !== 0) throw new Error("nhận gói phần chênh mà vẫn phát live:geom → vòng vọng");
  await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
  if (globalThis.__puts.length === puts2) throw new Error("cú nhích (lần 2) không được lưu");
  const put2 = globalThis.__puts[globalThis.__puts.length - 1];
  const p1 = put2.nodes.find((n) => n.id === 1), p2 = put2.nodes.find((n) => n.id === 2);
  log(`nhích + gói phần chênh: PUT mang thẻ 1 x=${p1.x} (phải ${x1Mid + 1}) · thẻ 2 x=${p2.x} (phải 888) · mốc ${put2.baseUpdatedAt === v2 ? "mới" : "cũ"} · GET thêm ${globalThis.__gets.length - getsBefore} (phải 0)`);
  if (p1.x !== x1Mid + 1) throw new Error("PUT làm mất cú nhích của mình (gói phần chênh)");
  if (p2.x !== 888) throw new Error("PUT gửi board cũ: thay đổi phần chênh của người kia bị lùi về " + p2.x);
  if (put2.baseUpdatedAt !== v2) throw new Error("PUT không khai mốc của gói phần chênh: " + put2.baseUpdatedAt);

  // ── Lệch mốc: gói phần chênh dựng trên một bản mình không có → tải lại cả board ──
  const v3 = new Date(t0 + 40000).toISOString();
  globalThis.__board.nodes = globalThis.__board.nodes.map((n) => (n.id === 3 ? { ...n, x: 999 } : n));
  globalThis.__board.updatedAt = v3;
  await act(async () => {
    globalThis.__deliver("board:update", {
      diff: 1, baseUpdatedAt: new Date(t0 + 30000).toISOString(), updatedAt: new Date(t0 + 31000).toISOString(),
      set: {}, lists: { nodes: { upsert: [{ ...moved2, x: 1 }] } },
      recentSaveIds: [], recentSaveFrom: null
    });
    await new Promise((r) => setTimeout(r, 50));
  });
  const gets = globalThis.__gets.length - getsBefore;
  log(`gói phần chênh lệch mốc: GET thêm ${gets} (phải 1) · thẻ 3 left=${card(3).style.left} (phải 999px theo bản tải lại)`);
  if (gets !== 1) throw new Error("gói phần chênh lệch mốc phải làm client tải lại cả board đúng một lần");
  if (card(3).style.left !== "999px") throw new Error("bản tải lại không được áp: " + card(3).style.left);
  if (card(2).style.left === "1px") throw new Error("gói lệch mốc bị đắp đoán lên bản sai");
  await act(async () => { root.unmount(); });
}
