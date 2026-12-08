import { buildEdgeRoutes } from "./edge-routing.js";
import { bridgeArc, bridgeHoles, bridgesFor, CUT_REACH, CUT_WIDTH } from "./edge-crossings.js";
import { SKETCH_H, SKETCH_W, sketchPathD } from "../../../shared/sketch.js";

const PAD = 60, SCALE = 2;
const EDGE_WIDTH = 1.2, EDGE_DASH = [6, 5];

// Màu, bề rộng và nét đứt của một dây; trả màu để vẽ mũi tên cùng màu.
function applyEdgeStroke(ctx, edge, theme) {
  const color = edge.color ? theme.colorOf(edge.color) : theme.inkDim;
  ctx.strokeStyle = color;
  ctx.lineWidth = EDGE_WIDTH;
  if (edge.style === "dashed") ctx.setLineDash(EDGE_DASH);
  return color;
}

export function drawBoardToCanvas(board, sizeOf, theme) {
  const routes = buildEdgeRoutes(board.edges, board.nodes, board.groups, sizeOf);
  const bridges = bridgesFor(board.edges, routes);
  // theme: { bg, surface, line, ink, inkDim, accent, colorOf(token) -> css color }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  board.nodes.forEach((n) => {
    const { w, h } = sizeOf(n.id);
    minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + w); maxY = Math.max(maxY, n.y + h);
  });
  board.groups.forEach((g) => {
    minX = Math.min(minX, g.x); minY = Math.min(minY, g.y);
    maxX = Math.max(maxX, g.x + g.w); maxY = Math.max(maxY, g.y + g.h);
  });
  // Đường vòng có thể đi ra ngoài mọi thẻ: lấy bounds của từng tuyến.
  for (const { bounds } of routes.values()) {
    minX = Math.min(minX, bounds.minX); minY = Math.min(minY, bounds.minY);
    maxX = Math.max(maxX, bounds.maxX); maxY = Math.max(maxY, bounds.maxY);
  }
  if (minX === Infinity) { minX = 0; minY = 0; maxX = 100; maxY = 100; }
  const w = Math.ceil(maxX - minX + PAD * 2), h = Math.ceil(maxY - minY + PAD * 2);
  const canvas = document.createElement("canvas");
  canvas.width = w * SCALE; canvas.height = h * SCALE;
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  ctx.translate(PAD - minX, PAD - minY);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(minX - PAD, minY - PAD, w, h);

  ctx.font = "11px sans-serif";
  board.groups.forEach((g) => {
    ctx.strokeStyle = g.color ? theme.colorOf(g.color) : theme.line;
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.strokeRect(g.x, g.y, g.w, g.h);
    ctx.setLineDash([]);
    ctx.fillStyle = theme.inkDim;
    ctx.fillText(g.title || "", g.x + 10, g.y - 6);
  });

  board.edges.forEach((e) => {
    const route = routes.get(e.id);
    if (!route) return;
    const p2 = route.end;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const color = applyEdgeStroke(ctx, e, theme);
    const edgeBridges = bridges.arcs.get(e.id);
    if (edgeBridges?.length) {
      // Dây vượt lên bằng vòm (cầu người dùng chọn): khoét nét quanh giao điểm
      // (evenodd: rect bao canvas trừ các hình tròn) rồi vẽ vòm thay vào.
      // Mũi tên và nhãn vẽ ngoài vùng clip.
      ctx.save();
      const clip = new Path2D();
      clip.rect(minX - PAD, minY - PAD, w, h);
      for (const hole of bridgeHoles(edgeBridges)) {
        clip.moveTo(hole.at.x + hole.r, hole.at.y);
        clip.arc(hole.at.x, hole.at.y, hole.r, 0, Math.PI * 2);
      }
      ctx.clip(clip, "evenodd");
      ctx.stroke(new Path2D(route.d));
      ctx.restore();
      ctx.stroke(new Path2D(edgeBridges.map((bridge) => bridgeArc(bridge).d).join(" ")));
    } else {
      ctx.stroke(new Path2D(route.d));
    }
    ctx.setLineDash([]);
    if (e.arrow !== "none") {
      const ang = route.endAngle;
      ctx.beginPath();
      ctx.moveTo(p2.x, p2.y);
      ctx.lineTo(p2.x - 8 * Math.cos(ang - 0.4), p2.y - 8 * Math.sin(ang - 0.4));
      ctx.lineTo(p2.x - 8 * Math.cos(ang + 0.4), p2.y - 8 * Math.sin(ang + 0.4));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (e.label) {
      ctx.fillStyle = theme.inkDim;
      ctx.fillText(e.label, route.label.x - ctx.measureText(e.label).width / 2, route.label.y - 5);
    }
  });

  // Cầu kiểu viền nền: tô một dải màu nền dọc theo dây trên quanh giao điểm
  // (che dây dưới), rồi vẽ lại dây trên trong đúng vùng đó.
  const edgeById = new Map(board.edges.map((e) => [e.id, e]));
  const overPaths = new Map();
  for (const list of bridges.cuts.values()) {
    for (const { at, overId } of list) {
      const over = routes.get(overId);
      const edge = edgeById.get(overId);
      if (!over || !edge) continue;
      if (!overPaths.has(overId)) overPaths.set(overId, new Path2D(over.d));
      const path = overPaths.get(overId);
      ctx.save();
      const area = new Path2D();
      area.arc(at.x, at.y, CUT_REACH, 0, Math.PI * 2);
      ctx.clip(area);
      ctx.lineCap = "butt";
      ctx.strokeStyle = theme.bg;
      ctx.lineWidth = CUT_WIDTH;
      ctx.stroke(path);
      applyEdgeStroke(ctx, edge, theme);
      ctx.stroke(path);
      ctx.restore();
    }
  }

  board.nodes.forEach((n) => {
    const { w: cw, h: ch } = sizeOf(n.id);
    ctx.fillStyle = theme.surface;
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(n.x, n.y, cw, ch, 6);
    ctx.fill(); ctx.stroke();
    if (n.color) {
      ctx.fillStyle = theme.colorOf(n.color);
      ctx.fillRect(n.x, n.y + 1, 4, ch - 2);
    }
    ctx.fillStyle = theme.ink;
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(n.title, n.x + 10, n.y + 18, cw - 20);
    // Thẻ bản vẽ: tờ vẽ ngay dưới tiêu đề, mô tả xuống dưới tờ vẽ.
    const paperBottom = n.sketch ? drawSketch(ctx, n.sketch, n.x + 8, n.y + 28, cw - 16) : null;
    ctx.font = "10px sans-serif";
    ctx.fillStyle = theme.inkDim;
    const desc = (n.desc || "").replace(/\n/g, " ");
    if (desc) ctx.fillText(desc.length > 60 ? desc.slice(0, 57) + "…" : desc, n.x + 10, paperBottom != null ? paperBottom + 14 : n.y + 34, cw - 20);
  });

  return canvas;
}

// Tờ vẽ của thẻ bản vẽ (node.sketch) vẽ lên canvas xuất PNG: cùng nền giấy và
// cùng đường nét (sketchPathD) với SVG trên thẻ. Trả về mép dưới của tờ vẽ.
const SKETCH_PAPER = { white: "#F4F1E6", grid: "#F4F1E6", dots: "#F4F1E6", dark: "#14160F" };
function drawSketch(ctx, sketch, x, y, w) {
  const h = w * SKETCH_H / SKETCH_W;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  if (SKETCH_PAPER[sketch.bg]) { ctx.fillStyle = SKETCH_PAPER[sketch.bg]; ctx.fill(); }
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(w / SKETCH_W, h / SKETCH_H);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of sketch.strokes ?? []) {
    ctx.strokeStyle = stroke.c;
    ctx.lineWidth = stroke.w;
    ctx.stroke(new Path2D(sketchPathD(stroke)));
  }
  ctx.restore();
  return y + h;
}
