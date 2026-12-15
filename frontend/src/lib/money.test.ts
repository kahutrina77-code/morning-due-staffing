import { describe, expect, it } from "vitest";
import { checkPayRate, formatMoney, formatPayRate } from "./money";

describe("formatMoney", () => {
  it("formats strings and numbers", () => {
    expect(formatMoney("22.5")).toBe("$22.50");
    expect(formatMoney(1234.5)).toBe("$1,234.50");
  });

  it("leaves invalid input alone", () => {
    expect(formatMoney("abc")).toBe("abc");
  });
});

describe("formatPayRate", () => {
  it("adds the hourly suffix", () => {
    expect(formatPayRate(24)).toBe("$24.00/hr");
  });
});

describe("checkPayRate", () => {
  it("accepts normal rates", () => {
    for (const rate of ["22", "22.5", "22.50", "500", "500.00", "0.50", " 22.50 "]) {
      expect(checkPayRate(rate)).toBeNull();
    }
  });

  it("rejects bad formats", () => {
    for (const rate of ["", "abc", "22.505", "1000", "-5"]) {
      expect(checkPayRate(rate)).toBe("Enter the hourly rate in dollars, like 22.50.");
    }
  });

  it("rejects zero", () => {
    expect(checkPayRate("0")).toContain("more than zero");
    expect(checkPayRate("0.00")).toContain("more than zero");
  });

  it("rejects rates above $500", () => {
    expect(checkPayRate("500.01")).toContain("too high");
    expect(checkPayRate("999")).toContain("too high");
  });
});