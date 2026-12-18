import { describe, expect, it } from "vitest";
import { fieldLabel, formatValue, shortId, tableLabel } from "./audit";

describe("fieldLabel", () => {
  it("turns column names into readable labels", () => {
    expect(fieldLabel("failed_login_count")).toBe("Failed login count");
    expect(fieldLabel("status")).toBe("Status");
  });
});

describe("tableLabel", () => {
  it("names known tables and passes unknown ones through", () => {
    expect(tableLabel("users")).toBe("Team accounts");
    expect(tableLabel("mystery")).toBe("mystery");
  });
});

describe("formatValue", () => {
  it("shows a dash for empty values", () => {
    expect(formatValue(null)).toBe("—");
    expect(formatValue(undefined)).toBe("—");
    expect(formatValue("")).toBe("—");
  });

  it("formats booleans and numbers, keeping zero", () => {
    expect(formatValue(true)).toBe("Yes");
    expect(formatValue(false)).toBe("No");
    expect(formatValue(0)).toBe("0");
    expect(formatValue(42)).toBe("42");
  });

  it("shortens long strings", () => {
    const long = "x".repeat(200);
    expect(formatValue(long)).toHaveLength(80);
    expect(formatValue(long).endsWith("...")).toBe(true);
  });

  it("writes objects as JSON", () => {
    expect(formatValue({ a: 1 })).toBe('{"a":1}');
  });
});

describe("shortId", () => {
  it("keeps the first eight characters", () => {
    expect(shortId("3f2a9c1d-1111-2222-3333-444444444444")).toBe("3f2a9c1d");
    expect(shortId("abc")).toBe("abc");
  });
});