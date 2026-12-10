import { memo, useId, useMemo } from "react";
import { colorVar } from "../lib/badges.js";
import { edgeEndpoint } from "../lib/board-geometry.js";
import { seedFrom, sketchyConnector } from "../lib/sketchy.js";
import { relationDefinition, isGameDesignRelation } from "../lib/game-design.js";
import { bridgeArc, bridgeHoles, CUT_REACH, CUT_WIDTH } from "../lib/edge-crossings.js";
import { LAYER_PLAY, LAYER_WORK, inLayer, isCardEdge, layerClasses } from "../lib/board-layers.js";
import { EMPTY_PLAY_FLOW, PLAY_UNKNOWN } from "../lib/play-flow.js";
import { PLAY_BADGE_R, placePlayBadges } from "../lib/play-badges.js";

const EDGE_DASH = "6 5";

// Dây này vẽ theo kiểu lớp Chơi (luôn có mũi tên, vòng số, dây quay lại) hay
// kiểu lớp Làm (quan hệ Phụ thuộc / Mở khóa như trước giờ). Dây thuộc CẢ hai
// lớp vẽ theo chế độ đang xem; dây chỉ thuộc một lớp luôn vẽ theo lớp của nó
// (ở chế độ kia nó chỉ mờ đi, không đổi nghĩa).
function drawsAsPlay(edge, layerMode) {
  if (edge.layers === undefined || !isCardEdge(edge)) return false;
  return layerMode === LAYER_PLAY ? inLayer(edge, LAYER_PLAY) : !inLayer(edge, LAYER_WORK);
}

