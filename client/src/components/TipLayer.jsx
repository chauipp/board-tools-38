import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { placeTip, splitTip } from "../lib/tip-text.js";

// Tooltip chung của cả app, thay cho tooltip gốc của trình duyệt. Tooltip gốc
// hiện chậm (~1 giây), không hiện trên màn cảm ứng và không hiện khi đi bằng bàn
// phím — mà gần hết nút trong app chỉ có icon, tên nằm trong `title`.
//
// Các nút KHÔNG phải khai gì thêm: lớp này đọc chính thuộc tính `title` đang có.
//   Chuột:    rê lên phần tử có title → hiện sau SHOW_MS (vừa xem một tooltip
//             khác xong thì hiện ngay). Trong lúc rê, title được cất đi để
//             tooltip gốc không hiện chồng lên, rời đi thì trả lại.
//   Cảm ứng:  nhấn giữ HOLD_MS → hiện tên, và cú nhấn đó KHÔNG bấm nút.
//   Bàn phím: Tab tới một nút có title → hiện tên.
// Phím tắt ghi ở cuối title, kiểu "Bút (P)", được tách ra thành ô phím
// (lib/tip-text.js). Phía đặt tooltip lấy từ `data-tip-side` của phần tử bao
// gần nhất (thanh công cụ trái: "right"; thanh đáy: "top"), mặc định là "bottom".

const SHOW_MS = 350;
// Vừa tắt một tooltip chưa quá chừng này thì tooltip kế tiếp hiện ngay: rê dọc
// một hàng nút là để đọc tên từng nút, không phải để chờ lại từ đầu ở mỗi nút.
const WARM_MS = 400;
const HOLD_MS = 450;
// Nhả tay sau khi nhấn giữ thì tooltip còn ở lại chừng này cho kịp đọc.
const STAY_MS = 1800;
const MOVE_TOL = 10;

// <title> của SVG là một phần tử chứ không phải thuộc tính nên không dính vào
// đây. iframe dùng title làm tên cho trình đọc màn hình, không phải lời nhắc.
function tipTarget(node) {
  const el = node instanceof Element ? node.closest("[title]") : null;
  if (!el || el.tagName === "IFRAME" || !el.getAttribute("title").trim()) return null;
  return el;
}

