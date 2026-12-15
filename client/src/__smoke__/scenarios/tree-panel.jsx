// Bảng Xếp cây và dock Snapshots không được mở chồng nhau.
import { act } from "react-dom/test-utils";
import { mountBoard, mouse } from "../harness.jsx";

export async function run(log) {
  const root = await mountBoard();
  const click = async (element) => {
    if (!element) throw new Error("thiếu nút trong luồng chuyển bảng");
    await act(async () => { element.click(); });
  };
  const openTree = async () => {
    await act(async () => {
      document.querySelector('.idea-card[data-id="1"]').dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, clientX: 200, clientY: 200 }));
    });
    await click(document.querySelector(".tp-open"));
    if (!document.querySelector(".tree-panel")) throw new Error("Xếp cây không mở");
    if (document.querySelector(".edit-dock")) throw new Error("dock chỉnh sửa vẫn che bảng Xếp cây");
  };
  const openSnapshots = async () => {
    await click(document.querySelector('button[title="Menu"]'));
    const snapshotsButton = Array.from(document.querySelectorAll(".menubar-dropdown button")).find((button) => button.textContent.trim() === "Bản lưu");
    await click(snapshotsButton);
    if (!document.querySelector(".snapshot-panel")) throw new Error("Snapshots không mở");
  };
  const draggedCard = document.querySelector('.idea-card[data-id="1"]');
  await act(async () => {
    mouse("mousedown", 100, 100, draggedCard);
    mouse("mouseup", 100, 100, draggedCard);
  });
  if (!document.querySelector(".edit-dock .bulk-bar") || document.querySelector(".gd-panel")) throw new Error("chọn thẻ không hiện đúng bảng chỉnh sửa chung");
  await act(async () => {
    mouse("mousedown", 100, 100, draggedCard);
    mouse("mousemove", 180, 150);
    mouse("mouseup", 180, 150);
    draggedCard.dispatchEvent(new window.MouseEvent("click", { bubbles: true, clientX: 180, clientY: 150, button: 0 }));
  });
  if (document.querySelector(".gd-panel")) throw new Error("kéo thẻ đã mở bảng Game Design");
  await click(document.querySelector('.idea-card[data-id="1"]'));
  if (document.querySelector(".gd-panel")) throw new Error("chọn thẻ sau khi kéo đã mở bảng Game Design");
  await openTree();
  await openSnapshots();
  if (document.querySelector(".tree-panel")) throw new Error("Snapshots không thay bảng cây");
  await openTree();
  if (document.querySelector(".snapshot-panel")) throw new Error("bảng cây không thay Snapshots");
  await click(document.querySelector(".tree-panel .op-close"));
  if (document.querySelector(".tree-panel")) throw new Error("không đóng được bảng cây");
  await openSnapshots();
  await click(document.querySelector('.snapshot-panel button[aria-label="Đóng Bản lưu"]'));
  if (document.querySelector(".snapshot-panel")) throw new Error("không đóng được Snapshots");
  await openTree();
  await act(async () => { window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
  if (document.querySelector(".tree-panel")) throw new Error("Escape không đóng bảng cây");
  if (document.querySelector(".gd-panel, .snapshot-panel")) throw new Error("Escape làm hiện Snapshots hoặc bảng Game Design sau khi đóng bảng cây");
  log("thẻ dùng bảng chỉnh sửa chung → Snapshots và Xếp cây thay nhau → đóng/Escape: đạt");
  await act(async () => { root.unmount(); });
}
