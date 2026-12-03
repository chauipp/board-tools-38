import { Trans, useLingui } from "@lingui/react/macro";
import { balanceMetricsForCard, balanceResult, balanceVariables } from "../../../lib/game-design.js";
import { CollapsibleSection } from "./ListEditor.jsx";

export function BalanceLinksSection({ balance, node, nodes, collapsed, onToggle, onOpenBalance }) {
  const { t } = useLingui();
  const metrics = balanceMetricsForCard(balance, node.id, nodes);
  const vars = balanceVariables(balance?.metrics);
  const openBalance = <button type="button" className="btn ghost gd-detail-add" onClick={onOpenBalance}><Trans>Mở Balance</Trans></button>;
  return (
    <CollapsibleSection title={t`Balance links`} count={metrics.length} collapsed={collapsed} onToggle={onToggle} actions={openBalance}>
      {metrics.length === 0 ? <p className="gd-detail-empty"><Trans>Chưa có chỉ số Balance liên kết với card này.</Trans></p> : metrics.map((metric) => {
        const result = balanceResult(metric, vars);
        return (
          <div className="gd-balance-card-link" key={metric.id}>
            <strong>{metric.name}</strong>
            <span>{result.error ? t`Lỗi công thức` : `${result.value ?? "—"}${metric.unit ? ` ${metric.unit}` : ""}`}</span>
            <code>{metric.key}</code>
          </div>
        );
      })}
    </CollapsibleSection>
  );
}
