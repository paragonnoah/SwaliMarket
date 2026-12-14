import { describe, expect, it } from "vitest";
import { validateAndDecodeUpload } from "./_core/uploadValidation";

describe("verification upload validation", () => {
  it("uses a server-controlled extension for a valid image", () => {
    const data = `data:image/png;base64,${Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1]).toString("base64")}`;
    expect(validateAndDecodeUpload(data, "image/png").extension).toBe(".png");
  });

  it("rejects HTML disguised as an image", () => {
    const payload = Buffer.from("<script>location='/admin'</script>").toString("base64");
    expect(() => validateAndDecodeUpload(payload, "image/png")).toThrow("does not match");
  });

  it("rejects a data URL whose declared type differs from the submitted type", () => {
    const data = `data:text/html;base64,${Buffer.from("<h1>unsafe</h1>").toString("base64")}`;
    expect(() => validateAndDecodeUpload(data, "image/jpeg")).toThrow("Invalid file data");
  });
});
