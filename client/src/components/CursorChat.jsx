import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLingui } from "@lingui/react/macro";
import { cursorColor } from "../lib/usePresence.js";
import { isEditableTarget } from "../lib/input-targets.js";
import { CURSOR_CHAT_FADE_MS, CURSOR_CHAT_IDLE_MS, CURSOR_CHAT_LINES, CURSOR_CHAT_MAX } from "../../../shared/live-events.js";

// Khung chat bám con trỏ như Figma: bấm "/" mở một ô nhỏ cạnh con trỏ, gõ chữ,
// người khác trong board thấy chữ chạy ngay cạnh con trỏ của mình (PeerLayer).
//   Shift+Enter — xuống dòng.
//   Enter / Esc / bấm ra ngoài — tắt ngay.
//   Ngừng gõ 3 giây — mờ dần 3 giây rồi tự tắt (animation CSS, khớp với bên xem).
// Là presence thuần (không ghi vào board), nên người chỉ xem cũng nhắn được.
const OFFSET = 14;

export default function CursorChat({ user, sendChat }) {
  const { t } = useLingui();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  // Đổi chẵn/lẻ mỗi lần gõ để animation mờ dần chạy lại từ đầu (xem peers.css).
  const [tick, setTick] = useState(0);
  const pointerRef = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const boxRef = useRef(null);
  const inputRef = useRef(null);
  const timerRef = useRef(0);

  // Vị trí viết thẳng vào style, không qua state: con trỏ bắn mỗi nhịp chuột, mà
  // bong bóng chỉ cần bám theo chứ không cần React render lại.
  const place = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    const { x, y } = pointerRef.current;
    const left = Math.min(x + OFFSET, window.innerWidth - box.offsetWidth - 8);
    const top = Math.min(y + OFFSET, window.innerHeight - box.offsetHeight - 8);
    box.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
  }, []);

  const close = useCallback(() => {
    clearTimeout(timerRef.current);
    setOpen(false);
    setText("");
    sendChat(null, true);
  }, [sendChat]);

  // Hẹn giờ tắt sau lần gõ cuối: chờ hết phần đứng yên + phần mờ dần.
  const arm = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(close, CURSOR_CHAT_IDLE_MS + CURSOR_CHAT_FADE_MS);
  }, [close]);

  useEffect(() => {
    const onMove = (e) => {
      pointerRef.current = { x: e.clientX, y: e.clientY };
      place();
    };
    const onKey = (e) => {
      if (e.key !== "/" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      setText("");
      setOpen(true);
      arm();
      sendChat(null, true);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", onKey);
      clearTimeout(timerRef.current);
    };
  }, [place, sendChat, arm]);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  // Nội dung đổi làm bong bóng rộng/cao ra: đặt lại để không tràn mép màn hình.
  useEffect(() => { place(); }, [open, text, place]);

  if (!open) return null;

  function onChange(e) {
    const next = e.target.value.slice(0, CURSOR_CHAT_MAX);
    if (next.split("\n").length > CURSOR_CHAT_LINES) return;
    setText(next);
    setTick((n) => n + 1);
    sendChat(next);
    arm();
  }

  function onKeyDown(e) {
    // Không để phím tắt của bảng (V, N, Delete…) nhìn thấy chữ đang gõ.
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    // Shift+Enter để mặc cho textarea xuống dòng; Enter trơn là xong, tắt luôn.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); close(); }
  }

  return createPortal(
    <div ref={boxRef} className="cursor-chat" style={{ "--chat-color": cursorColor(user?.email) }}>
      <div className={"chat-bubble" + (tick % 2 ? " b" : "")}>
        <div className="chat-grow" data-value={text + " "}>
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            maxLength={CURSOR_CHAT_MAX}
            placeholder={t`Nhắn gì đó…`}
            aria-label={t`Chat theo con trỏ`}
            onChange={onChange}
            onKeyDown={onKeyDown}
            onBlur={close}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
