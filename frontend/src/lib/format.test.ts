import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatPhone, plural } from "./format";

describe("formatPhone", () => {
  it("formats ten digits", () => {
    expect(formatPhone("4255550123")).toBe("(425) 555-0123");
  });

  it("leaves anything else untouched", () => {
    expect(formatPhone("12345")).toBe("12345");
  });
});

describe("formatDate", () => {
  it("formats a calendar date without shifting it", () => {
    expect(formatDate("2026-12-15")).toBe("Dec 15, 2026");
    expect(formatDate("2027-01-01")).toBe("Jan 1, 2027");
  });

  it("shows a dash when there is no date", () => {
    expect(formatDate(null)).toBe("—");
  });
});

describe("formatDateTime", () => {
  it("shows timestamps in Pacific time", () => {
    // 02:30 UTC on Dec 15 is 6:30 PM on Dec 14 in Seattle (UTC-8)
    const text = formatDateTime("2026-12-15T02:30:00Z");
    expect(text).toContain("Dec 14, 2026");
    expect(text).toContain("6:30");
    expect(text).toContain("PM");
  });
});

describe("plural", () => {
  it("handles one and many", () => {
    expect(plural(1, "caregiver")).toBe("1 caregiver");
    expect(plural(3, "caregiver")).toBe("3 caregivers");
  });
});