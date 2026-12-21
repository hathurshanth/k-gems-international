import {
  defaultLocations,
  locationCategories,
  locationStatuses,
  type LocationRecord,
  type LocationDocument,
} from "../data/locations";
import { ApiError, type Store } from "./storage";
import { jsonBody } from "./security";
const send = (data: unknown) =>
  Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
export async function locationsApi(req: Request, store: Store, owner: boolean) {
  if (new URL(req.url).pathname === "/api/locations" && req.method === "GET")
    return send(
      (await store.readDocument("locations", defaultLocations)).items
        .filter((l) => l.visible)
        .sort((a, b) => a.order - b.order),
    );
  if (!owner) throw new ApiError(403, "Owner access required.");
  if (req.method === "GET")
    return send(await store.readDocument("locations", defaultLocations));
  if (req.method !== "PATCH") throw new ApiError(405, "Method unavailable.");
  const b = await jsonBody(req, 30000);
  if (!b.record || typeof b.record !== "object")
    throw new ApiError(422, "Enter location details.");
  const raw = b.record as Record<string, unknown>,
    row = {} as LocationRecord;
  for (const k of [
    "id",
    "name",
    "category",
    "address",
    "mapsLink",
    "floor",
    "unit",
    "contact",
    "whatsapp",
    "openingDate",
    "hours",
    "description",
    "cover",
    "marker",
    "status",
  ] as const) {
    const v = raw[k];
    if (
      typeof v !== "string" ||
      v.length > (k === "description" ? 5000 : 700) ||
      /[\u0000-\u0008\u000e-\u001f]/.test(v)
    )
      throw new ApiError(422, "Check " + k + ".");
    Object.assign(row, { [k]: v.trim() });
  }
  if (
    !/^[a-z0-9-]{1,80}$/.test(row.id) ||
    !row.name ||
    !row.address ||
    !locationCategories.includes(row.category as never) ||
    !locationStatuses.includes(row.status as never) ||
    !["gemstone", "office", "mining", "partner"].includes(row.marker)
  )
    throw new ApiError(422, "Check name, category, status and marker.");
  for (const k of ["latitude", "longitude", "order"] as const) {
    const v = raw[k],
      max = k === "latitude" ? 90 : k === "longitude" ? 180 : 999;
    if (
      typeof v !== "number" ||
      !Number.isFinite(v) ||
      Math.abs(v) > max ||
      (k === "order" && (v < 0 || !Number.isInteger(v)))
    )
      throw new ApiError(422, "Check " + k + ".");
    row[k] = v;
  }
  for (const k of ["visible", "architecturalPreview"] as const) {
    if (typeof raw[k] !== "boolean")
      throw new ApiError(422, "Check visibility and image disclosure.");
    row[k] = raw[k];
  }
  if (
    row.openingDate &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(row.openingDate) ||
      !Number.isFinite(Date.parse(row.openingDate)) ||
      new Date(row.openingDate).toISOString().slice(0, 10) !== row.openingDate)
  )
    throw new ApiError(422, "Check opening date.");
  if (
    (row.contact && !/^\+?[\d ()-]{6,40}$/.test(row.contact)) ||
    (row.whatsapp && !/^\d{7,15}$/.test(row.whatsapp))
  )
    throw new ApiError(422, "Check contact numbers.");
  if (row.mapsLink) {
    let u;
    try {
      u = new URL(row.mapsLink);
    } catch {
      throw new ApiError(422, "Use a valid Google Maps link.");
    }
    if (
      u.protocol !== "https:" ||
      ![
        "www.google.com",
        "maps.google.com",
        "maps.app.goo.gl",
        "goo.gl",
      ].includes(u.hostname) ||
      u.username ||
      u.password
    )
      throw new ApiError(422, "Use an HTTPS Google Maps link.");
  }
  const assets = await store.readDocument<string[]>("corporate-assets", []);
  if (
    !Array.isArray(raw.gallery) ||
    raw.gallery.length > 12 ||
    raw.gallery.some((x) => typeof x !== "string" || !x)
  )
    throw new ApiError(422, "Use up to twelve gallery photographs.");
  row.gallery = raw.gallery as string[];
  if ([row.cover, ...row.gallery].some((url) => url && !assets.includes(url)))
    throw new ApiError(422, "Select an uploaded location image.");
  let result: LocationDocument | undefined;
  await store.updateDocument("locations", defaultLocations, (d) => {
    if (b.revision !== d.revision)
      throw new ApiError(409, "Locations changed. Reload before saving.");
    if (!d.items.some((x) => x.id === row.id) && d.items.length >= 60)
      throw new ApiError(422, "Location limit reached.");
    if (
      row.status === "Now Open" &&
      row.description === defaultLocations.items[0].description
    )
      row.description = row.description.replace("upcoming ", "");
    result = {
      revision: d.revision + 1,
      items: [...d.items.filter((x) => x.id !== row.id), row],
    };
    return result;
  });
  return send(result);
}
