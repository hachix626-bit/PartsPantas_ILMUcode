"use client";

import { useCallback, useEffect, useState } from "react";

/** Typed fetch that throws with the server's error message on failure. */
export async function apiRequest<T = unknown>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: options?.body
      ? { "Content-Type": "application/json", ...options?.headers }
      : options?.headers,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      (data as { error?: string } | null)?.error ??
        `Request failed (${res.status})`,
    );
  }
  return data as T;
}

/** Simple list loader with refresh + error state. */
export function useList<T>(url: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await apiRequest<T[]>(url);
      setRows(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load.");
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { rows, error, setError, loading, refresh };
}
