import { isPublished } from "../data/gemstones";
import {
  mediaAccept,
  productMediaItems,
  productMediaKinds,
  publicGallery,
  uploadSizeLimit,
  type LibraryAsset,
  type ProductMediaItem,
  type ProductMediaKind,
} from "../data/product-media";
import { bounded } from "./security";
import { ApiError, type RecordGem, type Store } from "./storage";

type Asset = Omit<LibraryAsset, "linked" | "legacy"> & {
  thumbnailBytes?: number;
  deleting?: boolean;
};
type Hold = { ids: string[]; until: number };
type Library = { items: Record<string, Asset>; holds: Record<string, Hold> };
const documentKey = "product-assets";
const empty: Library = { items: {}, holds: {} };
const route = "/api/product-assets/";
const kindIs = (v: unknown): v is ProductMediaKind =>
  productMediaKinds.includes(v as ProductMediaKind);
const idPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|mp4|webm|pdf)$/;
const mime: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
  pdf: "application/pdf",
};
const thumbKey = (id: string) => "thumb-" + id + ".webp";
const fail = (status: number, message: string): never => {
  throw new ApiError(status, message);
};
const response = (item: unknown, status = 200) =>
  Response.json(item, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
function safeLabel(value: unknown, fallback: string) {
  if (value === undefined || value === "") return fallback;
  if (
    typeof value !== "string" ||
    value.length > 180 ||
    /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value)
  )
    return fail(422, "Choose a shorter, readable media label.");
  return value.trim() || fallback;
}
/** Recognize the container from its bytes. User filenames and supplied MIME types do not authorize an upload. */
export function mediaExtension(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer),
    word = (offset: number, n: number) =>
      String.fromCharCode(...bytes.subarray(offset, offset + n));
  if (bytes.length < 12) return "";
  const view = new DataView(buffer);
  if (
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    bytes[bytes.length - 2] === 0xff &&
    bytes[bytes.length - 1] === 0xd9
  )
    return "jpg";
  if (
    bytes.length >= 45 &&
    word(0, 8) === "\x89PNG\r\n\x1a\n" &&
    view.getUint32(8) === 13 &&
    word(12, 4) === "IHDR" &&
    view.getUint32(16) > 0 &&
    view.getUint32(20) > 0 &&
    word(bytes.length - 8, 4) === "IEND"
  )
    return "png";
  if (
    word(0, 4) === "RIFF" &&
    word(8, 4) === "WEBP" &&
    view.getUint32(4, true) + 8 === bytes.length &&
    ["VP8 ", "VP8L", "VP8X"].includes(word(12, 4))
  )
    return "webp";
  if (
    /^%PDF-\d\.\d/.test(word(0, 8)) &&
    word(Math.max(0, bytes.length - 1024), 1024).includes("%%EOF")
  )
    return "pdf";
  if (word(4, 4) === "ftyp") {
    const size = view.getUint32(0);
    if (size < 16 || size > bytes.length) return "";
    const brands = [word(8, 4)];
    for (let i = 16; i + 4 <= Math.min(size, 256); i += 4)
      brands.push(word(i, 4));
    if (brands.includes("qt  ")) return "";
    if (
      brands.some((b) =>
        /^(isom|iso[2-9]|mp41|mp42|avc1|M4V |MSNV|dash)$/.test(b),
      )
    )
      return "mp4";
  }
  if (
    view.getUint32(0) === 0x1a45dfa3 &&
    word(0, Math.min(bytes.length, 256)).includes("webm")
  )
    return "webm";
  return "";
}
function publicItem(asset: ProductMediaItem): ProductMediaItem {
  return {
    url: asset.url,
    kind: asset.kind,
    label: asset.label,
    ...(asset.thumbnail ? { thumbnail: asset.thumbnail } : {}),
    ...(asset.kind === "certificate" ? { public: asset.public === true } : {}),
  };
}
const galleryOf = (row: RecordGem) => productMediaItems(row);
function countLinks(rows: RecordGem[]) {
  const counts = new Map<string, number>();
  for (const row of rows)
    for (const url of new Set(galleryOf(row).map((f) => f.url)))
      counts.set(url, (counts.get(url) ?? 0) + 1);
  return counts;
}
export async function validateGallery(
  input: unknown,
  store: Store,
  previous?: RecordGem,
): Promise<ProductMediaItem[]> {
  if (typeof input === "string") {
    try {
      input = JSON.parse(input);
    } catch {
      return fail(422, "Invalid product media list.");
    }
  }
  if (!Array.isArray(input) || input.length > 100)
    return fail(422, "Use up to 100 files per product.");
  const { items } = await store.readDocument(documentKey, empty);
  const previousItems = previous ? galleryOf(previous) : [];
  const seen = new Set<string>();
  return input.map((row) => {
    if (
      !row ||
      typeof row !== "object" ||
      typeof row.url !== "string" ||
      !kindIs(row.kind) ||
      (row.public !== undefined && typeof row.public !== "boolean")
    )
      return fail(422, "Invalid product media entry.");
    if (seen.has(row.url))
      return fail(422, "Each file may appear once in a product gallery.");
    seen.add(row.url);
    let asset: ProductMediaItem | undefined;
    if (row.url.startsWith(route)) {
      const id = row.url.slice(route.length);
      const stored = idPattern.test(id) ? items[id] : undefined;
      if (stored && !stored.deleting) asset = stored;
    } else if (row.url.startsWith("/api/media/"))
      asset = previousItems.find((entry) => entry.url === row.url);
    if (!asset || asset.kind !== row.kind)
      return fail(
        422,
        "This file is unavailable or belongs to another media category.",
      );
    return publicItem({
      ...asset,
      label: safeLabel(row.label, asset.label),
      public: asset.kind === "certificate" && row.public === true,
    });
  });
}
/** Prevent deletion between validation and the durable inventory write. Leases expire after an interrupted request. */
export async function withGalleryAssets<T>(
  items: ProductMediaItem[] | undefined,
  store: Store,
  save: () => Promise<T>,
): Promise<T> {
  const ids =
    items
      ?.filter((item) => item.url.startsWith(route))
      .map((item) => item.url.slice(route.length)) ?? [];
  if (!ids.length) return save();
  const token = crypto.randomUUID();
  await store.updateDocument(documentKey, empty, (lib) => {
    if (
      ids.some(
        (id) => !idPattern.test(id) || !lib.items[id] || lib.items[id].deleting,
      )
    )
      return fail(
        409,
        "A file changed before saving. Reopen the media library.",
      );
    const holds = Object.fromEntries(
      Object.entries(lib.holds).filter(([, h]) => h.until > Date.now()),
    );
    return {
      ...lib,
      holds: { ...holds, [token]: { ids, until: Date.now() + 10 * 60 * 1000 } },
    };
  });
  try {
    return await save();
  } finally {
    // An unsuccessful release self-expires and cannot invalidate a committed edit.
    await store
      .updateDocument(documentKey, empty, (lib) => {
        const holds = { ...lib.holds };
        delete holds[token];
        return { ...lib, holds };
      })
      .catch(() => {});
  }
}
async function upload(req: Request, store: Store) {
  const type = req.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data;/i.test(type))
    return fail(415, "Use a multipart file upload.");
  const body = await bounded(req, uploadSizeLimit + 1024 * 1024 + 64 * 1024);
  let form: FormData;
  try {
    form = await new Response(body, {
      headers: { "Content-Type": type },
    }).formData();
  } catch {
    return fail(400, "Invalid media upload.");
  }
  const file = form.get("file"),
    kind = form.get("kind"),
    thumb = form.get("thumbnail");
  if (
    !kindIs(kind) ||
    !file ||
    typeof file === "string" ||
    !file.size ||
    form.getAll("file").length !== 1
  )
    return fail(422, "Choose a media category and one file.");
  if (file.size > uploadSizeLimit)
    return fail(413, "Each original file must be 20 MB or smaller.");
  const bytes = await file.arrayBuffer(),
    ext = mediaExtension(bytes);
  if (!ext || !mediaAccept[kind].split(",").includes(mime[ext]))
    return fail(
      415,
      "Unsupported or incomplete file. Select an original JPEG, PNG, WebP, MP4, WebM or PDF suitable for this category.",
    );
  const preview =
    thumb && typeof thumb !== "string" ? await thumb.arrayBuffer() : null;
  if (
    thumb &&
    (kind === "certificate" ||
      !preview ||
      preview.byteLength > 1024 * 1024 ||
      mediaExtension(preview) !== "webp")
  )
    return fail(415, "Use a WebP thumbnail up to 1 MB.");
  const id = crypto.randomUUID() + "." + ext;
  const original = file.name.split(/[\\/]/).at(-1) || "Original file";
  const label = safeLabel(
    form.get("label") || original.slice(0, 150),
    "Original file",
  );
  const asset: Asset = {
    id,
    kind,
    mime: mime[ext],
    url: route + id,
    label,
    bytes: file.size,
    createdAt: new Date().toISOString(),
    ...(preview
      ? {
          thumbnail: route + id + "?thumbnail=1",
          thumbnailBytes: preview.byteLength,
        }
      : {}),
  };
  try {
    await store.put(id, { mime: asset.mime, bytes });
    if (preview)
      await store.put(thumbKey(id), { mime: "image/webp", bytes: preview });
    await store.updateDocument(documentKey, empty, (lib) => ({
      ...lib,
      items: { ...lib.items, [id]: asset },
    }));
  } catch (err) {
    await Promise.allSettled([
      store.remove(id),
      ...(preview ? [store.remove(thumbKey(id))] : []),
    ]);
    throw err;
  }
  return response({ asset: { ...asset, linked: 0 } }, 201);
}
async function remove(id: string, store: Store) {
  if (!idPattern.test(id)) return fail(404, "File not found.");
  // Mark before checking product references so an overlapping attach must finish or retry.
  await store.updateDocument(documentKey, empty, (lib) => {
    if (!lib.items[id]) return fail(404, "File not found.");
    if (
      Object.values(lib.holds).some(
        (h) => h.until > Date.now() && h.ids.includes(id),
      )
    )
      return fail(409, "A product is being saved with this file. Try again.");
    return {
      ...lib,
      items: { ...lib.items, [id]: { ...lib.items[id], deleting: true } },
    };
  });
  if (
    (await store.list()).some((row) =>
      galleryOf(row).some((f) => f.url === route + id),
    )
  ) {
    await store.updateDocument(documentKey, empty, (lib) => ({
      ...lib,
      items: { ...lib.items, [id]: { ...lib.items[id], deleting: false } },
    }));
    return fail(
      409,
      "Remove this file from every linked product before deleting it.",
    );
  }
  await Promise.all([store.remove(id), store.remove(thumbKey(id))]);
  await store.updateDocument(documentKey, empty, (lib) => {
    const items = { ...lib.items };
    delete items[id];
    return { ...lib, items };
  });
  return response({ ok: true });
}
async function library(url: URL, store: Store) {
  const [lib, rows] = await Promise.all([
    store.readDocument(documentKey, empty),
    store.list(),
  ]);
  const linked = countLinks(rows);
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const kind = url.searchParams.get("kind");
  const items: LibraryAsset[] = Object.values(lib.items).map((a) => ({
    ...a,
    linked: linked.get(a.url) ?? 0,
  }));
  // Earlier uploads remain managed through their original inventory records.
  const legacy = new Map<string, ProductMediaItem>();
  for (const row of rows)
    for (const item of galleryOf(row))
      if (item.url.startsWith("/api/media/")) legacy.set(item.url, item);
  for (const item of legacy.values()) {
    const id = item.url.split("/").at(-1)!;
    items.push({
      ...item,
      id,
      linked: linked.get(item.url) ?? 0,
      legacy: true,
      createdAt: "",
      bytes: 0,
      mime: mime[id.split(".").at(-1)!] ?? "",
    });
  }
  const matches = items
    .filter(
      (a) =>
        (!kind || a.kind === kind) &&
        (!query || a.label.toLowerCase().includes(query)),
    )
    .sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) ||
        a.label.localeCompare(b.label),
    );
  const pages = Math.max(1, Math.ceil(matches.length / 24)),
    page = Math.min(
      pages,
      Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10) || 1),
    );
  return response({
    items: matches.slice((page - 1) * 24, page * 24),
    total: matches.length,
    page,
    pages,
  });
}
async function serve(req: Request, id: string, store: Store, admin: boolean) {
  if (!idPattern.test(id)) return fail(404, "File not found.");
  const lib = await store.readDocument(documentKey, empty),
    asset = lib.items[id];
  if (!asset) return fail(404, "File not found.");
  if (
    !admin &&
    !(await store.list()).some(
      (row) =>
        !row.demo &&
        isPublished(row) &&
        publicGallery(galleryOf(row)).some(
          (item) => item.url === asset.url && item.kind === asset.kind,
        ),
    )
  )
    return fail(404, "File not found.");
  const params = new URL(req.url).searchParams;
  const thumb = params.get("thumbnail") === "1";
  if (thumb && !asset.thumbnail) return fail(404, "Thumbnail not found.");
  const length = thumb ? asset.thumbnailBytes! : asset.bytes;
  const headers = new Headers({
    "Content-Type": thumb ? "image/webp" : asset.mime,
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox; default-src 'none'",
  });
  if (params.has("download"))
    headers.set(
      "Content-Disposition",
      'attachment; filename="original.' + id.split(".").at(-1) + '"',
    );
  const range = req.headers.get("range");
  let start = 0,
    end = length - 1;
  if (range) {
    const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
    start = parts?.[1]
      ? Number(parts[1])
      : Math.max(0, length - Number(parts?.[2]));
    end =
      parts?.[1] && parts[2]
        ? Math.min(length - 1, Number(parts[2]))
        : length - 1;
    if (
      !parts ||
      (!parts[1] && !parts[2]) ||
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start > end ||
      start >= length
    ) {
      headers.set("Content-Range", "bytes */" + length);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${length}`);
  }
  headers.set("Content-Length", String(end - start + 1));
  let data: ArrayBuffer | null = null;
  if (req.method !== "HEAD") {
    const original = await store.read(thumb ? thumbKey(id) : id);
    if (!original) return fail(404, "File not found.");
    data = range ? original.slice(start, end + 1) : original;
  }
  return new Response(data, { status: range ? 206 : 200, headers });
}
export async function productMediaApi(
  req: Request,
  store: Store,
  admin: boolean,
): Promise<Response> {
  const url = new URL(req.url),
    path = url.pathname.replace(/\/$/, "");
  if (path.startsWith(route) && (req.method === "GET" || req.method === "HEAD"))
    return serve(req, path.slice(route.length), store, admin);
  if (!admin) return fail(401, "Sign in to manage original media.");
  if (path === "/api/admin/assets") {
    if (req.method === "GET") return library(url, store);
    if (req.method === "POST") return upload(req, store);
  } else if (path.startsWith("/api/admin/assets/") && req.method === "DELETE")
    return remove(path.slice("/api/admin/assets/".length), store);
  return fail(405, "Unsupported media action.");
}
