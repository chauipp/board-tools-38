// @ts-check
// Tên sự kiện Socket.IO giữa client và server (CQ-20). Trước đây là chuỗi viết
// tay ở cả hai phía: gõ sai một bên thì không ai nhận được gói, và cũng không
// có lỗi nào báo ra. Test shared-contract chặn chuỗi viết tay quay lại trong
// code nguồn (test và smoke vẫn viết chuỗi thật, để kiểm luôn giá trị ở đây).
export const SOCKET_EVENTS = Object.freeze({
  BOARD_UPDATE: "board:update",
  CURSOR_CHAT: "cursor:chat",
  CURSOR_MOVE: "cursor:move",
  EDGE_DRAFT_UPDATE: "edge-draft:update",
  FOLLOW_DENIED: "follow:denied",
  FOLLOW_UPDATE: "follow:update",
  FOLLOW_WATCHED: "follow:watched",
  LIVE_GEOM: "live:geom",
  LIVE_INK: "live:ink",
  LIVE_LASER: "live:laser",
  LIVE_TEXT: "live:text",
  PRESENCE_JOIN: "presence:join",
  PRESENCE_LEAVE: "presence:leave",
  PRESENCE_SYNC: "presence:sync",
  SELECTION_UPDATE: "selection:update",
  VIEW_UPDATE: "view:update"
});

// Số ký tự tối đa của một dòng chat con trỏ (phím /). Cả ô nhập lẫn server cùng
// cắt theo số này, nên người gõ thấy đúng thứ người khác nhận.
export const CURSOR_CHAT_MAX = 120;
export const CURSOR_CHAT_LINES = 4;
// Không gõ gì trong CURSOR_CHAT_IDLE_MS thì chữ mờ dần trong CURSOR_CHAT_FADE_MS rồi
// biến mất. Cả bên gõ lẫn bên xem dùng đúng hai số này cho animation.
export const CURSOR_CHAT_IDLE_MS = 3000;
export const CURSOR_CHAT_FADE_MS = 1500;
