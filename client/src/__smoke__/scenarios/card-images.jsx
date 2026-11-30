// Ảnh thẻ nằm trong kho file, không nhúng base64 vào board (AGENTS.md):
//   1. thẻ ảnh dạng mới (node.imageFile) vẽ ra <img> trỏ vào route file của board,
//      thẻ ảnh base64 cũ (node.image) vẫn vẽ như trước — giai đoạn chuyển có cả hai;
//   2. dán ảnh từ clipboard thì ảnh được TẢI LÊN endpoint file (?kind=image) và
//      cú lưu chỉ mang metadata — không có data URL nào trong PUT.
import { act } from "react-dom/test-utils";
import { mountBoard } from "../harness.jsx";

const FILE_ID = "11111111-2222-3333-4444-555555555555.png";
const LEGACY = "data:image/png;base64,iVBORw0KGgo=";

export async function run(log) {
  await mountBoard();
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });

  globalThis.__deliver("board:update", {
    ...globalThis.__board,
    nodes: globalThis.__board.nodes.map((n) => {
      if (n.id === 1) return { ...n, imageFile: { fileId: FILE_ID, name: "a.png", size: 8 } };
      if (n.id === 2) return { ...n, image: LEGACY };
      return n;
    }),
    updatedAt: new Date(Date.now() + 10000).toISOString()
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  const src = (id) => document.querySelector(`.idea-card[data-id="${id}"] img.card-img`)?.getAttribute("src");
  log(`thẻ 1 (imageFile) src=${src(1)} · thẻ 2 (base64 cũ) src=${src(2)?.slice(0, 22)}… · thẻ 3 src=${src(3)}`);
  if (src(1) !== `/api/boards/b1/files/${FILE_ID}`) throw new Error("thẻ ảnh trong kho không trỏ vào route file của board");
  if (src(2) !== LEGACY) throw new Error("thẻ ảnh base64 cũ không còn vẽ được");
  if (src(3) != null) throw new Error("thẻ không có ảnh lại vẽ <img>");

  const putsBefore = globalThis.__puts.length;
  const blob = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });
  const paste = new window.Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(paste, "clipboardData", {
    value: { items: [{ type: "image/png", getAsFile: () => blob }] }
  });
  await act(async () => {
    document.body.dispatchEvent(paste);
    await new Promise((r) => setTimeout(r, 900));
  });

  const uploads = globalThis.__uploads;
  log(`upload: ${JSON.stringify(uploads)}`);
  if (uploads.length !== 1 || uploads[0] !== "/api/boards/b1/files?kind=image") {
    throw new Error("dán ảnh phải tải ảnh lên endpoint file với ?kind=image");
  }
  const puts = globalThis.__puts.slice(putsBefore);
  if (!puts.length) throw new Error("dán ảnh xong không có cú lưu nào");
  const last = puts[puts.length - 1];
  const created = last.nodes.find((n) => n.id === 4);
  log(`thẻ mới trong PUT: ${JSON.stringify(created)}`);
  if (!created?.imageFile?.fileId) throw new Error("thẻ ảnh mới phải mang imageFile");
  if (Object.hasOwn(created, "image")) throw new Error("thẻ ảnh mới không được mang node.image");
  if (puts.some((p) => JSON.stringify(p.nodes.filter((n) => n.id !== 2)).includes("data:"))) {
    throw new Error("PUT mang data URL ngoài ảnh base64 cũ đã có");
  }
  if (src(4) !== `/api/boards/b1/files/${created.imageFile.fileId}`) throw new Error("thẻ ảnh mới không vẽ từ route file");
}
