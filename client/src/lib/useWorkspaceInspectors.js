import { useMemo } from "react";

// Inspector đang hiển thị và các tùy chọn canvas theo workspace của từng người.
export function useWorkspaceInspectors({
  workspace, workspaceState
}) {
  const workspaceSetters = useMemo(() => {
    const controller = workspace.controller;
    const flag = (key) => (value) => {
      const current = controller.getSnapshot().state[key];
      controller.update({ [key]: typeof value === "function" ? value(current) : value });
    };
    const inspector = (type) => (value) => {
      const current = controller.getSnapshot().state.inspector;
      if (value == null || value === false) {
        if (current?.type === type) controller.update({ inspector: null });
      } else if (current?.type !== type || type === "tree") controller.update({ inspector: { type, ...(type === "tree" ? value : {}) } });
    };
    return { flag, inspector, panels: (value) => {
      const current = controller.getSnapshot().state;
      const next = typeof value === "function" ? value({ status: current.statusOpen, tag: current.tagOpen, palette: current.paletteOpen, type: current.typeOpen }) : value;
      controller.update({ statusOpen: next.status, tagOpen: next.tag, paletteOpen: next.palette, typeOpen: next.type });
    } };
  }, [workspace.controller]);

  const outlineOpen = workspaceState.outlineOpen;
  const setOutlineOpen = useMemo(() => workspaceSetters.flag("outlineOpen"), [workspaceSetters]);
  // Bản đồ thu nhỏ ở góc dưới phải. Mặc định BẬT: nó chỉ có nghĩa khi luôn ở
  // đó — thứ phải bật lên mới xem được thì lúc lạc đường đã không nhớ là có.
  const miniOpen = workspaceState.miniOpen;
  const setMiniOpen = useMemo(() => workspaceSetters.flag("miniOpen"), [workspaceSetters]);
  // Bảng Xếp cây bên phải: { kind, id } của thẻ/khung đang làm gốc. Tuỳ chọn
  // sống riêng để đóng bảng rồi mở lại cây khác vẫn giữ nguyên cách xếp vừa dò
  // được. treeBaseRef giữ board TRƯỚC khi mở bảng: mọi lần kéo thanh trượt đều
  // tính lại từ đó chứ không chồng lên kết quả lần trước, nên kéo qua kéo lại
  // không làm cây trôi dần đi.
  const treeUI = workspaceState.inspector?.type === "tree" ? workspaceState.inspector : null;
  const setTreeUI = useMemo(() => workspaceSetters.inspector("tree"), [workspaceSetters]);
  // Mặc định mở Trạng thái + Nhãn để giữ đúng hành vi cũ khi mới vào; Bảng màu
  // đóng. Trạng thái riêng của tài khoản, board và nhóm màn hình.
  const panels = useMemo(() => ({ status: workspaceState.statusOpen, tag: workspaceState.tagOpen, palette: workspaceState.paletteOpen, type: workspaceState.typeOpen }), [workspaceState.statusOpen, workspaceState.tagOpen, workspaceState.paletteOpen, workspaceState.typeOpen]);
  // Kiểu vẽ thẻ có loại trên board Game Design: Màu mè (true) hay Gọn.
  const fancyCards = workspaceState.fancyCards;
  const setFancyCards = useMemo(() => workspaceSetters.flag("fancyCards"), [workspaceSetters]);
  const setPanels = workspaceSetters.panels;
  const savedInspector = workspaceState.inspector;
  const snapshotsOpen = savedInspector?.type === "snapshots";
  const inspector = snapshotsOpen ? savedInspector : treeUI;
  const setSnapshotsOpen = useMemo(() => workspaceSetters.inspector("snapshots"), [workspaceSetters]);

  return {
    fancyCards, inspector, miniOpen, outlineOpen, panels, setFancyCards, setMiniOpen, setOutlineOpen,
    setPanels, setSnapshotsOpen, setTreeUI, snapshotsOpen, treeUI
  };
}
