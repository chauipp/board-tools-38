import { useEffect, useRef, useState } from "react";
import { useFocusTrap } from "../lib/useFocusTrap.js";
import { Link, useNavigate } from "react-router-dom";
import { Trans, useLingui } from "@lingui/react/macro";
import { listBoards, createBoard, deleteBoard } from "../lib/api.js";
import { useTheme } from "../lib/useTheme.js";
import LocaleToggle from "../components/LocaleToggle.jsx";

export default function BoardList() {
  const [boards, setBoards] = useState(null);
  const [loadError, setLoadError] = useState(null);
  // Lỗi của một thao tác (tạo / xoá board), tách khỏi lỗi tải danh sách: danh
  // sách vẫn dùng được, chỉ cần nói đúng lý do và tắt được (U-22). Trước đây mọi
  // lỗi đều thành "Có lỗi xảy ra, thử tải lại trang." treo mãi trên trang.
  const [actionError, setActionError] = useState(null); // { kind: "create" | "delete", code }
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createKind, setCreateKind] = useState("idea");
  const [createTemplate, setCreateTemplate] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const navigate = useNavigate();
  const { toggle: toggleTheme } = useTheme();
  const { t } = useLingui();
  // Dựng trong component: ngoài component `t` chưa có nên chuỗi không vào được
  // catalog và bản tiếng Anh sẽ hiện nguyên tiếng Việt (xem InviteModal.jsx).
  const ROLE_LABEL = {
    owner: t`Chủ sở hữu`,
    editor: t`Có thể sửa`,
    viewer: t`Chỉ xem`
  };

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

  async function handleCreate() {
    const name = window.prompt(t`Tên board mới`, t`Board mới`);
    if (name == null) return;            // bấm Huỷ
    setCreating(true);
    setActionError(null);
    try {
      const { id } = await createBoard(name.trim() || t`Board mới`, createKind, createTemplate);
      navigate(`/idea-map/${id}`);
    } catch (e) {
      setActionError({ kind: "create", code: e.code || "UNKNOWN" });
      setCreating(false);
    }
  }

  // Xoá board là không hoàn tác được và server chỉ cho phép chủ sở hữu, nên nút
  // chỉ hiện với role === "owner" và luôn phải xác nhận trước.
  async function handleDelete(board) {
    if (!window.confirm(t`Xoá board "${board.name}"? Thao tác này không hoàn tác được.`)) return;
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
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "64px 20px 40px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 32 }}>
        <div>
          <div className="eyebrow"><Trans>Bản đồ ý tưởng</Trans></div>
          <h1 className="display" style={{ fontSize: "clamp(24px, 5vw, 32px)", margin: "6px 0 0" }}>
            <Trans>Board của bạn</Trans>
          </h1>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <LocaleToggle />
          <button className="btn ghost icon" onClick={toggleTheme} title={t`Đổi giao diện sáng/tối`}>◐</button>
        </div>
      </div>

      <button type="button" className="btn" onClick={() => setCreateOpen(true)} disabled={creating} style={{ marginBottom: 20 }}>
        <Trans>+ Board mới</Trans>
      </button>

      {createOpen && (
        <div className="board-create-modal" role="dialog" aria-modal="true" aria-label={t`Tạo board mới`} onPointerDown={(e) => { if (e.target === e.currentTarget) setCreateOpen(false); }}>
          <div className="board-create-card" ref={createCardRef}>
            <div className="board-create-head"><h2><Trans>Tạo board mới</Trans></h2><button aria-label={t`Đóng hộp tạo board`} className="btn ghost icon" onClick={() => setCreateOpen(false)}>×</button></div>
            <p className="board-create-help"><Trans>Chọn cách bạn muốn phát triển ý tưởng.</Trans></p>
            <div className="board-kind-grid">
              <button type="button" className={"board-kind" + (createKind === "idea" ? " selected" : "")} onClick={() => { setCreateKind("idea"); setCreateTemplate(""); }}>
                <span className="board-kind-icon">✦</span><strong><Trans>Bảng tư duy trực quan</Trans></strong><small><Trans>Brainstorm tự do bằng thẻ, khung và dây nối.</Trans></small>
              </button>
              <button type="button" className={"board-kind" + (createKind === "game-design" ? " selected" : "")} onClick={() => setCreateKind("game-design")}>
                <span className="board-kind-icon">⚙</span><strong><Trans>Game Design</Trans></strong><small><Trans>Template mechanic, quest, skill và tiêu chí giao dev.</Trans></small>
              </button>
            </div>
            {createKind === "game-design" && <label className="board-template-picker"><Trans>Khởi tạo từ template</Trans>
              <select value={createTemplate} onChange={(event) => setCreateTemplate(event.target.value)}>
                <option value=""><Trans>Board trống</Trans></option>
                <option value="combat"><Trans>Combat — loop, action, balance, playtest</Trans></option>
                <option value="level"><Trans>Level — progression, level cards, playtest</Trans></option>
                <option value="economy"><Trans>Economy — source, sink, balance, playtest</Trans></option>
              </select>
            </label>}
            <button type="button" className="btn" onClick={async () => { setCreateOpen(false); await handleCreate(); }} disabled={creating}><Trans>Tạo board</Trans></button>
          </div>
        </div>
      )}

      {loadError && (
        <p style={{ color: "#c33" }}><Trans>Có lỗi xảy ra, thử tải lại trang.</Trans></p>
      )}
      {actionError && (
        <p className="board-action-error" role="alert" style={{ color: "#c33", display: "flex", gap: 8, alignItems: "center" }}>
          <span>
            {actionError.code === "board_limit_reached" ? <Trans>Bạn đã tạo tối đa số board cho phép. Xoá bớt board không dùng nữa rồi thử lại.</Trans>
              : actionError.code === "too_many_boards" ? <Trans>Bạn vừa tạo quá nhiều board trong một giờ. Chờ một lát rồi thử lại.</Trans>
              : actionError.kind === "delete" ? <Trans>Không xoá được board. Thử lại sau.</Trans>
              : <Trans>Không tạo được board. Thử lại sau.</Trans>}
          </span>
          <button type="button" className="btn ghost icon" aria-label={t`Đóng thông báo lỗi`} onClick={() => setActionError(null)}>×</button>
        </p>
      )}
      {boards == null && !loadError && <p><Trans>Đang tải…</Trans></p>}
      {boards != null && boards.length === 0 && (
        <p style={{ color: "var(--ink-dim)" }}>
          <Trans>Chưa có board nào — bấm "+ Board mới" để bắt đầu.</Trans>
        </p>
      )}

      <div style={{ display: "grid", gap: 12 }}>
        {boards?.map((b) => (
          <div
            key={b.id}
            style={{
              display: "flex", alignItems: "center", gap: 12,
              background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8,
              padding: "14px 16px", boxShadow: "var(--shadow)"
            }}
          >
            {/* Nút xoá không lồng được trong <Link> (thẻ tương tác lồng nhau), nên
                link chiếm phần còn lại của hàng và nút đứng cạnh nó. */}
            <Link
              to={`/idea-map/${b.id}`}
              style={{
                flex: 1, minWidth: 0, display: "flex", justifyContent: "space-between",
                alignItems: "center", gap: 12, textDecoration: "none", color: "var(--ink)"
              }}
            >
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.name}</span>
              <span style={{ fontSize: 11.5, color: "var(--ink-dim)", textTransform: "uppercase", display: "flex", gap: 8 }}>
                <span>{b.kind === "game-design" ? <Trans>GAME DESIGN</Trans> : <Trans>TƯ DUY</Trans>}</span>
                <span>{ROLE_LABEL[b.role] || b.role}</span>
              </span>
            </Link>
            {b.role === "owner" && (
              <button
                type="button"
                className="btn ghost icon"
                onClick={() => handleDelete(b)}
                disabled={deletingId === b.id}
                title={t`Xoá board`}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
