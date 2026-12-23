import { defaultHero, type HeroConfig } from "../data/hero";
import { exhibition, type Exhibit } from "../data/exhibition";
import { ApiError, type Store } from "./storage";
import { jsonBody } from "./security";

export async function heroConfigApi(req: Request, store: Store, admin: boolean) {
  const key = "hero-configuration";
  const send = (data: HeroConfig) => Response.json(data, { headers: { "Cache-Control": "no-store" } });
  if (req.method === "GET") return send(await store.readDocument(key, defaultHero));
  if (!admin) throw new ApiError(403, "Inventory access required.");
  if (req.method !== "PATCH") throw new ApiError(405, "Method not allowed.");
  const raw = await jsonBody(req);
  const available = (await store.readDocument<Exhibit[]>("educational-exhibition", exhibition)).filter(g => g.visible);
  const validSlug = (value: unknown) => typeof value === "string" && available.some(g => g.slug === value);
  if (!validSlug(raw.initial) || !Array.isArray(raw.featured) || raw.featured.length !== 5 ||
    new Set(raw.featured).size !== 5 || !raw.featured.every(validSlug))
    throw new ApiError(422, "Choose an initial study and five different visible featured studies.");
  const number = (value: unknown, min: number, max: number) => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)
      throw new ApiError(422, "Check the animation ranges and gemstone positions.");
    return value;
  };
  if (typeof raw.introEnabled !== "boolean" || typeof raw.autoRotate !== "boolean" ||
    !Array.isArray(raw.positions) || raw.positions.length !== 5)
    throw new ApiError(422, "Check the Hero settings.");
  const positions = raw.positions.map((p: unknown) => {
    if (!p || typeof p !== "object") throw new ApiError(422, "Check the positions.");
    const v = p as Record<string, unknown>;
    return { x: number(v.x, 12, 88), y: number(v.y, 12, 88), size: number(v.size, 12, 46), depth: number(v.depth, 0, 1) };
  });
  const next: HeroConfig = {
    revision: 0, initial: raw.initial as string, featured: raw.featured as string[], positions,
    introEnabled: raw.introEnabled, autoRotate: raw.autoRotate,
    duration: number(raw.duration, 8, 20), orbitSpeed: number(raw.orbitSpeed, 0, 2),
    rotationSpeed: number(raw.rotationSpeed, 0, 2), particleIntensity: number(raw.particleIntensity, 0, 1),
  };
  await store.updateDocument<HeroConfig>(key, defaultHero, previous => {
    if (raw.revision !== previous.revision) throw new ApiError(409, "Hero settings changed. Reload and try again.");
    next.revision = previous.revision + 1;
    return next;
  });
  return send(next);
}
