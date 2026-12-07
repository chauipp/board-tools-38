export function pointInRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function nodesInFrame(nodes, frame, sizeOf) {
  return nodes
    .filter((n) => {
      const { w, h } = sizeOf(n.id);
      return pointInRect(n.x + w / 2, n.y + h / 2, frame);
    })
    .map((n) => n.id);
}

// Nhận mảng (tiện cho test và cho những chỗ gọi một lần) HOẶC Map id→item.
// Lớp dây gọi hàm này 2 lần cho mỗi cạnh ở mỗi lần render; với mảng đó là
// O(cạnh × thẻ) — bảng 150 cạnh/100 thẻ tốn 30.000 phép so sánh mỗi khung hình
// chỉ để tìm lại hai đầu dây. Truyền Map vào là O(1).
function lookup(collection, id) {
  return collection instanceof Map ? collection.get(id) : collection.find((it) => it.id === id);
}

export function edgeEndpoint(kind, id, nodes, groups, sizeOf) {
  if (kind === "group") {
    const g = lookup(groups, id);
    return g ? { x: g.x + g.w / 2, y: g.y + g.h / 2 } : null;
  }
  const n = lookup(nodes, id);
  if (!n) return null;
  const { w, h } = sizeOf(id);
  return { x: n.x + w / 2, y: n.y + h / 2 };
}

export function edgesMatch(edge, a, aKind, b, bKind) {
  const fromKind = edge.fromKind || "node";
  const toKind = edge.toKind || "node";
  return (
    (edge.from === a && fromKind === aKind && edge.to === b && toKind === bKind) ||
    (edge.from === b && fromKind === bKind && edge.to === a && toKind === aKind)
  );
}

export function clipToRect(cx, cy, w, h, tx, ty) {
  const dx = tx - cx, dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const tCandidates = [];
  if (dx !== 0) tCandidates.push((w / 2) / Math.abs(dx));
  if (dy !== 0) tCandidates.push((h / 2) / Math.abs(dy));
  const t = Math.min(...tCandidates);
  return { x: cx + dx * t, y: cy + dy * t };
}

// Hai hình chữ nhật có chạm nhau không (chạm mép không tính).
export function rectsOverlap(x1, y1, w1, h1, x2, y2, w2, h2) {
  return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

// Điểm trên màn hình (clientX/clientY) → toạ độ canvas, với `rect` là khung của
// viewport và `view` là camera ({ panX, panY, scale }). Một chỗ duy nhất cho
// công thức này (CQ-21): trước đó nó được chép tay ở khoảng 10 chỗ.
//
// Hai tham số tách riêng vì người gọi lấy chúng ở hai thời điểm khác nhau: cú
// kéo dây chụp `rect` một lần lúc ấn chuột, nhưng đọc `view` từ ref ở mỗi lần
// di chuột vì camera có thể đổi giữa chừng.
export function screenToCanvas(clientX, clientY, rect, view) {
  return {
    x: (clientX - rect.left - view.panX) / view.scale,
    y: (clientY - rect.top - view.panY) / view.scale
  };
}
