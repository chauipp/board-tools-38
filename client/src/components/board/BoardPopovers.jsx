import { useLingui } from "@lingui/react/macro";
import { copyDialog, notify } from "../../lib/dialogs.js";
import { BADGE_PALETTE, colorVar, statusById, tagById } from "../../lib/badges.js";
import BadgeEditor from "../BadgeEditor.jsx";
import ColorMenu from "../ColorMenu.jsx";
import { cardLevel, levelPatch } from "../../lib/card-levels.js";
import DropCount from "./DropCount.jsx";
import PaletteEditor from "./PaletteEditor.jsx";
import EdgeMenu from "./EdgeMenu.jsx";
import CrossingMenu from "./CrossingMenu.jsx";
import { bridgeInfo } from "../../lib/edge-crossings.js";
import CommentsPopover from "./CommentsPopover.jsx";
import { useBoard } from "../../lib/board-context.js";
import { copyText } from "../../lib/clipboard.js";
import { CARD_TYPE_UI, CardTypeIcon } from "./card-type-ui.jsx";
import { customCardTypeNumber } from "../../../../shared/card-types.js";
import { LAYER_PLAY, inLayer, isCardEdge, layersOf } from "../../lib/board-layers.js";
import { PLAY_UNKNOWN } from "../../lib/play-flow.js";

