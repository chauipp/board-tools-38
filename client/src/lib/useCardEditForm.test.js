import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

// M-4: ô sửa phải hiện giá trị HIỆN TẠI của thẻ ngay ở khung hình đầu tiên
// được vẽ, không phải giá trị của lần sửa trước. Ghi lại giá trị form ở mỗi
// lần commit (useLayoutEffect chạy trước khi trình duyệt vẽ), nên một khung
// hình cũ dù chỉ thoáng qua cũng bị bắt.
let React, act, createRoot, useCardEditForm, dom;

before(async () => {
  dom = new JSDOM("<!doctype html><div id=root></div>");
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  React = await import("react");
  ({ act } = await import("react"));
  ({ createRoot } = await import("react-dom/client"));
  ({ useCardEditForm } = await import("./useCardEditForm.js"));
});

after(() => {
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

function setup() {
  const frames = [];
  let current = null;
  function Probe({ node, editing }) {
    const form = useCardEditForm(node, editing);
    current = form;
    React.useLayoutEffect(() => {
      frames.push({ editing, title: form.title, desc: form.desc, statusId: form.statusId, origin: form.origin });
    });
    return null;
  }
  const root = createRoot(document.getElementById("root"));
  const render = (node, editing) => act(() => root.render(React.createElement(Probe, { node, editing })));
  // Gõ vào ô tên như người dùng (onChange gọi setTitle).
  const type = (text) => act(() => current.setTitle(text));
  return { frames, render, type, unmount: () => act(() => root.unmount()) };
}

test("mở ô sửa sau khi thẻ đổi tên: khung hình đầu đã có tên mới", async () => {
  const { frames, render, unmount } = setup();
  await render({ id: 1, title: "Tên cũ", desc: "", statusId: null }, false);
  // Thẻ đổi ở nơi khác (restore, người kia sửa) trong lúc không sửa.
  await render({ id: 1, title: "Tên mới", desc: "Mô tả", statusId: 3 }, false);
  frames.length = 0;
  await render({ id: 1, title: "Tên mới", desc: "Mô tả", statusId: 3 }, true);
  const editingFrames = frames.filter((f) => f.editing);
  assert.ok(editingFrames.length >= 1);
  for (const f of editingFrames) {
    assert.equal(f.title, "Tên mới");
    assert.equal(f.desc, "Mô tả");
    assert.equal(f.statusId, 3);
    assert.deepEqual(f.origin, { title: "Tên mới", desc: "Mô tả", tagId: null, statusId: 3, type: undefined, typeFields: {} });
  }
  await unmount();
});

test("thẻ gắn kết ở chế độ sửa: desc thiếu thành chuỗi rỗng ngay khung đầu", async () => {
  const { frames, render, unmount } = setup();
  await render({ id: 2, title: "Ý tưởng mới" }, true);
  assert.ok(frames.length >= 1);
  for (const f of frames) {
    assert.equal(f.title, "Ý tưởng mới");
    assert.equal(f.desc, "");
  }
  await unmount();
});

test("đang sửa thì thẻ đổi ở nơi khác không ghi đè chữ đang gõ", async () => {
  const { frames, render, type, unmount } = setup();
  await render({ id: 3, title: "A", desc: "" }, true);
  // Gõ bản nháp TRƯỚC khi nhận tên mới: nếu form nạp lại theo thẻ thì ô sẽ
  // về "B…" hoặc "A", không còn là "Nháp".
  await type("Nháp");
  assert.equal(frames.at(-1).title, "Nháp");
  await render({ id: 3, title: "B (người kia)", desc: "" }, true);
  assert.equal(frames.at(-1).title, "Nháp");
  // origin vẫn là giá trị lúc mở ô, để lưu chỉ gửi trường mình đổi.
  assert.equal(frames.at(-1).origin.title, "A");
  await unmount();
});
