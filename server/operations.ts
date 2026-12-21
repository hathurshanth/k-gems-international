import { ApiError, type Store } from "./storage";
import { jsonBody } from "./security";
import { defaultShowroom, enquiryStatuses } from "../data/showroom";
import { type Actor, manageUsers } from "./accounts";
type Audit = {
  id: string;
  at: string;
  user: string;
  action: string;
  subject?: string;
};
export async function audit(
  store: Store,
  actor: Actor,
  action: string,
  subject?: string,
) {
  const a: Audit = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    user: actor.id,
    action,
    subject,
  };
  await store.updateDocument<Audit[]>("activity", [], (list) =>
    [a, ...list].slice(0, 1000),
  );
}
export async function operations(req: Request, store: Store, path: string) {
  const get = req.method === "GET";
  if (path === "users") return manageUsers(req, store);
  if (path === "activity" && get)
    return store.readDocument<Audit[]>("activity", []);
  if (path === "categories") {
    if (get) return store.readDocument<string[]>("categories", []);
    if (req.method !== "PUT") throw new ApiError(405, "Method unavailable.");
    const { categories } = await jsonBody(req);
    if (
      !Array.isArray(categories) ||
      categories.length > 160 ||
      categories.some(
        (c) => typeof c !== "string" || !c.trim() || c.length > 80,
      )
    )
      throw new ApiError(422, "Enter a list of category names.");
    const list = Array.from(new Set(categories.map((v) => v.trim()))).sort();
    await store.updateDocument("categories", [], () => list);
    return list;
  }
  if (path === "settings") {
    if (get) return store.readDocument("settings", defaultShowroom);
    if (req.method !== "PUT") throw new ApiError(405, "Method unavailable.");
    const raw = await jsonBody(req),
      clean = { ...defaultShowroom };
    for (const k of Object.keys(clean) as (keyof typeof clean)[]) {
      if (
        typeof raw[k] !== "string" ||
        !raw[k].trim() ||
        raw[k].length > (k === "viewing" ? 700 : 220)
      )
        throw new ApiError(422, "Check " + k + ".");
      clean[k] = raw[k].trim();
    }
    if (
      !/^\+\d{7,15}$/.test(clean.phone) ||
      !/^\d{7,15}$/.test(clean.whatsapp) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)
    )
      throw new ApiError(422, "Check contact details and country codes.");
    await store.updateDocument("settings", defaultShowroom, () => clean);
    return clean;
  }
  if (path === "enquiries") {
    const key = "enquiry-status";
    if (get) {
      const cursor = new URL(req.url).searchParams.get("cursor") || undefined;
      if (cursor && cursor.length > 1024)
        throw new ApiError(422, "Invalid page.");
      const page = await store.enquiries(cursor),
        statuses = await store.readDocument<Record<string, string>>(key, {});
      return {
        ...page,
        items: page.items.map((e) => ({
          ...e,
          status: statuses[e.id] || "New",
        })),
      };
    }
    if (req.method !== "PATCH") throw new ApiError(405, "Method unavailable.");
    const b = await jsonBody(req);
    if (
      typeof b.id !== "string" ||
      !/^[a-f0-9-]{36}$/.test(b.id) ||
      !enquiryStatuses.includes(b.status as (typeof enquiryStatuses)[number])
    )
      throw new ApiError(422, "Select an enquiry and a valid status.");
    await store.updateDocument<Record<string, string>>(key, {}, (list) => ({
      ...list,
      [b.id as string]: b.status as string,
    }));
    return { ok: true };
  }
  throw new ApiError(404, "Not found.");
}
