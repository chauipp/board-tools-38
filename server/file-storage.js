// routes/board-files.js được import trước thân index.js trong ESM, nên nạp .env (qua
// config.js) ngay tại đây để local R2 nhận được cấu hình; trên Render các biến
// đã có sẵn sớm hơn.
import "./config.js";
import fs from "node:fs";
import path from "node:path";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command
} from "@aws-sdk/client-s3";
import { FILE_EXT_MIME, PDF_MIME } from "../shared/board-files.js";
import { pipeToResponse } from "./http.js";

const localDir = path.join(process.cwd(), "uploads", "pdf");
const r2Vars = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"];
const present = r2Vars.filter((name) => Boolean(process.env[name]));

if (present.length && present.length !== r2Vars.length) {
  throw new Error(`Thiếu cấu hình R2: ${r2Vars.filter((name) => !process.env[name]).join(", ")}`);
}

const r2 = present.length === r2Vars.length
  ? new S3Client({
      region: "auto",
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
      }
    })
  : null;

export const isR2Enabled = Boolean(r2);
export const FILE_DIR = localDir;

// Ảnh thẻ dùng chung kho này với PDF (cùng prefix `pdf/`, cùng thư mục local,
// cùng sổ BoardFile) để hạn mức, dọn rác và script đối chiếu không phải nhân đôi.
// Tên prefix giữ nguyên vì đổi là phải chuyển mọi key đang có trên R2.
function keyFor(fileId) {
  return `pdf/${fileId}`;
}

export function contentTypeFor(fileId) {
  const ext = String(fileId).split(".").pop().toLowerCase();
  return FILE_EXT_MIME[ext] || PDF_MIME;
}

export async function storeFile(fileId, temporaryPath) {
  if (!r2) return;
  const body = await fs.promises.readFile(temporaryPath);
  await r2.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: keyFor(fileId),
    Body: body,
    ContentType: contentTypeFor(fileId),
    ContentDisposition: "inline"
  }));
}

// Ghi bytes đang có trong bộ nhớ (ảnh base64 cũ được tách khỏi board). Ghi lại
// cùng fileId là ghi đè đúng các bytes đó, nên gọi lặp lại không sao.
export async function storeBuffer(fileId, buffer) {
  if (!r2) {
    await fs.promises.mkdir(localDir, { recursive: true });
    await fs.promises.writeFile(path.join(localDir, fileId), buffer);
    return;
  }
  await r2.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: keyFor(fileId),
    Body: buffer,
    ContentType: contentTypeFor(fileId),
    ContentDisposition: "inline"
  }));
}

// Xoá bytes đi hẳn. Không tìm thấy file cũng coi là thành công: nơi gọi là bộ
// dọn rác, và "đã không còn" đúng là kết quả nó muốn.
export async function deleteStoredFile(fileId) {
  if (!r2) {
    await fs.promises.unlink(path.join(localDir, fileId)).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
    return;
  }
  await r2.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET, Key: keyFor(fileId) }));
}

// Đọc thẳng từ kho: file nào đang thật sự chiếm dung lượng, mỗi file bao nhiêu
// bytes. Dùng để đối chiếu với sổ sách trong Mongo — sổ có thể lệch nếu một cú
// upload chết giữa đường, và con số Cloudflare tính tiền là con số ở đây.
export async function listStoredFiles() {
  if (!r2) {
    const names = await fs.promises.readdir(localDir).catch(() => []);
    const out = [];
    for (const name of names) {
      const stat = await fs.promises.stat(path.join(localDir, name)).catch(() => null);
      if (stat?.isFile()) out.push({ fileId: name, size: stat.size, lastModified: stat.mtime });
    }
    return out;
  }
  const out = [];
  let token;
  // Mỗi trang là một lần gọi Class A, nên lấy trần 1000 key/trang để cron ít gọi
  // nhất có thể.
  do {
    const page = await r2.send(new ListObjectsV2Command({
      Bucket: process.env.R2_BUCKET,
      Prefix: "pdf/",
      MaxKeys: 1000,
      ContinuationToken: token
    }));
    for (const obj of page.Contents || []) {
      out.push({
        fileId: obj.Key.slice("pdf/".length),
        size: obj.Size ?? 0,
        lastModified: obj.LastModified ?? null
      });
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return out;
}

// Ảnh SVG mở thẳng bằng URL là một trang cùng origin chạy được script; khoá nó
// lại bằng CSP sandbox. Chỉ đặt cho ảnh: trình xem PDF của trình duyệt không chạy
// trong khung sandbox.
function setFileHeaders(fileId, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (contentTypeFor(fileId) !== PDF_MIME) {
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    // fileId không bao giờ được ghi lại bằng bytes khác, nên trình duyệt giữ
    // được lâu; "private" vì file chỉ đọc được sau khi qua quyền board.
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
  }
}

export async function sendStoredFile(fileId, res) {
  if (!r2) {
    const file = path.join(localDir, fileId);
    if (!fs.existsSync(file)) return false;
    setFileHeaders(fileId, res);
    res.type(contentTypeFor(fileId));
    res.sendFile(file);
    return true;
  }
  try {
    const object = await r2.send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: keyFor(fileId) }));
    setFileHeaders(fileId, res);
    res.type(contentTypeFor(fileId));
    if (object.ContentLength != null) res.setHeader("Content-Length", String(object.ContentLength));
    pipeToResponse(object.Body, res);
    return true;
  } catch (e) {
    if (e.name === "NoSuchKey" || e.$metadata?.httpStatusCode === 404) return false;
    throw e;
  }
}
