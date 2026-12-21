import { ApiError, type Settings } from "./storage";
const encoder = new TextEncoder();
const sessionName = "kg_session";
const ttl = 8 * 60 * 60;
const hx = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
async function sign(value: string, password: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hx(
    await crypto.subtle.sign("HMAC", key, encoder.encode("KGI-admin:" + value)),
  );
}
function equal(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export async function authenticated(req: Request, settings: Settings) {
  const pwd = settings.ADMIN_PASSWORD;
  if (!pwd?.trim()) return false;
  const token =
    req.headers
      .get("cookie")
      ?.split(";")
      .map((p) => p.trim())
      .find((p) => p.startsWith(sessionName + "="))
      ?.slice(sessionName.length + 1) ?? "";
  if (!/^\d{13}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(token)) return false;
  const [exp, id, sig] = token.split(".");
  return (
    Number(exp) > Date.now() && equal(await sign(exp + "." + id, pwd), sig)
  );
}
export async function authCookie(
  req: Request,
  settings: Settings,
  value?: unknown,
) {
  const pwd = settings.ADMIN_PASSWORD;
  let token = "";
  const logout = req.method === "DELETE";
  if (!logout) {
    if (!pwd?.trim())
      throw new ApiError(503, "Administrator sign-in has not been configured.");
    if (
      typeof value !== "string" ||
      !equal(await sign("verify", pwd), await sign("verify", value || " "))
    )
      throw new ApiError(401, "Incorrect password.");
    const body = String(Date.now() + ttl * 1000) + "." + crypto.randomUUID();
    token = body + "." + (await sign(body, pwd));
  }
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(
    new URL(req.url).hostname,
  );
  return (
    sessionName +
    "=" +
    token +
    "; HttpOnly; SameSite=Strict; Path=/api/; Max-Age=" +
    (logout ? 0 : ttl) +
    (isLocal && req.url.startsWith("http://") ? "" : "; Secure")
  );
}
export function checkOrigin(req: Request, settings: Settings) {
  const origin = req.headers.get("origin");
  const url = new URL(req.url);
  const expected = settings.NEXT_PUBLIC_SITE_URL;
  const host = req.headers.get("host") ?? url.host;
  if (!origin || req.headers.get("sec-fetch-site") === "cross-site")
    throw new ApiError(403, "This request could not be verified.");
  if (
    origin === url.protocol + "//" + host ||
    origin === url.origin ||
    (expected && origin === new URL(expected).origin)
  )
    return;
  throw new ApiError(403, "This request could not be verified.");
}
const attempts = new Map<string, number[]>();
export function limit(req: Request, env: Settings, group: string, cap: number) {
  const trusted = env.ENQUIRY_TRUSTED_IP_HEADER;
  const id =
    (trusted
      ? req.headers.get(trusted)
      : req.headers.get("x-forwarded-for")?.split(",").at(-1)
    )?.trim() || "unknown";
  const key = group + ":" + id,
    now = Date.now(),
    cutoff = now - 15 * 60 * 1000;
  const hits = (attempts.get(key) ?? []).filter((t) => t > cutoff);
  if (hits.length >= cap)
    throw new ApiError(
      429,
      "Too many attempts. Please wait 15 minutes or contact us directly.",
    );
  attempts.set(key, [...hits, now]);
  if (attempts.size > 2000)
    for (const [k, v] of attempts)
      if ((v.at(-1) ?? 0) <= cutoff) attempts.delete(k);
}
export async function bounded(req: Request, max: number) {
  if (Number(req.headers.get("content-length") ?? 0) > max)
    throw new ApiError(413, "The request exceeds the size limit.");
  const stream = req.body?.getReader();
  if (!stream) throw new ApiError(400, "Request body required.");
  let size = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await stream.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await stream.cancel();
      throw new ApiError(413, "The request exceeds the size limit.");
    }
    chunks.push(value);
  }
  const data = new Uint8Array(size);
  let start = 0;
  for (const c of chunks) {
    data.set(c, start);
    start += c.byteLength;
  }
  return data;
}
export async function jsonBody(
  req: Request,
  max = 20000,
): Promise<Record<string, unknown>> {
  if (
    req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    throw new ApiError(415, "Expected a JSON request.");
  const bytes = await bounded(req, max);
  let body;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new ApiError(400, "We could not read your request.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new ApiError(400, "Invalid request.");
  return body;
}