export default function TipLayer() {
  const [tip, setTip] = useState(null); // { el, text, key } | null
  const [pos, setPos] = useState(null);
  const boxRef = useRef(null);

  useEffect(() => {
    // Phần tử đang rê chuột lên, title của nó đang được cất ở đây.
    let held = null; // { el, title, aria, observer }
    let showTimer = null, stayTimer = null;
    let visible = false, lastHide = 0;
    let press = null; // { el, x, y, timer, shown }
    let swallowClick = false;

    const show = (el, title) => {
      const { text, key } = splitTip(title);
      if (!text) return;
      visible = true;
      setTip({ el, text, key });
    };
    const hide = () => {
      clearTimeout(showTimer);
      clearTimeout(stayTimer);
      if (visible) lastHide = Date.now();
      visible = false;
      setTip(null);
    };

    // Cất title. Phần tử chỉ có icon thì title cũng là TÊN của nó với trình đọc
    // màn hình, nên trong lúc cất phải cho nó một aria-label thay thế.
    function hold(el) {
      const title = el.getAttribute("title");
      const aria = !el.hasAttribute("aria-label") && !el.textContent.trim();
      held = { el, title, aria, observer: null };
      if (typeof MutationObserver !== "undefined") {
        // React đổi title giữa lúc đang rê (nút bật/tắt đổi tên theo trạng thái):
        // cất bản mới và sửa chữ đang hiện. React gỡ hẳn title thì thôi, không
        // trả lại bản cũ lúc rời đi.
        held.observer = new MutationObserver(() => {
          if (held?.el !== el) return;
          const next = el.getAttribute("title");
          if (next == null) { held.title = null; hide(); return; }
          held.title = next;
          stash();
          if (visible) show(el, next);
        });
        held.observer.observe(el, { attributes: true, attributeFilter: ["title"] });
      }
      stash();
    }
    function stash() {
      held.el.removeAttribute("title");
      if (held.aria) held.el.setAttribute("aria-label", held.title);
      // Bỏ các ghi nhận do chính hai dòng trên sinh ra: observer chỉ được thấy
      // thay đổi của React.
      held.observer?.takeRecords();
    }
    function release() {
      if (!held) return;
      const { el, title, aria, observer } = held;
      held = null;
      observer?.disconnect();
      if (!el.isConnected) return;
      if (title != null && !el.hasAttribute("title")) el.setAttribute("title", title);
      if (aria) el.removeAttribute("aria-label");
    }

    function onPointerOver(e) {
      if (e.pointerType === "touch") return;
      if (held && held.el.contains(e.target)) return;
      release();
      hide();
      // Đang giữ nút chuột là đang kéo thứ gì đó ngang qua: không bật tooltip.
      if (e.buttons) return;
      const el = tipTarget(e.target);
      if (!el) return;
      hold(el);
      const delay = Date.now() - lastHide < WARM_MS ? 0 : SHOW_MS;
      showTimer = setTimeout(() => {
        if (held?.el === el && held.title && el.isConnected) show(el, held.title);
      }, delay);
    }
    function leavePage() { release(); hide(); }

    function onPointerDown(e) {
      swallowClick = false;
      // Đã bấm thì không cần lời nhắc nữa. Title vẫn cất cho tới khi rời đi, để
      // tooltip gốc không bật lên sau cú bấm.
      hide();
      if (e.pointerType === "mouse") return;
      const el = tipTarget(e.target);
      if (!el) return;
      const current = { el, x: e.clientX, y: e.clientY, shown: false, timer: null };
      current.timer = setTimeout(() => {
        if (press !== current || !el.isConnected) return;
        current.shown = true;
        // Nhấn giữ là để HỎI tên, không phải để bấm: nuốt cú click sắp tới.
        swallowClick = true;
        show(el, el.getAttribute("title"));
      }, HOLD_MS);
      press = current;
    }
    function onPointerMove(e) {
      if (!press || press.shown) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_TOL) endPress();
    }
    function endPress() {
      if (!press) return;
      clearTimeout(press.timer);
      if (press.shown) stayTimer = setTimeout(hide, STAY_MS);
      press = null;
    }
    function onClickCapture(e) {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    }

    function onFocusIn(e) {
      const el = e.target instanceof Element && e.target.matches("button, a, [role='button']") ? tipTarget(e.target) : null;
      if (!el || el !== e.target) return;
      // Chỉ khi focus tới bằng bàn phím: bấm chuột vào nút cũng focus nút đó.
      let byKeyboard = false;
      try { byKeyboard = el.matches(":focus-visible"); } catch { byKeyboard = false; }
      if (!byKeyboard) return;
      clearTimeout(showTimer);
      showTimer = setTimeout(() => {
        if (document.activeElement === el && el.hasAttribute("title")) show(el, el.getAttribute("title"));
      }, SHOW_MS);
    }

    const root = document.documentElement;
    const listen = [
      [document, "pointerover", onPointerOver, true],
      [document, "pointerdown", onPointerDown, true],
      [document, "pointermove", onPointerMove, true],
      [document, "pointerup", endPress, true],
      [document, "pointercancel", endPress, true],
      [document, "click", onClickCapture, true],
      [document, "focusin", onFocusIn, true],
      [document, "focusout", hide, true],
      [document, "keydown", hide, true],
      [document, "wheel", hide, { capture: true, passive: true }],
      [document, "scroll", hide, true],
      [document, "contextmenu", hide, true],
      [root, "pointerleave", leavePage, false],
      [window, "blur", leavePage, false],
      [window, "resize", hide, false]
    ];
    for (const [target, type, fn, opts] of listen) target.addEventListener(type, fn, opts);
    return () => {
      for (const [target, type, fn, opts] of listen) target.removeEventListener(type, fn, opts);
      clearTimeout(showTimer);
      clearTimeout(stayTimer);
      clearTimeout(press?.timer);
      release();
    };
  }, []);

  // Đo tooltip SAU khi dựng rồi mới đặt chỗ: bề rộng của nó theo chữ. Lượt dựng
  // đầu ẩn đi (visibility), effect này chạy trước khi trình duyệt vẽ.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!tip || !box || !tip.el.isConnected) { setPos(null); return; }
    const size = box.getBoundingClientRect();
    const side = tip.el.closest("[data-tip-side]")?.getAttribute("data-tip-side") || "bottom";
    setPos(placeTip(tip.el.getBoundingClientRect(), { w: size.width, h: size.height }, { w: window.innerWidth, h: window.innerHeight }, side));
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div
      ref={boxRef}
      className="tip"
      role="tooltip"
      style={pos ? { left: pos.x, top: pos.y } : { left: 0, top: 0, visibility: "hidden" }}
    >
      <span>{tip.text}</span>
      {tip.key && <kbd>{tip.key}</kbd>}
    </div>,
    document.body
  );
}
