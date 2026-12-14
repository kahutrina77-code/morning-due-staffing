import { describe, expect, it } from "vitest";
import { ApiError } from "../api/client";
import { parsePostingConflict } from "./postingConflicts";

function conflict(detail: unknown, status = 409) {
  return new ApiError(status, "fallback message", null, detail);
}

describe("parsePostingConflict", () => {
  it("recognises an open posting", () => {
    const posting = {
      id: "p1",
      status: "pending",
      submitted_at: "2026-12-01T10:00:00-08:00",
      submitted_by: "Staff Member",
    };
    const result = parsePostingConflict(
      conflict({ code: "open_posting_exists", message: "Already open", posting }),
    );
    expect(result).toEqual({ kind: "open", message: "Already open", posting });
  });

  it("recognises a re-submission and keeps the earlier postings", () => {
    const previous = [
      { id: "p1", status: "declined", submitted_at: "2026-11-01T10:00:00-08:00", submitted_by: null },
    ];
    const result = parsePostingConflict(
      conflict({
        code: "resubmission_requires_confirmation",
        message: "Sent before",
        previous_postings: previous,
      }),
    );
    expect(result).toEqual({ kind: "resubmission", message: "Sent before", previous });
  });

  it("recognises expired documents", () => {
    const documents = [
      {
        id: "d1",
        doc_type: "background_check",
        label: "Background check",
        expires_on: "2026-11-20",
        days_expired: 20,
      },
    ];
    const result = parsePostingConflict(
      conflict({
        code: "expired_documents_require_confirmation",
        message: "One expired",
        expired_documents: documents,
      }),
    );
    expect(result).toEqual({ kind: "expired", message: "One expired", documents });
  });

  it("ignores errors that aren't 409s", () => {
    expect(parsePostingConflict(conflict({ code: "open_posting_exists" }, 422))).toBeNull();
  });

  it("ignores a 409 with a plain text detail", () => {
    expect(parsePostingConflict(conflict("This caregiver is inactive"))).toBeNull();
  });

  it("ignores a 409 with an unknown code", () => {
    expect(parsePostingConflict(conflict({ code: "something_else", message: "x" }))).toBeNull();
  });

  it("ignores errors that aren't API errors", () => {
    expect(parsePostingConflict(new Error("boom"))).toBeNull();
    expect(parsePostingConflict(null)).toBeNull();
  });
});