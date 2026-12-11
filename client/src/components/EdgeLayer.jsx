import { memo, useId, useMemo } from "react";
import { colorVar } from "../lib/badges.js";
import { edgeEndpoint } from "../lib/board-geometry.js";
import { seedFrom, sketchyConnector } from "../lib/sketchy.js";
import { relationDefinition, isGameDesignRelation } from "../lib/game-design.js";
import { bridgeArc, bridgeHoles, CUT_REACH, CUT_WIDTH } from "../lib/edge-crossings.js";
import { LAYER_PLAY, LAYER_WORK, inLayer, isCardEdge, layerClasses } from "../lib/board-layers.js";
import { EMPTY_PLAY_FLOW, PLAY_UNKNOWN } from "../lib/play-flow.js";
import { PLAY_BADGE_R, placePlayBadges, playBadgeScale } from "../lib/play-badges.js";
import { edgeMotionTiming } from "../lib/edge-motion.js";

const EDGE_DASH = "6 5";

function EdgeMotion({ route, asPlay, playBack, maskId, color, prefs }) {
  const timing = edgeMotionTiming(route.length, prefs);
  if (!timing) return null;
  const { travel, gap, interval, lanes } = timing;
  // A long wire can have several pairs in flight. Reuse each SVG pair only
  // after both its dots have finished, while starting new pairs on schedule.
  const cycle = interval * lanes;
  const keyTimes = `0;${travel / cycle};1`;
  const style = color ? { fill: colorVar(color) } : undefined;
  return (
    <g className={asPlay ? "play-motion" + (playBack ? " play-back" : "") : undefined} aria-hidden="true" pointerEvents="none" mask={maskId ? `url(#${maskId})` : undefined}>
      {Array.from({ length: lanes }, (_, lane) => [4, 2.5].map((radius, dot) => {
        const begin = `${lane * interval + dot * gap}s`;
        const dur = `${cycle}s`;
        return (
          <circle key={`${lane}-${dot}`} className="edge-motion-dot" r={radius} opacity="0" style={style}>
            <animateMotion path={route.d} begin={begin} dur={dur} calcMode="linear" keyTimes={keyTimes} keyPoints="0;1;1" repeatCount="indefinite" />
            <animate attributeName="opacity" begin={begin} dur={dur} calcMode="discrete" keyTimes={keyTimes} values="1;0;0" repeatCount="indefinite" />
          </circle>
        );
      }))}
    </g>
  );
}

// Dây của lớp Chơi có mũi tên, vòng số và kiểu dây quay lại.
function drawsAsPlay(edge, layerMode) {
  return isCardEdge(edge) && inLayer(edge, LAYER_PLAY) && (layerMode === LAYER_PLAY || !inLayer(edge, LAYER_WORK));
}

function EdgeLayer({
  edges, routes, bridges, focusEdgeId, nodeById, groupById, cardSize, sketch, edgeMotion, edgeMotionPrefs, motionColorPreview,
  gameDesign, cycleEdgeIds, layerMode = LAYER_WORK, playFlow = EMPTY_PLAY_FLOW,
  hoveredEdgeId, selectedEdgeIds, edgeDragId, snapGuides, linkDraft, edgeDraft, zoom = 1,
  onEdgeEnter, onEdgeLeave, onEdgeClick, onEdgeContextMenu
}) {
  // ID mask riêng cho mỗi lớp dây (không dùng ID board/dây trực tiếp).
  const maskPrefix = "edge-gap-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const badgeScale = playBadgeScale(zoom);
  const badgeRadius = PLAY_BADGE_R * badgeScale;
  // Vòng số của các dây chơi (lib/play-flow.js tính nhãn, lib/play-badges.js
  // tìm chỗ đặt để hai vòng không đè lên nhau hay đè lên mũi tên). Vẽ thành một
  // lượt riêng SAU mọi dây, để dây vẽ sau không cắt ngang vòng số của dây trước.
  const playBadges = useMemo(() => {
    const items = [];
    const tips = [];
    const wires = [];
    for (const edge of edges) {
      if (edgeDragId === edge.id) continue;
      const route = routes.get(edge.id);
      if (!route) continue;
      const asPlay = drawsAsPlay(edge, layerMode);
      if (asPlay || inLayer(edge, layerMode)) wires.push({ id: edge.id, route });
      if (asPlay || edge.arrow !== "none") tips.push(route.end);
      if (!asPlay) continue;
      // Dây quay lại (null) không có số. Dây chơi chưa có nhãn (đầu mút vừa rời
      // lớp, bản ghép chưa dọn xong) coi như chưa nối vào luồng.
      const label = playFlow.labels.has(edge.id) ? playFlow.labels.get(edge.id) : PLAY_UNKNOWN;
      if (label === null) continue;
      items.push({ id: edge.id, route, label, offLayer: !inLayer(edge, layerMode) });
    }
    if (!items.length) return items;
    // Dây tạo trước giữ chỗ giữa dây của mình; dây tạo sau nhường.
    items.sort((a, b) => a.id - b.id);
    const at = placePlayBadges(items, tips, badgeRadius, wires);
    return items.map((item) => ({ ...item, at: at.get(item.id) })).filter((item) => item.at);
  }, [edges, routes, edgeDragId, layerMode, playFlow, badgeRadius]);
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
        const active = inLayer(edge, layerMode);
        const hot = active && (hoveredEdgeId === edge.id || focusEdgeId === edge.id);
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
        const visibleClass = "visible" + (hot ? " hot" : "") + (active && selectedEdgeIds.has(edge.id) ? " selected" : "") + relationClass + cycleClass + playClass;
        const strokeStyle = edge.color && !playBack ? { stroke: colorVar(edge.color) } : undefined;
        const dash = playBack || edge.style === "dashed" ? EDGE_DASH : undefined;
        // Nhãn chữ của dây nhường chỗ giữa dây cho vòng số.
        const labelDy = asPlay && !playBack ? badgeRadius + 6 : 4;
        return (
          <g
            key={edge.id}
            className={"edge " + layerClasses(edge) + (active ? "" : " off-layer")}
            onMouseEnter={active ? () => onEdgeEnter(edge.id) : undefined}
            onMouseLeave={active ? () => onEdgeLeave(edge.id) : undefined}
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
              onClick={active ? (e) => onEdgeClick(e, edge.id) : undefined}
              onContextMenu={active ? (e) => onEdgeContextMenu(e, edge.id) : undefined}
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
            {edgeMotion && <EdgeMotion route={route} prefs={edgeMotionPrefs} asPlay={asPlay} playBack={playBack} maskId={maskId} color={motionColorPreview?.motionEdgeId === edge.id ? motionColorPreview.token : edge.motionColor} />}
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
          đứt). Nhãn bắt thao tác trực tiếp cho dây sở hữu nó. */}
      {playBadges.length > 0 && (
        <g className="play-badges">
          {playBadges.map(({ id, at, label, offLayer }) => {
            const w = Math.max(PLAY_BADGE_R * 2, 10 + label.length * 7);
            return (
              <g
                key={id}
                className={"play-badge" + (label === PLAY_UNKNOWN ? " unknown" : "") + (offLayer ? " off-layer" : " interactive")}
                data-play-badge={id}
                transform={`translate(${at.x} ${at.y}) scale(${badgeScale})`}
                onMouseEnter={offLayer ? undefined : () => onEdgeEnter(id)}
                onMouseLeave={offLayer ? undefined : () => onEdgeLeave(id)}
                onClick={offLayer ? undefined : (event) => onEdgeClick(event, id)}
                onContextMenu={offLayer ? undefined : (event) => onEdgeContextMenu(event, id)}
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
