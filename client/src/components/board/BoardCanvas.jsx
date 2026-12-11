import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useLingui } from "@lingui/react/macro";
import { HANDLE_EDGE } from "../../lib/shape.js";
import FrameBox from "../FrameBox.jsx";
import IdeaCard from "../IdeaCard.jsx";
import EdgeLayer from "../EdgeLayer.jsx";
import PeerLayer from "../PeerLayer.jsx";
import { edgeKey } from "../../lib/tree-layout.js";
import { cardKeyOf } from "../../lib/card-keys.js";
import InkLayer from "../InkLayer.jsx";
import LaserLayer from "../LaserLayer.jsx";
import { cornerPoint, SELECTION_CORNERS } from "../../lib/selection-box.js";
import { useBoard } from "../../lib/board-context.js";
import { bridgePartnersOf, crossingsOf } from "../../lib/edge-crossings.js";
import { loadSketchFonts } from "../../lib/useSkin.js";
import { customTypeMap } from "./card-type-ui.jsx";
import { doneStatusIdsOf, gameProgress } from "../../lib/game-progress.js";
import { LAYER_PLAY, inLayer } from "../../lib/board-layers.js";

// Dưới mức này thẻ Màu mè vẽ bản nhẹ (styles/board/card-types.css, .ct-lod).
const FANCY_LITE_SCALE = 0.5;

const EMPTY_CROSSINGS = [];
const EMPTY_SET = new Set();

// Lớp .canvas: mọi thứ di chuyển theo camera — khung, dây, thẻ, nét vẽ, laser,
// con trỏ người khác, tay cầm. Bọc memo; nhưng thứ thực sự chặn việc dựng lại
// toàn bộ thẻ khi kéo một thẻ vẫn là React.memo của IdeaCard/FrameBox/EdgeLayer
// cùng các prop hàm ổn định (useStableHandlers) — giữ nguyên như trước. Trước là
// một khối JSX trong IdeaMap.jsx; cây DOM và class giữ nguyên.
// Phần tử gần nhất khớp selector, tính từ đích của một sự kiện. Đích có thể là
// document hay nút văn bản (không có closest) nên kiểm tra bằng chính hàm đó.
function closestOf(target, selector) {
  return target && typeof target.closest === "function" ? target.closest(selector) : null;
}

