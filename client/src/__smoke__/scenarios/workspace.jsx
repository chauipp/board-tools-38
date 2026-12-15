// Khôi phục giao diện riêng từng người (camera, panel, minimap) trên board game-design.
import { act } from "react-dom/test-utils";
import { mountBoard, mouse } from "../harness.jsx";

export async function run(log) {
  const root = await mountBoard();
  if (!document.querySelector(".tree-panel") || document.querySelector(".edit-dock")) throw new Error("không khôi phục được inspector cây duy nhất");
  if (document.querySelector(".minimap")) throw new Error("minimap đã đóng nhưng lại hiện sau khôi phục");
  if (!document.querySelector(".outline-panel")) throw new Error("mục lục không được khôi phục");
  if (globalThis.__puts.length) throw new Error("khôi phục giao diện đã ghi board");
  const undo = document.querySelector('button[title="Hoàn tác (Ctrl+Z)"]');
  if (!undo?.disabled) throw new Error("khôi phục cây đã thêm history");
  const transform = document.querySelector(".canvas").style.transform;
  if (transform !== "translate(152px, 144px) scale(1.2)") throw new Error("camera đã lưu không được khôi phục: " + transform);
  await act(async () => { document.querySelector(".tree-panel .op-close").click(); });
  if (globalThis.__puts.length) throw new Error("đóng cây vừa khôi phục đã ghi board");
  log("workspace restore: camera/panel/minimap được phục hồi, không ghi board hoặc tạo undo");
  await act(async () => { root.unmount(); });

  // Tải lại workspace legacy có inspector Game Design. UI đã bỏ inspector này
  // nên hydrate không được mount panel/dock hay ghi đè tùy chọn đã lưu.
  globalThis.__setWorkspaceState({ miniOpen: false, outlineOpen: true, inspector: { type: "impact", id: 1 }, camera: { x: 300, y: 200, scale: 1.2 } });
  globalThis.__workspaceWrites.length = 0;
  globalThis.__puts.length = 0;
  const legacy = structuredClone(globalThis.__board);
  const rootReloaded = await mountBoard();
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
  if (document.querySelector(".gd-card-btn, .gd-panel, .edge-inspector, .edit-dock")) throw new Error("workspace legacy đã mount bề mặt Game Design sau khi hydrate");
  if (globalThis.__workspaceWrites.length || globalThis.__puts.length) throw new Error("hydrate inspector Game Design đã tự ghi workspace hoặc board");
  const legacyCard = document.querySelector('.idea-card[data-id="1"]');
  if (!legacyCard?.textContent.includes("Thẻ A") || !legacyCard.textContent.includes("mô tả")) throw new Error("thẻ legacy không hiện tên/mô tả như canvas thường");
  await act(async () => {
    mouse("mousedown", 100, 100, legacyCard);
    mouse("mouseup", 100, 100, legacyCard);
  });
  const dockToggle = () => document.querySelector(".edit-dock-toggle");
  if (dockToggle()?.getAttribute("aria-expanded") !== "true" || document.querySelector(".gd-panel, .idea-card .edit-form")) throw new Error("chọn thẻ phải mở bảng vùng chọn chung");
  await act(async () => { dockToggle().click(); });
  await act(async () => { document.querySelector(".hit[data-edge-id]").dispatchEvent(new window.MouseEvent("click", { bubbles: true })); });
  if (dockToggle()?.getAttribute("aria-expanded") !== "false" || document.querySelector(".bulk-bar")) throw new Error("đổi từ thẻ sang dây đã làm bảng bật lại");
  await act(async () => { dockToggle().click(); });
  if (!document.querySelector(".bb-count")?.textContent.includes("1 dây nối")) throw new Error("mở lại bảng không hiện dây đang chọn");
  log("dock giữ trạng thái thu gọn khi đổi từ thẻ sang dây rồi hiện đúng dây khi mở lại");

  // Mục lục và Snapshots vẫn đi qua menu chung sau khi inspector GD bị bỏ.
  if (!document.querySelector(".outline-panel .op-row") || !document.querySelector('.outline-panel button[aria-label="Đóng mục lục"]')) throw new Error("mục lục không còn điều hướng/đóng được trên board legacy");
  await act(async () => { document.querySelector('button[title="Menu"]').click(); await new Promise((r) => setTimeout(r, 10)); });
  const snapshotsButton = Array.from(document.querySelectorAll(".menubar-dropdown button")).find((button) => button.textContent.trim() === "Bản lưu");
  if (!snapshotsButton) throw new Error("menu chung không còn nút Snapshots");
  await act(async () => { snapshotsButton.click(); await new Promise((r) => setTimeout(r, 30)); });
  if (!document.querySelector(".snapshot-panel")) throw new Error("Snapshots không mở được trên board legacy");
  await act(async () => { document.querySelector('.snapshot-panel button[aria-label="Đóng Bản lưu"]').click(); await new Promise((r) => setTimeout(r, 20)); });

  // Dùng form chỉnh sửa thẻ thường và đường PUT thật của IdeaMap; các trường
  // legacy phải được gửi nguyên vẹn cùng title/desc mới.
  await act(async () => { legacyCard.querySelector('.icon-btn[title="Sửa"]').click(); await new Promise((r) => setTimeout(r, 20)); });
  const title = document.querySelector('.idea-card[data-id="1"] .edit-form input[type="text"]');
  const desc = document.querySelector('.idea-card[data-id="1"] .edit-form textarea');
  if (!title || !desc) throw new Error("không mở được form chỉnh sửa thường cho thẻ legacy");
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(title, "Thẻ A đã sửa");
    title.dispatchEvent(new window.Event("input", { bubbles: true }));
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(desc, "mô tả đã sửa");
    desc.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  await act(async () => { document.querySelector('.idea-card[data-id="1"] .save-btn').click(); await new Promise((r) => setTimeout(r, 80)); });
  const saved = globalThis.__puts.at(-1);
  const savedNode = saved?.nodes.find((node) => node.id === 1);
  if (savedNode?.title !== "Thẻ A đã sửa" || savedNode?.desc !== "mô tả đã sửa") throw new Error("đường save không lưu title/desc đã chỉnh");
  if (savedNode.type !== "mechanic" || savedNode.design.goal !== "Mở sơ hở để phản công" || savedNode.design.summary !== "Cú đỡ tạo nhịp phản công") throw new Error("save đã làm mất giá trị type/design legacy đã biết");
  if (saved.edges[0].from !== legacy.edges[0].from || saved.edges[0].to !== legacy.edges[0].to || saved.edges[0].relation !== "depends-on") throw new Error("save đã làm mất endpoints/relation legacy đã biết");
  if (saved.gameDesignBrief.genre !== "Action" || saved.gameDesignBrief.playerJourney[0]?.title !== "Đối đầu") throw new Error("save đã làm mất Brief legacy đã biết");
  if (saved.gameDesignFlow.playerLoop[0]?.action !== "Đỡ đòn" || saved.gameDesignFlow.playerLoop[0]?.cardIds[0] !== "1") throw new Error("save đã làm mất Flow legacy đã biết");
  if (saved.gameDesignBalance.metrics[0]?.key !== "cooldown" || saved.gameDesignBalance.metrics[0]?.value !== "2.5") throw new Error("save đã làm mất Balance legacy đã biết");
  await act(async () => { rootReloaded.unmount(); });
  const afterReload = await mountBoard();
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  const reloadedCard = document.querySelector('.idea-card[data-id="1"]');
  if (!reloadedCard?.textContent.includes("Thẻ A đã sửa") || !reloadedCard.textContent.includes("mô tả đã sửa")) throw new Error("reload không nạp title/desc vừa lưu");
  const reloaded = globalThis.__persistedBoard();
  const reloadedNode = reloaded.nodes.find((node) => node.id === 1);
  if (reloadedNode.type !== "mechanic" || reloadedNode.design.goal !== "Mở sơ hở để phản công" || reloadedNode.design.summary !== "Cú đỡ tạo nhịp phản công") throw new Error("reload đã làm mất giá trị type/design legacy đã biết");
  if (reloaded.edges[0].from !== legacy.edges[0].from || reloaded.edges[0].to !== legacy.edges[0].to || reloaded.edges[0].relation !== "depends-on") throw new Error("reload đã làm mất endpoints/relation legacy đã biết");
  if (reloaded.gameDesignBrief.genre !== "Action" || reloaded.gameDesignBrief.playerJourney[0]?.title !== "Đối đầu") throw new Error("reload đã làm mất Brief legacy đã biết");
  if (reloaded.gameDesignFlow.playerLoop[0]?.action !== "Đỡ đòn" || reloaded.gameDesignFlow.playerLoop[0]?.cardIds[0] !== "1") throw new Error("reload đã làm mất Flow legacy đã biết");
  if (reloaded.gameDesignBalance.metrics[0]?.key !== "cooldown" || reloaded.gameDesignBalance.metrics[0]?.value !== "2.5") throw new Error("reload đã làm mất Balance legacy đã biết");
  log("workspace legacy: inspector GD không hydrate thành panel/ghi dữ liệu; Snapshots/mục lục hoạt động; PUT và reload giữ nguyên metadata GD");
  await act(async () => { afterReload.unmount(); });
}
