// Đầu vào cho router trên canvas: bỏ thẻ và dây đang bị thu gọn, để thẻ ẩn
// không làm vật cản hay chiếm điểm nối. Không có gì ẩn thì trả nguyên tham
// chiếu, để memo phía sau không phải định tuyến lại. PNG vẫn định tuyến toàn
// bộ board nên không đi qua hàm này.
export function projectRoutingInputs(edges, nodeById, hiddenNodeIds, hiddenEdgeIds) {
  const nextEdges = hiddenEdgeIds?.size
    ? edges.filter((edge) => !hiddenEdgeIds.has(String(edge.id)))
    : edges;
  const nextNodes = hiddenNodeIds?.size
    ? new Map([...nodeById].filter(([id]) => !hiddenNodeIds.has(String(id))))
    : nodeById;
  return { edges: nextEdges, nodeById: nextNodes };
}

// Thẻ có cụm nút thu gọn ở cạnh phải (đang thu gọn được hoặc đã thu gọn).
export function protectedRightIdsOf(canCollapseIds, collapsedIds) {
  if (!collapsedIds?.size) return canCollapseIds;
  if (!canCollapseIds?.size) return collapsedIds;
  return new Set([...canCollapseIds, ...collapsedIds]);
}
