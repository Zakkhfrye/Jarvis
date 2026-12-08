"use client";

export class LiveError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function liveRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/live/${path}`, { cache: "no-store", ...options });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new LiveError(0, "The live connection is unavailable. Your demo is still available.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new LiveError(response.status, body?.error ?? "The live request failed. Try again.");
  return body as T;
}

export function livePost<T>(path: string, data: unknown, signal?: AbortSignal) {
  return liveRequest<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal });
}
