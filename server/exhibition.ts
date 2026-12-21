import { exhibition, type Exhibit } from "../data/exhibition";
import { exhibitFileError } from "../components/hero/exhibition-media";
import { bounded, jsonBody } from "./security";
import { ApiError, type Store, type Upload } from "./storage";

const key = "educational-exhibition";
const mediaPrefix = "/api/exhibition-media/";
const mediaFields = ["model", "alternate", "poster"] as const;
type MediaField = (typeof mediaFields)[number];
type Pending = Partial<Record<MediaField, { id: string; upload: Upload }>>;
const cache = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const send = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: cache });
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ApiError(422, message);
}
const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
function text(value: unknown, max: number, label: string, required = true) {
  check(
    typeof value === "string" &&
      value.trim().length <= max &&
      (!required || !!value.trim()),
    "Check " + label + ".",
  );
  return value.trim();
}
function number(value: unknown, min: number, max: number, label: string) {
  check(
    typeof value === "number" &&
      Number.isFinite(value) &&
      value >= min &&
      value <= max,
    "Check " + label + ".",
  );
  return value;
}
function referenceUrl(value: unknown) {
  const source = text(value, 512, "scientific reference URL");
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    throw new ApiError(422, "Enter a valid HTTPS scientific reference URL.");
  }
  check(
    url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.hostname.includes("."),
    "Enter an HTTPS scientific reference URL.",
  );
  return source;
}
function profile(
  input: unknown,
  previous?: Exhibit["profile"],
): Exhibit["profile"] {
  check(obj(input), "Enter an educational profile.");
  const source = referenceUrl(input.source);
  const rawRefs = input.references ?? previous?.references ?? {};
  check(
    obj(rawRefs) && Object.keys(rawRefs).length <= 12,
    "Check section references.",
  );
  const references = Object.fromEntries(
    Object.entries(rawRefs).map(([label, urls]) => {
      check(
        Array.isArray(urls) && urls.length <= 10,
        "Use up to ten references per section.",
      );
      return [text(label, 80, "section title"), urls.map(referenceUrl)];
    }),
  );
  check(
    obj(input.properties) && Object.keys(input.properties).length <= 60,
    "Check the educational properties.",
  );
  const properties = Object.fromEntries(
    Object.entries(input.properties).map(([k, v]) => [
      text(k, 90, "property name"),
      text(v, 1800, "property value"),
    ]),
  );
  return {
    ...previous,
    name: text(input.name, 100, "name"),
    species: text(input.species, 160, "species", false),
    group: text(input.group, 160, "group", false),
    colours: text(input.colours, 600, "colour", false),
    description: text(input.description, 2400, "description"),
    properties,
    references,
    source,
  };
}
async function payload(req: Request) {
  const uploads: Pending = {};
  const type = req.headers.get("content-type") ?? "";
  if (!type.startsWith("multipart/form-data;"))
    return { fields: await jsonBody(req, 96000), uploads };
  const bytes = await bounded(req, 22 * 1024 * 1024);
  let form: FormData;
  try {
    form = await new Response(bytes, {
      headers: { "content-type": type },
    }).formData();
  } catch {
    throw new ApiError(400, "Invalid media upload.");
  }
  const record = form.get("entry");
  check(
    typeof record === "string" && record.length < 96000,
    "Include the educational entry.",
  );
  let fields;
  try {
    fields = JSON.parse(record);
  } catch {
    throw new ApiError(422, "Invalid educational entry.");
  }
  check(obj(fields), "Invalid educational entry.");
  for (const [field, file] of form) {
    if (field === "entry") continue;
    const slot = field as MediaField;
    check(
      mediaFields.includes(slot) && typeof file !== "string" && !uploads[slot],
      "Choose one file per media field.",
    );
    const png = slot === "poster";
    const error = await exhibitFileError(file, png);
    if (error) throw new ApiError(415, error);
    const buffer = await file.arrayBuffer();
    uploads[slot] = {
      id: crypto.randomUUID() + (png ? ".png" : ".glb"),
      upload: { bytes: buffer, mime: png ? "image/png" : "model/gltf-binary" },
    };
  }
  return { fields, uploads };
}
function updateEntry(
  fields: Record<string, unknown>,
  previous: Exhibit | undefined,
  uploads: Pending,
): Exhibit {
  const slug = text(fields.slug ?? previous?.slug, 90, "study slug");
  check(
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) &&
      (!previous || slug === previous.slug),
    "Use an immutable lowercase study slug.",
  );
  const p = profile(fields.profile ?? previous?.profile, previous?.profile);
  function media(slot: MediaField) {
    if (uploads[slot]) return mediaPrefix + uploads[slot].id;
    return previous?.[slot];
  }
  const model = media("model"),
    poster = media("poster");
  check(model && poster, "Provide the primary GLB and matching PNG preview.");
  const visible = fields.visible ?? previous?.visible ?? false;
  check(typeof visible === "boolean", "Choose a visibility setting.");
  return {
    slug,
    profile: p,
    name: p.name,
    colour: p.colours,
    family: p.group || p.species,
    model,
    poster,
    alternate: media("alternate"),
    visible,
    yaw: number(fields.yaw ?? previous?.yaw ?? 0, -Math.PI, Math.PI, "yaw"),
    tilt: number(fields.tilt ?? previous?.tilt ?? 0, -Math.PI, Math.PI, "tilt"),
    scale: number(
      fields.scale ?? previous?.scale ?? 1,
      0.35,
      1.5,
      "model scale",
    ),
    cameraX: number(
      fields.cameraX ?? previous?.cameraX ?? 0,
      -5,
      5,
      "horizontal camera position",
    ),
    cameraY: number(
      fields.cameraY ?? previous?.cameraY ?? 0,
      -5,
      5,
      "vertical camera position",
    ),
    revision: (previous?.revision ?? 0) + 1,
  };
}

