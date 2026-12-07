import { useLingui } from "@lingui/react/macro";

export default function BranchCollapseButton({ nodeId, collapsed, count, selected, onToggle }) {
  const { t } = useLingui();
  const label = collapsed ? t`Mở rộng nhánh` : t`Thu gọn nhánh`;

  return (
    <button
      type="button"
      className={"branch-collapse-btn" + (collapsed ? " is-collapsed" : "") + (selected ? " is-selected" : "")}
      data-branch-collapse
      aria-expanded={!collapsed}
      aria-label={label}
      title={label}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        // Giữ thao tác mặc định của nút khi phím trùng phím tắt của canvas.
        if (event.key === "Enter" || event.code === "Space") event.stopPropagation();
      }}
      onClick={(event) => {
        event.stopPropagation();
        onToggle(nodeId);
      }}
    >
      {collapsed ? count || null : "−"}
    </button>
  );
}
