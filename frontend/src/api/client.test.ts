import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "./client";

function mockFetch(status: number, body?: unknown) {
  const text = body === undefined ? null : JSON.stringify(body);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(text, { status })));
}

async function failure(): Promise<ApiError> {
  try {
    await api("/x");
  } catch (error) {
    return error as ApiError;
  }
  throw new Error("expected the request to fail");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api", () => {
  it("returns parsed JSON", async () => {
    mockFetch(200, { ok: true });
    expect(await api("/x")).toEqual({ ok: true });
  });

  it("returns undefined for 204 responses", async () => {
    mockFetch(204);
    expect(await api("/x")).toBeUndefined();
  });

  it("uses a string detail as the message", async () => {
    mockFetch(401, { detail: "Invalid email or password" });
    const error = await failure();
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(401);
    expect(error.message).toBe("Invalid email or password");
    expect(error.code).toBeNull();
  });

  it("reads code, message and the full detail from an object", async () => {
    const detail = { code: "open_posting_exists", message: "Already open", posting: { id: "1" } };
    mockFetch(409, { detail });
    const error = await failure();
    expect(error.status).toBe(409);
    expect(error.code).toBe("open_posting_exists");
    expect(error.message).toBe("Already open");
    expect(error.detail).toEqual(detail);
  });

  it("formats validation errors", async () => {
    mockFetch(422, {
      detail: [{ loc: ["body", "phone"], msg: "Value error, Phone must be a 10-digit US number" }],
    });
    const error = await failure();
    expect(error.message).toBe("phone: Phone must be a 10-digit US number");
    expect(error.code).toBe("validation_error");
  });

  it("reports network failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const error = await failure();
    expect(error.status).toBe(0);
    expect(error.code).toBe("network");
  });

  it("sends JSON bodies to the versioned API path", async () => {
    mockFetch(200, {});
    await api("/x", { method: "POST", body: { a: 1 } });
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("/api/v1/x");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe('{"a":1}');
  });
});