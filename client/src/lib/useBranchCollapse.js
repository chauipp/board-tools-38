import { useCallback, useMemo, useState } from 'react';
import { workEdgesOf } from './board-layers.js';
import {
  getBranchHiddenIds,
  getCollapsibleBranchIds,
  indexBranchGraphById,
  projectIndexedBranchCollapse,
} from './branch-collapse.js';

export function useBranchCollapse(boardId, nodes, edges, editingId) {
  const [state, setState] = useState(() => ({ boardId, ids: new Set() }));
  // Moving or renaming a card keeps the same graph; only its ID matters here.
  const nodeIdKey = useMemo(() => JSON.stringify(nodes.map(node => String(node.id))), [nodes]);
  const nodeIds = useMemo(() => new Set(JSON.parse(nodeIdKey)), [nodeIdKey]);
  let collapsedIds = state.ids;

  // Reset before committing this render so a later board update cannot revive a deleted ID.
  if (state.boardId !== boardId) {
    collapsedIds = new Set();
    setState({ boardId, ids: collapsedIds });
  } else if (Array.from(collapsedIds).some(id => !nodeIds.has(id))) {
    collapsedIds = new Set(Array.from(collapsedIds).filter(id => nodeIds.has(id)));
    setState({ boardId, ids: collapsedIds });
  }

  const toggleCollapse = useCallback(id => {
    const nodeId = String(id);
    setState(current => {
      if (current.boardId !== boardId) return current;
      const ids = new Set(current.ids);
      if (!ids.delete(nodeId)) ids.add(nodeId);
      return { boardId, ids };
    });
  }, [boardId]);

  // Nhánh đi theo dây của lớp Làm; dây chỉ thuộc lớp Chơi không tạo nhánh
  // (nhưng vẫn ẩn theo thẻ của nó — projectIndexedBranchCollapse nhận mọi dây).
  const workEdges = useMemo(() => workEdgesOf(edges), [edges]);
  const graph = useMemo(() => indexBranchGraphById(nodeIds, workEdges), [nodeIds, workEdges]);
  const canCollapseIds = useMemo(() => getCollapsibleBranchIds(graph), [graph]);
  const projection = useMemo(
    () => projectIndexedBranchCollapse(graph, nodes, edges, collapsedIds),
    [graph, nodes, edges, collapsedIds],
  );
  const editedNodeId = editingId == null ? null : String(editingId);
  if (editedNodeId != null && projection.hiddenNodeIds.has(editedNodeId)) {
    // Tạo thẻ nối tiếp cũng mở ô sửa ngay. Mở các nhánh đang che ô sửa trước khi canvas cập nhật.
    const ids = new Set(Array.from(collapsedIds).filter(id => !getBranchHiddenIds(graph, id).has(editedNodeId)));
    setState({ boardId, ids });
  }

  return { ...projection, collapsedIds, canCollapseIds, toggleCollapse };
}
