import { describe, expect, it } from "vitest";
import { caregiversQueryString } from "./caregivers";

describe("caregiversQueryString", () => {
  it("omits empty filters", () => {
    expect(caregiversQueryString({ q: "", credential: "", status: "" }, 0)).toBe(
      "limit=25&offset=0",
    );
  });

  it("includes filters and the offset", () => {
    const params = new URLSearchParams(
      caregiversQueryString({ q: "mary", credential: "CNA", status: "active" }, 50),
    );
    expect(params.get("q")).toBe("mary");
    expect(params.get("credential")).toBe("CNA");
    expect(params.get("status")).toBe("active");
    expect(params.get("offset")).toBe("50");
  });

  it("encodes special characters safely", () => {
    const query = caregiversQueryString({ q: "o'brien & sons", credential: "", status: "" }, 0);
    expect(query).not.toContain(" ");
    expect(query).not.toContain("&sons");
    expect(new URLSearchParams(query).get("q")).toBe("o'brien & sons");
  });
});