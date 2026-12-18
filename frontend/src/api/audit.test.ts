import { describe, expect, it } from "vitest";
import { auditQueryString } from "./audit";

describe("auditQueryString", () => {
  it("omits empty filters", () => {
    expect(auditQueryString({ tableName: "", action: "", rowId: "" }, 0)).toBe(
      "limit=25&offset=0",
    );
  });

  it("maps filters to the API's parameter names", () => {
    const params = new URLSearchParams(
      auditQueryString({ tableName: "fees", action: "UPDATE", rowId: "abc-123" }, 25),
    );
    expect(params.get("table_name")).toBe("fees");
    expect(params.get("action")).toBe("UPDATE");
    expect(params.get("row_id")).toBe("abc-123");
    expect(params.get("offset")).toBe("25");
  });
});