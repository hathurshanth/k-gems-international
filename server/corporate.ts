import { defaultLocations } from "../data/locations";
import {
  blankPartner,
  relationshipTypes,
  type CorporateDocument,
  type Founder,
  type Partner,
  type PublicCorporate,
} from "../data/corporate";
import { ApiError, type Store } from "./storage";
import { bounded, jsonBody } from "./security";
import { mediaExtension } from "./product-media";
const key = "corporate";
const base = "/corporate/";
const mediaBase = "/api/corporate-media/";
const founder: Founder = {
  fullName: "EM. Kiyas",
  designation: "Founder",
  companyName: "K GEMS INTERNATIONAL (PVT) LTD",
  photo: base + "elm-kiyas-founder.webp",
  focalX: 50,
  focalY: 50,
  zoom: 1,
  order: 0,
  introduction:
    "With a vision for excellence, innovation and sustainable business growth, EM. Kiyas is the Founder of K GEMS INTERNATIONAL (PVT) LTD. His vision focuses on developing business opportunities, strengthening strategic partnerships and contributing to the growth of the gemstone industry and diversified business sectors.",
  biography: "",
  statement: "Building a Future Through Vision, Integrity and Excellence.",
};
const seeds = [
  ["green-harvest", "GREEN HARVEST SOLUTION & CO (PVT) LTD"],
  ["kiyas-foundation", "KIYAS FOUNDATION"],
  ["gem-stone-capital", "GEM STONE CAPITAL (PRIVATE) LIMITED"],
  ["gem-bay", "GEM BAY — GEMS & JEWELLERY"],
  ["kiyas-gems-international", "KIYAS GEMS INTERNATIONAL (PVT) LTD"],
  ["heart-of-forest", "HEART OF FOREST (PVT) LTD"],
  ["kiyas-fashion-house", "KIYAS FASHION HOUSE"],
  ["heart-of-nature", "HEART OF NATURE (PVT) LTD"],
];
export const initialCorporate: CorporateDocument = {
  revision: 0,
  heading: "Our Partner Companies",
  founder: { draft: founder, live: founder, visible: true },
  partners: seeds.map(([id, name], order) => {
    const item = {
      ...blankPartner(id, order),
      name,
      logo: base + id + ".webp",
    };
    return { draft: item, live: item, visible: true };
  }),
};
export function publicCorporate(doc: CorporateDocument): PublicCorporate {
  return {
    heading: doc.heading,
    founder: doc.founder.visible ? doc.founder.live : null,
    partners: doc.partners
      .filter((p) => p.visible && p.live)
      .map((p) => p.live!)
      .sort((a, b) => a.order - b.order),
  };
}
const bad = (message: string): never => {
  throw new ApiError(422, message);
};
function text(value: unknown, label: string, max = 200, required = false) {
  if (
    typeof value !== "string" ||
    value.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
  )
    return bad("Check " + label + ".");
  if (required && !value.trim()) return bad(label + " is required.");
  return value.trim();
}
function number(value: unknown, label: string, min: number, max: number) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  )
    return bad("Check " + label + ".");
  return value;
}
const staticAssets = new Set([
  founder.photo,
  ...seeds.map(([id]) => base + id + ".webp"),
]);
async function image(value: unknown, store: Store) {
  const url = text(value, "image", 180);
  if (!url || staticAssets.has(url)) return url;
  if (!/^\/api\/corporate-media\/[a-f0-9-]{36}\.(png|jpg|webp)$/.test(url))
    return bad("Select an uploaded corporate image.");
  const assets = await store.readDocument<string[]>("corporate-assets", []);
  if (!assets.includes(url))
    return bad("This image is unavailable. Upload it again.");
  return url;
}
async function cleanFounder(raw: unknown, store: Store): Promise<Founder> {
  if (!raw || typeof raw !== "object") return bad("Enter founder details.");
  const r = raw as Record<string, unknown>;
  return {
    fullName: text(r.fullName, "full name", 120, true),
    designation: text(r.designation, "designation", 100, true),
    companyName: text(r.companyName, "company name", 200, true),
    photo: await image(r.photo, store),
    introduction: text(r.introduction, "introduction", 2000),
    biography: text(r.biography, "biography", 10000),
    statement: text(r.statement, "leadership statement", 500),
    focalX: number(r.focalX, "horizontal focal point", 0, 100),
    focalY: number(r.focalY, "vertical focal point", 0, 100),
    zoom: number(r.zoom, "crop", 1, 2),
    order: number(r.order, "display order", 0, 999),
  };
}
async function cleanPartner(raw: unknown, store: Store): Promise<Partner> {
  if (!raw || typeof raw !== "object") return bad("Enter company details.");
  const r = raw as Record<string, unknown>;
  const id = text(r.id, "company ID", 80, true);
  if (!/^[a-z0-9-]+$/.test(id)) return bad("Invalid company ID.");
  const website = text(r.website, "website", 500),
    email = text(r.email, "email", 200),
    phone = text(r.phone, "contact number", 40),
    relationship = text(r.relationship, "relationship", 40);
  if (website) {
    let u: URL;
    try {
      u = new URL(website);
    } catch {
      return bad("Enter a complete HTTPS website address.");
    }
    if (u.protocol !== "https:" || u.username || u.password)
      return bad("Use an HTTPS website without credentials.");
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return bad("Check email address.");
  if (phone && !/^\+?[\d ()-]{6,40}$/.test(phone))
    return bad("Check contact number.");
  if (!(relationshipTypes as readonly string[]).includes(relationship))
    return bad("Select a confirmed relationship.");
  if (!Array.isArray(r.images) || r.images.length > 8)
    return bad("Use up to eight company images.");
  return {
    id,
    name: text(r.name, "company name", 200, true),
    logo: await image(r.logo, store),
    category: text(r.category, "category", 100),
    description: text(r.description, "overview", 5000),
    registration: text(r.registration, "registration", 100),
    phone,
    email,
    website,
    relationship,
    images: await Promise.all(r.images.map((v) => image(v, store))),
    services: text(r.services, "services", 2500),
    order: number(r.order, "display order", 0, 999),
  };
}
const send = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
export async function corporateApi(req: Request, store: Store, owner: boolean) {
  const path = new URL(req.url).pathname;
  if (path === "/api/corporate" && req.method === "GET")
    return send(
      publicCorporate(await store.readDocument(key, initialCorporate)),
    );
  if (path.startsWith(mediaBase) && ["GET", "HEAD"].includes(req.method)) {
    const id = path.slice(mediaBase.length);
    if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(id))
      throw new ApiError(404, "Image not found.");
    const doc = publicCorporate(
      await store.readDocument(key, initialCorporate),
    );
    const locationImage = (
      await store.readDocument("locations", defaultLocations)
    ).items.some(
      (l) => l.visible && (l.cover === path || l.gallery.includes(path)),
    );
    if (
      !owner &&
      !locationImage &&
      doc.founder?.photo !== path &&
      !doc.partners.some((p) => p.logo === path || p.images.includes(path))
    )
      throw new ApiError(404, "Image not found.");
    const bytes = await store.read("corporate-" + id);
    if (!bytes) throw new ApiError(404, "Image not found.");
    return new Response(req.method === "HEAD" ? null : bytes, {
      headers: {
        "Content-Type": id.endsWith("jpg")
          ? "image/jpeg"
          : id.endsWith("png")
            ? "image/png"
            : "image/webp",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  }
  if (!owner) throw new ApiError(403, "Owner access required.");
  if (path === "/api/admin/corporate/upload" && req.method === "POST") {
    const type = req.headers.get("content-type") || "";
    if (!type.startsWith("multipart/form-data;"))
      return bad("Choose an image file.");
    const bytes = await bounded(req, 5 * 1024 * 1024 + 65536);
    let form: FormData;
    try {
      form = await new Response(bytes, {
        headers: { "content-type": type },
      }).formData();
    } catch {
      return bad("Invalid upload.");
    }
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024)
      return bad("Choose an image up to 5 MB.");
    const data = await file.arrayBuffer(),
      ext = mediaExtension(data);
    if (!["jpg", "png", "webp"].includes(ext))
      throw new ApiError(415, "Only JPEG, PNG and WebP images are supported.");
    const id = crypto.randomUUID() + "." + ext,
      url = mediaBase + id;
    await store.put("corporate-" + id, {
      bytes: data,
      mime: ext === "jpg" ? "image/jpeg" : "image/" + ext,
    });
    try {
      await store.updateDocument<string[]>("corporate-assets", [], (a) => [
        ...a,
        url,
      ]);
    } catch (e) {
      await store.remove("corporate-" + id);
      throw e;
    }
    return send({ url }, 201);
  }
  if (path !== "/api/admin/corporate") throw new ApiError(404, "Not found.");
  if (req.method === "GET")
    return send(await store.readDocument(key, initialCorporate));
  if (req.method !== "PATCH") throw new ApiError(405, "Method unavailable.");
  const raw = await jsonBody(req, 30000),
    action = raw.action;
  const f =
    action === "save-founder" || action === "publish-founder"
      ? await cleanFounder(raw.founder, store)
      : undefined;
  const p =
    action === "save-partner" || action === "publish-partner"
      ? await cleanPartner(raw.partner, store)
      : undefined;
  if (String(action).startsWith("publish-") && raw.approved !== true)
    return bad("Confirm the information is approved before publishing.");
  let result: CorporateDocument | undefined;
  await store.updateDocument(key, initialCorporate, (current) => {
    if (raw.revision !== current.revision)
      throw new ApiError(
        409,
        "Another administrator changed this content. Reload the latest version before saving.",
      );
    const d = structuredClone(current);
    if (f) {
      d.founder.draft = f;
      if (action === "publish-founder") {
        d.founder.live = f;
        d.founder.visible = true;
      }
    } else if (p) {
      let item = d.partners.find((v) => v.draft.id === p.id);
      if (!item) {
        if (d.partners.length >= 80)
          return bad("Use up to 80 partner companies.");
        item = { draft: p, live: null, visible: false };
        d.partners.push(item);
      }
      item.draft = p;
      if (action === "publish-partner") {
        if (!p.logo) return bad("Upload the company logo before publishing.");
        item.live = p;
        item.visible = true;
      }
    } else if (action === "founder-visibility") {
      if (typeof raw.visible !== "boolean") return bad("Choose visibility.");
      d.founder.visible = raw.visible;
    } else if (action === "partner-visibility" || action === "delete-partner") {
      const item = d.partners.find((v) => v.draft.id === raw.id);
      if (!item) throw new ApiError(404, "Company not found.");
      if (action === "delete-partner") {
        if (raw.confirm !== true) return bad("Confirm deletion.");
        d.partners = d.partners.filter((v) => v !== item);
      } else {
        if (typeof raw.visible !== "boolean" || (raw.visible && !item.live))
          return bad("Publish the company before restoring it.");
        item.visible = raw.visible;
      }
    } else if (action === "reorder") {
      if (
        !Array.isArray(raw.ids) ||
        raw.ids.length !== d.partners.length ||
        new Set(raw.ids).size !== d.partners.length ||
        raw.ids.some((id) => !d.partners.some((p) => p.draft.id === id))
      )
        return bad("Check company order.");
      const ids = raw.ids;
      d.partners.sort(
        (a, b) => ids.indexOf(a.draft.id) - ids.indexOf(b.draft.id),
      );
      d.partners.forEach((item, i) => {
        item.draft.order = i;
        if (item.live) item.live.order = i;
      });
    } else if (action === "heading")
      d.heading = text(raw.heading, "section heading", 120, true);
    else return bad("Unknown corporate action.");
    d.revision++;
    result = d;
    return d;
  });
  return send(result);
}
