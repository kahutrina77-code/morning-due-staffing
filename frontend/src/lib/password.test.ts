import { describe, expect, it } from "vitest";
import { checkTempPassword, generateTempPassword, PASSWORD_ALPHABET } from "./password";

describe("generateTempPassword", () => {
  it("makes four groups of four easy-to-read characters", () => {
    const group = `[${PASSWORD_ALPHABET}]{4}`;
    expect(generateTempPassword()).toMatch(new RegExp(`^${group}(-${group}){3}$`));
  });

  it("is different every time", () => {
    const seen = new Set(Array.from({ length: 20 }, () => generateTempPassword()));
    expect(seen.size).toBe(20);
  });

  it("always satisfies the password rules", () => {
    for (let i = 0; i < 20; i += 1) {
      expect(checkTempPassword(generateTempPassword(), "someone@staffing-tests.com")).toBeNull();
    }
  });
});

describe("checkTempPassword", () => {
  it("accepts a good password", () => {
    expect(checkTempPassword("a-long-enough-password", "a@staffing-tests.com")).toBeNull();
  });

  it("rejects a short password", () => {
    expect(checkTempPassword("short", "a@staffing-tests.com")).toContain("at least 12");
  });

  it("rejects a very long password", () => {
    expect(checkTempPassword("x".repeat(129), "a@staffing-tests.com")).toContain("128");
  });

  it("rejects the email address", () => {
    const email = "someone@staffing-tests.com";
    expect(checkTempPassword(email.toUpperCase(), email)).toContain("email");
  });
});