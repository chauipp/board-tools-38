import { useEffect, useRef, useState } from "react";
import { useCloseOnOutside } from "./useCloseOnOutside.js";
import { mergeEditedKeys } from "./game-design-form.js";

// Bản nháp của một panel game-design cấp board (Brief, Flow, Balance). CQ-23:
// trước đây mỗi panel tự chép phần này.
//
// - Đang sửa dở thì KHÔNG nạp lại (U-4, R21-5): `value`/`nodes` là object mới
//   sau mỗi lần board đổi, kể cả gói board:update của người khác; nạp lại lúc
//   đó là xoá phần đang gõ. Đọc dirty qua ref để bấm Lưu (dirty về false) không
//   tự kích hoạt một lần nạp nữa.
// - Lưu chỉ ghi khoá mình đã sửa so với bản nạp (loadedRef); khoá còn lại lấy
//   từ bản hiện hành — lib/game-design-form.js `mergeEditedKeys`.
// - Bấm ra ngoài (hoặc Esc) khi đang sửa dở: lưu trước rồi mới đóng.
//
// `normalize(value)` chuẩn hoá một bản bất kỳ (nạp, lưu); nó được đọc lúc dùng,
// nên đóng gói `nodes` của lượt render hiện tại là đúng.
// Trả về { draft, update, patch, save, panelRef }: `update(fn)` đổi nháp theo
// hàm (current) => next, `patch(obj)` gộp nông vào nháp; cả hai đánh dấu dirty.
export function useDraftPanel({ value, nodes, normalize, canEdit, onSave, onClose, outsideRef }) {
  const [draft, setDraft] = useState(() => normalize(value));
  const [dirty, setDirty] = useState(false);
  const panelRef = useRef(null);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const loadedRef = useRef(value);
  useEffect(() => {
    if (dirtyRef.current) return;
    loadedRef.current = value;
    setDraft(normalize(value));
    setDirty(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- normalize là hàm mới mỗi lượt render và chỉ phụ thuộc `nodes`; nạp lại theo `value`/`nodes` như các panel trước đây.
  }, [value, nodes]);

  const update = (fn) => { setDraft(fn); setDirty(true); };
  const patch = (fields) => update((current) => ({ ...current, ...fields }));
  const save = () => {
    onSave(mergeEditedKeys({ mine: normalize(draft), loaded: normalize(loadedRef.current), current: normalize(value) }));
    setDirty(false);
  };
  const closeFromOutside = () => { if (dirty && canEdit) save(); onClose(); };
  useCloseOnOutside(outsideRef || panelRef, closeFromOutside);
  return { draft, update, patch, save, panelRef };
}