// Mọi popover nổi trên bảng: bóng chip/màu đang kéo, menu màu của thẻ và khung,
// trình sửa badge, trình sửa màu, menu dây, bình luận. Trước là một khối JSX
// trong IdeaMap.jsx; cây DOM và class giữ nguyên.
export default function BoardPopovers({ addComment, bridgeEdges, crossingMenu, restyleBridge, setCrossingMenu, unbridgeEdges, applyColorToSelection, applyGroupColor, applyNodeColor, applyNodeDashed, applyNodeLevel, applyNodeShape, applyToSelection, arrangeAsTree, badgeUI, beginCardEdit, chipDrag, colorDrag, colorMenu, commentsFor, createBadge, createPaletteColor, deleteBadge, deleteComment, deleteEdge, deleteGroup, deleteNode, deletePaletteColor, deleteSelection, dropIdsFor, dropTargetId, duplicateNodes, duplicateSelection, edgeMenu, groupSelectedCards, openTreePanel, paletteUI, setBadgeUI, setColorMenu, setCommentsFor, setEdgeMenu, setFocusId, setPaletteUI, tidySelection, toggleGroupLock, toggleNodeLock, updateBadge, updateEdge, updatePaletteColor }) {
  const { store, selection, layers } = useBoard();
  const { board } = store;
  const { selectedGroupIds, selectedIds, setSelectedIds } = selection;
  const { t, i18n } = useLingui();
  return (
    <>
      {chipDrag && (
        <div className="chip-ghost" style={{ left: chipDrag.x, top: chipDrag.y }}>
          {chipDrag.kind === "type" ? (
            <>
              {(() => {
                if (chipDrag.value === "none") return <><span className="dot"></span>{t`Chưa có loại`}</>;
                const customId = customCardTypeNumber(chipDrag.value);
                const custom = customId == null ? null : (board.cardTypes ?? []).find((item) => item.id === customId);
                return <><CardTypeIcon type={chipDrag.value} icon={custom?.icon} size={12} />{custom ? custom.name : i18n._(CARD_TYPE_UI[chipDrag.value].label)}</>;
              })()}
              <DropCount targetId={dropTargetId} idsFor={dropIdsFor} />
            </>
          ) : (() => {
            const def = chipDrag.value === "none"
              ? null
              : (chipDrag.kind === "status" ? statusById(board, Number(chipDrag.value)) : tagById(board, Number(chipDrag.value)));
            return (
              <>
                <span className="dot" style={{ background: def ? colorVar(def.color) : "transparent" }}></span>
                {def ? def.name : (chipDrag.kind === "status" ? t`Không trạng thái` : t`Không nhãn`)}
                <DropCount targetId={dropTargetId} idsFor={dropIdsFor} />
              </>
            );
          })()}
        </div>
      )}

      {colorDrag && (
        <div className="chip-ghost" style={{ left: colorDrag.x, top: colorDrag.y }}>
          <span className="dot" style={{ background: colorVar(colorDrag.token) }}></span>
          {colorDrag.motionEdgeId == null ? <DropCount targetId={dropTargetId} idsFor={dropIdsFor} /> : t`Thả để đổi màu chấm chạy`}
        </div>
      )}

      {colorMenu && colorMenu.kind === "card" && (() => {
        const node = board.nodes.find((n) => n.id === colorMenu.id);
        if (!node) return null;
        // Chuột phải vào thẻ đang nằm trong vùng chọn thì tác động lên cả vùng chọn.
        // Trước đây nó chỉ đổi đúng một thẻ, im lặng — chọn 5 thẻ rồi bấm màu là ra
        // một thẻ đổi màu. Lúc đó chỉ hiện những việc có nghĩa với nhiều thẻ.
        const multi = selectedIds.size > 1 && selectedIds.has(node.id);
        const one = (fn) => (multi ? undefined : fn);
        return (
          <ColorMenu
            x={colorMenu.x}
            y={colorMenu.y}
            count={multi ? selectedIds.size : 1}
            color={multi ? null : node.color ?? null}
            onPick={(color) => (multi ? applyToSelection({ color }) : applyNodeColor(node.id, color))}
            onEdit={one(() => { setColorMenu(null); beginCardEdit(node.id); })}
            onGroup={multi ? groupSelectedCards : undefined}
            onTidy={multi ? () => { setColorMenu(null); tidySelection(); } : undefined}
            onFocus={one(() => { setColorMenu(null); setFocusId(node.id); })}
            onDuplicate={() => {
              setColorMenu(null);
              if (multi) return duplicateSelection();
              const { next, cloneIds } = duplicateNodes([node.id]);
              store.commit(next);
              setSelectedIds(new Set(cloneIds));
            }}
            onComments={one(() => { setColorMenu(null); setEdgeMenu(null); setCommentsFor({ id: node.id, x: colorMenu.x, y: colorMenu.y }); })}
            onCopyLink={one(() => {
              const url = new URL(window.location.href);
              url.searchParams.set("card", String(node.id));
              setColorMenu(null);
              // Chép được thì nói là đã chép (trước đây không có gì xảy ra trên
              // màn hình). Không có clipboard (HTTP qua IP LAN) hoặc bị từ chối
              // quyền: đưa liên kết ra hộp thoại để người dùng tự chép.
              copyText(url.toString()).then((ok) => {
                if (ok) notify(t`Đã chép liên kết tới thẻ này.`, { tone: "info" });
                else copyDialog({ title: t`Chép liên kết tới thẻ này`, message: t`Trình duyệt không cho chép tự động. Bấm Ctrl+C (hoặc ⌘C) để chép dòng dưới đây.`, value: url.toString() });
              });
            })}
            onDelete={() => { setColorMenu(null); multi ? deleteSelection() : deleteNode(node.id); }}
            onClose={() => setColorMenu(null)}
            locked={node.locked ?? false}
            onToggleLock={one(() => toggleNodeLock(node.id))}
            shape={multi ? "rect" : node.shape ?? "rect"}
            onSetShape={one((shape) => applyNodeShape(node.id, shape))}
            dashed={multi ? false : !!node.dashed}
            onSetDashed={one((dashed) => applyNodeDashed(node.id, dashed))}
            // Đổi bậc dùng được cho cả một tập thẻ đang chọn: hạ cả một nhánh
            // xuống bậc phụ là việc hay làm, bắt sửa từng thẻ thì rất mỏi.
            level={multi ? null : cardLevel(node)}
            onSetLevel={(level) => (multi ? applyToSelection(levelPatch(level)) : applyNodeLevel(node.id, level))}
            onArrangeTree={one((direction) => arrangeAsTree("node", node.id, direction))}
            onTreePanel={one(() => openTreePanel("node", node.id))}
          />
        );
      })()}

      {colorMenu && colorMenu.kind === "group" && (() => {
        const group = board.groups.find((g) => g.id === colorMenu.id);
        if (!group) return null;
        // Cùng luật với menu của thẻ: chuột phải vào một khung đang nằm trong
        // vùng chọn thì tác động lên cả vùng chọn, và chỉ hiện những việc có
        // nghĩa với nhiều khung.
        const multi = selectedGroupIds.size > 1 && selectedGroupIds.has(group.id);
        const one = (fn) => (multi ? undefined : fn);
        return (
          <ColorMenu
            x={colorMenu.x}
            y={colorMenu.y}
            kind="group"
            count={multi ? selectedGroupIds.size : 1}
            color={multi ? null : group.color ?? null}
            onPick={(color) => (multi ? applyColorToSelection(color) : applyGroupColor(group.id, color))}
            onClose={() => setColorMenu(null)}
            locked={group.locked ?? false}
            onToggleLock={one(() => toggleGroupLock(group.id))}
            onDelete={() => { setColorMenu(null); multi ? deleteSelection() : deleteGroup(group.id); }}
            onArrangeTree={one((direction) => arrangeAsTree("group", group.id, direction))}
            onTreePanel={one(() => openTreePanel("group", group.id))}
          />
        );
      })()}

      {badgeUI && badgeUI.mode === "create" && (
        <BadgeEditor
          key={badgeUI.mode + "-" + (badgeUI.def?.id ?? "new")}
          x={badgeUI.x}
          y={badgeUI.y}
          initialName=""
          initialColor={BADGE_PALETTE[0]}
          submitLabel={t`Tạo`}
          onSubmit={(name, color) => createBadge(badgeUI.kind, name, color)}
          onClose={() => setBadgeUI(null)}
        />
      )}
      {badgeUI && badgeUI.mode === "edit" && (
        <BadgeEditor
          key={badgeUI.mode + "-" + (badgeUI.def?.id ?? "new")}
          x={badgeUI.x}
          y={badgeUI.y}
          initialName={badgeUI.def.name}
          initialColor={badgeUI.def.color}
          submitLabel={t`Lưu`}
          onDelete={() => deleteBadge(badgeUI.kind, badgeUI.def.id)}
          onSubmit={(name, color) => updateBadge(badgeUI.kind, badgeUI.def.id, name, color)}
          onClose={() => setBadgeUI(null)}
        />
      )}

      {paletteUI && (
        <PaletteEditor
          key={paletteUI.mode + "-" + (paletteUI.id ?? "new")}
          x={paletteUI.x}
          y={paletteUI.y}
          hex={paletteUI.hex}
          onPick={(hex) => (paletteUI.mode === "create" ? createPaletteColor(hex) : updatePaletteColor(paletteUI.id, hex))}
          onDelete={paletteUI.mode === "edit" ? () => deletePaletteColor(paletteUI.id) : undefined}
          onClose={() => setPaletteUI(null)}
        />
      )}

      {edgeMenu && (() => {
        const edge = board.edges.find((e) => e.id === edgeMenu.id);
        if (!edge) return null;
        // Lớp Làm / Chơi: ở chế độ Chơi, dây thuộc lớp Chơi có thêm phần đổi
        // quay lại ↔ đi tiếp; dây thuộc cả hai lớp bỏ được khỏi lớp đang xem.
        const playEdge = layers.isPlay && inLayer(edge, LAYER_PLAY) && isCardEdge(edge);
        const flow = layers.playFlow;
        const inBoth = layersOf(edge).length > 1 && inLayer(edge, layers.mode);
        return (
          <EdgeMenu
            key={edge.id}
            x={edgeMenu.x} y={edgeMenu.y}
            edge={edge}
            play={playEdge ? {
              label: flow.labels.get(edge.id) ?? PLAY_UNKNOWN,
              back: flow.backIds.has(edge.id),
              onToggleBack: (back) => layers.setEdgeBack(edge.id, back)
            } : null}
            layerName={layers.isPlay ? t`Chơi` : t`Làm`}
            onLeaveLayer={inBoth ? () => { layers.removeEdge(edge.id); setEdgeMenu(null); } : undefined}
            onStyleToggle={() => updateEdge(edge.id, { style: (edge.style === "dashed" ? "solid" : "dashed") })}
            onArrowToggle={() => updateEdge(edge.id, { arrow: edge.arrow === "none" ? undefined : "none" })}
            // Đảo chiều một dây chơi là đổi hẳn vai trò của nó trong luồng: cờ
            // quay lại / đi tiếp cũ không còn nghĩa, để phép duyệt quyết lại.
            onReverse={() => updateEdge(edge.id, { from: edge.to, fromKind: edge.toKind, to: edge.from, toKind: edge.fromKind, playBack: undefined })}
            onLabel={(label) => updateEdge(edge.id, { label: label.trim() || undefined })}
            onColorChange={(color) => updateEdge(edge.id, { color: color || undefined })}
            onDelete={() => deleteEdge(edge.id)}
            onClose={() => setEdgeMenu(null)}
          />
        );
      })()}

      {crossingMenu && (() => {
        const pair = [crossingMenu.a, crossingMenu.b].map((id) => board.edges.find((e) => e.id === id));
        if (pair.some((edge) => !edge)) return null;
        // Tên dây theo hai đầu: "Thẻ A → Thẻ B" (dây vô hướng: "Thẻ A — Thẻ B").
        const endTitle = (kind, id) => {
          const item = kind === "group" ? board.groups.find((g) => g.id === id) : board.nodes.find((n) => n.id === id);
          return item?.title?.trim() || t`(không tên)`;
        };
        const labelOf = (edge) => `${endTitle(edge.fromKind, edge.from)} ${edge.arrow === "none" ? "—" : "→"} ${endTitle(edge.toKind, edge.to)}`;
        const [a, b] = pair;
        return (
          <CrossingMenu
            key={`${a.id}-${b.id}`}
            x={crossingMenu.x} y={crossingMenu.y}
            edges={pair}
            labelOf={labelOf}
            bridge={bridgeInfo(board.edges, a.id, b.id)}
            onStyle={(style) => restyleBridge(a.id, b.id, style)}
            onBridge={(overId, style) => bridgeEdges(overId, overId === a.id ? b.id : a.id, style)}
            onClear={() => unbridgeEdges(a.id, b.id)}
            onClose={() => setCrossingMenu(null)}
            onPreview={(id) => setCrossingMenu((menu) => (menu ? { ...menu, preview: id } : menu))}
          />
        );
      })()}

      {commentsFor && (() => {
        const node = board.nodes.find((n) => n.id === commentsFor.id);
        if (!node) return null;
        return (
          <CommentsPopover
            key={node.id}
            x={commentsFor.x} y={commentsFor.y}
            comments={node.comments ?? []}
            canEdit={store.role !== "viewer"}
            onAdd={(text) => addComment(node.id, text)}
            onDelete={(index) => deleteComment(node.id, index)}
            onClose={() => setCommentsFor(null)}
          />
        );
      })()}
    </>
  );
}
