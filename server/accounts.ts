import { ApiError, type Store, type Settings } from "./storage";
import { authCookie, authenticated, jsonBody } from "./security";
export const roles = ["Owner", "Inventory", "Enquiries"] as const;
export type Role = (typeof roles)[number];
type User = {
  id: string;
  role: Role;
  revision: number;
  salt: string;
  hash: string;
  enabled: boolean;
};
export type Actor = { id: string; role: Role };
type Session = {
  hash: string;
  user: string;
  version: number;
  expires: number;
  ownerKey?: string;
};
const enc = new TextEncoder();
const hex = (data: ArrayBuffer) =>
  Array.from(new Uint8Array(data), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
const digest = async (value: string) =>
  hex(await crypto.subtle.digest("SHA-256", enc.encode(value)));
const rootKey = async (pwd: string) => digest("kg-root-binding:" + pwd);
const equal = (a: string, b: string) => {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};
async function derive(pwd: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(pwd),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: enc.encode(salt),
        iterations: 100000,
      },
      key,
      256,
    ),
  );
}
const token = (r: Request) =>
  /(?:^|;\s*)kg_session=([^;]+)/.exec(r.headers.get("cookie") || "")?.[1] || "";
const users = (s: Store) => s.readDocument<User[]>("users", []);
export async function actorFor(
  r: Request,
  s: Store,
  env: Settings,
): Promise<Actor | null> {
  if (!env.ADMIN_PASSWORD?.trim()) return null;
  const t = token(r);
  if (!t) return null;
  if (!/^v2-[a-f0-9-]{72}$/.test(t))
    return (await authenticated(r, env))
      ? { id: "owner", role: "Owner" }
      : null;
  const key = await digest(t);
  const session = (await s.readDocument<Session[]>("sessions", [])).find(
    (v) => v.hash === key && v.expires > Date.now(),
  );
  if (!session) return null;
  if (session.user === "owner")
    return session.ownerKey === (await rootKey(env.ADMIN_PASSWORD))
      ? { id: "owner", role: "Owner" }
      : null;
  const u = (await users(s)).find(
    (u) => u.id === session.user && u.enabled && u.revision === session.version,
  );
  return u ? { id: u.id, role: u.role } : null;
}
export async function sessionCookie(req: Request, s: Store, env: Settings) {
  if (req.method === "DELETE") {
    const h = await digest(token(req));
    await s.updateDocument<Session[]>("sessions", [], (l) =>
      l.filter((v) => v.hash !== h && v.expires > Date.now()),
    );
    return authCookie(req, env);
  }
  const body = await jsonBody(req, 4096),
    id = String(body.username || "owner")
      .trim()
      .toLowerCase();
  const pw = body.password;
  if (!env.ADMIN_PASSWORD?.trim())
    throw new ApiError(503, "The owner password is not configured.");
  if (typeof pw !== "string" || pw.length > 512)
    throw new ApiError(401, "Incorrect sign-in details.");
  let version = 0;
  if (id === "owner") {
    await authCookie(req, env, pw);
  } else {
    const u = (await users(s)).find((u) => u.id === id);
    const h = await derive(pw, u?.salt ?? "invalid-account");
    if (!u?.enabled || !equal(h, u.hash))
      throw new ApiError(401, "Incorrect sign-in details.");
    version = u.revision;
  }
  const t = "v2-" + crypto.randomUUID() + crypto.randomUUID(),
    h = await digest(t);
  const entry: Session = {
    hash: h,
    user: id,
    version,
    expires: Date.now() + 8 * 3600000,
    ownerKey: id === "owner" ? await rootKey(env.ADMIN_PASSWORD) : undefined,
  };
  await s.updateDocument<Session[]>("sessions", [], (list) =>
    [entry, ...list.filter((x) => x.expires > Date.now())].slice(0, 1000),
  );
  const secure = !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test(
    req.url,
  );
  return (
    "kg_session=" +
    t +
    "; HttpOnly; SameSite=Strict; Path=/api/; Max-Age=28800" +
    (secure ? "; Secure" : "")
  );
}
export async function manageUsers(req: Request, s: Store) {
  if (req.method === "GET")
    return [
      { id: "owner", role: "Owner", enabled: true },
      ...(await users(s)).map(({ id, role, enabled }) => ({
        id,
        role,
        enabled,
      })),
    ];
  if (req.method !== "POST") throw new ApiError(405, "Method unavailable.");
  const b = await jsonBody(req, 4096),
    id = String(b.id || "")
      .trim()
      .toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{1,49}$/.test(id) || id === "owner")
    throw new ApiError(422, "Choose a unique staff username.");
  if (
    !["Inventory", "Enquiries"].includes(String(b.role)) ||
    typeof b.enabled !== "boolean"
  )
    throw new ApiError(422, "Select a valid role and access state.");
  const pw = b.password,
    salt = crypto.randomUUID();
  if (
    pw !== undefined &&
    pw !== "" &&
    (typeof pw !== "string" || pw.length < 12 || pw.length > 200)
  )
    throw new ApiError(422, "Use a password between 12 and 200 characters.");
  const hash = typeof pw === "string" && pw ? await derive(pw, salt) : "";
  await s.updateDocument<User[]>("users", [], (list) => {
    const old = list.find((u) => u.id === id);
    if (!old && !hash)
      throw new ApiError(422, "Enter a password for the new user.");
    if (!old && list.length >= 100)
      throw new ApiError(422, "The staff account limit has been reached.");
    return [
      ...list.filter((u) => u.id !== id),
      {
        id,
        role: b.role as Role,
        enabled: b.enabled === true,
        revision: (old?.revision || 0) + 1,
        salt: hash ? salt : old!.salt,
        hash: hash || old!.hash,
      },
    ];
  });
  return { ok: true };
}
