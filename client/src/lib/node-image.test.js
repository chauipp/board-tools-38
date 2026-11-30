import { test } from "node:test";
import assert from "node:assert/strict";
import { hasNodeImage, nodeImageSrc, withUploadedImage, withoutNodeImage } from "./node-image.js";

const FILE = { fileId: "00000000-0000-0000-0000-000000000000.png", name: "a.png", size: 3 };

test("nodeImageSrc: ảnh trong kho → URL file của board; base64 cũ → chính data URL; không ảnh → null", () => {
  assert.equal(nodeImageSrc({ imageFile: FILE }, "b 1"), `/api/boards/b%201/files/${FILE.fileId}`);
  assert.equal(nodeImageSrc({ image: "data:image/png;base64,AAAA" }, "b1"), "data:image/png;base64,AAAA");
  // Có cả hai (client cũ + server đã đổi) thì ưu tiên file.
  assert.equal(nodeImageSrc({ image: "data:image/png;base64,AAAA", imageFile: FILE }, "b1"), `/api/boards/b1/files/${FILE.fileId}`);
  assert.equal(nodeImageSrc({ title: "x" }, "b1"), null);
  assert.equal(hasNodeImage({ imageFile: FILE }), true);
  assert.equal(hasNodeImage({ image: "data:image/png;base64,AAAA" }), true);
  assert.equal(hasNodeImage({}), false);
});

test("withUploadedImage: chỉ giữ metadata, bỏ base64 cũ; withoutNodeImage gỡ cả hai dạng", () => {
  const node = { id: 1, title: "t", image: "data:image/png;base64,AAAA" };
  const next = withUploadedImage(node, { ...FILE, url: "/ignored" });
  assert.deepEqual(next, { id: 1, title: "t", imageFile: FILE });
  assert.deepEqual(withoutNodeImage({ ...next, image: "data:x" }), { id: 1, title: "t" });
});
