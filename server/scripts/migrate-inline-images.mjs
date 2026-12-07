// Tách ảnh base64 cũ (node.image = "data:image/...") ra khỏi document board,
// đưa vào kho file chung với PDF (R2, hoặc server/uploads/pdf khi chạy local);
// node chỉ còn node.imageFile = { fileId, name, size }.
//
//   npm run migrate:images            # xem sẽ đổi những gì, không ghi
//   npm run migrate:images -- --go    # đổi thật
//
// Chạy được nhiều lần: board đã sạch thì bỏ qua, fileId tất định nên lần chạy
// lại sau một lần dở dang chỉ trỏ về đúng các file đã ghi. Mỗi board ghi có
// điều kiện theo `updatedAt` như PUT, nên chạy khi mọi người đang sửa cũng không
// đè mất thay đổi nào (xem migrateBoardInlineImages trong inline-images.js).
//
// Không đụng tới snapshot: snapshot nằm ở collection riêng, và ảnh base64 trong
// đó được đổi ra file lúc khôi phục.
import "../config.js";
import mongoose from "mongoose";
import { Board } from "../models.js";
import { migrateBoardInlineImages } from "../inline-images.js";
import { formatBytes } from "../pdf-quota.js";
import { isR2Enabled } from "../file-storage.js";

const go = process.argv.includes("--go");

if (!process.env.MONGODB_URI) {
  console.error("Thiếu MONGODB_URI trong server/.env");
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);

let exitCode = 0;
try {
  const ids = (await Board.find({ "nodes.image": { $regex: /^data:/i } }, { _id: 1 }).lean()).map((b) => b._id);
  console.log(`${ids.length} board còn ảnh base64. Kho: ${isR2Enabled ? "r2" : "local"}.${go ? "" : " (chạy thử, không ghi)"}`);
  const total = { converted: 0, skipped: 0, bytes: 0, busy: 0, failed: 0 };
  for (const id of ids) {
    try {
      const r = await migrateBoardInlineImages(id, { dryRun: !go });
      total.converted += r.converted;
      total.skipped += r.skipped;
      total.bytes += r.bytes || 0;
      if (r.status === "busy") total.busy += 1;
      const note = r.skipped ? `, ${r.skipped} ảnh không đổi được (định dạng lạ/hỏng) — giữ nguyên` : "";
      console.log(`  ${id}  ${r.status}  ${r.converted} ảnh  ${formatBytes(r.bytes || 0)}${note}`);
    } catch (e) {
      total.failed += 1;
      console.error(`  ${id}  lỗi: ${e.code || e.message}`);
      // Kho chung đầy thì board sau cũng hỏng y vậy; dừng để người chạy xử lý.
      if (e.code === "storage_full") break;
    }
  }
  console.log(`\n${go ? "Đã đổi" : "Sẽ đổi"} ${total.converted} ảnh (${formatBytes(total.bytes)} base64).`);
  if (total.skipped) console.log(`${total.skipped} ảnh không đổi được, vẫn nằm trong board.`);
  if (total.busy) console.log(`${total.busy} board đang được sửa liên tục, chưa ghi được — chạy lại.`);
  if (total.failed) console.log(`${total.failed} board lỗi — xem dòng lỗi phía trên rồi chạy lại.`);
  if (!go && total.converted) console.log("\nChạy lại với --go để đổi thật.");
  if (total.busy || total.failed) exitCode = 1;
} finally {
  await mongoose.disconnect();
}
process.exit(exitCode);
