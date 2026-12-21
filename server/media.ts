import { isPublished } from "../data/gemstones";
import { modelFileError } from "../lib/model-file";
import { ApiError, type Store, type Upload, type RecordGem } from "./storage";
import { bounded, jsonBody } from "./security";
export const mediaKinds = [
  "photo",
  "video",
  "certificate",
  "modelUpload",
] as const;
export type MediaKind = (typeof mediaKinds)[number];
const formats: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
  mp4: "video/mp4",
  webm: "video/webm",
  glb: "model/gltf-binary",
};
function extension(data: ArrayBuffer) {
  const bytes = new Uint8Array(data);
  const chars = (a: number, b: number) =>
    new TextDecoder("latin1").decode(bytes.subarray(a, b));
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg";
  if (
    [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => v === bytes[i]) &&
    chars(12, 16) === "IHDR"
  )
    return "png";
  if (chars(0, 4) === "RIFF" && chars(8, 12) === "WEBP") return "webp";
  if (chars(0, 5) === "%PDF-") return "pdf";
  if (
    chars(4, 8) === "ftyp" &&
    /isom|iso[2-9]|mp4[12]|avc1|M4V |MSNV|dash/.test(chars(8, 72))
  )
    return "mp4";
  if (
    [26, 69, 223, 163].every((v, i) => v === bytes[i]) &&
    chars(0, 256).includes("webm")
  )
    return "webm";
  if (chars(0, 4) === "glTF") return "glb";
  return "";
}
export async function readListingRequest(req: Request) {
  const type = req.headers.get("content-type") || "";
  const media: Partial<Record<MediaKind, { id: string; upload: Upload }>> = {};
  if (!/^multipart\/form-data;/i.test(type))
    return { fields: await jsonBody(req, 24000), media };
  const bytes = await bounded(req, 20 * 1024 * 1024);
  let form: FormData;
  try {
    form = await new Response(bytes, {
      headers: { "content-type": type },
    }).formData();
  } catch {
    throw new ApiError(400, "Invalid media form.");
  }
  const fields: Record<string, unknown> = Object.create(null);
  for (const [key, value] of form) {
    if (typeof value === "string") {
      fields[key] = value;
      continue;
    }
    if (!value.size) {
      if (value.name) throw new ApiError(422, "The selected file is empty.");
      continue;
    }
    const kind = key as MediaKind;
    if (!mediaKinds.includes(kind) || media[kind])
      throw new ApiError(422, "Choose one file per media field.");
    const data = await value.arrayBuffer(),
      ext = extension(data),
      mime = formats[ext];
    const allowed =
      kind === "modelUpload"
        ? ext === "glb"
        : kind === "certificate"
          ? mime?.startsWith("image/") || ext === "pdf"
          : mime?.startsWith(kind === "photo" ? "image/" : "video/");
    if (!allowed)
      throw new ApiError(
        415,
        "Unsupported file for " +
          (kind === "modelUpload" ? "3D model" : kind) +
          ".",
      );
    if (kind === "modelUpload") {
      const issue = modelFileError(data);
      if (issue) throw new ApiError(415, issue);
    }
    media[kind] = {
      id: crypto.randomUUID() + "." + ext,
      upload: { bytes: data, mime },
    };
  }
  return { fields, media };
}
export async function removeDetached(
  store: Store,
  before: RecordGem | undefined,
  after: RecordGem | undefined,
  remaining: RecordGem[],
) {
  if (!before) return;
  const unused = mediaKinds
    .map((k) => (before[k] && before[k] !== after?.[k] ? before[k] : null))
    .filter(
      (url): url is string =>
        !!url &&
        !remaining.some((row) => mediaKinds.some((k) => row[k] === url)),
    );
  await Promise.allSettled(
    unused
      .filter(
        (url) =>
          url.startsWith("/api/media/") &&
          !remaining.some((g) => g.gallery?.some((m) => m.url === url)),
      )
      .map((url) => store.remove(url.split("/").pop()!)),
  );
}
export async function serveMedia(
  req: Request,
  store: Store,
  id: string,
  admin: boolean,
) {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp|mp4|webm|pdf|glb)$/.test(id))
    throw new ApiError(404, "Media not found.");
  const url = "/api/media/" + id,
    rows = await store.list();
  const cert = rows.some(
    (g) =>
      g.certificate === url ||
      g.gallery?.some((m) => m.kind === "certificate" && m.url === url),
  );
  const visible = rows.some(
    (g) =>
      (admin || isPublished(g)) &&
      (g.gallery?.some(
        (m) => m.url === url && (admin || m.kind !== "certificate" || m.public),
      ) ||
        (!cert &&
          ([g.photo, g.video].includes(url) ||
            (admin && g.modelUpload === url))) ||
        (g.certificate === url &&
          (admin || (!g.gallery && g.certificatePublic)))),
  );
  if (!visible) throw new ApiError(404, "Media not found.");
  const bytes = await store.read(id);
  if (!bytes) throw new ApiError(404, "Media not found.");
  const ext = id.split(".")[1],
    headers = new Headers({
      "Content-Type": formats[ext],
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });
  if (cert)
    headers.set(
      "Content-Disposition",
      (new URL(req.url).searchParams.get("preview") === "1"
        ? "inline"
        : "attachment") +
        '; filename="certificate.' +
        ext +
        '"',
    );
  const n = bytes.byteLength,
    range = req.headers.get("range");
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    const from = m?.[1] ? Number(m[1]) : Math.max(0, n - Number(m?.[2]));
    const to = m?.[1] && m[2] ? Math.min(n - 1, Number(m[2])) : n - 1;
    if (
      !m ||
      (!m[1] && !m[2]) ||
      from > to ||
      from >= n ||
      !Number.isSafeInteger(from)
    )
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": "bytes */" + n },
      });
    headers.set("Content-Range", "bytes " + from + "-" + to + "/" + n);
    headers.set("Content-Length", String(to - from + 1));
    return new Response(
      req.method === "HEAD" ? null : bytes.slice(from, to + 1),
      { status: 206, headers },
    );
  }
  headers.set("Content-Length", String(n));
  return new Response(req.method === "HEAD" ? null : bytes, { headers });
}