function BoardCanvas({ boardId, branchButtonEnabled, branchCollapse, canGrabShapeHandles, canvasRef, cardHandlers, cardKeys, crossingPreviewId, currentUser, dropTargetId, edgeBridges, edgeDrag, edgeRoutes, editShape, editingGroupTitleId, editingId, flashId, focusSet, frameCardSize, groupById, groupHandlers, handleEdgeEndpointMouseDown, handleSelectionResizeMouseDown, handleShapeHandleMouseDown, hoveredEdgeId, ink, inkDrawings, inkLive, isNodeDropTarget, laser, layoutOwners, linkDraft, linkMode, liveGroups, liveNodes, mode, cardTypeSkin, sketchEditId, nodeById, observeCard, onEdgeClick, onEdgeContextMenu, onEdgeEnter, onEdgeLeave, passesFilter, pendingSource, placeDraft, setCrossingMenu, setHoveredEdgeId, skin, snapGuides, socket, spotlightPeerId, statusDefById, tagDefById, textEdit, textOverlay, treeSwapState }) {
  const { store, selection, camera, edgeMotion, layers } = useBoard();
  const { board, role } = store;
  const { marquee, selBounds, selectedDrawingIds, selectedEdgeIds, selectedGroupIds, selectedIds } = selection;
  const { view } = camera;
  // Thẻ đang được chọn MỘT MÌNH: thẻ đó hiện thanh thao tác và bốn dấu + nối
  // thẻ (IdeaCard `solo`, CardSelectBar.jsx). Không tính khi đang ở công cụ
  // khác, đang nối, đang sửa hay đang vẽ thẻ bản vẽ — lúc đó thanh chỉ che bảng.
  const soloCardId = role !== "viewer" && mode === "select" && !linkMode && editingId == null && sketchEditId == null
    && !edgeDrag && !linkDraft
    && selectedIds.size === 1 && selectedGroupIds.size === 0 && selectedEdgeIds.size === 0 && selectedDrawingIds.size === 0
    ? selectedIds.values().next().value : null;
  // Thu nhỏ dưới 50% thì thẻ Màu mè vẫn là Màu mè nhưng vẽ BẢN NHẸ: bỏ bóng đổ,
  // nền nhiều lớp và chi tiết nhỏ hơn vài pixel. Chỉ đổi một class trên .canvas,
  // không đổi prop của thẻ, nên qua ngưỡng không dựng lại thẻ nào.
  const typeLite = cardTypeSkin === "fancy" && view.scale < FANCY_LITE_SCALE;
  // Loại thẻ tự tạo của board, tra theo node.type ("custom-<id>"). Chỉ dựng lại
  // khi danh sách loại đổi, nên thẻ (memo) nhận lại đúng object cũ.
  const customTypes = cardTypeSkin ? board.cardTypes : null;
  const customTypeById = useMemo(() => customTypeMap(customTypes), [customTypes]);
  // Tiến độ tự tính của các thẻ Game (lib/game-progress.js). Thẻ nhận hai số
  // trần chứ không phải object, nên các thẻ khác (memo) không bị vẽ lại.
  const boardNodes = board.nodes, boardEdges = board.edges, boardStatuses = board.statuses;
  const gameProgressById = useMemo(() => {
    const map = new Map();
    if (!cardTypeSkin) return map;
    for (const n of boardNodes) {
      if (n.type === "game") map.set(n.id, gameProgress({ nodes: boardNodes, edges: boardEdges }, n.id, doneStatusIdsOf(n, boardStatuses)));
    }
    return map;
  }, [cardTypeSkin, boardNodes, boardEdges, boardStatuses]);
  // Ghi chú màu mè viết bằng font vẽ tay (có dấu tiếng Việt); nạp lười như skin vẽ tay.
  useEffect(() => { if (cardTypeSkin === "fancy") void loadSketchFonts(); }, [cardTypeSkin]);
  const { t } = useLingui();
  const { hiddenNodeIds, hiddenEdgeIds, collapsedIds, canCollapseIds, hiddenCountById, toggleCollapse } = branchCollapse;
  const visibleEdges = useMemo(
    () => hiddenEdgeIds.size ? board.edges.filter((edge) => !hiddenEdgeIds.has(String(edge.id))) : board.edges,
    [board.edges, hiddenEdgeIds]
  );
  const visibleNodes = useMemo(
    () => hiddenNodeIds.size ? liveNodes.filter((node) => !hiddenNodeIds.has(String(node.id))) : liveNodes,
    [liveNodes, hiddenNodeIds]
  );
  const canShowBranchButtons = branchButtonEnabled && mode === "select" && !linkMode;
  // Giao điểm của dây đang rê chuột (chỉ tính cho một dây nên rẻ), và các dây
  // đang có cầu với nó để tô khác chấm.
  const hoveredCrossings = useMemo(
    () => (role !== "viewer" && hoveredEdgeId != null && !edgeDrag ? crossingsOf(hoveredEdgeId, edgeRoutes) : EMPTY_CROSSINGS),
    [role, hoveredEdgeId, edgeDrag, edgeRoutes]
  );
  const bridgedWith = useMemo(
    () => (hoveredCrossings.length ? bridgePartnersOf(board.edges, hoveredEdgeId) : EMPTY_SET),
    [board.edges, hoveredEdgeId, hoveredCrossings]
  );

  // ── Lớp Làm / Chơi (lib/useBoardLayers.js) ───────────────────────────────
  // Thẻ và dây KHÔNG thuộc lớp đang xem thì mờ (class trên .canvas + biến
  // --layer-dim, styles/board/layers.css) và chỉ còn MỘT việc làm được với
  // chúng trên bảng: thêm vào lớp đang xem. Không kéo, không sửa, không xoá,
  // không mở menu — muốn sửa thì chuyển sang lớp của nó. Chặn ở pha capture của
  // .canvas, trước mọi handler của thẻ và dây, nên không phải sửa từng handler.
  // - Chuột: rê vào thì thẻ/dây nổi lên kèm gợi ý, bấm là thêm.
  // - Cảm ứng/bút (không có hover): chạm lần đầu để nhắm (nổi lên như khi rê
  //   chuột), chạm lần nữa để thêm; chạm chỗ khác thì thôi.
  // Người chỉ xem thấy lớp mờ nhưng không nhắm và không thêm được gì.
  const layerMode = layers.mode;
  const canLayerEdit = role !== "viewer";
  const edgeById = useMemo(() => new Map(boardEdges.map((edge) => [edge.id, edge])), [boardEdges]);
  const [layerHoverId, setLayerHoverId] = useState(null); // thẻ mờ đang nằm dưới chuột
  const pointerTypeRef = useRef("mouse");
  const offLayerCardId = (target) => {
    const el = closestOf(target, ".idea-card");
    return el && !el.classList.contains("in-" + layerMode) ? Number(el.getAttribute("data-id")) : null;
  };
  const offLayerEdge = (target) => {
    const el = closestOf(target, "[data-edge-id]");
    const edge = el ? edgeById.get(Number(el.getAttribute("data-edge-id"))) : null;
    return edge && !inLayer(edge, layerMode) ? edge : null;
  };
  // Thứ đang được nhắm: { kind, id } hoặc null. Ưu tiên thứ đã chạm (pick),
  // rồi thẻ dưới chuột, rồi dây dưới chuột.
  const layerTarget = (() => {
    if (!canLayerEdit) return null;
    const pick = layers.pick;
    if (pick?.kind === "node") { const n = nodeById.get(pick.id); if (n && !inLayer(n, layerMode)) return pick; }
    if (pick?.kind === "edge" && layers.canAddEdge(edgeById.get(pick.id))) return pick;
    const hoverNode = layerHoverId != null ? nodeById.get(layerHoverId) : null;
    if (hoverNode && !inLayer(hoverNode, layerMode)) return { kind: "node", id: layerHoverId };
    if (hoveredEdgeId != null && layers.canAddEdge(edgeById.get(hoveredEdgeId))) return { kind: "edge", id: hoveredEdgeId };
    return null;
  })();
  const layerHotEdge = layerTarget?.kind === "edge" ? edgeById.get(layerTarget.id) : null;
  // Thêm dây là thêm cả hai thẻ đầu mút, nên cả hai cùng nổi lên với dây.
  const isLayerHotNode = (id) => (layerTarget?.kind === "node"
    ? layerTarget.id === id
    : !!layerHotEdge && (layerHotEdge.from === id || layerHotEdge.to === id));
  // Chỗ đặt gợi ý: góc trên phải của thẻ, hoặc giữa dây.
  const layerHintAt = (() => {
    if (!layerTarget) return null;
    if (layerTarget.kind === "edge") return edgeRoutes.get(layerTarget.id)?.label ?? null;
    const n = nodeById.get(layerTarget.id);
    return n ? { x: n.x + (frameCardSize(n.id)?.w ?? n.w ?? 210), y: n.y } : null;
  })();
  const layerName = layerMode === LAYER_PLAY ? t`Chơi` : t`Làm`;
  const layerHintText = layerTarget?.kind === "edge"
    ? (layers.pick ? t`Chạm lần nữa để thêm dây nối và hai thẻ vào lớp ${layerName}` : t`Bấm để thêm dây nối và hai thẻ vào lớp ${layerName}`)
    : (layers.pick ? t`Chạm lần nữa để thêm vào lớp ${layerName}` : t`Bấm để thêm vào lớp ${layerName}`);

  function handleLayerPointerDownCapture(e) {
    pointerTypeRef.current = e.pointerType || "mouse";
    const onOffLayer = offLayerCardId(e.target) != null || !!offLayerEdge(e.target);
    // Chạm ra chỗ khác: thôi nhắm.
    if (!onOffLayer) { if (layers.pick) layers.setPick(null); return; }
    // Chuột phải / giữa vẫn lia bảng như thường; chỉ chặn cú bấm chính.
    if (e.button === 0) e.stopPropagation();
  }
  function handleLayerClickCapture(e) {
    const cardId = offLayerCardId(e.target);
    const edge = cardId == null ? offLayerEdge(e.target) : null;
    if (cardId == null && !edge) return;
    e.stopPropagation();
    if (!canLayerEdit || (edge && !layers.canAddEdge(edge))) return;
    const target = cardId != null ? { kind: "node", id: cardId } : { kind: "edge", id: edge.id };
    const armed = layers.pick && layers.pick.kind === target.kind && layers.pick.id === target.id;
    if (pointerTypeRef.current !== "mouse" && !armed) { layers.setPick(target); return; }
    if (target.kind === "node") layers.addNode(target.id); else layers.addEdge(target.id);
  }
  // Nhấp đúp (sửa nhanh) và chuột phải (menu) trên thứ đang mờ: không làm gì.
  function handleLayerBlockCapture(e) {
    if (offLayerCardId(e.target) == null && !offLayerEdge(e.target)) return;
    e.stopPropagation();
    if (e.type === "contextmenu") e.preventDefault();
  }
  function handleLayerPointerOver(e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    const id = offLayerCardId(e.target);
    setLayerHoverId((cur) => (cur === id ? cur : id));
  }
  function handleLayerPointerOut(e) {
    const to = e.relatedTarget;
    if (closestOf(to, ".idea-card")) return;
    setLayerHoverId(null);
  }
  return (
    <>
      <div
        className={"canvas layer-" + layerMode + (typeLite ? " ct-lod" : "")}
        ref={canvasRef}
        style={{ transform: `translate(${view.panX}px, ${view.panY}px) scale(${view.scale})`, "--layer-dim": layers.dim / 100 }}
        onPointerDownCapture={handleLayerPointerDownCapture}
        onClickCapture={handleLayerClickCapture}
        onDoubleClickCapture={handleLayerBlockCapture}
        onContextMenuCapture={handleLayerBlockCapture}
        onPointerOver={canLayerEdit ? handleLayerPointerOver : undefined}
        onPointerOut={canLayerEdit ? handleLayerPointerOut : undefined}
      >
        {marquee && (
          <div className="marquee-box" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} />
        )}
        {placeDraft && (
          <div className="place-draft" style={{ left: placeDraft.x, top: placeDraft.y, width: placeDraft.w, height: placeDraft.h }} />
        )}
        {/* TAY CẦM SỬA HÌNH — hiện khi chọn đúng MỘT hình khối. Kéo tay cầm
            góc để đặt từng đỉnh, kéo tay cầm cạnh (ô tròn ở giữa cạnh) để dời
            trọn một cạnh. Với hình định nghĩa bằng hộp bao (chữ nhật, ê-líp,
            hình thoi, tam giác cân) thì góc là góc hộp và cạnh là mép hộp —
            xem ghi chú dài ở lib/shape.js về lý do hai ý nghĩa khác nhau.
            Hiện ở mode Chuột, VÀ ở mode Vẽ khi đang cầm BÚT. Ở mode Vẽ thì
            `.ink-capture` phủ kín khung nhìn nên chúng không tự nhận được
            chuột — handleInkCaptureMouseDown dò tay để bắt hộ (xem
            shapeHandleAt). Cố ý chỉ ở tool Bút: cục gôm quét trúng tay cầm là
            xoá mất hình, còn tool Hình khối thì việc đang làm là ĐẶT hình mới,
            mấy ô vuông nhỏ nằm giữa vùng kéo chỉ tổ vướng. */}
        {editShape && canGrabShapeHandles && role !== "viewer" && editShape.handles.map((h) => (
          <div
            key={h.t + h.i}
            className={"shape-handle" + (h.t === HANDLE_EDGE ? " edge" : "")}
            // Bù trừ zoom, cùng lý do với tay cầm của hộp bao vùng chọn: cỡ cố
            // định thì ở zoom 40% không bấm nổi, ở 240% thì to hơn cả cái hình.
            style={{
              left: h.x, top: h.y,
              transform: `translate(-50%, -50%) scale(${1 / view.scale})`
            }}
            title={h.t === HANDLE_EDGE ? t`Kéo để dời cả cạnh này` : t`Kéo để đặt góc này vào chỗ khác`}
            onPointerDown={(e) => handleShapeHandleMouseDown(e, h)}
          />
        ))}
        {/* HỘP BAO VÙNG CHỌN. Bản thân hộp KHÔNG nhận chuột (pointer-events:
            none trong CSS) — nó chỉ nói cho mắt biết "cả vùng này là một cụm".
            Cú kéo trong lòng hộp do handleViewportMouseDown bắt, nên bấm trúng
            một cái thẻ ở giữa vùng vẫn là bấm vào cái thẻ đó: bấm đúp để sửa,
            kéo góc ảnh, bấm chip… tất cả còn nguyên.
            Bốn tay cầm ở góc thì NGƯỢC LẠI, chúng bật lại pointer-events —
            chúng là thứ duy nhất trong hộp cướp chuột, và chỉ ở đúng 4 ô nhỏ.
            Chỉ hiện ở mode Chuột: ở mode Vẽ cả khung nhìn đã bị .ink-capture
            phủ kín, tay cầm sẽ không bao giờ bấm được, mà vẫn che mất chỗ vẽ. */}
        {selBounds && mode === "select" && (
          <div
            className={"selection-box" + (dropTargetId?.kind === "selection" ? " drop" : "")}
            style={{ left: selBounds.x, top: selBounds.y, width: selBounds.w, height: selBounds.h }}
          >
            {role !== "viewer" && SELECTION_CORNERS.map((corner) => {
              const p = cornerPoint(selBounds, corner);
              return (
                <div
                  key={corner}
                  className={"selection-handle " + corner}
                  // Bù trừ zoom: tay cầm nằm trong .canvas (đã scale) nên nếu
                  // để cỡ cố định thì ở zoom 40% nó bé tới mức không bấm nổi,
                  // còn ở zoom 240% thì nó to hơn cả cái thẻ.
                  style={{
                    left: p.x - selBounds.x,
                    top: p.y - selBounds.y,
                    transform: `translate(-50%, -50%) scale(${1 / view.scale})`
                  }}
                  title={t`Kéo để phóng to / thu nhỏ cả cụm`}
                  onPointerDown={(e) => handleSelectionResizeMouseDown(e, corner)}
                />
              );
            })}
          </div>
        )}
        {liveGroups.map((group) => (
          <FrameBox
            key={group.id}
            group={group}
            treeSwapState={treeSwapState(edgeKey("group", group.id))}
            editingTitle={editingGroupTitleId === group.id}
            dropTarget={!!dropTargetId && dropTargetId.kind === "group" && dropTargetId.id === group.id}
            selected={selectedGroupIds.has(group.id)}
            h={groupHandlers}
          />
        ))}

        <EdgeLayer
          edgeMotion={edgeMotion}
          layerMode={layerMode}
          playFlow={layers.playFlow}
          layerHotEdgeId={layerHotEdge ? layerHotEdge.id : null}
          edges={visibleEdges}
          routes={edgeRoutes}
          bridges={edgeBridges}
          focusEdgeId={crossingPreviewId}
          nodeById={nodeById}
          groupById={groupById}
          cardSize={frameCardSize}
          sketch={skin === "sketch"}
          hoveredEdgeId={hoveredEdgeId}
          selectedEdgeIds={selectedEdgeIds}
          edgeDragId={edgeDrag ? edgeDrag.edgeId : null}
          snapGuides={snapGuides}
          linkDraft={linkDraft}
          edgeDraft={edgeDrag}
          onEdgeEnter={onEdgeEnter}
          onEdgeLeave={onEdgeLeave}
          onEdgeClick={onEdgeClick}
          onEdgeContextMenu={onEdgeContextMenu}
        />

        {visibleNodes.map((liveNode) => {
          const nodeId = String(liveNode.id);
          const liveText = editingId === liveNode.id ? null : textOverlay.get(String(liveNode.id));
          const renderNode = liveText
            ? { ...liveNode, title: liveText.title ?? liveNode.title, desc: liveText.desc ?? liveNode.desc }
            : liveNode;
          return (
            <IdeaCard
              key={cardKeyOf(cardKeys, liveNode.id)}
              node={renderNode}
              layoutLocked={layoutOwners.has(edgeKey("node", liveNode.id))}
              layoutSwappable={!liveNode.locked && layoutOwners.has(edgeKey("node", liveNode.id)) && layoutOwners.get(edgeKey("node", liveNode.id)) !== edgeKey("node", liveNode.id)}
              treeSwapState={treeSwapState(edgeKey("node", liveNode.id))}
              boardId={boardId}
              statusDef={statusDefById.get(liveNode.statusId) ?? null}
              tagDef={tagDefById.get(liveNode.tagId) ?? null}
              statuses={board.statuses}
              tags={board.tags}
              currentUser={currentUser}
              observeCard={observeCard}
              canEdit={role !== "viewer"}
              branchCanCollapse={canCollapseIds.has(nodeId)}
              branchCollapsed={collapsedIds.has(nodeId)}
              branchHiddenCount={hiddenCountById.get(nodeId) ?? 0}
              onBranchToggle={canShowBranchButtons ? toggleCollapse : undefined}
              editing={editingId === liveNode.id}
              dimmed={(!passesFilter(liveNode) || (focusSet != null && !focusSet.has(liveNode.id))) && editingId !== liveNode.id}
              linkPending={linkMode && pendingSource === liveNode.id}
              dropTarget={isNodeDropTarget(liveNode.id)}
              selected={selectedIds.has(liveNode.id)}
              solo={soloCardId === liveNode.id}
              flash={flashId === liveNode.id}
              typeSkin={cardTypeSkin}
              sketching={sketchEditId === liveNode.id}
              progressDone={gameProgressById.get(liveNode.id)?.done}
              progressTotal={gameProgressById.get(liveNode.id)?.total}
              customType={customTypeById.get(liveNode.type) ?? null}
              customTypes={customTypes}
              palette={board.palette}
              layerHot={isLayerHotNode(liveNode.id)}
              playStart={layers.startId === liveNode.id}
              h={cardHandlers}
            />
          );
        })}

        <PeerLayer socket={socket} nodeById={nodeById} groupById={groupById} cardSize={frameCardSize} spotlightPeerId={spotlightPeerId} scale={view.scale} />

        <InkLayer
          drawings={inkDrawings}
          draft={ink.draft}
          eraseIds={ink.eraseIds}
          cut={ink.cut}
          liveStrokes={inkLive.liveStrokes}
          sketch={skin === "sketch"}
          editingTextId={textEdit ? textEdit.id : null}
          selectedIds={selectedDrawingIds}
        />

        {/* Nằm trong .canvas nên vệt bám theo bảng khi lia/phóng — chỉ vào
            một cái thẻ thì vệt ở lại đúng cái thẻ đó, không trôi ra chỗ khác
            khi người xem lia bảng. */}
        <LaserLayer socket={socket} store={laser.store} scale={view.scale} />

        {/* Tay cầm nổi trên cùng, tách khỏi .edge-layer: đầu dây thường trùng
            đúng chỗ connector-zone của thẻ (cả hai đều ở tâm cạnh), và thẻ
            luôn vẽ sau .edge-layer nên connector-zone sẽ che tay cầm nếu để
            chung lớp — chuột sẽ trúng connector-zone thay vì tay cầm. */}
        {/* Gợi ý "bấm để thêm vào lớp": một phần tử duy nhất đặt cạnh thứ đang
            nhắm, bù trừ zoom như các tay cầm. Không nhận chuột — cú bấm phải
            rơi xuống thẻ/dây bên dưới. */}
        {layerTarget && layerHintAt && (
          <div
            className="layer-add-hint"
            role="status"
            style={{ left: layerHintAt.x, top: layerHintAt.y, transform: `scale(${1 / view.scale})` }}
          >
            <span className="layer-add-plus" aria-hidden="true">+</span>
            <span className="layer-add-text">{layerHintText}</span>
          </div>
        )}

        {role !== "viewer" && hoveredEdgeId != null && !edgeDrag && (() => {
          const edge = visibleEdges.find((e) => e.id === hoveredEdgeId);
          // Dây mờ (không thuộc lớp đang xem) không có tay cầm đầu dây hay chấm
          // giao điểm: nó chỉ thêm vào lớp được.
          if (!edge || !inLayer(edge, layerMode)) return null;
          const route = edgeRoutes.get(edge.id);
          if (!route) return null;
          const p1 = route.start, p2 = route.end;
          return (
            <svg
              className="edge-handle-layer"
              onMouseLeave={() => setHoveredEdgeId((id) => (id === edge.id ? null : id))}
            >
              <circle
                className="edge-handle" cx={p1.x} cy={p1.y} r={6}
                onMouseEnter={() => setHoveredEdgeId(edge.id)}
                onPointerDown={(e) => handleEdgeEndpointMouseDown(e, edge, "from")}
              />
              <circle
                className="edge-handle" cx={p2.x} cy={p2.y} r={6}
                onMouseEnter={() => setHoveredEdgeId(edge.id)}
                onPointerDown={(e) => handleEdgeEndpointMouseDown(e, edge, "to")}
              />
              {/* Giao điểm với dây khác: bấm để chọn dây nào vượt lên (cầu). */}
              {hoveredCrossings.map(({ at, otherId }, i) => (
                <circle
                  key={`${otherId}-${i}`}
                  className={"edge-crossing" + (bridgedWith.has(String(otherId)) ? " bridged" : "")}
                  data-crossing={`${edge.id}-${otherId}`}
                  cx={at.x} cy={at.y} r={3}
                  onMouseEnter={() => setHoveredEdgeId(edge.id)}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    // Bỏ trạng thái rê chuột của dây này: khi menu mở, chỉ dây
                    // đang được xem trước trong menu mới sáng lên.
                    setHoveredEdgeId(null);
                    setCrossingMenu({ a: edge.id, b: otherId, x: e.clientX, y: e.clientY });
                  }}
                >
                  <title>{t`Chọn dây nối vượt lên ở giao điểm này`}</title>
                </circle>
              ))}
            </svg>
          );
        })()}
      </div>
    </>
  );
}

export default memo(BoardCanvas);
