// @ts-check
// Trần của các gói live (CQ-20), trước đây chép tay ở client và server.

// Gói live:ink "moving": số nét và tổng số toạ độ một gói được mang. Client tự
// kìm (useInkLive.js) để khỏi ngốn băng thông; server (live-text.js) chặn để
// một client đã bị sửa không bơm được. Hai chốt, cùng một con số.
export const LIVE_MOVE_LIMITS = Object.freeze({ items: 60, numbers: 4000 });

// Biên độ toạ độ của mọi gói live. `.canvas` là 4200×3200 nên 20000 (gần 5 lần
// cạnh dài) rộng hơn mọi thao tác thật; Number.isFinite một mình cho qua 1e9.
export const LIVE_COORD_MAX = 20000;
