import type { Exhibit } from "../data/exhibition";
import type { HeroConfig } from "../data/hero";
import { requestApi, readApi } from "../lib/api/client";
import { ApiError } from "../server/storage";

export async function exhibitList(base: string, signal?: AbortSignal) {
  const items = await readApi<Exhibit[]>(
    await requestApi(base, "exhibits", { signal }),
  );
  if (
    !Array.isArray(items) ||
    items.length < 5 ||
    items.some(
      (item) =>
        !item.visible ||
        !item.slug ||
        !item.profile?.name ||
        !item.model ||
        !item.poster,
    ) ||
    new Set(items.map((item) => item.slug)).size !== items.length
  ) {
    throw new ApiError(502, "Invalid exhibition response.");
  }
  return items;
}

export async function heroSettings(base: string, signal?: AbortSignal) {
  const hero = await readApi<HeroConfig>(
    await requestApi(base, "hero", { signal }),
  );
  if (
    hero?.positions?.length !== 5 ||
    hero.featured?.length !== 5 ||
    new Set(hero.featured).size !== 5 ||
    !Number.isFinite(hero.duration)
  ) {
    throw new ApiError(502, "Invalid animation settings.");
  }
  return hero;
}