export async function exhibitionApi(
  req: Request,
  store: Store,
  admin: boolean,
): Promise<Response> {
  const path = new URL(req.url).pathname;
  const rows = () => store.readDocument<Exhibit[]>(key, exhibition);
  if (path.startsWith(mediaPrefix)) {
    const id = path.slice(mediaPrefix.length);
    if (!["HEAD", "GET"].includes(req.method))
      throw new ApiError(405, "Method not allowed.");
    if (
      !/^[a-f0-9-]{36}\.(png|glb)$/.test(id) ||
      !(await rows()).some(
        (e) => (admin || e.visible) && mediaFields.some((k) => e[k] === path),
      )
    )
      throw new ApiError(404, "Exhibition media not found.");
    const bytes = await store.read(id);
    if (!bytes) throw new ApiError(404, "Exhibition media not found.");
    return new Response(req.method === "HEAD" ? null : bytes, {
      headers: {
        ...cache,
        "Content-Type": id.endsWith(".png") ? "image/png" : "model/gltf-binary",
        "Content-Length": String(bytes.byteLength),
      },
    });
  }
  if (path === "/api/exhibition" && req.method === "GET")
    return send((await rows()).filter((e) => e.visible));
  const m = /^\/api\/admin\/exhibition(?:\/([a-z0-9-]+))?$/.exec(path);
  if (!m) throw new ApiError(404, "Route not found.");
  if (!admin) throw new ApiError(401, "Administrator sign-in required.");
  const slug = m[1];
  if (!slug && req.method === "GET") return send(await rows());
  if ((slug && req.method !== "PATCH") || (!slug && req.method !== "POST"))
    throw new ApiError(405, "Method not allowed.");
  const { fields, uploads } = await payload(req);
  const pending = Object.values(uploads);
  let before: Exhibit | undefined;
  let after: Exhibit | undefined;
  try {
    for (const file of pending) await store.put(file.id, file.upload);
    await store.updateDocument<Exhibit[]>(key, exhibition, (entries) => {
      const i = entries.findIndex((e) => e.slug === (slug ?? fields.slug));
      if (slug && i < 0) throw new ApiError(404, "Study not found.");
      if (!slug && i !== -1)
        throw new ApiError(409, "This study slug already exists.");
      before = i < 0 ? undefined : entries[i];
      if (before && before.revision !== fields.revision)
        throw new ApiError(409, "This study changed. Reload and try again.");
      after = updateEntry(fields, before, uploads);
      const next = entries.filter((e) => e.slug !== after!.slug);
      const position = number(
        fields.position ?? (i >= 0 ? i : next.length),
        0,
        next.length,
        "display position",
      );
      check(Number.isInteger(position), "Enter a whole display position.");
      next.splice(position, 0, after);
      return next;
    });
  } catch (err) {
    await Promise.allSettled(pending.map((f) => store.remove(f.id)));
    throw err;
  }
  if (before && after) {
    const old = before,
      saved = after;
    await Promise.allSettled(
      mediaFields.flatMap((k) =>
        old[k]?.startsWith(mediaPrefix) && old[k] !== saved[k]
          ? [store.remove(old[k]!.slice(mediaPrefix.length))]
          : [],
      ),
    );
  }
  return send(after, slug ? 200 : 201);
}
