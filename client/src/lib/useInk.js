import { useCallback, useEffect, useRef, useState } from "react";
import { rafThrottle } from "./raf-throttle.js";
import { resetInk, startInkSession, toCanvas } from "./ink-session.js";

// Cử chỉ vẽ: bút, hình khối, cục gôm, và các cử chỉ giữ tay. Hook này giữ state
// hiển thị (nét nháp, vệt mờ, bản xem trước của cục tẩy, vòng giữ tay) và lo
// phần gắn/gỡ listener của một lượt vẽ; việc của từng tool nằm ở ink-session.js.
export function useInk({
  tool, penPrefs, boardRef, viewRef, viewportRef,
  onStrokeDone, onEraseDone, onPick, onSwapTool, live
}) {
  const [draft, setDraft] = useState(null);
  const [eraseIds, setEraseIds] = useState([]);
  // Bản xem trước của CỤC TẨY THEO ĐỘ RỘNG: { ids, parts }. `ids` là các nét
  // đang bị cắt dở — InkLayer GIẤU HẲN chúng (không phải làm mờ như eraseIds),
  // còn `parts` là những mảnh còn sống, vẽ đè vào đúng chỗ.
  //
  // Phải thay cả nét chứ không chỉ làm mờ, vì ở kiểu này thứ người dùng cần thấy
  // không phải "nét này sắp mất" mà là "rãnh vừa cắt tới đâu rồi" — nó là phản
  // hồi để nhắm tay, không phải một lời cảnh báo.
  const [cut, setCut] = useState(null);
  // Vòng báo "đang giữ tay": { x, y, kind, ms } — toạ độ MÀN HÌNH (position:
  // fixed), `kind` là "snap" (sắp bắt hình) hay "erase" (sắp tẩy nét dưới tay),
  // `ms` là thời gian còn lại để vòng chạy cho khớp. null khi không có gì đang
  // chờ. Là state vì nó phải hiện ra trên DOM, nhưng chỉ đổi giá trị đúng hai
  // lần cho mỗi lần tay đứng lại — xem hideHint() bên dưới về việc vì sao không
  // được gọi setState ở mọi nhịp chuột.
  const [snapHint, setSnapHint] = useState(null);

  // `live` qua ref: effect nghe `blur` chỉ cần gắn MỘT lần, không phải gỡ/gắn
  // lại mỗi khi object live được dựng lại.
  const liveRef = useRef(live);
  liveRef.current = live;

  // Điểm thô nằm trong ref, KHÔNG trong state: setState cho mỗi mousemove là
  // dựng lại cây React 100+ lần/giây rồi vứt đi phần lớn.
  const ptsRef = useRef([]);
  // Điểm chưa gửi lên kênh live — gói mang ĐIỂM MỚI THÊM, không phải cả nét.
  const unsentRef = useRef([]);
  const eraseSetRef = useRef(new Set());
  // Map<id, { d, parts }> của lượt tẩy-theo-độ-rộng đang chạy: `d` là nét GỐC
  // (giữ màu/độ dày/nét đứt để dựng lại mảnh), `parts` là các mảnh còn sống sau
  // mọi nhát đã quét. Chỉ nét bút mới có mặt ở đây — xem ghi chú đầu erase.js.
  const partsRef = useRef(null);
  // Hộp bao của từng nét, nhớ lại theo TỪNG BẢN board. Cục tẩy phải hỏi hộp bao
  // của mọi nét ở mỗi nhịp chuột để loại sớm, mà drawingBox() của một nét bút là
  // một lượt quét toàn bộ điểm — tính lại cả trăm lần mỗi giây thì chính cái
  // phép loại-cho-rẻ lại thành thứ đắt nhất. Khoá theo tham chiếu mảng drawings:
  // board là bất biến nên mảng đổi tham chiếu đúng lúc nội dung đổi.
  const boxCacheRef = useRef({ list: null, map: null });
  const activeRef = useRef(null);   // "pen" | "eraser" | "shape" | null
  const startRef = useRef(null);   // điểm bắt đầu của hình khối đang kéo
  // Hộp mới nhất phải nằm trong REF, không đọc lại từ state `draft`: pushDraft
  // là rafThrottle nên hộp cuối cùng có thể chưa kịp vào state lúc mouseup, và
  // finish() gắn listener vào window ngay từ mousedown nên closure của nó giữ
  // `draft` của lượt render tại thời điểm đó (luôn là null). Cùng lý do liveRef
  // bên dưới phải tồn tại.
  const boxRef = useRef(null);

  // Hàm dọn của lượt ĐANG chạy: gỡ hai listener window và xoá activeRef. Phải
  // nằm trong ref vì onMove/finish là closure dựng lại mỗi lần mousedown, còn
  // effect nghe `blur` gắn một lần với deps [] nên không có cách nào thấy được
  // closure đó. Nhờ ref này chỉ có MỘT đường dọn: cả `finish` (mouseup bình
  // thường) và `onBlur` (mất focus giữa nét) đều đi qua nó, không còn chuyện
  // blur xoá state mà để listener sống rồi lượt đã chết vẫn commit được.
  const cleanupRef = useRef(null);
  // Đường huỷ ngang của lượt đang chạy (bỏ nét, không lưu gì). Dùng chung cho
  // `blur` của cửa sổ và `pointercancel` của con trỏ — hai cách mà cú nhả tay
  // sẽ không bao giờ tới. Effect nghe `blur` bên dưới gán nó.
  const abortRef = useRef(null);

  // Nhận trọn MỘT object chứ không phải một dãy tham số: nét vẽ đã có tới sáu
  // thuộc tính (màu, độ dày, điểm, kind, tô, nét đứt) và không phải chỗ nào cũng
  // truyền đủ — nét bút không có kind cũng không có fill. Dãy tham số vị trí ở
  // cỡ đó là chỗ để lọt một `undefined` nằm sai ô mà không ai thấy.
  const pushDraft = useRef(null);
  if (!pushDraft.current) {
    pushDraft.current = rafThrottle((next) => setDraft(next));
  }
  const pushErase = useRef(null);
  if (!pushErase.current) {
    pushErase.current = rafThrottle((ids) => setEraseIds(ids));
  }
  const pushCut = useRef(null);
  if (!pushCut.current) {
    pushCut.current = rafThrottle((next) => setCut(next));
  }

  useEffect(() => () => {
    pushDraft.current?.cancel();
    pushErase.current?.cancel();
    pushCut.current?.cancel();
  }, []);

  // Kho dùng chung cho các session (ink-session.js): toàn thứ ổn định suốt đời
  // hook — ref, rafThrottle, setState — nên dựng một lần.
  const inkRef = useRef(null);
  if (!inkRef.current) {
    inkRef.current = {
      ptsRef, unsentRef, eraseSetRef, partsRef, boxCacheRef, activeRef, startRef, boxRef,
      pushDraft: pushDraft.current, pushErase: pushErase.current, pushCut: pushCut.current,
      setDraft, setEraseIds, setCut, setSnapHint
    };
  }

  const handleMouseDown = useCallback((e) => {
    const viewportEl = viewportRef.current;
    if (!viewportEl || !boardRef.current) return;

    // Tool text KHÔNG đi qua đây: nó không có lượt kéo nào để theo dõi, ô nhập
    // do IdeaMap dựng. Thiếu chốt này thì nhánh bút — nhánh mặc định của
    // startInkSession — nhận luôn cú bấm và vẽ ra một nét bút vô hình một điểm.
    if (tool === "text") return;

    const session = startInkSession(e, {
      ...inkRef.current,
      tool, penPrefs, boardRef, viewRef, viewportEl, live, onStrokeDone, onEraseDone, onPick, onSwapTool
    });

    function onMove(ev) {
      const b = boardRef.current;
      if (!b) return;
      session.move(ev, toCanvas(ev, viewportEl, viewRef.current), b);
    }

    function cleanup() {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      if (captured) {
        try { if (captured.hasPointerCapture?.(pointerId)) captured.releasePointerCapture(pointerId); } catch { /* đã nhả */ }
        captured = null;
      }
      if (session.onShiftKey) {
        window.removeEventListener("keydown", session.onShiftKey);
        window.removeEventListener("keyup", session.onShiftKey);
      }
      session.dispose();
      activeRef.current = null;
      cleanupRef.current = null;
    }

    function finish() {
      const was = activeRef.current;
      cleanup();
      // Không có lượt nào đang chạy thì không có gì để commit. Chốt phòng thủ
      // cho trường hợp `finish` vẫn bị gọi sau khi lượt đã bị huỷ bằng đường
      // khác (mouseup tới sau blur chẳng hạn): thiếu chốt này thì session vẫn
      // lưu ra một nét chưa từng được vẽ.
      if (!was) return;
      session.finish();
    }

    // Chỉ theo ĐÚNG con trỏ đã bấm: ngón tay thứ hai chạm xuống giữa nét không
    // bơm điểm vào nét, cũng không kết thúc nó. Sự kiện chuột không có
    // pointerId (lối cũ) thì không lọc. Bút/ngón tay được bắt con trỏ vào lớp
    // .ink-capture; chuột thì không cần — xem ghi chú đầu lib/drag-session.js.
    const pointerId = e.pointerId ?? null;
    const ours = (ev) => pointerId == null || ev.pointerId == null || ev.pointerId === pointerId;
    function onPointerMove(ev) { if (ours(ev)) onMove(ev); }
    function onPointerUp(ev) { if (ours(ev)) finish(); }
    // Hệ điều hành lấy mất con trỏ (cử chỉ hệ thống, bút rời vùng cảm ứng…):
    // giống hệt mất focus giữa nét — bỏ nét, không lưu nửa vời.
    function onPointerCancel(ev) {
      if (!ours(ev)) return;
      abortRef.current?.();
      // Lưới an toàn: abort chỉ dọn khi còn lượt đang chạy (activeRef).
      if (cleanupRef.current === cleanup) cleanup();
    }
    let captured = null;
    if (pointerId != null && e.pointerType && e.pointerType !== "mouse") {
      const el = e.currentTarget || e.target;
      try {
        if (el?.setPointerCapture) { el.setPointerCapture(pointerId); captured = el; }
      } catch { /* con trỏ đã nhả trước khi kịp bắt */ }
    }

    cleanupRef.current = cleanup;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    // Chỉ hình khối mới nghe Shift: bút và cục gôm không có ràng buộc nào để ép.
    if (session.onShiftKey) {
      window.addEventListener("keydown", session.onShiftKey);
      window.addEventListener("keyup", session.onShiftKey);
    }
  }, [tool, penPrefs, boardRef, viewRef, viewportRef, onStrokeDone, onEraseDone, onPick, onSwapTool, live]);

  // Cửa sổ mất focus giữa nét: mouseup sẽ không bao giờ tới, nên phải tự huỷ —
  // nếu không, nét treo lại trên màn hình mình và trên màn hình người khác.
  useEffect(() => {
    function onBlur() {
      if (!activeRef.current) return;
      // ghi chú: cũng là handler của `pointercancel` (qua abortRef).
      // Dọn qua ĐÚNG đường dọn của lượt hiện tại: xoá activeRef mà để listener
      // mousemove/mouseup sống là cái đã sinh ra nét rác — mousemove sau đó vẫn
      // bơm điểm và mouseup vẫn gọi `finish`.
      cleanupRef.current?.();
      activeRef.current = null;
      startRef.current = null;
      boxRef.current = null;
      resetInk(inkRef.current);
      // cleanupRef ở trên đã gọi clearHold() nên hai timer đã tắt; dòng này chỉ
      // để chắc chắn vòng chờ không treo lại trên màn hình khi lượt bị bỏ dở
      // bằng một đường khác (cleanupRef null vì lý do nào đó).
      setSnapHint(null);
      liveRef.current?.cancelStroke();
    }
    abortRef.current = onBlur;
    window.addEventListener("blur", onBlur);
    return () => { abortRef.current = null; window.removeEventListener("blur", onBlur); };
  }, []);

  return { draft, eraseIds, cut, snapHint, handleMouseDown };
}
