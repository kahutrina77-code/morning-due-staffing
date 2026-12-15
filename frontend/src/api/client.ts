export class ApiError extends Error {
  status: number;
  code: string | null;
  detail: unknown;

  constructor(status: number, message: string, code: string | null, detail: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

interface ValidationItem {
  loc?: unknown[];
  msg?: string;
}

function describe(detail: unknown, fallback: string): { message: string; code: string | null } {
  if (typeof detail === "string") return { message: detail, code: null };

  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as ValidationItem;
    const field = (first.loc ?? []).filter((part) => part !== "body" && part !== "query").join(" > ");
    const text = (first.msg ?? fallback).replace(/^Value error, /, "");
    return { message: field ? `${field}: ${text}` : text, code: "validation_error" };
  }

  if (detail && typeof detail === "object") {
    const object = detail as { code?: unknown; message?: unknown };
    return {
      message: typeof object.message === "string" ? object.message : fallback,
      code: typeof object.code === "string" ? object.code : null,
    };
  }

  return { message: fallback, code: null };
}

interface RequestOptions {
  method?: string;
  body?: unknown;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const hasBody = options.body !== undefined;
  const isForm = hasBody && options.body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method: options.method ?? "GET",
      headers: hasBody && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: !hasBody ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.", "network", null);
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" ? (payload as { detail?: unknown }).detail : undefined;
    const { message, code } = describe(detail, `Request failed (${response.status})`);
    throw new ApiError(response.status, message, code, detail);
  }

  return payload as T;
}