import { pipeline } from "node:stream";

// Khối try/catch mà mọi route board đều lặp lại, gom về một chỗ.
//
// CastError là khi `:id` không phải ObjectId hợp lệ — với người gọi thì đó
// chính là "không có board này", nên trả 404 not_found như khi không tìm thấy,
// không phải 500. Lỗi khác thì 500 kèm đúng câu lỗi riêng của từng route.
//
// `onError` chạy TRƯỚC khi trả lỗi, cho route nào cần dọn dẹp (ví dụ upload xoá
// file tạm Multer vừa ghi) — không để lớp gói này nuốt mất bước dọn đó.
export function asyncRoute(handler, fallbackMessage, { onError } = {}) {
  return async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (e) {
      if (onError) onError(req, e);
      // Đã trả lời rồi mới ném: không ghi response lần hai (sẽ ném tiếp thành
      // unhandled rejection), để Express xử lý.
      if (res.headersSent) return next(e);
      if (e?.name === "CastError") return res.status(404).json({ error: "not_found" });
      // Chi tiết lỗi chỉ ghi log phía server, response chỉ mang câu chung.
      console.error(`[route] ${req.method || ""} ${req.originalUrl || ""}: ${fallbackMessage}`, e);
      res.status(500).json({ error: fallbackMessage });
    }
  };
}

// Chốt cuối chuỗi middleware (CQ-31): lỗi lọt tới đây — body-parser từ chối
// thân request (JSON hỏng, quá 20mb), hoặc route gọi next(e) — trước đây ra
// trang HTML mặc định của Express, trong khi client chỉ đọc JSON. Lỗi 4xx của
// body-parser giữ đúng mã; còn lại là 500 và được log ở server.
export function jsonErrorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error(`[http] ${req.method || ""} ${req.originalUrl || ""}:`, err);
  const error = err?.type === "entity.too.large" ? "payload_too_large"
    : err?.type === "entity.parse.failed" ? "invalid_json"
    : status >= 500 ? "server_error" : "bad_request";
  res.status(status).json({ error });
}

// Stream file (R2) lỗi giữa chừng thì phát 'error'; không có listener thì Node
// ném ra và sập cả tiến trình. `pipeline` cắt response khi lỗi. Header đã gửi
// nên không còn trả mã lỗi được. Client tự đóng kết nối thì không cần log.
export function pipeToResponse(body, res) {
  pipeline(body, res, (err) => {
    if (err && err.code !== "ERR_STREAM_PREMATURE_CLOSE") console.warn(`[file] stream lỗi giữa chừng: ${err.message}`);
  });
}
