import { describe, expect, it } from "vitest";
import { checkUpload, expiringQueryString, MAX_UPLOAD_BYTES } from "./documents";

describe("checkUpload", () => {
  it("accepts a normal PDF", () => {
    expect(checkUpload({ size: 2000, type: "application/pdf" })).toBeNull();
  });

  it("accepts a file when the browser doesn't report a type", () => {
    expect(checkUpload({ size: 2000, type: "" })).toBeNull();
  });

  it("rejects an empty file", () => {
    expect(checkUpload({ size: 0, type: "application/pdf" })).toBe("That file is empty.");
  });

  it("rejects a file over 10 MB", () => {
    expect(checkUpload({ size: MAX_UPLOAD_BYTES + 1, type: "application/pdf" })).toContain("10 MB");
  });

  it("explains HEIC photos", () => {
    expect(checkUpload({ size: 2000, type: "image/heic" })).toContain("HEIC");
  });

  it("rejects other file types", () => {
    expect(checkUpload({ size: 2000, type: "text/plain" })).toContain("PDF, JPEG and PNG");
  });
});

describe("expiringQueryString", () => {
  it("builds the default query", () => {
    expect(expiringQueryString(30, 0)).toBe("within_days=30&limit=25&offset=0");
  });

  it("accepts a custom limit and offset", () => {
    expect(expiringQueryString(90, 25, 1)).toBe("within_days=90&limit=1&offset=25");
  });
});