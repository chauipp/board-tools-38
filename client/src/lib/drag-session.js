import { rafThrottle } from "./raf-throttle.js";

// Một lượt kéo (chuột, bút hay ngón tay — Pointer Events): phần "ống nước" mà
// 18 handler kéo trong IdeaMap.jsx từng tự viết lại mỗi chỗ một bản — gắn
// pointermove/pointerup/pointercancel lên window, bọc rafThrottle, chạy nốt
// (hoặc bỏ) khung hình còn treo lúc nhả, gỡ listener. Phép tính toạ độ của
// từng cú kéo vẫn nằm ở handler; ở đây không tính gì cả.
//
// Chỉ theo ĐÚNG con trỏ đã bấm (pointerId của `event`): ngón tay thứ hai đặt
// xuống giữa lượt kéo không làm lượt nhảy hay kết thúc. Bút/ngón tay được bắt
// con trỏ (setPointerCapture) vào phần tử đã nhận cú bấm; chuột thì KHÔNG —
// listener trên window vốn đã nhận đủ nhịp di của chuột, còn bắt con trỏ sẽ
// đổi đích của cú `click` sau khi kéo (trình duyệt bắn click vào phần tử đang
// bắt), tức là đổi hành vi với người dùng chuột.
//
// Tham số:
// - onMove(ev, session)   mỗi nhịp di chuột (đã gộp theo khung hình nếu throttle).
// - onEnd(ev, session)    lúc nhả chuột (hoặc mất focus nếu blur: "end"). Chạy
//                         SAU khi đã gỡ listener và xử lý khung hình còn treo.
// - onCancel(session)     khi lượt kéo bị huỷ: cancel() được gọi, Esc, mất
//                         focus nếu blur: "cancel", hoặc `pointercancel`.
//
// `pointercancel` (hệ điều hành/trình duyệt lấy mất con trỏ giữa chừng): nếu
// có onCancel thì đi đường huỷ; không có thì CHỐT lượt kéo tại chỗ đang đứng
// bằng onEnd(ev) với ev.type === "pointercancel" — các cú kéo không khai
// onCancel đều là kiểu "sửa trực tiếp board từng nhịp", bỏ ngang thì board
// trên màn hình lệch khỏi server. Cú kéo nào thả-ra-mới-làm (nối dây, thả chip,
// quét chọn…) phải khai onCancel để dọn bóng tạm mà không làm gì.
// - threshold             > 0: chỉ coi là "đã kéo" khi con trỏ đi XA HƠN chừng
//                         này pixel màn hình kể từ lúc bấm; trước đó onMove
//                         không được gọi. 0: nhịp di đầu tiên đã là kéo.
// - throttle              bọc onMove bằng rafThrottle (mặc định có).
// - release               "flush": lúc nhả chạy nốt nhịp còn treo — thả ra là
//                         dừng đúng dưới con trỏ. "cancel": bỏ nhịp đó (cho các
//                         cú kéo chỉ vẽ bóng tạm, lúc nhả tự đọc toạ độ từ ev).
// - blur                  "end" | "cancel" | null: cửa sổ mất focus giữa lượt
//                         kéo thì mouseup không bao giờ tới.
// - cancelOnEscape        Esc huỷ lượt kéo (bắt ở pha capture, chặn lan tiếp).
// - target                nơi gắn listener (mặc định window; test truyền giả).
//
// Trả về hàm cancel(): gỡ mọi listener, bỏ nhịp còn treo, gọi onCancel. Gọi
// sau khi lượt kéo đã kết thúc thì không làm gì.
export function startDrag(event, {
  onMove,
  onEnd,
  onCancel,
  threshold = 0,
  throttle = true,
  release = "flush",
  blur = null,
  cancelOnEscape = false,
  target = typeof window !== "undefined" ? window : null
} = {}) {
  const session = { moved: false, startX: event?.clientX ?? 0, startY: event?.clientY ?? 0 };
  let active = true;
  // Sự kiện chuột cũ (MouseEvent) không có pointerId: khi đó không lọc gì.
  const pointerId = event?.pointerId ?? null;
  const ours = (ev) => pointerId == null || ev?.pointerId == null || ev.pointerId === pointerId;
  let captured = null;
  if (pointerId != null && event.pointerType && event.pointerType !== "mouse") {
    const el = event.currentTarget || event.target;
    try {
      if (el?.setPointerCapture) { el.setPointerCapture(pointerId); captured = el; }
    } catch {
      // Con trỏ đã nhả trước khi kịp bắt (InvalidStateError/NotFoundError):
      // listener trên window vẫn nhận các nhịp còn lại, không cần làm gì.
    }
  }

  function handle(ev) {
    if (!active) return;
    if (!session.moved) {
      if (threshold > 0 && Math.hypot(ev.clientX - session.startX, ev.clientY - session.startY) <= threshold) return;
      session.moved = true;
    }
    onMove?.(ev, session);
  }
  const throttled = throttle ? rafThrottle(handle) : handle;
  const move = (ev) => { if (ours(ev)) throttled(ev); };
  const up = (ev) => { if (ours(ev)) end(ev); };
  const pointerCancel = (ev) => {
    if (!ours(ev)) return;
    if (onCancel) cancel();
    else end(ev);
  };

  function onBlur(ev) {
    if (blur === "end") end(ev);
    else cancel();
  }
  function onKey(ev) {
    if (ev.key !== "Escape") return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    cancel();
  }

  function detach() {
    if (captured) {
      try { if (captured.hasPointerCapture?.(pointerId)) captured.releasePointerCapture(pointerId); } catch { /* đã nhả */ }
      captured = null;
    }
    target.removeEventListener("pointermove", move);
    target.removeEventListener("pointerup", up);
    target.removeEventListener("pointercancel", pointerCancel);
    if (blur) target.removeEventListener("blur", onBlur);
    if (cancelOnEscape) target.removeEventListener("keydown", onKey, true);
  }

  function end(ev) {
    if (!active) return;
    detach();
    if (throttle) {
      if (release === "flush") throttled.flush();
      else throttled.cancel();
    }
    active = false;
    onEnd?.(ev, session);
  }

  function cancel() {
    if (!active) return;
    detach();
    if (throttle) throttled.cancel();
    active = false;
    onCancel?.(session);
  }

  target.addEventListener("pointermove", move);
  target.addEventListener("pointerup", up);
  target.addEventListener("pointercancel", pointerCancel);
  if (blur) target.addEventListener("blur", onBlur);
  if (cancelOnEscape) target.addEventListener("keydown", onKey, true);
  return cancel;
}
