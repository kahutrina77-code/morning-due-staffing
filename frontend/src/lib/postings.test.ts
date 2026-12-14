import { describe, expect, it } from "vitest";
import { POSTING_STATUSES } from "./labels";
import { FINAL_STATUSES, NEXT_STATUSES } from "./postings";

describe("NEXT_STATUSES", () => {
  it("lets a pending posting move four ways", () => {
    expect(NEXT_STATUSES.pending).toEqual(["interview", "hired", "declined", "withdrawn"]);
  });

  it("lets a hired posting only end", () => {
    expect(NEXT_STATUSES.hired).toEqual(["ended"]);
  });

  it("has no way out of the final statuses", () => {
    for (const status of FINAL_STATUSES) {
      expect(NEXT_STATUSES[status]).toEqual([]);
    }
  });

  it("covers every status", () => {
    expect(Object.keys(NEXT_STATUSES).sort()).toEqual([...POSTING_STATUSES].sort());
  });
});