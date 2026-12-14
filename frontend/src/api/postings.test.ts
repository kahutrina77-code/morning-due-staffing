import { describe, expect, it } from "vitest";
import { postingsQueryString } from "./postings";

describe("postingsQueryString", () => {
  it("omits empty filters", () => {
    expect(
      postingsQueryString({ q: "", status: "", caregiverId: "", facilityId: "" }, 0),
    ).toBe("limit=25&offset=0");
  });

  it("maps filters to the API's parameter names", () => {
    const params = new URLSearchParams(
      postingsQueryString(
        { q: "mary", status: "pending", caregiverId: "c1", facilityId: "f1" },
        50,
      ),
    );
    expect(params.get("q")).toBe("mary");
    expect(params.get("status")).toBe("pending");
    expect(params.get("caregiver_id")).toBe("c1");
    expect(params.get("facility_id")).toBe("f1");
    expect(params.get("offset")).toBe("50");
  });
});