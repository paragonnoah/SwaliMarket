import { createHash, randomBytes } from "crypto";
import { extname, isAbsolute, join, resolve } from "path";

export const COMPANY_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

const ALLOWED = {
  ".pdf": { mime: "application/pdf", signature: (b: Buffer) => b.subarray(0, 5).toString() === "%PDF-" && b.subarray(Math.max(0, b.length - 4096)).includes(Buffer.from("%%EOF")) },
  ".png": { mime: "image/png", signature: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  ".jpg": { mime: "image/jpeg", signature: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  ".jpeg": { mime: "image/jpeg", signature: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  ".webp": { mime: "image/webp", signature: (b: Buffer) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
  ".doc": { mime: "application/msword", signature: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) },
  ".docx": { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", signature: (b: Buffer) => b[0] === 0x50 && b[1] === 0x4b && [0x03, 0x05, 0x07].includes(b[2]) && b.includes(Buffer.from("[Content_Types].xml")) && b.includes(Buffer.from("word/")) },
} as const;

export function validateCompanyDocumentUpload(data: string, filename: string, declaredMime: string) {
  const extension = extname(filename).toLowerCase() as keyof typeof ALLOWED;
  const rule = ALLOWED[extension];
  if (!rule) throw new Error("Supported files are PDF, DOC, DOCX, JPEG, PNG, and WebP");
  if (rule.mime !== declaredMime.toLowerCase()) throw new Error("File type and extension do not match");
  const match = data.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match || match[1].toLowerCase() !== rule.mime) throw new Error("File type and extension do not match");
  if (match[2].length > Math.ceil(COMPANY_DOCUMENT_MAX_BYTES / 3) * 4 + 4) throw new Error("File too large (max 10 MB)");
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > COMPANY_DOCUMENT_MAX_BYTES) throw new Error("File too large (max 10 MB)");
  if (!rule.signature(buffer)) throw new Error("File contents do not match the selected type");
  return { buffer, extension, mimeType: rule.mime };
}

export function hashCompanyDocumentShareToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createCompanyDocumentShareToken() {
  return randomBytes(32).toString("hex");
}

export function isCompanyDocumentShareActive(
  share: { expiresAt: Date | string; revokedAt: Date | string | null },
  now = new Date(),
) {
  return !share.revokedAt && new Date(share.expiresAt).getTime() > now.getTime();
}

export function safeCompanyDocumentName(filename: string) {
  return filename.replace(/[\r\n"\\/]/g, "_").replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 180) || "document";
}

export function isInlineCompanyDocumentMime(mimeType: string) {
  return mimeType === "application/pdf" || mimeType.startsWith("image/");
}

export function resolveCompanyDocumentsDir(
  env: { COMPANY_DOCUMENTS_DIR?: string; HOME?: string },
  nodeEnv: string | undefined,
  cwd: string,
) {
  if (env.COMPANY_DOCUMENTS_DIR) {
    if (!isAbsolute(env.COMPANY_DOCUMENTS_DIR)) throw new Error("COMPANY_DOCUMENTS_DIR must be an absolute path");
    return resolve(env.COMPANY_DOCUMENTS_DIR);
  }
  if (env.HOME) {
    if (!isAbsolute(env.HOME)) throw new Error("HOME must be an absolute path");
    return join(env.HOME, "uploads", "company-documents");
  }
  if (nodeEnv === "production") throw new Error("A persistent company-document storage path is required in production");
  return resolve(cwd, ".private", "company-documents");
}

export function parseCompanyDocumentUploadBody(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid upload request");
  const value = body as Record<string, unknown>;
  if (typeof value.title !== "string" || typeof value.filename !== "string" || typeof value.mimeType !== "string" || typeof value.data !== "string") {
    throw new Error("Invalid upload request");
  }
  const title = value.title.trim();
  if (!title || title.length > 180 || !value.filename.trim() || value.filename.length > 255 || !value.mimeType.trim() || value.mimeType.length > 120) {
    throw new Error("Invalid upload request");
  }
  return { title, filename: value.filename, mimeType: value.mimeType, data: value.data };
}

export function publicCompanyDocumentShare<T extends { id: number; expiresAt: Date; createdAt: Date; revokedAt: Date | null; tokenHash?: string }>(share: T) {
  return { id: share.id, expiresAt: share.expiresAt, createdAt: share.createdAt, revokedAt: share.revokedAt };
}
