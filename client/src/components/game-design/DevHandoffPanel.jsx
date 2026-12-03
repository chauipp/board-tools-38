import { useEffect, useMemo, useRef, useState } from "react";
import { copyText } from "../../lib/clipboard.js";
import { Trans, useLingui } from "@lingui/react/macro";
import { GAME_DESIGN_TYPES, TEAM_HANDOFF_TEAMS, exportVersion, gameDesignMarkdown, normalizeTeamHandoff } from "../../lib/game-design.js";
import { exportSource } from "../../lib/board-export.js";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { TEAM_LABELS, label, typeLabel } from "./labels.js";

// `updatedAt`: mốc lưu gần nhất (board trong store không mang nó, CQ-7).
export default function DevHandoffPanel({ board, boardName, updatedAt, selectedIds, onClose, outsideRef }) {
  const { t, i18n } = useLingui();
  const [scope, setScope] = useState("all");
  const [typeIds, setTypeIds] = useState([]);
  const [team, setTeam] = useState("dev");
  const selected = useMemo(() => board.nodes.filter((node) => selectedIds.has(node.id)), [board.nodes, selectedIds]);
  const types = new Set(typeIds);
  const nodes = scope === "selected" ? selected : scope === "types" ? board.nodes.filter((node) => types.has(node.type)) : board.nodes;
  const selectedTeam = TEAM_HANDOFF_TEAMS.find((item) => item.id === team);
  const teamName = label(i18n, TEAM_LABELS, selectedTeam.id, selectedTeam.label);
  const version = exportVersion({ updatedAt });
  const markdown = useMemo(() => gameDesignMarkdown(exportSource(board, boardName, updatedAt), { team, ...(scope === "all" ? {} : { nodeIds: nodes.map((node) => node.id) }) }), [board, boardName, updatedAt, scope, nodes, team]);
  const summary = useMemo(() => Object.fromEntries(["draft", "ready", "handed-off"].map((status) => [status, nodes.filter((node) => normalizeTeamHandoff(node.design?.teamHandoff)[team].status === status).length])), [nodes, team]);
  const [copied, setCopied] = useState(null); // null | "ok" | "failed"
  // Nội dung đổi (đổi team, phạm vi, loại report) thì nhãn "Đã sao chép" không
  // còn đúng nữa.
  useEffect(() => { setCopied(null); }, [markdown]);
  // Không có outsideRef (render riêng, smoke) thì dùng ref của chính panel
  // (CQ-24): truyền thẳng `undefined` vào hook là ném lỗi ở mọi lần bấm chuột.
  const panelRef = useRef(null);
  useCloseOnOutside(outsideRef || panelRef, onClose);

  function download() {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const typeSuffix = scope === "types" && typeIds.length ? `-${typeIds.join("-")}` : "";
    anchor.href = url; anchor.download = `game-design-${team}${typeSuffix}-handoff-${version.replace(/[^a-zA-Z0-9]/g, "-")}.md`; anchor.click();
    URL.revokeObjectURL(url);
  }
  async function copy() {
    // "ok" chỉ khi thật sự chép được; "failed" khi không có clipboard API (trang
    // không HTTPS) hay bị từ chối (P3).
    setCopied((await copyText(markdown)) ? "ok" : "failed");
  }

  return <section ref={panelRef} className="gd-handoff-panel">
    <div className="gd-panel-head"><div><span className="gd-kicker"><Trans>Team handoff</Trans></span><h2><Trans>Bàn giao theo team</Trans></h2></div><button aria-label={t`Đóng bàn giao theo team`} className="btn ghost icon" type="button" onClick={onClose}>×</button></div>
    <p className="gd-handoff-help"><Trans>Xuất context chung cùng brief đúng team; nội dung không liên quan sẽ không bị lẫn vào tài liệu.</Trans></p>
    <p className="gd-handoff-help"><Trans>Version: <code>{version}</code></Trans></p>
    <label><Trans>Team nhận</Trans>
      <select value={team} onChange={(event) => setTeam(event.target.value)}>{TEAM_HANDOFF_TEAMS.map((item) => <option key={item.id} value={item.id}>{label(i18n, TEAM_LABELS, item.id, item.label)}</option>)}</select>
    </label>
    <label><Trans>Phạm vi xuất</Trans>
      <select value={scope} onChange={(event) => setScope(event.target.value)}>
        <option value="all">{t`Tất cả card (${board.nodes.length})`}</option>
        <option value="selected" disabled={!selected.length}>{t`Card đang chọn (${selected.length})`}</option>
        <option value="types">{t`Theo loại card`}</option>
      </select>
    </label>
    {scope === "types" && <label><Trans>Loại card</Trans>
      <select multiple value={typeIds} onChange={(event) => setTypeIds(Array.from(event.target.selectedOptions, (option) => option.value))}>
        {GAME_DESIGN_TYPES.map((type) => <option key={type.id} value={type.id}>{`${typeLabel(i18n, type.id)} (${board.nodes.filter((node) => node.type === type.id).length})`}</option>)}
      </select><span className="gd-field-help"><Trans>Giữ Ctrl/Cmd để chọn nhiều loại.</Trans></span>
    </label>}
    <p className="gd-handoff-count"><Trans>Sẽ xuất <strong>{nodes.length}</strong> card.</Trans></p>
    <div className="gd-handoff-summary" aria-label={t`Tóm tắt bàn giao ${teamName}`}><span><Trans>Bản nháp: <strong>{summary.draft}</strong></Trans></span><span><Trans>Sẵn sàng: <strong>{summary.ready}</strong></Trans></span><span><Trans>Đã giao: <strong>{summary["handed-off"]}</strong></Trans></span></div>
    <label><Trans>Preview Markdown</Trans><textarea className="gd-handoff-preview" value={markdown} readOnly rows={14} /></label>
    <div className="gd-handoff-actions"><button className="btn" type="button" onClick={download}><Trans>Xuất Markdown</Trans></button><button className="btn ghost" type="button" onClick={copy}>{copied === "ok" ? t`Đã sao chép` : copied === "failed" ? t`Không sao chép được — dùng Xuất Markdown` : t`Sao chép Markdown`}</button></div>
  </section>;
}
