import { describe, expect, it } from "vitest";
import { formatBytes } from "./files";

describe("formatBytes", () => {
  it("shows small sizes in bytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(500)).toBe("500 B");
  });

  it("shows kilobytes", () => {
    expect(formatBytes(2048)).toBe("2 KB");
  });

  it("shows megabytes with one decimal", () => {
    expect(formatBytes(1572864)).toBe("1.5 MB");
  });
});