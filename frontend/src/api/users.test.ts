import { describe, expect, it } from "vitest";
import { usersQueryString } from "./users";

describe("usersQueryString", () => {
  it("omits empty filters", () => {
    expect(usersQueryString({ q: "", role: "", isActive: "" }, 0)).toBe("limit=25&offset=0");
  });

  it("maps filters to the API's parameter names", () => {
    const params = new URLSearchParams(
      usersQueryString({ q: "alice", role: "staff", isActive: "false" }, 25),
    );
    expect(params.get("q")).toBe("alice");
    expect(params.get("role")).toBe("staff");
    expect(params.get("is_active")).toBe("false");
    expect(params.get("offset")).toBe("25");
  });
});