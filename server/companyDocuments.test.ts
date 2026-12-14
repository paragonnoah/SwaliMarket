import { describe, expect, it } from "vitest";
import {
  hashCompanyDocumentShareToken,
  isCompanyDocumentShareActive,
  parseCompanyDocumentUploadBody,
  publicCompanyDocumentShare,
  resolveCompanyDocumentsDir,
  validateCompanyDocumentUpload,
} from "./companyDocuments";

const dataUrl = (mime: string, bytes: number[]) =>
  `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;

describe("company document security", () => {
  it("accepts a PDF only when its declared type, extension, and signature agree", () => {
    const result = validateCompanyDocumentUpload(
      dataUrl("application/pdf", [...Buffer.from("%PDF-1.7\n%%EOF")]),
      "policy.pdf",
      "application/pdf",
    );
    expect(result.extension).toBe(".pdf");
    expect(result.buffer.subarray(0, 4).toString()).toBe("%PDF");
  });

  it("rejects a generic ZIP renamed as DOCX", () => {
    expect(() => validateCompanyDocumentUpload(
      dataUrl("application/vnd.openxmlformats-officedocument.wordprocessingml.document", [0x50, 0x4b, 0x03, 0x04, 1, 2, 3]),
      "archive.docx",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )).toThrow(/contents do not match/i);
  });

  it("rejects extension spoofing", () => {
    expect(() => validateCompanyDocumentUpload(
      dataUrl("image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      "malware.pdf",
      "image/png",
    )).toThrow(/type and extension/i);
  });

  it("rejects unsupported and oversized files", () => {
    expect(() => validateCompanyDocumentUpload(
      dataUrl("text/html", [0x3c, 0x68, 0x74, 0x6d, 0x6c]),
      "page.html",
      "text/html",
    )).toThrow(/supported/i);

    const oversized = `data:application/pdf;base64,${Buffer.alloc(10 * 1024 * 1024 + 1, 1).toString("base64")}`;
    expect(() => validateCompanyDocumentUpload(oversized, "large.pdf", "application/pdf"))
      .toThrow(/10 MB/i);
  });

  it("stores only a deterministic hash of a public share token", () => {
    const token = "a".repeat(64);
    const hash = hashCompanyDocumentShareToken(token);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain(token);
  });

  it("treats revoked and expired shares as inactive", () => {
    const now = new Date("2026-10-18T10:00:00Z");
    expect(isCompanyDocumentShareActive({ expiresAt: new Date("2026-10-18T11:00:00Z"), revokedAt: null }, now)).toBe(true);
    expect(isCompanyDocumentShareActive({ expiresAt: new Date("2026-10-18T09:00:00Z"), revokedAt: null }, now)).toBe(false);
    expect(isCompanyDocumentShareActive({ expiresAt: new Date("2026-10-18T11:00:00Z"), revokedAt: now }, now)).toBe(false);
  });

  it("requires an absolute configured storage directory and fails closed in production", () => {
    expect(resolveCompanyDocumentsDir({ COMPANY_DOCUMENTS_DIR: "/srv/private/company-docs" }, "production", "/app"))
      .toBe("/srv/private/company-docs");
    expect(() => resolveCompanyDocumentsDir({ COMPANY_DOCUMENTS_DIR: "relative/docs" }, "production", "/app"))
      .toThrow(/absolute/i);
    expect(() => resolveCompanyDocumentsDir({}, "production", "/app")).toThrow(/persistent/i);
    expect(resolveCompanyDocumentsDir({ HOME: "/home/service" }, "production", "/app"))
      .toBe("/home/service/uploads/company-documents");
  });

  it("validates all REST upload body fields as strings", () => {
    expect(parseCompanyDocumentUploadBody({ title: "Policy", filename: "p.pdf", mimeType: "application/pdf", data: "data:application/pdf;base64,JVBERg==" }).title).toBe("Policy");
    expect(() => parseCompanyDocumentUploadBody({ title: ["Policy"], filename: "p.pdf", mimeType: "application/pdf", data: "x" }))
      .toThrow(/invalid upload request/i);
  });

  it("never serializes a stored share-token hash to the client", () => {
    const result = publicCompanyDocumentShare({ id: 3, tokenHash: "secret-hash", expiresAt: new Date(), createdAt: new Date(), revokedAt: null });
    expect(result).not.toHaveProperty("tokenHash");
    expect(result.id).toBe(3);
  });
});
