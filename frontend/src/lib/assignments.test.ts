import { describe, expect, it } from "vitest";
import { ASSIGNMENT_STATUSES, NEXT_ASSIGNMENT_STATUSES } from "./assignments";

describe("NEXT_ASSIGNMENT_STATUSES", () => {
  it("lets a scheduled assignment start or be cancelled", () => {
    expect(NEXT_ASSIGNMENT_STATUSES.scheduled).toEqual(["active", "cancelled"]);
  });

  it("lets an active assignment finish or be cancelled", () => {
    expect(NEXT_ASSIGNMENT_STATUSES.active).toEqual(["completed", "cancelled"]);
  });

  it("has no way out of finished assignments", () => {
    expect(NEXT_ASSIGNMENT_STATUSES.completed).toEqual([]);
    expect(NEXT_ASSIGNMENT_STATUSES.cancelled).toEqual([]);
  });

  it("covers every status", () => {
    expect(Object.keys(NEXT_ASSIGNMENT_STATUSES).sort()).toEqual([...ASSIGNMENT_STATUSES].sort());
  });
});