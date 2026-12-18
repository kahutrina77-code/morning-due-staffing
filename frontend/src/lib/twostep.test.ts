import { describe, expect, it } from "vitest";
import { cleanCode, groupSecret } from "./twostep";

describe("groupSecret", () => {
  it("groups in fours", () => {
    expect(groupSecret("ABCDEFGHIJ")).toBe("ABCD EFGH IJ");
  });

  it("leaves short and exact-length secrets tidy", () => {
    expect(groupSecret("ABCD")).toBe("ABCD");
    expect(groupSecret("ABCDEFGH")).toBe("ABCD EFGH");
  });
});

describe("cleanCode", () => {
  it("removes spaces", () => {
    expect(cleanCode("123 456")).toBe("123456");
  });

  it("removes letters", () => {
    expect(cleanCode("12ab34")).toBe("1234");
  });

  it("stops at six digits", () => {
    expect(cleanCode("1234567")).toBe("123456");
  });
});