import { memo, useId } from "react";
import { colorVar } from "../lib/badges.js";
import { edgeEndpoint } from "../lib/board-geometry.js";
import { seedFrom, sketchyConnector } from "../lib/sketchy.js";
import { relationDefinition, isGameDesignRelation } from "../lib/game-design.js";
import { bridgeArc, bridgeHoles, CUT_REACH, CUT_WIDTH } from "../lib/edge-crossings.js";

const EDGE_DASH = "6 5";

function EdgeLayer({
  edges, routes, bridges, focusEdgeId, nodeById, groupById, cardSize, sketch, edgeMotion,
  gameDesign, cycleEdgeIds,
  hoveredEdgeId, selectedEdgeIds, edgeDragId, snapGuides, linkDraft, edgeDraft,
  onEdgeEnter, onEdgeLeave, onEdgeClick, onEdgeContextMenu
}) {
  // ID mask riêng cho mỗi lớp dây (không dùng ID board/dây trực tiếp).
  const maskPrefix = "edge-gap-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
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
        const relationClass = gameDesign && isGameDesignRelation(edge.relation) ? ` relation-${edge.relation}` : "";
        const cycleClass = cycleEdgeIds?.has(edge.id) ? " dependency-cycle" : "";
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
        const visibleClass = "visible" + (hot ? " hot" : "") + (selectedEdgeIds.has(edge.id) ? " selected" : "") + relationClass + cycleClass;
        const strokeStyle = edge.color ? { stroke: colorVar(edge.color) } : undefined;
        const dash = edge.style === "dashed" ? EDGE_DASH : undefined;
        return (
          <g
            key={edge.id}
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
              markerEnd={edge.arrow === "none" ? undefined : "url(#edge-arrow)"}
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
              <text className="edge-label" x={route.label.x} y={route.label.y - 4} textAnchor="middle">{edge.label}</text>
            )}
            {gameDesign && isGameDesignRelation(edge.relation) && route.length >= 150 && (
              <text className={`edge-label edge-relation-label relation-${edge.relation}`} x={route.label.x} y={route.label.y + 12} textAnchor="middle">
                {relationDefinition(edge.relation).label}
              </text>
            )}
          </g>
        );
      })}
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
