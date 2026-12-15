import { describe, expect, it } from "vitest";
import { todayPacific } from "./time";

describe("todayPacific", () => {
  it("uses the Pacific date, not the UTC date", () => {
    // 02:30 UTC on Dec 15 is still Dec 14 in Seattle
    expect(todayPacific(new Date("2026-12-15T02:30:00Z"))).toBe("2026-12-14");
  });

  it("rolls over at Pacific midnight", () => {
    // 08:30 UTC is 12:30 AM in Seattle (UTC-8)
    expect(todayPacific(new Date("2026-12-15T08:30:00Z"))).toBe("2026-12-15");
  });

  it("handles daylight saving time", () => {
    // 06:30 UTC on Jul 1 is 11:30 PM on Jun 30 in Seattle (UTC-7)
    expect(todayPacific(new Date("2026-07-01T06:30:00Z"))).toBe("2026-06-30");
  });
});