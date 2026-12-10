"use client";

import { getFirebaseAuth } from "@/lib/firebase/client";

export async function apiFetch<T>(
  url: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
  } = {}
): Promise<T> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error("You must be signed in to perform this action.");
  }

  const doRequest = async (forceRefresh: boolean) => {
    const token = await user.getIdToken(forceRefresh);
    return fetch(url, {
      method: options.method ?? "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      ...(options.body !== undefined
        ? { body: JSON.stringify(options.body) }
        : {}),
    });
  };

  let res = await doRequest(false);
  if (res.status === 401) {
    res = await doRequest(true);
  }

  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
