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

// Stream file (R2) lỗi giữa chừng thì phát 'error'; không có listener thì Node
// ném ra và sập cả tiến trình. `pipeline` cắt response khi lỗi. Header đã gửi
// nên không còn trả mã lỗi được. Client tự đóng kết nối thì không cần log.
export function pipeToResponse(body, res) {
  pipeline(body, res, (err) => {
    if (err && err.code !== "ERR_STREAM_PREMATURE_CLOSE") console.warn(`[file] stream lỗi giữa chừng: ${err.message}`);
  });
}
