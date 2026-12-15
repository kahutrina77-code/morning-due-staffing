import { describe, expect, it } from "vitest";
import { reportCsvUrl } from "./reports";

describe("reportCsvUrl", () => {
  it("points at the placements CSV", () => {
    expect(reportCsvUrl("placements", "2026-11")).toBe(
      "/api/v1/reports/placements.csv?month=2026-11",
    );
  });

  it("points at the revenue CSV", () => {
    expect(reportCsvUrl("revenue", "2026-12")).toBe("/api/v1/reports/revenue.csv?month=2026-12");
  });
});