function EdgeLayer({
  edges, routes, bridges, focusEdgeId, nodeById, groupById, cardSize, sketch, edgeMotion,
  gameDesign, cycleEdgeIds, layerMode = LAYER_WORK, playFlow = EMPTY_PLAY_FLOW, layerHotEdgeId = null,
  hoveredEdgeId, selectedEdgeIds, edgeDragId, snapGuides, linkDraft, edgeDraft,
  onEdgeEnter, onEdgeLeave, onEdgeClick, onEdgeContextMenu
}) {
  // ID mask riêng cho mỗi lớp dây (không dùng ID board/dây trực tiếp).
  const maskPrefix = "edge-gap-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  // Vòng số của các dây chơi (lib/play-flow.js tính nhãn, lib/play-badges.js
  // tìm chỗ đặt để hai vòng không đè lên nhau hay đè lên mũi tên). Vẽ thành một
  // lượt riêng SAU mọi dây, để dây vẽ sau không cắt ngang vòng số của dây trước.
  const playBadges = useMemo(() => {
    const items = [];
    const tips = [];
    for (const edge of edges) {
      if (edgeDragId === edge.id) continue;
      const route = routes.get(edge.id);
      if (!route) continue;
      const asPlay = drawsAsPlay(edge, layerMode);
      if (asPlay || edge.arrow !== "none") tips.push(route.end);
      if (!asPlay) continue;
      // Dây quay lại (null) không có số. Dây chơi chưa có nhãn (đầu mút vừa rời
      // lớp, bản ghép chưa dọn xong) coi như chưa nối vào luồng.
      const label = playFlow.labels.has(edge.id) ? playFlow.labels.get(edge.id) : PLAY_UNKNOWN;
      if (label === null) continue;
      items.push({ id: edge.id, route, label, off: !inLayer(edge, layerMode) });
    }
    if (!items.length) return items;
    // Dây tạo trước giữ chỗ giữa dây của mình; dây tạo sau nhường.
    items.sort((a, b) => a.id - b.id);
    const at = placePlayBadges(items, tips);
    return items.map((item) => ({ ...item, at: at.get(item.id) })).filter((item) => item.at);
  }, [edges, routes, edgeDragId, layerMode, playFlow]);
  return (
    <svg className="edge-layer">
      <defs>
        <marker id="edge-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
        </marker>
      </defs>
      {edges.map((edge, index) => {
        if (edgeDragId === edge.id) return null;
        const route = routes.get(edge.id);
        if (!route) return null;
        // Sáng lên khi rê chuột vào dây, hoặc khi lựa chọn của dây này trong menu
        // giao điểm đang được rê chuột (focusEdgeId).
        const hot = hoveredEdgeId === edge.id || focusEdgeId === edge.id;
        const asPlay = drawsAsPlay(edge, layerMode);
        // Dây quay lại (đóng vòng lặp): nét đứt đỏ, không số.
        const playBack = asPlay && playFlow.labels.get(edge.id) === null;
        const playClass = asPlay ? " play" + (playBack ? " play-back" : "") : "";
        // Quan hệ Phụ thuộc / Mở khóa và vòng phụ thuộc là chuyện của lớp Làm.
        const relationClass = !asPlay && gameDesign && isGameDesignRelation(edge.relation) ? ` relation-${edge.relation}` : "";
        const cycleClass = !asPlay && cycleEdgeIds?.has(edge.id) ? " dependency-cycle" : "";
        // Cầu do người dùng chọn, chỉ đổi nét nhìn thấy; vùng bấm (.hit) vẫn liền.
        // - Vòm: dây này vượt lên; khoét nét quanh giao điểm rồi vẽ vòm thay vào.
        // - Viền nền: dây này nằm dưới; khoét một dải dọc theo dây trên, chỉ
        //   trong vòng CUT_REACH quanh giao điểm.
        const edgeArcs = bridges?.arcs.get(edge.id);
        const edgeCuts = bridges?.cuts.get(edge.id);
        const maskId = edgeArcs?.length || edgeCuts?.length ? `${maskPrefix}-${index}` : null;
        const maskBox = maskId && {
          x: route.bounds.minX - 12, y: route.bounds.minY - 12,
          width: route.bounds.maxX - route.bounds.minX + 24, height: route.bounds.maxY - route.bounds.minY + 24
        };
        const arcs = edgeArcs?.length ? edgeArcs.map((bridge) => bridgeArc(bridge).d).join(" ") : null;
        const visibleClass = "visible" + (hot ? " hot" : "") + (selectedEdgeIds.has(edge.id) ? " selected" : "") + relationClass + cycleClass + playClass;
        const strokeStyle = edge.color && !playBack ? { stroke: colorVar(edge.color) } : undefined;
        const dash = playBack || edge.style === "dashed" ? EDGE_DASH : undefined;
        // Nhãn chữ của dây nhường chỗ giữa dây cho vòng số.
        const labelDy = asPlay && !playBack ? PLAY_BADGE_R + 6 : 4;
        return (
          <g
            key={edge.id}
            // "in-work" / "in-play": lớp của dây; .canvas quyết định lớp nào mờ
            // (styles/board/layers.css). "layer-hot": dây mờ đang được nhắm để
            // thêm vào lớp đang xem.
            className={"edge " + layerClasses(edge) + (layerHotEdgeId === edge.id ? " layer-hot" : "")}
            onMouseEnter={() => onEdgeEnter(edge.id)}
            onMouseLeave={() => onEdgeLeave(edge.id)}
          >
            {maskId && (
              <mask id={maskId} maskUnits="userSpaceOnUse" {...maskBox}>
                <rect {...maskBox} fill="white" />
                {edgeArcs && bridgeHoles(edgeArcs).map((hole, i) => <circle key={`a${i}`} cx={hole.at.x} cy={hole.at.y} r={hole.r} fill="black" />)}
                {edgeCuts?.map((cut, i) => {
                  const over = routes.get(cut.overId);
                  if (!over) return null;
                  const clipId = `${maskId}-c${i}`;
                  return (
                    <g key={`c${i}`}>
                      <clipPath id={clipId}><circle cx={cut.at.x} cy={cut.at.y} r={CUT_REACH} /></clipPath>
                      <path d={over.d} fill="none" stroke="black" strokeWidth={CUT_WIDTH} clipPath={`url(#${clipId})`} />
                    </g>
                  );
                })}
              </mask>
            )}
            <path
              className="hit"
              data-edge-id={edge.id}
              d={route.d}
              fill="none"
              onClick={(e) => onEdgeClick(e, edge.id)}
              onContextMenu={(e) => onEdgeContextMenu(e, edge.id)}
            />
            <path
              className={visibleClass}
              d={sketch ? sketchyConnector(route.d, seedFrom(edge.id)) : route.d}
              fill="none"
              style={strokeStyle}
              strokeDasharray={dash}
              // Dây chơi luôn có mũi tên: nó là thứ tự đi, không có "vô hướng".
              markerEnd={!asPlay && edge.arrow === "none" ? undefined : "url(#edge-arrow)"}
              mask={maskId ? `url(#${maskId})` : undefined}
            />
            {arcs && <path className={visibleClass + " bridge-arc"} d={arcs} fill="none" style={strokeStyle} strokeDasharray={dash} />}
            {edgeMotion && (
              <g aria-hidden="true" pointerEvents="none" mask={maskId ? `url(#${maskId})` : undefined}>
                <circle className="edge-motion-dot" r="3.5">
                  <animateMotion path={route.d} dur="2.8s" repeatCount="indefinite" />
                </circle>
              </g>
            )}
            {edge.label && (
              <text className="edge-label" x={route.label.x} y={route.label.y - labelDy} textAnchor="middle">{edge.label}</text>
            )}
            {!asPlay && gameDesign && isGameDesignRelation(edge.relation) && route.length >= 150 && (
              <text className={`edge-label edge-relation-label relation-${edge.relation}`} x={route.label.x} y={route.label.y + 12} textAnchor="middle">
                {relationDefinition(edge.relation).label}
              </text>
            )}
          </g>
        );
      })}
      {/* Vòng số: nền và viền theo biến CSS của board, bán kính 12px; nhãn dài
          ("12ab") thì vòng dãn thành viên thuốc. "?" = chưa nối vào luồng (viền
          đứt). Không nhận chuột: bấm vào vòng số là bấm vào dây bên dưới. */}
      {playBadges.length > 0 && (
        <g className="play-badges">
          {playBadges.map(({ id, at, label, off }) => {
            const w = Math.max(PLAY_BADGE_R * 2, 10 + label.length * 7);
            return (
              <g
                key={id}
                className={"play-badge" + (label === PLAY_UNKNOWN ? " unknown" : "") + (off ? " off-layer" : "") + (layerHotEdgeId === id ? " layer-hot" : "")}
                data-play-badge={id}
                transform={`translate(${at.x} ${at.y})`}
              >
                <rect x={-w / 2} y={-PLAY_BADGE_R} width={w} height={PLAY_BADGE_R * 2} rx={PLAY_BADGE_R} />
                <text textAnchor="middle" dominantBaseline="central">{label}</text>
              </g>
            );
          })}
        </g>
      )}
      {snapGuides.map((g, i) => (g.axis === "v"
        ? <line key={i} className="snap-guide" x1={g.pos} y1={g.start} x2={g.pos} y2={g.end} />
        : <line key={i} className="snap-guide" x1={g.start} y1={g.pos} x2={g.end} y2={g.pos} />))}
      {linkDraft && (() => {
        const from = edgeEndpoint(linkDraft.fromKind || "node", linkDraft.fromId, nodeById, groupById, cardSize);
        if (!from) return null;
        return <line className="draft" x1={from.x} y1={from.y} x2={linkDraft.x} y2={linkDraft.y} />;
      })()}
      {edgeDraft && (() => {
        const fixed = edgeEndpoint(edgeDraft.fixedKind, edgeDraft.fixedId, nodeById, groupById, cardSize);
        if (!fixed) return null;
        return <line className="draft" x1={fixed.x} y1={fixed.y} x2={edgeDraft.x} y2={edgeDraft.y} />;
      })()}
    </svg>
  );
}

export default memo(EdgeLayer);
