import { MIN_GROUP_H, MIN_GROUP_W } from "./board-constants.js";
import { pointInRect } from "./board-geometry.js";
import { arrangeLockedTrees, lockedFrameCarriedNodes, treeLockOwners } from "./locked-tree.js";
import { drawingBox, moveDrawing } from "./shape.js";
import { edgeKey } from "./tree-layout.js";

const PAD = 28, GAP = 24;

// Tọa độ tương đối để có thể neo cạnh dưới sau khi biết chiều cao các hàng.
function wrapCards(cards, width) {
  const positions = new Map();
  let x = 0, y = 0, rowHeight = 0;
  for (const card of cards) {
    if (x && x + card.w > width) {
      x = 0;
      y += rowHeight + GAP;
      rowHeight = 0;
    }
    positions.set(card.id, { x, y });
    x += card.w + GAP;
    rowHeight = Math.max(rowHeight, card.h);
  }
  return { positions, height: y + rowHeight };
}

// Dịch tâm theo tỉ lệ khung, kẹp cả hộp vào trong mà không co nét hoặc chữ.
function translate(start, length, origin, span, nextOrigin, nextSpan) {
  const ratio = (start + length / 2 - origin) / span;
  const target = nextOrigin + ratio * nextSpan - length / 2;
  // Hộp nét dày lẻ có biên nửa pixel, nhưng moveDrawing dịch theo pixel nguyên.
  const min = Math.ceil(nextOrigin - start);
  const max = Math.floor(nextOrigin + nextSpan - start - length);
  return Math.max(min, Math.min(Math.round(target - start), max));
}

export function createFrameResize(board, id, dir, sizeOf) {
  const frame = board.groups.find(g => g.id === id);
  if (!frame || frame.locked) return () => board;
  const sizes = new Map(board.nodes.map(n => [n.id, { ...sizeOf(n.id) }]));
  const measure = key => sizes.get(key);
  const owners = treeLockOwners(board, measure);
  const carried = lockedFrameCarriedNodes(board, frame, measure, owners);

  const west = dir.includes("w"), north = dir.includes("n");
  const signX = west ? -1 : dir.includes("e") ? 1 : 0;
  const signY = north ? -1 : dir.includes("s") ? 1 : 0;
  const right = frame.x + frame.w, bottom = frame.y + frame.h;
  const member = ({ x, y, w, h }) => pointInRect(x + w / 2, y + h / 2, frame);
  const cards = [], boxes = new Map();
  let minW = MIN_GROUP_W, minH = MIN_GROUP_H;
  let fixedHeight = 0, widest = 0;

  // Chốt thành viên và kích thước một lần, kể cả khi kéo qua thẻ khác rồi quay về.
  for (const node of board.nodes) {
    const { x, y } = node;
    const { w, h } = sizes.get(node.id);
    if (!member({ x, y, w, h })) continue;
    const owner = owners.get(edgeKey("node", node.id));
    if (node.locked || (owner && !carried?.has(node.id))) {
      minW = Math.max(minW, west ? right - x : x + w - frame.x);
      fixedHeight = Math.max(fixedHeight, north ? bottom - y : y + h - frame.y);
    } else {
      widest = Math.max(widest, w);
      cards.push({ id: node.id, x, y, w, h });
    }
  }
  const padX = signX ? PAD : Math.max(0, Math.min(PAD, Math.floor((frame.w - widest) / 2)));
  minW = Math.max(minW, widest + padX * 2);
  cards.sort((a, b) => a.y - b.y || a.x - b.x);
  for (const drawing of board.drawings || []) {
    const box = drawingBox(drawing);
    if (!box || !member(box)) continue;
    boxes.set(drawing.id, box);
    minW = Math.max(minW, Math.ceil(box.x + box.w) - Math.floor(box.x));
    minH = Math.max(minH, Math.ceil(box.y + box.h) - Math.floor(box.y));
  }

  return (dx, dy) => {
    const dw = Math.round(signX * dx), dh = Math.round(signY * dy);
    if (!dw && !dh) return board;
    const w = Math.max(frame.w + dw, Math.ceil(minW));
    const { positions, height } = wrapCards(cards, w - padX * 2);
    // Khi kéo từ trên, xếp phía trên thẻ khóa để cạnh dưới vẫn đứng yên.
    const required = fixedHeight + (cards.length ? height + 2 * PAD : 0);
    const h = Math.max(frame.h + dh, Math.ceil(Math.max(minH, required)));
    if (w === frame.w && h === frame.h) return board;
    const x = west ? right - w : frame.x;
    const y = north ? bottom - h : frame.y;
    const top = y + PAD + (north ? 0 : Math.ceil(fixedHeight));
    let next = {
      ...board,
      groups: board.groups.map(g => g === frame ? { ...g, x, y, w, h } : g),
      nodes: board.nodes.map(n => {
        const p = positions.get(n.id);
        if (!p) return n;
        const nx = x + padX + p.x, ny = top + p.y;
        return nx === n.x && ny === n.y ? n : { ...n, x: nx, y: ny };
      })
    };
    // Khung thuộc cây đổi kích thước nhưng vị trí vẫn do cây tính. Xếp cây trong
    // lúc kéo để khung và các nhánh liền kề không giật về vị trí khác khi lưu.
    if (carried) {
      next = arrangeLockedTrees(next, measure);
      const placed = next.groups.find(g => g.id === id);
      const mx = placed.x - x, my = placed.y - y;
      if (mx || my) {
        next = { ...next, nodes: next.nodes.map(n =>
          positions.has(n.id) && !carried.has(n.id) ? { ...n, x: n.x + mx, y: n.y + my } : n
        ) };
      }
    }
    if (boxes.size) {
      const placed = next.groups.find(g => g.id === id);
      next.drawings = board.drawings.map(d => {
        const b = boxes.get(d.id);
        if (!b) return d;
        const mx = translate(b.x, b.w, frame.x, frame.w, placed.x, w);
        const my = translate(b.y, b.h, frame.y, frame.h, placed.y, h);
        return mx || my ? moveDrawing(d, mx, my) : d;
      });
    }
    return next;
  };
}
