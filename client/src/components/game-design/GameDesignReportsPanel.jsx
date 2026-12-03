import { useEffect, useMemo, useRef, useState } from "react";
import { copyText } from "../../lib/clipboard.js";
import { Trans, useLingui } from "@lingui/react/macro";
import { GAME_DESIGN_REPORTS, exportVersion, gameDesignReport, gameDesignReportNodeIds } from "../../lib/game-design.js";
import { exportSource } from "../../lib/board-export.js";
import { useCloseOnOutside } from "../../lib/useCloseOnOutside.js";
import { REPORT_DESCRIPTIONS, REPORT_LABELS, label } from "./labels.js";

// `updatedAt`: mốc lưu gần nhất (board trong store không mang nó, CQ-7).
export default function GameDesignReportsPanel({ board, boardName, updatedAt, onClose, outsideRef }) {
  const { t, i18n } = useLingui();
  const [reportId, setReportId] = useState("gdd");
  const [copied, setCopied] = useState(null); // null | "ok" | "failed"
  const report = GAME_DESIGN_REPORTS.find((item) => item.id === reportId) || GAME_DESIGN_REPORTS[0];
  const nodeIds = useMemo(() => gameDesignReportNodeIds(board, reportId), [board, reportId]);
  const count = nodeIds == null ? board.nodes.length : nodeIds.length;
  const markdown = useMemo(() => gameDesignReport(exportSource(board, boardName, updatedAt), reportId), [board, boardName, updatedAt, reportId]);
  // Nội dung đổi (đổi loại report, board đổi) thì nhãn "Đã sao chép" không còn
  // đúng nữa. Phải đứng SAU dòng khai báo `markdown`: đặt trước là đọc biến
  // chưa khởi tạo — panel ném lỗi khi dựng và trắng cả trang.
  useEffect(() => { setCopied(null); }, [markdown]);
  const version = exportVersion({ updatedAt });
  // Không có outsideRef (render riêng, smoke) thì dùng ref của chính panel
  // (CQ-24): truyền thẳng `undefined` vào hook là ném lỗi ở mọi lần bấm chuột.
  const panelRef = useRef(null);
  useCloseOnOutside(outsideRef || panelRef, onClose);

  function download() {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `game-design-${reportId}-${version.replace(/[^a-zA-Z0-9]/g, "-")}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    // "ok" chỉ khi thật sự chép được; "failed" khi không có clipboard API (trang
    // không HTTPS) hay bị từ chối (P3).
    setCopied((await copyText(markdown)) ? "ok" : "failed");
  }

  return <section ref={panelRef} className="gd-handoff-panel gd-reports-panel">
    <div className="gd-panel-head"><div><span className="gd-kicker"><Trans>Documents</Trans></span><h2><Trans>Report Center</Trans></h2></div><button className="btn ghost icon" type="button" onClick={onClose} aria-label={t`Đóng Reports`}>×</button></div>
    <p className="gd-handoff-help"><Trans>Xuất tài liệu đúng mục đích từ dữ liệu hiện có trên board. Version: <code>{version}</code></Trans></p>
    <label><Trans>Loại report</Trans>
      <select value={reportId} onChange={(event) => { setReportId(event.target.value); setCopied(null); }}>
        {GAME_DESIGN_REPORTS.map((item) => <option key={item.id} value={item.id}>{label(i18n, REPORT_LABELS, item.id, item.label)}</option>)}
      </select>
    </label>
    <p className="gd-handoff-help">{label(i18n, REPORT_DESCRIPTIONS, report.id, report.description)} <Trans>Phạm vi: <strong>{count}</strong> card.</Trans></p>
    <label><Trans>Preview Markdown</Trans><textarea className="gd-handoff-preview" value={markdown} readOnly rows={16} /></label>
    <div className="gd-handoff-actions"><button className="btn" type="button" onClick={download}><Trans>Xuất Markdown</Trans></button><button className="btn ghost" type="button" onClick={copy}>{copied === "ok" ? t`Đã sao chép` : copied === "failed" ? t`Không sao chép được — dùng Xuất Markdown` : t`Sao chép Markdown`}</button></div>
  </section>;
}
