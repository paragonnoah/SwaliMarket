const FILE_TYPES: Record<string, { extension: string; matches: (buffer: Buffer) => boolean }> = {
  "image/jpeg": { extension: ".jpg", matches: buffer => startsWith(buffer, [0xff, 0xd8, 0xff]) },
  "image/png": { extension: ".png", matches: buffer => startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  "image/webp": { extension: ".webp", matches: buffer => buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP" },
  "image/gif": { extension: ".gif", matches: buffer => ["GIF87a", "GIF89a"].includes(buffer.subarray(0, 6).toString("ascii")) },
  "application/pdf": { extension: ".pdf", matches: buffer => buffer.subarray(0, 5).toString("ascii") === "%PDF-" },
  "application/msword": { extension: ".doc", matches: buffer => startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { extension: ".docx", matches: buffer => startsWith(buffer, [0x50, 0x4b, 0x03, 0x04]) },
};

function startsWith(buffer: Buffer, signature: number[]) {
  return buffer.length >= signature.length && signature.every((byte, index) => buffer[index] === byte);
}

export function validateAndDecodeUpload(data: string, mimeType: string) {
  const type = FILE_TYPES[mimeType];
  if (!type) throw new Error("File type not allowed");
  const prefix = `data:${mimeType};base64,`;
  const encoded = data.startsWith("data:") ? (data.startsWith(prefix) ? data.slice(prefix.length) : "") : data;
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded.replace(/\s/g, ""))) throw new Error("Invalid file data");
  const buffer = Buffer.from(encoded, "base64");
  if (!buffer.length || !type.matches(buffer)) throw new Error("File content does not match its type");
  return { buffer, extension: type.extension };
}
