// @ts-check
// Thẻ bản vẽ: một thẻ thường có thêm `node.sketch` — tờ vẽ nhỏ nằm trong thẻ.
// Dùng chung cho client (vẽ, hiển thị, xuất PNG) và server (kiểm tra dữ liệu).
//
// node.sketch = { bg, strokes: [{ k, c, w, p }] }
// - bg: nền tờ vẽ (SKETCH_BGS).
// - Toạ độ nét theo hệ RIÊNG của tờ vẽ, SKETCH_W × SKETCH_H, không theo bảng:
//   kéo thẻ đi thì hình đi theo, đổi cỡ thẻ thì hình co giãn theo mà không phải
//   sửa nét nào. Tờ vẽ luôn giữ đúng tỉ lệ này nên co giãn không méo hình.
// - k: kiểu nét. "pen" là nét tay (p = x1,y1,x2,y2,… nhiều điểm); "line",
//   "rect", "ellipse" chỉ có hai điểm (p = x1,y1,x2,y2: đầu/cuối hoặc hai góc).
// - c: màu (#rrggbb), w: độ dày theo đơn vị tờ vẽ.

export const SKETCH_W = 320;
export const SKETCH_H = 200;
const SKETCH_BGS = Object.freeze(["none", "white", "grid", "dots", "dark"]);
const SKETCH_KINDS = Object.freeze(["pen", "line", "rect", "ellipse"]);
export const DEFAULT_SKETCH_BG = "grid";
// Bề rộng mặc định của thẻ bản vẽ mới (px trên bảng).
export const SKETCH_CARD_W = 320;

// Trần đủ cho một bản phác dày nét, mà vẫn giữ board nhỏ: mỗi số là ~5 byte
// JSON, 20 000 số ≈ 100 KB cho một thẻ.
export const SKETCH_LIMITS = Object.freeze({ strokes: 500, numbersPerStroke: 4000, numbers: 20000, colorLen: 20, minWidth: 0.5, maxWidth: 20 });
// Toạ độ được phép thò ra ngoài tờ vẽ một chút (nét kéo lố mép), không hơn.
const MARGIN = 100;

/** @param {any} sketch @returns {number} */
export function sketchNumberCount(sketch) {
  /** @type {any[]} */
  const strokes = sketch?.strokes ?? [];
  let total = 0;
  for (const s of strokes) total += Array.isArray(s?.p) ? s.p.length : 0;
  return total;
}

// Lỗi đầu tiên của node.sketch, hoặc null khi hợp lệ (thiếu field cũng hợp lệ).
/** @param {unknown} sketch */
export function sketchError(sketch) {
  if (sketch === undefined) return null;
  if (!sketch || typeof sketch !== "object" || Array.isArray(sketch)) return "node.sketch phải là object";
  const { bg, strokes } = /** @type {any} */ (sketch);
  if (!SKETCH_BGS.includes(bg)) return "node.sketch.bg không hợp lệ";
  if (!Array.isArray(strokes)) return "node.sketch.strokes phải là mảng";
  if (strokes.length > SKETCH_LIMITS.strokes) return "node.sketch có quá nhiều nét";
  let total = 0;
  for (const s of strokes) {
    if (!s || typeof s !== "object" || !SKETCH_KINDS.includes(s.k)) return "node.sketch có nét sai kiểu";
    if (typeof s.c !== "string" || !s.c || s.c.length > SKETCH_LIMITS.colorLen) return "node.sketch có nét sai màu";
    if (typeof s.w !== "number" || !(s.w >= SKETCH_LIMITS.minWidth && s.w <= SKETCH_LIMITS.maxWidth)) return "node.sketch có nét sai độ dày";
    if (!Array.isArray(s.p) || s.p.length < 4 || s.p.length % 2 !== 0 || s.p.length > SKETCH_LIMITS.numbersPerStroke) return "node.sketch có nét sai số điểm";
    if (s.k !== "pen" && s.p.length !== 4) return "node.sketch có hình sai số điểm";
    for (let i = 0; i < s.p.length; i++) {
      const v = s.p[i];
      const max = i % 2 === 0 ? SKETCH_W : SKETCH_H;
      if (typeof v !== "number" || !Number.isFinite(v) || v < -MARGIN || v > max + MARGIN) return "node.sketch có toạ độ không hợp lệ";
    }
    total += s.p.length;
  }
  if (total > SKETCH_LIMITS.numbers) return "node.sketch quá nhiều điểm";
  return null;
}

// Đường SVG (thuộc tính d) của một nét, theo toạ độ tờ vẽ. Dùng cho cả SVG
// trên thẻ lẫn Path2D khi xuất PNG, để hai nơi vẽ ra đúng một hình.
/** @param {{ k: string, p: number[] }} s */
export function sketchPathD(s) {
  const p = s.p;
  if (s.k === "pen") {
    let d = `M${p[0]} ${p[1]}`;
    for (let i = 2; i < p.length; i += 2) d += ` L${p[i]} ${p[i + 1]}`;
    return d;
  }
  const [x1, y1, x2, y2] = p;
  if (s.k === "line") return `M${x1} ${y1} L${x2} ${y2}`;
  const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
  if (s.k === "rect") return `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
  const rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
  return `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
}
