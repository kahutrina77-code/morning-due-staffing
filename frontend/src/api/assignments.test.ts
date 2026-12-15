import { describe, expect, it } from "vitest";
import { assignmentsQueryString } from "./assignments";

describe("assignmentsQueryString", () => {
  it("omits empty filters", () => {
    expect(
      assignmentsQueryString({ q: "", status: "", postingId: "", caregiverId: "", facilityId: "" }, 0),
    ).toBe("limit=25&offset=0");
  });

  it("maps filters to the API's parameter names", () => {
    const params = new URLSearchParams(
      assignmentsQueryString(
        { q: "mary", status: "active", postingId: "p1", caregiverId: "c1", facilityId: "f1" },
        25,
      ),
    );
    expect(params.get("q")).toBe("mary");
    expect(params.get("status")).toBe("active");
    expect(params.get("posting_id")).toBe("p1");
    expect(params.get("caregiver_id")).toBe("c1");
    expect(params.get("facility_id")).toBe("f1");
    expect(params.get("offset")).toBe("25");
  });
});