import { describe, expect, it } from "vitest";
import { facilitiesQueryString } from "./facilities";

describe("facilitiesQueryString", () => {
  it("omits empty filters", () => {
    expect(facilitiesQueryString({ q: "", facilityType: "", status: "" }, 0)).toBe(
      "limit=25&offset=0",
    );
  });

  it("maps filters to the API's parameter names", () => {
    const params = new URLSearchParams(
      facilitiesQueryString({ q: "everett", facilityType: "afh", status: "active" }, 25),
    );
    expect(params.get("q")).toBe("everett");
    expect(params.get("facility_type")).toBe("afh");
    expect(params.get("status")).toBe("active");
    expect(params.get("offset")).toBe("25");
  });
});