import { describe, expect, it } from "vitest";
import { currentMonth, isValidMonth, joinMonth, monthLabel, yearOptions } from "./months";

describe("currentMonth", () => {
  it("uses the Pacific month", () => {
    // 05:00 UTC on Jan 1 is still Dec 31 in Seattle
    expect(currentMonth(new Date("2027-01-01T05:00:00Z"))).toBe("2026-12");
  });
});

describe("isValidMonth", () => {
  it("accepts well-formed months", () => {
    for (const value of ["2026-11", "2024-01", "2099-12"]) {
      expect(isValidMonth(value)).toBe(true);
    }
  });

  it("rejects everything else", () => {
    for (const value of [null, "", "2026-13", "2026-00", "2026-1", "1999-05", "abc", "2026-11-01"]) {
      expect(isValidMonth(value)).toBe(false);
    }
  });
});

describe("monthLabel", () => {
  it("spells the month out", () => {
    expect(monthLabel("2026-11")).toBe("November 2026");
    expect(monthLabel("2027-01")).toBe("January 2027");
  });
});

describe("joinMonth", () => {
  it("pads single-digit months", () => {
    expect(joinMonth(2026, 3)).toBe("2026-03");
    expect(joinMonth(2026, 12)).toBe("2026-12");
  });
});

describe("yearOptions", () => {
  it("runs from the first year to the current year", () => {
    expect(yearOptions(new Date("2026-12-15T12:00:00Z"))).toEqual([2024, 2025, 2026]);
  });
});