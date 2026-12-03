// Board mở với quyền chỉ xem (board.role = "viewer", đặt trong smoke-run.mjs).
// Người chỉ xem vẫn chọn được (quét chọn để đọc, F để vừa khung), nên cũng phải
// BỎ chọn được như mọi người.
import { act } from "react-dom/test-utils";
import { mountBoard, mouse } from "../harness.jsx";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function run(log) {
  await mountBoard();
  await act(async () => { await wait(50); });
  if (!document.querySelector(".shell.readonly")) throw new Error("board viewer phải có .shell.readonly (kiểm sai chỗ)");
  const viewport = document.querySelector(".viewport");
  const selected = () => document.querySelectorAll(".idea-card.selected").length;

  // Quét chọn cả ba thẻ (canvas 0..510 × 0..410): từ chỗ trống dưới-phải kéo
  // lên quá góc trên-trái. Toạ độ màn hình tính từ camera hiện tại.
  const cam = (() => {
    const m = document.querySelector(".canvas").style.transform.match(/translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)\s*scale\(([\d.]+)\)/);
    return { panX: +m[1], panY: +m[2], scale: +m[3] };
  })();
  const scr = (x, y) => [x * cam.scale + cam.panX, y * cam.scale + cam.panY];
  const [x0, y0] = scr(700, 600), [xm, ym] = scr(300, 300), [x1, y1] = scr(-80, -80);
  await act(async () => {
    mouse("mousedown", x0, y0, viewport);
    mouse("mousemove", xm, ym);
    await wait(40);
    mouse("mousemove", x1, y1);
    await wait(40);
  });
  await act(async () => { mouse("mouseup", x1, y1); await wait(60); });
  log(`viewer quét chọn: ${selected()} thẻ được chọn`);
  if (selected() < 2) throw new Error("viewer quét chọn không chọn được thẻ (kiểm sai chỗ)");
  // U-15: thanh sửa hàng loạt không dành cho người chỉ xem — dock không được mở
  // ra một cột trống.
  if (document.querySelector(".edit-dock")) throw new Error("U-15: viewer quét chọn nhiều thẻ mở ra dock trống");

  // Bấm vào chỗ trống NẰM TRONG khung vùng chọn: với người sửa được, đó là cú
  // kéo cả cụm; người chỉ xem không kéo được, nên cú bấm phải bỏ chọn (trước
  // đây không làm gì — không bỏ chọn được, không quét lại được).
  await act(async () => {
    const [cx, cy] = scr(250, 200);
    mouse("mousedown", cx, cy, viewport);
    mouse("mouseup", cx, cy);
    await wait(40);
  });
  log(`viewer bấm chỗ trống trong khung vùng chọn: còn ${selected()} thẻ được chọn`);
  if (selected() !== 0) throw new Error("viewer bấm chỗ trống trong khung vùng chọn mà không bỏ chọn được");
  if (globalThis.__puts.length) throw new Error(`viewer không được lưu gì, có ${globalThis.__puts.length} PUT`);
  return true;
}
