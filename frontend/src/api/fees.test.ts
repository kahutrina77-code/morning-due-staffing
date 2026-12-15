import { describe, expect, it } from "vitest";
import { feesQueryString } from "./fees";

const empty = { q: "", status: "", overdue: false, followupDueBy: "", postingId: "" };

describe("feesQueryString", () => {
  it("omits empty filters", () => {
    expect(feesQueryString(empty, 0)).toBe("limit=25&offset=0");
  });

  it("maps filters to the API's parameter names", () => {
    const params = new URLSearchParams(
      feesQueryString(
        {
          q: "mary",
          status: "invoiced",
          overdue: true,
          followupDueBy: "2026-12-15",
          postingId: "p1",
        },
        25,
      ),
    );
    expect(params.get("q")).toBe("mary");
    expect(params.get("status")).toBe("invoiced");
    expect(params.get("overdue")).toBe("true");
    expect(params.get("followup_due_by")).toBe("2026-12-15");
    expect(params.get("posting_id")).toBe("p1");
    expect(params.get("offset")).toBe("25");
  });

  it("only sends overdue when it is switched on", () => {
    const params = new URLSearchParams(feesQueryString({ ...empty, overdue: false }, 0));
    expect(params.has("overdue")).toBe(false);
  });
});