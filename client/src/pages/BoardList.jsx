import { useEffect, useRef, useState } from "react";
import { useFocusTrap } from "../lib/useFocusTrap.js";
import { Link, useNavigate } from "react-router-dom";
import { Trans, useLingui } from "@lingui/react/macro";
import { listBoards, createBoard, deleteBoard, setBoardKind } from "../lib/api.js";
import { BOARD_TEMPLATE_IDS, DEFAULT_BOARD_KIND, MAX_BOARD_NAME_LENGTH } from "../../../shared/board-kinds.js";
import { confirmDialog } from "../lib/dialogs.js";
import { useTheme } from "../lib/useTheme.js";
import LocaleToggle from "../components/LocaleToggle.jsx";

// Nút "⋯" cuối mỗi dòng: mở danh sách việc làm được với board đó, mỗi việc ghi
// bằng chữ. Trước đây là hai nút biểu tượng "⇄" và "×" đứng cạnh nhau: không
// đoán được nghĩa, và nút xoá nằm ngay dưới ngón tay.
function BoardRowMenu({ label, title, items }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    listRef.current?.querySelector("button:not([disabled])")?.focus();
    function onPointerDown(e) { if (!wrapRef.current?.contains(e.target)) setOpen(false); }
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [open]);
  function onKeyDown(e) {
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); buttonRef.current?.focus(); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const options = Array.from(listRef.current?.querySelectorAll("button:not([disabled])") ?? []);
    if (!options.length) return;
    const at = options.indexOf(document.activeElement);
    options[(at + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length].focus();
  }
  return (
    <div className="board-row-menu" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="btn ghost icon"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={title}
        onClick={() => setOpen((v) => !v)}
      >⋯</button>
      {open && (
        <div className="board-row-menu-list" role="menu" aria-label={label} ref={listRef} onKeyDown={onKeyDown}>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className={item.danger ? "danger" : undefined}
              disabled={item.disabled}
              // Focus về nút "⋯" trước khi chạy: hộp hỏi lại sắp mở sẽ trả focus
              // về đúng chỗ này khi đóng, thay vì rơi ra đầu trang.
              onClick={() => { setOpen(false); buttonRef.current?.focus(); item.run(); }}
            >{item.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BoardList() {
  const [boards, setBoards] = useState(null);
  const [loadError, setLoadError] = useState(null);
  // Lỗi của một thao tác (tạo / xoá board), tách khỏi lỗi tải danh sách: danh
  // sách vẫn dùng được, chỉ cần nói đúng lý do và tắt được (U-22). Trước đây mọi
  // lỗi đều thành "Có lỗi xảy ra, thử tải lại trang." treo mãi trên trang.
  const [actionError, setActionError] = useState(null); // { kind: "create" | "delete" | "kind", code }
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createKind, setCreateKind] = useState(DEFAULT_BOARD_KIND);
  // Tên gõ ngay trong hộp tạo board. Giữ lại khi tạo lỗi: mở hộp lần nữa thì
  // không phải gõ lại.
  const [createName, setCreateName] = useState("");
  // Bắt đầu từ bảng trống ("") hay một bảng mẫu của loại board đang chọn.
  const [createTemplate, setCreateTemplate] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const navigate = useNavigate();
  const { toggle: toggleTheme } = useTheme();
  const { t, i18n } = useLingui();
  // Dựng trong component: ngoài component `t` chưa có nên chuỗi không vào được
  // catalog và bản tiếng Anh sẽ hiện nguyên tiếng Việt (xem InviteModal.jsx).
  const ROLE_LABEL = {
    owner: t`Chủ sở hữu`,
    editor: t`Có thể sửa`,
    viewer: t`Chỉ xem`
  };
  const KIND_LABEL = {
    idea: t`Bảng thường`,
    "game-design": t`Game Design`
  };
  // Bảng mẫu (shared/board-kinds.js): tên trên nút, và một dòng nói trong mẫu
  // có gì để người ta biết mình sắp nhận được gì.
  const TEMPLATE_LABEL = {
    starter: t`Bảng mẫu`,
    combat: t`Mẫu chiến đấu`,
    level: t`Mẫu màn chơi`,
    economy: t`Mẫu kinh tế`
  };
  const TEMPLATE_NOTE = {
    "": t`Bảng chưa có gì: bạn tự thêm thẻ đầu tiên.`,
    starter: t`Có sẵn vài thẻ, dây nối, một khung và trạng thái để bạn xem cách dùng. Xoá đi lúc nào cũng được.`,
    combat: t`Có sẵn thẻ Game, một chương, nhân vật chính, kẻ địch và boss.`,
    level: t`Có sẵn thẻ Game, hai chương, hai map và một câu đố.`,
    economy: t`Có sẵn thẻ Game, một chương, nguồn thu, chỗ tiêu và thương nhân.`
  };
  const templateIds = BOARD_TEMPLATE_IDS[createKind] ?? [];
  // Đổi loại board thì mẫu đang chọn (của loại kia) không còn nghĩa nữa.
  const pickKind = (kind) => { setCreateKind(kind); setCreateTemplate(""); };

  const createCardRef = useRef(null);
  useFocusTrap(createCardRef, createOpen);
  // Hộp Tạo board mới đóng bằng Esc và bằng cú bấm ra nền, như mọi hộp thoại
  // khác (PR B: trước đây chỉ có nút ×).
  useEffect(() => {
    if (!createOpen) return undefined;
    function onKey(e) { if (e.key === "Escape") setCreateOpen(false); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createOpen]);

  useEffect(() => {
    let cancelled = false;
    listBoards()
      .then((data) => { if (!cancelled) setBoards(data); })
      .catch((e) => setLoadError(e.code || "UNKNOWN"));
    return () => { cancelled = true; };
  }, []);

  // Bỏ trống tên thì dùng tên mặc định: người mới chưa biết đặt gì vẫn tạo được.
  async function handleCreate() {
    setCreateOpen(false);
    setCreating(true);
    setActionError(null);
    try {
      const { id } = await createBoard(createName.trim() || t`Bảng mới`, createKind, createTemplate, i18n.locale);
      navigate(`/idea-map/${id}`);
    } catch (e) {
      setActionError({ kind: "create", code: e.code || "UNKNOWN" });
      setCreating(false);
    }
  }

  // Đổi loại board giữ nguyên nội dung; chỉ chủ board làm được (server cũng chặn).
  async function handleToggleKind(board) {
    const next = board.kind === "game-design" ? "idea" : "game-design";
    const ok = await confirmDialog({
      title: t`Chuyển "${board.name}" thành ${KIND_LABEL[next]}?`,
      message: t`Nội dung bảng giữ nguyên. Bạn đổi lại được bất cứ lúc nào.`,
      confirmLabel: t`Chuyển`
    });
    if (!ok) return;
    setActionError(null);
    try {
      await setBoardKind(board.id, next);
      setBoards((prev) => prev.map((b) => (b.id === board.id ? { ...b, kind: next } : b)));
    } catch (e) {
      setActionError({ kind: "kind", code: e.code || "UNKNOWN" });
    }
  }

  // Xoá board là không hoàn tác được và server chỉ cho phép chủ sở hữu, nên nút
  // chỉ hiện với role === "owner" và luôn phải xác nhận trước.
  async function handleDelete(board) {
    const ok = await confirmDialog({
      title: t`Xoá bảng "${board.name}"?`,
      message: t`Thao tác này không hoàn tác được.`,
      confirmLabel: t`Xoá bảng`,
      danger: true
    });
    if (!ok) return;
    setDeletingId(board.id);
    setActionError(null);
    try {
      await deleteBoard(board.id);
      setBoards((prev) => prev.filter((b) => b.id !== board.id));
    } catch (e) {
      setActionError({ kind: "delete", code: e.code || "UNKNOWN" });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="page-shell">
      <div className="page-head" style={{ marginBottom: 32 }}>
        <div>
          <div className="eyebrow"><Trans>Bản đồ ý tưởng</Trans></div>
          <h1 className="display" style={{ fontSize: "clamp(24px, 5vw, 32px)", margin: "6px 0 0" }}>
            <Trans>Bảng của bạn</Trans>
          </h1>
        </div>
        <div className="page-head-actions">
          <LocaleToggle />
          <button className="btn ghost icon" onClick={toggleTheme} title={t`Đổi giao diện sáng/tối`}>◐</button>
        </div>
      </div>

      <button type="button" className="btn" onClick={() => { pickKind(DEFAULT_BOARD_KIND); setCreateOpen(true); }} disabled={creating} style={{ marginBottom: 20 }}>
        <Trans>+ Bảng mới</Trans>
      </button>

      {createOpen && (
        <div className="board-create-modal" role="dialog" aria-modal="true" aria-label={t`Tạo bảng mới`} onPointerDown={(e) => { if (e.target === e.currentTarget) setCreateOpen(false); }}>
          {/* Một form: Enter trong ô tên là tạo board. Các nút khác trong form phải
              khai type="button", không thì chúng cũng gửi form. */}
          <form className="board-create-card" ref={createCardRef} onSubmit={(e) => { e.preventDefault(); if (!creating) handleCreate(); }}>
            <div className="board-create-head"><h2><Trans>Tạo bảng mới</Trans></h2><button type="button" aria-label={t`Đóng hộp tạo bảng`} className="btn ghost icon" onClick={() => setCreateOpen(false)}>×</button></div>
            <label className="board-create-name">
              <span><Trans>Tên bảng</Trans></span>
              <input type="text" autoFocus maxLength={MAX_BOARD_NAME_LENGTH} value={createName} placeholder={t`Bảng mới`} onChange={(e) => setCreateName(e.target.value)} />
            </label>
            <p className="board-create-help"><Trans>Chọn loại bảng. Chưa chắc thì chọn Bảng thường: đổi loại sau vẫn được, nội dung giữ nguyên.</Trans></p>
            <div className="board-kind-grid" role="radiogroup" aria-label={t`Loại bảng`}>
              <button type="button" role="radio" aria-checked={createKind === "idea"} className={"board-kind" + (createKind === "idea" ? " selected" : "")} onClick={() => pickKind("idea")}>
                <span className="board-kind-icon" aria-hidden="true">✦</span><strong>{KIND_LABEL.idea}</strong><small><Trans>Bảng trống để ghi và nối ý tưởng: thẻ, dây nối, khung và nét vẽ. Hợp với hầu hết mọi việc.</Trans></small>
              </button>
              <button type="button" role="radio" aria-checked={createKind === "game-design"} className={"board-kind" + (createKind === "game-design" ? " selected" : "")} onClick={() => pickKind("game-design")}>
                <span className="board-kind-icon" aria-hidden="true">⚙</span><strong>{KIND_LABEL["game-design"]}</strong><small><Trans>Bảng thường, thêm loại thẻ cho game (Game, Chương, Map, Puzzle, Nhân vật, Boss), quan hệ trên dây nối và bộ trạng thái từ Draft tới Done.</Trans></small>
              </button>
            </div>
            {/* Bảng trống hay bảng mẫu. Mặc định là bảng trống: mẫu là thứ để xem
                cách dùng, không phải thứ ai cũng muốn dọn đi trước khi làm việc. */}
            <div className="board-start">
              <span className="board-start-label" id="board-start-label"><Trans>Bắt đầu từ</Trans></span>
              <div className="board-start-options" role="radiogroup" aria-labelledby="board-start-label">
                {["", ...templateIds].map((id) => (
                  <button
                    key={id || "blank"}
                    type="button"
                    role="radio"
                    aria-checked={createTemplate === id}
                    className={"board-start-opt" + (createTemplate === id ? " selected" : "")}
                    data-template={id || "blank"}
                    onClick={() => setCreateTemplate(id)}
                  >{id ? TEMPLATE_LABEL[id] : t`Bảng trống`}</button>
                ))}
              </div>
              <p className="board-start-note" aria-live="polite">{TEMPLATE_NOTE[createTemplate]}</p>
            </div>
            <button type="submit" className="btn" disabled={creating}><Trans>Tạo bảng</Trans></button>
          </form>
        </div>
      )}

      {loadError && (
        <p style={{ color: "#c33" }}><Trans>Có lỗi xảy ra, thử tải lại trang.</Trans></p>
      )}
      {actionError && (
        <p className="board-action-error" role="alert" style={{ color: "#c33", display: "flex", gap: 8, alignItems: "center" }}>
          <span>
            {actionError.code === "board_limit_reached" ? <Trans>Bạn đã tạo tối đa số bảng cho phép. Xoá bớt bảng không dùng nữa rồi thử lại.</Trans>
              : actionError.code === "too_many_boards" ? <Trans>Bạn vừa tạo quá nhiều bảng trong một giờ. Chờ một lát rồi thử lại.</Trans>
              : actionError.kind === "delete" ? <Trans>Không xoá được bảng. Thử lại sau.</Trans>
              : actionError.kind === "kind" ? <Trans>Không đổi được loại bảng. Thử lại sau.</Trans>
              : <Trans>Không tạo được bảng. Thử lại sau.</Trans>}
          </span>
          <button type="button" className="btn ghost icon" aria-label={t`Đóng thông báo lỗi`} onClick={() => setActionError(null)}>×</button>
        </p>
      )}
      {boards == null && !loadError && <p><Trans>Đang tải…</Trans></p>}
      {boards != null && boards.length === 0 && (
        <p style={{ color: "var(--ink-dim)" }}>
          <Trans>Chưa có bảng nào — bấm "+ Bảng mới" để bắt đầu.</Trans>
        </p>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
        {boards?.map((b) => (
          <div
            key={b.id}
            style={{
              display: "flex", alignItems: "center", gap: 12,
              background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8,
              padding: "14px 16px", boxShadow: "var(--shadow)"
            }}
          >
            {/* Nút "⋯" không lồng được trong <Link> (thẻ tương tác lồng nhau), nên
                link chiếm phần còn lại của hàng và nút đứng cạnh nó. */}
            <Link to={`/idea-map/${b.id}`} className="board-row-link">
              <span className="board-row-name">{b.name}</span>
              <span className="board-row-meta">
                <span>{KIND_LABEL[b.kind] || KIND_LABEL.idea}</span>
                <span>{ROLE_LABEL[b.role] || b.role}</span>
              </span>
            </Link>
            {/* Đổi loại và xoá: chỉ chủ board làm được (server cũng chặn). */}
            {b.role === "owner" && (
              <BoardRowMenu
                label={t`Thao tác với bảng "${b.name}"`}
                title={t`Thao tác khác`}
                items={[
                  {
                    id: "kind",
                    label: b.kind === "game-design" ? t`Chuyển thành Bảng thường` : t`Chuyển thành Game Design`,
                    run: () => handleToggleKind(b)
                  },
                  { id: "delete", label: t`Xoá bảng`, danger: true, disabled: deletingId === b.id, run: () => handleDelete(b) }
                ]}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
