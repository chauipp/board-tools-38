import { useEffect } from "react";

// Thanh nổi bám theo một thẻ trên bảng (thanh sửa nhanh, thanh vẽ của thẻ bản
// vẽ). Thanh nằm ở lớp nổi của trang (position: fixed), không nằm trong bảng:
// nằm trong bảng thì nó bị zoom theo, bị các đảo góc màn hình che và tràn ra
// ngoài khi thẻ ở sát mép.
//
// Mỗi khung hình đọc lại vị trí thẻ, nên lia, zoom, kéo thẻ đều theo kịp mà
// không phải nối vào từng nguồn thay đổi. Chỉ GHI khi vị trí thật sự đổi.
// Thanh đứng trên thẻ; trên đó hết chỗ (vướng thanh đảo trên cùng) thì xuống
// dưới, và luôn kẹp trong màn hình. data-above="1" khi đứng trên thẻ, để bảng
// chọn bật ra phía ngoài thẻ.
// `gap`: khe giữa thanh và thẻ. Thanh của thẻ đang chọn (CardSelectBar.jsx) cần
// khe rộng hơn mặc định, vì bốn dấu + nối thẻ nằm trong 20px sát viền thẻ.
const GAP = 12, EDGE = 8, TOP_RESERVED = 60;

export function useFollowCard(barRef, cardEl, gap = GAP) {
  useEffect(() => {
    if (!cardEl) return undefined;
    let frame, last = "";
    const place = () => {
      const bar = barRef.current;
      if (bar) {
        const c = cardEl.getBoundingClientRect(), w = bar.offsetWidth, h = bar.offsetHeight;
        // Kẹp phải trước rồi mới kẹp trái: thanh rộng hơn màn hình (CSS đã
        // cho nó xuống dòng, nhưng phòng khi vẫn rộng) thì giữ mép TRÁI trong
        // màn hình, không đẩy nó ra âm — đầu thanh là các nút hay dùng nhất.
        const left = Math.round(Math.max(EDGE, Math.min(c.left + c.width / 2 - w / 2, window.innerWidth - w - EDGE)));
        let top = c.top - h - gap, above = true;
        if (top < TOP_RESERVED) { top = Math.min(c.bottom + gap, window.innerHeight - h - EDGE); above = false; }
        const next = `${left},${Math.round(top)},${above}`;
        if (next !== last) {
          last = next;
          bar.style.transform = `translate(${left}px, ${Math.round(top)}px)`;
          bar.dataset.above = above ? "1" : "";
        }
      }
      frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [barRef, cardEl, gap]);
}
