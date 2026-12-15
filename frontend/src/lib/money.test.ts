import { describe, expect, it } from "vitest";
import { checkAmount, checkPayRate, formatMoney, formatPayRate, toCents } from "./money";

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

describe("checkAmount", () => {
  it("accepts normal amounts", () => {
    for (const amount of ["1500", "1500.00", "0.01", "999999.99", " 250.5 "]) {
      expect(checkAmount(amount)).toBeNull();
    }
  });

  it("rejects bad formats", () => {
    for (const amount of ["", "abc", "10.999", "1000000", "-5", "1,500"]) {
      expect(checkAmount(amount)).toBe("Enter the amount in dollars, like 1500.00.");
    }
  });

  it("rejects zero", () => {
    expect(checkAmount("0")).toBe("The amount must be more than zero.");
    expect(checkAmount("0.00")).toBe("The amount must be more than zero.");
  });

  it("names what is being entered", () => {
    expect(checkAmount("", "payment")).toContain("payment");
    expect(checkAmount("0", "fee")).toContain("fee");
  });
});

describe("toCents", () => {
  it("converts exactly, without floating point drift", () => {
    expect(toCents("19.99")).toBe(1999);
    expect(toCents("1000.10")).toBe(100010);
    expect(toCents(0.07)).toBe(7);
  });

  it("makes amounts comparable", () => {
    expect(toCents("500.00") > toCents("499.99")).toBe(true);
    expect(toCents("500") === toCents(500.0)).toBe(true);
  });
});