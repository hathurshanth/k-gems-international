import { ApiError } from "../../server/storage";

export async function requestApi(
  base: string,
  path: string,
  init: RequestInit = {},
) {
  const origin = new URL(base);
  if (
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    !["http:", "https:"].includes(origin.protocol)
  )
    throw new Error("Invalid API base");
  const url = new URL(base.replace(/\/$/, "") + "/" + path);
  if (
    url.origin !== origin.origin ||
    !url.pathname.startsWith(origin.pathname.replace(/\/$/, "") + "/")
  )
    throw new Error("Invalid API route");
  const headers = new Headers(init.headers);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  const attempts = (init.method ?? "GET") === "GET" ? 2 : 1;
  for (let i = 0; i < attempts; i++) {
    const timeout = AbortSignal.timeout(
      path.startsWith("media/") ? 120000 : 10000,
    );
    try {
      const response = await fetch(url, {
        ...init,
        headers,
        redirect: "error",
        cache: "no-store",
        signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
      });
      if (response.status < 500 || i + 1 === attempts) return response;
      await response.body?.cancel();
    } catch {
      if (init.signal?.aborted || i + 1 === attempts) break;
    }
    await new Promise((resolve) => setTimeout(resolve, 180));
  }
  throw new ApiError(503, "The showroom service is temporarily unavailable.");
}

export async function readApi<T>(response: Response): Promise<T> {
  if (response.status === 429)
    throw new ApiError(429, "Please wait before trying again.");
  if (!response.ok)
    throw new ApiError(503, "The showroom service is temporarily unavailable.");
  return response.json() as Promise<T>;
}
