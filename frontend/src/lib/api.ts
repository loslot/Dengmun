export type Status = "none" | "reported" | "verified" | "disputed";

export type Category = { id: number; name_km: string; name_en: string };
export type SearchResult = {
  type: string;
  normalized_value: string;
  found: boolean;
  status: Status;
  report_count: number;
  categories: (Category & { count: number })[];
  first_reported_at: string | null;
  last_reported_at: string | null;
  dispute: { status: string; note: string | null } | null;
};

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

// On the server we call FastAPI directly; in the browser we use the same-origin rewrite.
const BASE = typeof window === "undefined" ? `${process.env.BACKEND_URL ?? "http://localhost:8000"}/api/v1` : "/api/v1";

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(BASE + path, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(init.body && !isForm ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    let code = "error";
    try {
      const body = await res.json();
      code = typeof body.detail === "string" ? body.detail : "validation_error";
    } catch {}
    throw new ApiError(res.status, code);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const post = (body: unknown) => ({ method: "POST", body: JSON.stringify(body) });

export const api = {
  search: (q: string) => request<{ result: SearchResult }>(`/search?q=${encodeURIComponent(q)}`),
  identifier: (type: string, value: string) => request<SearchResult>(`/identifiers/${type}/${encodeURIComponent(value)}`),
  categories: () => request<Category[]>("/categories"),
  createReport: (b: { q: string; category_id: number; description: string; amount_lost: string | null; captcha_token?: string }) =>
    request<{ id: number; upload_token: string }>("/reports", post(b)),
  uploadEvidence: (id: number, token: string, file: File) => {
    const f = new FormData();
    f.append("upload_token", token);
    f.append("file", file);
    return request<{ ok: boolean }>(`/reports/${id}/evidence`, { method: "POST", body: f });
  },
  createDispute: (b: { q: string; message: string; contact: string; captcha_token?: string }) =>
    request<{ ok: boolean }>("/disputes", post(b)),
};

export const errorText = (errors: Record<string, string>, e: unknown) =>
  errors[e instanceof ApiError ? e.code : "error"] ?? errors.error;
