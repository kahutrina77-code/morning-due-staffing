import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api with form data", () => {
  it("sends the form untouched, without a JSON content type", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 201 })));
    const form = new FormData();
    form.append("doc_type", "certification");

    await api("/x", { method: "POST", body: form });

    const [, init] = vi.mocked(fetch).mock.calls[0];
    expect(init?.body).toBe(form);
    expect(init?.headers).toBeUndefined();
    expect(init?.method).toBe("POST");
  });
});