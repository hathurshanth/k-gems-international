import { salesModes } from "../data/commerce";
import type { ProductMediaItem } from "../data/product-media";
import { validateGallery, withGalleryAssets } from "./product-media";
import {
  exampleFor,
  families,
  demos,
  availabilityOptions,
  certificateStates,
  defaultViewer,
  modelOptions,
  slugify,
  type GemFamily,
  type GemAvailability,
  type CertificateState,
  type Publication,
} from "../data/gemstones";
import { modelLibrary } from "../data/models";
import { ApiError, type RecordGem, type Store } from "./storage";
import { mediaKinds, readListingRequest, removeDetached } from "./media";
import { jsonBody } from "./security";

const reserved = new Set([
  "listing-template",
  "demo-template",
  "catalogue-template",
]);
type Fields = Record<string, unknown>;
const bad = (message: string): never => {
  throw new ApiError(422, message);
};
function text(fields: Fields, key: string, fallback = "", max = 160) {
  const val = fields[key] ?? fallback;
  if (typeof val !== "string" || val.length > max)
    return bad("Check the " + key + " field.");
  return val.trim();
}
function choice<T extends string>(
  value: unknown,
  options: readonly T[],
  key: string,
): T {
  if (!options.includes(value as T)) return bad("Choose a valid " + key + ".");
  return value as T;
}
function flag(value: unknown, fallback = false) {
  if (value === undefined) return fallback;
  if ([true, "true", "on"].includes(value as boolean)) return true;
  if ([false, "false", "off"].includes(value as boolean)) return false;
  return bad("Use a valid checkbox value.");
}
function boundedNumber(
  value: unknown,
  min: number,
  max: number,
  label: string,
) {
  if (typeof value !== "number" && typeof value !== "string")
    return bad("Check " + label + ".");
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max)
    return bad("Check " + label + ".");
  return n;
}
function parsed(v: unknown) {
  if (typeof v !== "string") return v;
  try {
    return JSON.parse(v);
  } catch {
    return bad("Check the structured field values.");
  }
}
function object(value: unknown) {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return bad("Check the viewer or palette settings.");
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value))
    return bad("Check the viewer or palette settings.");
  return value as Fields;
}
export function adminRows(rows: RecordGem[]): RecordGem[] {
  const all = rows.filter((r) => !r.demo);
  return all.map((r) => ({
    ...r,
    publicationStatus: r.publicationStatus ?? "Published",
    revision: r.revision ?? 0,
    certificationStatus:
      r.certificationStatus ??
      (r.certificate ? "Report on file" : "Unconfirmed"),
  }));
}
function checkRevision(expected: unknown, g: RecordGem) {
  if (expected !== undefined && Number(expected) !== (g.revision ?? 0))
    throw new ApiError(
      409,
      "This record changed. Reload the inventory before editing it again.",
    );
}
function changed(g: RecordGem) {
  return {
    revision: (g.revision ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  };
}
function makeRecord(
  fields: Fields,
  previous?: RecordGem,
  copy?: RecordGem,
  newId = crypto.randomUUID(),
): RecordGem {
  const source = previous ?? copy;
  const get = (k: keyof RecordGem, n = 160) =>
    text(
      fields,
      k,
      typeof source?.[k] === "string" ? (source[k] as string) : "",
      n,
    );
  const name = get("name", 100),
    reference =
      text(fields, "reference", previous?.reference ?? "", 48).toUpperCase() ||
      "KG-" + newId.slice(0, 12).replaceAll("-", "").toUpperCase(),
    colour = get("colour", 70);
  const family = get("family")
    ? choice(get("family"), families.slice(1) as GemFamily[], "family")
    : "";
  const weight = get("weight", 24)
    .replace(/\s*ct$/i, "")
    .trim();
  if (!/^[A-Z0-9][A-Z0-9-]{1,47}$/.test(reference))
    return bad("Use letters, numbers and hyphens for the reference.");
  if (weight && (!/^\d{1,7}(\.\d{1,4})?$/.test(weight) || Number(weight) <= 0))
    return bad("Enter a positive carat weight or leave it blank.");
  const raw = text(fields, "slug", previous?.slug ?? "", 200);
  const slug = slugify(raw || name + "-" + reference);
  if (!slug || reserved.has(slug))
    return bad("Choose a different catalogue slug.");
  const status = choice(
    get("status") || "Available",
    availabilityOptions.slice(1) as GemAvailability[],
    "availability",
  );
  const publication = choice<Publication>(
    fields.publicationStatus ??
      previous?.publicationStatus ??
      (copy ? "Draft" : "Published"),
    ["Draft", "Published"],
    "publication status",
  );

  const sample = exampleFor(family, colour),
    sameFamily = source?.family === family;
  const modelFilename = family
    ? choice(
        fields.modelFilename ??
          (sameFamily ? source?.modelFilename : undefined) ??
          modelOptions(family)[0],
        modelOptions(family),
        "model file for this family",
      )
    : undefined;
  if (fields.model && (!family || fields.model !== modelLibrary[family].model))
    return bad("The model must match the gemstone family.");
  const palette = {
    ...((sameFamily ? source?.palette : undefined) ?? sample.palette),
  };
  if (fields.palette !== undefined) {
    const input = object(fields.palette);
    for (const k of ["base", "deep", "light", "glow"] as const) {
      if (
        typeof input[k] !== "string" ||
        !/^#[\da-f]{6}$/i.test(input[k] as string)
      )
        return bad("Choose valid six-digit palette colours.");
      palette[k] = input[k] as string;
    }
  }
  const values =
    fields.viewer !== undefined
      ? object(fields.viewer)
      : (source?.viewer ?? defaultViewer);
  const viewer = {
    autoRotate: flag(values.autoRotate, true),
    speed: boundedNumber(values.speed ?? 1, 0.25, 2, "rotation speed"),
    zoom: boundedNumber(values.zoom ?? 1, 0.7, 1.3, "viewer scale"),
  };
  const verificationUrl = text(
    fields,
    "verificationUrl",
    previous?.verificationUrl || "",
    1000,
  );
  if (verificationUrl) {
    try {
      const u = new URL(verificationUrl);
      if (u.protocol !== "https:" || u.username || u.password)
        throw new Error();
    } catch {
      return bad("Enter an HTTPS laboratory verification address.");
    }
  }
  const date = new Date().toISOString();
  const cert = choice<CertificateState>(
    fields.certificationStatus ??
      previous?.certificationStatus ??
      (previous?.certificate ? "Report on file" : "Unconfirmed"),
    certificateStates,
    "certification status",
  );
  const salesMode = choice(
    fields.salesMode ?? source?.salesMode ?? "Price on request",
    salesModes,
    "sales mode",
  );
  const inputPrices =
    fields.prices === undefined ? source?.prices || {} : object(fields.prices);
  const prices: Record<string, string> = {};
  for (const c of ["USD", "LKR"]) {
    const n = text(inputPrices, c, "", 16);
    if (n && (!/^\d{1,12}(\.\d{1,2})?$/.test(n) || Number(n) <= 0))
      return bad("Enter a positive " + c + " price.");
    if (n) prices[c] = n;
  }
  if (
    publication === "Published" &&
    salesMode === "Fixed price" &&
    !Object.keys(prices).length
  )
    return bad("Enter at least one LKR or USD selling price.");
  const rawAttributes =
    fields.attributes === undefined
      ? source?.attributes || {}
      : object(fields.attributes);
  const attributes: Record<string, string> = Object.create(null);
  if (Object.keys(rawAttributes).length > 120)
    return bad("Too many attributes.");
  for (const key of Object.keys(rawAttributes)) {
    if (
      !key.trim() ||
      key.length > 100 ||
      ["__proto__", "constructor", "prototype"].includes(key)
    )
      return bad("Check the attribute label.");
    const v = text(rawAttributes, key, "", 1800);
    if (v) attributes[key.trim()] = v;
  }
  const rawStones =
    fields.stones === undefined ? source?.stones || [] : parsed(fields.stones);
  if (!Array.isArray(rawStones) || rawStones.length > 60)
    return bad("Check the jewellery stone entries.");
  const stones = rawStones
    .map((v) => {
      const obj = object(v);
      return {
        name: text(obj, "name", "", 100),
        role: text(obj, "role", "", 64),
        weight: text(obj, "weight", "", 40),
        count: text(obj, "count", "", 20),
      };
    })
    .filter((v) => Object.values(v).some(Boolean));
  const linkedStudy = get("linkedStudy", 110);
  if (linkedStudy && linkedStudy !== slugify(linkedStudy))
    return bad("Select a valid educational profile.");
  let jobs = previous?.extractionJobs || [];
  if (fields.extractionJobs !== undefined) {
    const value = parsed(fields.extractionJobs);
    if (
      !Array.isArray(value) ||
      value.length > 30 ||
      value.some((v) => typeof v !== "string" || !/^[a-f0-9-]{36}$/.test(v))
    )
      return bad("Invalid extraction job references.");
    jobs = Array.from(new Set(value));
  }
  return {
    productId: previous?.productId || newId,
    verificationUrl,
    salesMode,
    prices,
    attributes,
    linkedStudy,
    stones,
    delivery: get("delivery", 800),
    category: get("category", 100),
    certificatePublic: flag(
      fields.certificatePublic,
      previous?.certificatePublic ?? false,
    ),
    extractionJobs: jobs,
    name,
    reference,
    slug,
    family,
    productType: choice(
      fields.productType ?? source?.productType ?? "Gemstone",
      ["Gemstone", "Fine Jewellery"] as const,
      "product type",
    ),
    weight: weight ? weight + " ct" : "",
    colour,
    cut: get("cut", 80),
    origin: get("origin"),
    status,
    publicationStatus: copy ? "Draft" : publication,
    featured: flag(fields.featured, previous?.featured ?? false),
    treatment: get("treatment") || null,
    certification:
      text(fields, "certification", previous?.certification ?? "") || null,
    certificationStatus: cert,
    reportDetails: text(
      fields,
      "reportDetails",
      previous?.reportDetails ?? "",
      1000,
    ),
    laboratory: text(fields, "laboratory", previous?.laboratory ?? ""),
    reportNumber: text(fields, "reportNumber", previous?.reportNumber ?? ""),
    blurb: get("blurb", 1400),
    internalNotes: text(
      fields,
      "internalNotes",
      previous?.internalNotes ?? "",
      3000,
    ),
    model: family ? modelLibrary[family].model : "",
    modelFilename,
    palette,
    viewer,
    createdAt: previous?.createdAt ?? (previous ? undefined : date),
    updatedAt: date,
    revision: (previous?.revision ?? 0) + 1,
  };
}
export async function edit(req: Request, store: Store, slug?: string) {
  const deleting = req.method === "DELETE";
  const { fields, media } = deleting
    ? {
        fields: {} as Fields,
        media: {} as Awaited<ReturnType<typeof readListingRequest>>["media"],
      }
    : await readListingRequest(req);
  const assets = Object.values(media);
  let old: RecordGem | undefined,
    saved: RecordGem | undefined,
    remaining: RecordGem[] = [];
  const id = crypto.randomUUID();
  const sourceSlug =
    slug ||
    (typeof fields.duplicateFrom === "string"
      ? fields.duplicateFrom
      : undefined);
  const before = sourceSlug
    ? (await store.list()).find((g) => g.slug === sourceSlug)
    : undefined;
  if (fields.extractionJobs !== undefined) {
    const ids = parsed(fields.extractionJobs);
    if (
      !Array.isArray(ids) ||
      ids.length > 30 ||
      ids.some((id) => typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id))
    )
      return bad("Check extraction jobs.");
    const reviews = await Promise.all(
      ids.map((id) =>
        store.readDocument<{
          status: string;
          kind?: string;
          mode?: string;
        } | null>("extraction." + id, null),
      ),
    );
    // A local transcript can be retained as provenance when staff save the
    // checked product form. The scan itself keeps its original review status.
    if (
      reviews.some(
        (j, i) =>
          j?.status !== "reviewed" &&
          !(
            j?.status === "review" &&
            j.kind === "certificate" &&
            j.mode === "local" &&
            (fields.acceptLocalCertificateSources === true ||
              before?.extractionJobs?.includes(ids[i]))
          ),
      )
    )
      return bad("Review the extraction before linking it to a product.");
  }
  const gallery: ProductMediaItem[] | undefined =
    fields.gallery !== undefined
      ? await validateGallery(parsed(fields.gallery), store, before)
      : fields.duplicateFrom && before?.gallery
        ? before.gallery.filter((m) => m.kind !== "certificate")
        : undefined;
  try {
    for (const a of assets) await store.put(a.id, a.upload);
    await withGalleryAssets(gallery, store, () =>
      store.mutate((rows) => {
        old = slug ? rows.find((r) => r.slug === slug) : undefined;
        const sample = slug ? demos.find((d) => d.slug === slug) : undefined;
        if (slug && !old && !sample)
          throw new ApiError(404, "This gemstone no longer exists.");
        const base = old ?? sample;
        if (base)
          checkRevision(
            deleting
              ? (new URL(req.url).searchParams.get("revision") ?? undefined)
              : fields.revision,
            base,
          );
        if (sample) {
          if (
            deleting ||
            assets.length ||
            Object.keys(fields).some(
              (k) => !["revision", "publicationStatus"].includes(k),
            )
          )
            throw new ApiError(
              422,
              "Examples can be shown or withdrawn. Add a separate record for a physical gemstone.",
            );
          saved = {
            ...sample,
            publicationStatus: choice(
              fields.publicationStatus,
              ["Draft", "Published"] as const,
              "visibility",
            ),
            ...changed(base!),
          };
        } else if (deleting) {
          saved = undefined;
        } else {
          const copy = fields.duplicateFrom
            ? rows.find((r) => r.slug === fields.duplicateFrom)
            : undefined;
          if (fields.duplicateFrom && !copy)
            throw new ApiError(404, "The source record is unavailable.");
          if (copy?.demo)
            return bad("Add a separate record for a physical gemstone.");
          if (copy) {
            if (slug) return bad("Duplicate as a new record.");
            checkRevision(fields.sourceRevision, copy);
          }
          saved = makeRecord(fields, old, copy, id);
          for (const kind of mediaKinds) {
            const remove = flag(fields["remove_" + kind]);
            const existing =
              old?.[kind] ??
              (kind === "certificate" ? undefined : copy?.[kind]);
            if (remove && media[kind])
              return bad("Choose either replace or remove for each file.");
            saved[kind] = media[kind]
              ? "/api/media/" + media[kind]!.id
              : remove
                ? undefined
                : existing;
          }
          if (gallery !== undefined) {
            saved.gallery = gallery;
            saved.photo = gallery.find((m) => m.kind === "photo")?.url;
            saved.video = gallery.find((m) => m.kind === "video")?.url;
            saved.certificate = gallery.find(
              (m) => m.kind === "certificate",
            )?.url;
          } else if (old?.gallery) saved.gallery = old.gallery;
          if (saved.publicationStatus === "Published") {
            if (!saved.name || !saved.photo)
              return bad(
                "Publishing requires a product name and an original cover photograph.",
              );
            if (!old && !copy && !fields.productType && !fields.family)
              return bad("Select a product type.");
          }
          if (
            saved.certificationStatus === "Report on file" &&
            !saved.certificate &&
            !saved.reportNumber
          )
            return bad(
              "Add the report number or certificate file for a report on file.",
            );
          if (
            rows.some(
              (g) =>
                g !== old &&
                (g.slug === saved!.slug ||
                  g.reference.toUpperCase() === saved!.reference),
            )
          )
            throw new ApiError(409, "This reference or slug already exists.");
        }
        remaining = old
          ? rows.flatMap((r) => (r === old ? (saved ? [saved] : []) : [r]))
          : saved
            ? [saved, ...rows]
            : rows;
        return remaining;
      }),
    );
  } catch (e) {
    await Promise.allSettled(assets.map((a) => store.remove(a.id)));
    throw e;
  }
  await removeDetached(store, old, saved, remaining);
  return saved;
}
export async function changeAvailability(req: Request, store: Store) {
  const fields = await jsonBody(req);
  const status = choice(
    fields.status,
    availabilityOptions.slice(1) as GemAvailability[],
    "availability",
  );
  const items = fields.items;
  if (!Array.isArray(items) || !items.length || items.length > 100)
    return bad("Select between one and 100 inventory records.");
  const selected = new Map<string, unknown>();
  for (const item of items) {
    if (
      !item ||
      typeof item.slug !== "string" ||
      !Number.isInteger(item.revision) ||
      selected.has(item.slug)
    )
      return bad("Check the selected records.");
    selected.set(item.slug, item.revision);
  }
  await store.mutate((rows) => {
    for (const [slug, version] of selected) {
      const row = rows.find((g) => g.slug === slug && !g.demo);
      if (!row)
        throw new ApiError(404, "A selected inventory record is unavailable.");
      checkRevision(version, row);
    }
    return rows.map((g) =>
      selected.has(g.slug)
        ? {
            ...g,
            status,
            publicationStatus: g.publicationStatus ?? "Published",
            ...changed(g),
          }
        : g,
    );
  });
  return items.length;
}
