import { Fragment, memo, useEffect, useRef, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { colorVar, contrastInk } from "../lib/badges.js";
import { cardLevel } from "../lib/card-levels.js";
import { parseDesc } from "../lib/mdlite.js";
import { editedCardFields } from "../lib/card-edit.js";
import { hasNodeImage, nodeImageSrc } from "../lib/node-image.js";
import { useCardEditForm } from "../lib/useCardEditForm.js";
import BranchCollapseButton from "./BranchCollapseButton.jsx";
import { isCardType } from "../../../shared/card-types.js";
import SketchPaper from "./board/SketchPaper.jsx";
import QuickEditBar from "./board/QuickEditBar.jsx";
import CardSelectBar from "./board/CardSelectBar.jsx";
import { cardTypeColor, CardTypeDeco, CardTypeFieldInputs, CardTypeFacts, CardTypeHead, CardTypeLead, GameplayLevelArt, GameplayLevelDuration } from "./board/card-type-ui.jsx";
import { isInteractiveTarget } from "../lib/input-targets.js";
import { layerClasses } from "../lib/board-layers.js";

// Phân tích markdown rút gọn của mô tả là việc thuần tuý theo `text`; bọc memo
// để kéo/zoom/di chuột không bắt nó chạy lại cho từng thẻ ở mỗi khung hình.
const MdLite = memo(function MdLite({ text }) {
  const blocks = parseDesc(text);
  const renderInline = (tokens) => tokens.map((tk, i) => {
    if (tk.type === "bold") return <strong key={i}>{tk.value}</strong>;
    if (tk.type === "link") {
      return (
        <a key={i} href={tk.value} target="_blank" rel="noopener noreferrer"
           onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
          {tk.value}
        </a>
      );
    }
    return tk.value;
  });
  return (
    <>
      {blocks.map((b, i) => b.type === "bullet"
        ? <div key={i} className="md-bullet">{renderInline(b.inline)}</div>
        : <div key={i}>{renderInline(b.inline)}</div>)}
    </>
  );
});

// `h` gom TẤT CẢ hành động của thẻ vào một object có định danh ỔN ĐỊNH (xem
// cardHandlers trong IdeaMap.jsx). Đây là điều kiện để memo() bên dưới có tác
// dụng: nếu vẫn truyền `onPointerDown={(e) => handleNodeMouseDown(e, node)}` thì
// mọi prop hàm đều là object mới ở mỗi lần render cha, memo không bao giờ ăn và
// kéo một thẻ vẫn dựng lại cả trăm thẻ còn lại.
function IdeaCard({
  node, boardId, statusDef, tagDef, statuses, tags, currentUser,
  editing, dimmed, linkPending, dropTarget, selected, flash,
  branchCanCollapse, branchCollapsed, branchHiddenCount, onBranchToggle,
  observeCard, canEdit, layoutLocked, layoutSwappable, treeSwapState, typeSkin, customType, customTypes, palette, sketching, progressDone, progressTotal,
  layerHot, playStart, solo, h
}) {
  const { t } = useLingui();
  // Form ô sửa, nạp lại từ thẻ ngay lượt render mở ô (lib/useCardEditForm.js).
  const { origin, title, setTitle, desc, setDesc, tagId, setTagId, statusId, setStatusId, type, setType, typeFields, setTypeFields } = useCardEditForm(node, editing);
  // Giữ phần tử gốc trong state (không phải ref) để effect đo kích thước chạy
  // lại đúng lúc React thay phần tử — chuyển qua/lại chế độ sửa là một cây DOM
  // khác hẳn, ref.current đổi âm thầm còn effect thì không hay biết.
  const [el, setEl] = useState(null);

  useEffect(() => {
    if (!el) return undefined;
    return observeCard(el);
  }, [el, node.id, observeCard]);

  const classNames = ["idea-card"];
  // Lớp Làm / Chơi: thẻ chỉ khai nó thuộc lớp nào ("in-work" / "in-play"); việc
  // làm mờ lớp còn lại do một class trên .canvas quyết định (styles/board/
  // layers.css). Đổi chế độ vì vậy không đổi prop của thẻ nào, không thẻ nào
  // phải dựng lại. `layerHot`: thẻ mờ đang được nhắm để thêm vào lớp.
  classNames.push(layerClasses(node));
  if (layerHot) classNames.push("layer-hot");
  if (playStart) classNames.push("play-start");
  if (dimmed) classNames.push("dim");
  if (linkPending) classNames.push("link-pending");
  if (dropTarget) classNames.push("drop-target");
  if (selected) classNames.push("selected");
  // `solo`: thẻ này là thứ DUY NHẤT đang chọn. Khi đó bốn dấu + nối thẻ hiện
  // sẵn (connectors.css) và thanh thao tác nổi phía trên (CardSelectBar.jsx).
  if (solo) classNames.push("solo");
  if (flash) classNames.push("flash");
  // Màu thẻ tô NỀN chứ không còn là vạch viền trái. Giá trị thật do CSS trộn ra
  // từ --tint (xem .idea-card.tinted), nên một token màu tự cho ra nền đúng ở
  // cả hai theme.
  if (node.color) classNames.push("tinted");
  const tintStyle = node.color ? { "--tint": colorVar(node.color) } : null;
  if (node.shape === "ellipse") classNames.push("shape-ellipse");
  if (node.dashed) classNames.push("border-dashed");
  // Bậc 5 mặc định viền đứt, nên chọn "viền liền" ở menu chuột phải phải có một
  // class riêng để đè lại — `dashed: false` mà không có class thì không có gì
  // thắng được `.idea-card.lv-5 { border-style: dashed }`.
  else if (node.dashed === false) classNames.push("border-solid");
  const level = cardLevel(node);
  classNames.push(`lv-${level}`);
  // Loại thẻ cố định (board Game Design): typeSkin là "fancy" | "compact", null
  // ở board thường. Thẻ không có loại, hay mang id loại cũ, vẽ như thẻ thường.
  // `customType`: loại tự tạo của board mà node.type trỏ tới — luôn vẽ kiểu Gọn.
  const typed = !editing && !!typeSkin && (isCardType(node.type) || !!customType);
  const fancy = typed && !customType && typeSkin === "fancy";
  const fancyLevel = fancy && node.type === "quest-level";
  const CardHeading = fancyLevel ? "header" : Fragment;
  if (typed) classNames.push("ct", customType ? "ct-custom" : `ct-${node.type}`, fancy ? "ct-fancy" : "ct-compact");
  const typeStyle = typed ? { "--ct-color": cardTypeColor(node.type, customType) } : null;
  // Thẻ bản vẽ (node.sketch, shared/sketch.js): thẻ thường có thêm tờ vẽ.
  if (node.sketch) classNames.push("sketch-card");
  if (sketching) classNames.push("sketching");

  const edited = () => editedCardFields(origin, typeSkin ? { title, desc, tagId, statusId, type, typeFields } : { title, desc, tagId, statusId }, t`Thẻ mới`);
  // Đăng ký với board hàm đọc phần đang sửa: mở ô sửa thẻ khác (hay thêm thẻ,
  // trình chiếu) thì board lưu phần này trước thay vì bỏ nó (U-5).
  const editedRef = useRef(edited);
  editedRef.current = edited;
  useEffect(() => {
    if (!editing) return undefined;
    return h.trackEdit(node.id, () => editedRef.current());
  }, [editing, node.id, h]);

  function handleEditKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      h.saveAndNext(node.id, edited());
    } else if (e.key === "Enter" && e.currentTarget.tagName === "INPUT") {
      // Enter thường chỉ lưu ở ô tiêu đề (input 1 dòng) — textarea mô tả
      // vẫn cần Enter để xuống dòng.
      e.preventDefault();
      h.save(node.id, edited());
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      h.cancelEdit();
    }
  }

  // Sửa nhanh: nhấp đúp (hoặc ✎) thì chính thẻ thành ô sửa tại chỗ — tên và mô
  // tả gõ ngay trên thẻ, các lựa chọn khác ở thanh nổi QuickEditBar.
  if (editing) {
    return (
      <div
        className={classNames.join(" ") + " quick-edit"}
        data-id={node.id}
        data-wob={node.id % 4}
        ref={setEl}
        style={{ left: node.x, top: node.y, ...(node.w ? { width: node.w } : {}), ...tintStyle }}
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <div className="edit-form qe-form">
          <input type="text" className="qe-title" autoFocus onFocus={(e) => e.target.select()} value={title} onChange={(e) => { setTitle(e.target.value); h.liveText(node.id, "title", e.target.value); }} placeholder={t`Tên thẻ`} onKeyDown={handleEditKeyDown} />
          <textarea className="qe-desc" value={desc} onChange={(e) => { setDesc(e.target.value); h.liveText(node.id, "desc", e.target.value); }} placeholder={t`Mô tả ngắn`} onKeyDown={handleEditKeyDown} />
          {typeSkin && <CardTypeFieldInputs type={type} typeFields={typeFields} setTypeFields={setTypeFields} onKeyDown={handleEditKeyDown} statuses={statuses} />}
          <div className="qe-keys">
            <Trans>Enter: lưu · Ctrl+Enter: lưu & tạo thẻ nối tiếp · Esc: hủy</Trans>
            {" · "}<button type="button" className="save-btn qe-link" onClick={() => h.save(node.id, edited())}><Trans>Lưu</Trans></button>
            {" · "}<button type="button" className="cancel-btn qe-link" onClick={h.cancelEdit}><Trans>Hủy</Trans></button>
            {hasNodeImage(node) && <>{" · "}<button type="button" className="qe-link" onClick={() => h.removeImage(node.id)}><Trans>Xoá ảnh</Trans></button></>}
          </div>
        </div>
        <QuickEditBar
          node={node} cardEl={el} statuses={statuses} tags={tags} palette={palette ?? []}
          customTypes={customTypes ?? []} typesOn={!!typeSkin}
          statusId={statusId} setStatusId={setStatusId} tagId={tagId} setTagId={setTagId} type={type} setType={setType}
          h={h} onDone={() => h.save(node.id, edited())}
        />
      </div>
    );
  }

  return (
    <div
      className={classNames.join(" ")}
      data-id={node.id}
      data-layout-locked={layoutLocked ? "true" : undefined}
      data-layout-swappable={layoutSwappable ? "true" : undefined}
      data-tree-swap={treeSwapState}
      title={layoutSwappable ? t`Kéo lên thẻ cùng cấp để đổi chỗ nhánh` : undefined}
      // Bốn kiểu viền méo của skin vẽ tay, chọn theo id chứ không theo chỉ số
      // trong mảng: chỉ số đổi khi xoá một thẻ khác, và thẻ này sẽ đột nhiên méo
      // sang kiểu khác dù chẳng ai đụng vào nó.
      data-wob={node.id % 4}
      ref={setEl}
      style={{
        left: node.x, top: node.y,
        ...(node.w ? { width: node.w } : {}),
        ...tintStyle,
        ...typeStyle
      }}
      onPointerDown={canEdit ? (e) => h.mouseDown(e, node.id) : undefined}
      onClick={canEdit ? () => h.click(node.id) : undefined}
      // Nhấp đúp vào thân thẻ = sửa nhanh. Thẻ bản vẽ dùng nhấp đúp để vẽ
      // (tờ vẽ khai data-own-dblclick), nên phần còn lại của nó vẫn mở sửa nhanh.
      onDoubleClick={canEdit && !node.locked ? (e) => { if (!isInteractiveTarget(e.target)) h.edit(node.id); } : undefined}
      onContextMenu={canEdit ? (e) => h.contextMenu(e, node.id) : undefined}
      onDragOver={canEdit ? (e) => e.preventDefault() : undefined}
      onDrop={canEdit ? (e) => h.dropImage(e, node.id) : undefined}
    >
      {/* Nút nằm cùng hàng với tiêu đề, không absolute: absolute thì tiêu đề dài
          chạy xuống dưới ngôi sao và bị đè. Tiêu đề co lại, nút giữ nguyên. */}
      {/* Thẻ Bắt đầu của lớp Chơi. Chỉ là cờ chữ, không phải số: số thứ tự chỉ
          nằm trên dây. CSS ẩn nó ở chế độ Làm. */}
      {playStart && <span className="play-start-flag">▶ <Trans>Bắt đầu</Trans></span>}
      {typed && <CardTypeDeco node={node} fancy={fancy} />}
      <CardHeading>
        {fancyLevel && <GameplayLevelArt />}
        {typed && (
          <CardTypeHead
            node={node} fancy={fancy} custom={customType}
            coverSrc={hasNodeImage(node) ? nodeImageSrc(node, boardId) : null}
            onPickImage={canEdit && !node.locked ? (file) => h.pickImage(node.id, file) : undefined}
          />
        )}
        <div className="card-top">
          {typed && <CardTypeLead node={node} fancy={fancy} />}
          {level === 1 && <span className="root-badge" title={t`Thẻ gốc`}>👑</span>}
          {node.locked && <span className="lock-badge">🔒</span>}
          {node.treeLayoutLock && layoutLocked && <span className="layout-lock-badge" title={t`Cây đang tự xếp và khóa vị trí`}><Trans>Tự xếp</Trans></span>}
          {node.sketch && !typed && <span className="sk-chip"><Trans context="sketch card">Bản vẽ</Trans></span>}
          <div className="title">{node.title}</div>
          {canEdit && (
            <div className="card-actions">
              <button
                className={"icon-btn fav-btn" + ((node.favorites ?? []).includes(currentUser) ? " on" : "")}
                title={t`Yêu thích`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); h.toggleFavorite(node.id); }}
              >
                ★{(node.favorites?.length ?? 0) > 0 ? node.favorites.length : ""}
              </button>
              <button className="icon-btn" title={t`Sửa`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); h.edit(node.id); }}>✎</button>
              <button className="icon-btn" title={t`Xoá`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); h.remove(node.id); }}>×</button>
            </div>
          )}
        </div>
        {fancyLevel && <GameplayLevelDuration node={node} />}
      </CardHeading>
      {node.sketch && (
        <SketchPaper
          nodeId={node.id}
          sketch={node.sketch}
          editing={!!sketching}
          canDraw={canEdit && !node.locked}
          onEnter={h.enterSketch}
          onExit={h.exitSketch}
          onSave={h.saveSketch}
        />
      )}
      {node.sketch && canEdit && !node.locked && !sketching && (
        <span className="sk-resize" title={t`Kéo để đổi cỡ thẻ bản vẽ`} onPointerDown={(e) => h.imageResize(e, node.id)} onClick={(e) => e.stopPropagation()} />
      )}
      {/* Thẻ Game màu mè dùng ảnh thẻ làm ảnh bìa ở đầu thẻ (CardTypeHead). */}
      {hasNodeImage(node) && !(fancy && node.type === "game") && (
        <div className="card-img-wrap">
          <img className="card-img" src={nodeImageSrc(node, boardId)} alt="" draggable={false} />
          {canEdit && !node.locked && (
            <span className="img-resize" title={t`Kéo để đổi cỡ ảnh`} onPointerDown={(e) => h.imageResize(e, node.id)} onClick={(e) => e.stopPropagation()} />
          )}
        </div>
      )}
      {node.pdf && (
        <div
          className="card-pdf-wrap"
          style={{ "--pdf-h": `${node.pdfH || node.h || 500}px` }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <iframe
            className="card-pdf"
            title={node.pdf.name || node.title}
            src={`/api/boards/${encodeURIComponent(boardId)}/files/${encodeURIComponent(node.pdf.fileId)}#toolbar=0&navpanes=0`}
          />
          {canEdit && !node.locked && (
            <span className="pdf-resize" title={t`Kéo để đổi cỡ khung PDF`}
              onPointerDown={(e) => h.pdfResize(e, node.id)} onClick={(e) => e.stopPropagation()} />
          )}
        </div>
      )}
      <div className="desc">{node.desc ? <MdLite text={node.desc} /> : null}</div>
      {typed && !customType && <CardTypeFacts node={node} fancy={fancy} autoProgress={progressTotal != null ? { done: progressDone, total: progressTotal } : null} />}
      <div className="meta-row">
        {statusDef && (
          <span className="status-pill" data-badge-kind="status" data-badge-id={statusDef.id} style={{ background: colorVar(statusDef.color), color: contrastInk(statusDef.color) }}>{statusDef.name}</span>
        )}
        {tagDef && (
          <span className="tag-pill" data-badge-kind="tag" data-badge-id={tagDef.id}>
            <span className="dot" style={{ background: colorVar(tagDef.color) }}></span>
            {tagDef.name}
          </span>
        )}
        {(node.comments?.length ?? 0) > 0 && (
          <button
            className="cmt-pill"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); h.openComments(e, node.id); }}
          >
            💬 {node.comments.length}
          </button>
        )}
      </div>
      {canEdit && (
        <>
          <span className="connector-zone top" title={t`Bấm để tạo thẻ nối tiếp — giữ và kéo để nối tới thẻ khác`}><span className="connector-dot" onPointerDown={(e) => h.connectorMouseDown(e, node.id, "top")} onClick={(e) => e.stopPropagation()}>+</span></span>
          <span className="connector-zone right" title={t`Bấm để tạo thẻ nối tiếp — giữ và kéo để nối tới thẻ khác`}><span className="connector-dot" onPointerDown={(e) => h.connectorMouseDown(e, node.id, "right")} onClick={(e) => e.stopPropagation()}>+</span></span>
          <span className="connector-zone bottom" title={t`Bấm để tạo thẻ nối tiếp — giữ và kéo để nối tới thẻ khác`}><span className="connector-dot" onPointerDown={(e) => h.connectorMouseDown(e, node.id, "bottom")} onClick={(e) => e.stopPropagation()}>+</span></span>
          <span className="connector-zone left" title={t`Bấm để tạo thẻ nối tiếp — giữ và kéo để nối tới thẻ khác`}><span className="connector-dot" onPointerDown={(e) => h.connectorMouseDown(e, node.id, "left")} onClick={(e) => e.stopPropagation()}>+</span></span>
        </>
      )}
      {solo && canEdit && el && (
        <CardSelectBar node={node} cardEl={el} statuses={statuses} palette={palette ?? []} h={h} />
      )}
      {onBranchToggle && (branchCanCollapse || branchCollapsed) && (
        <BranchCollapseButton nodeId={node.id} collapsed={branchCollapsed} count={branchHiddenCount} selected={selected} onToggle={onBranchToggle} />
      )}
    </div>
  );
}

export default memo(IdeaCard);
