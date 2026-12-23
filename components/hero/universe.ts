import type { Exhibit } from "@/data/exhibition";
import type { HeroConfig, HeroPosition } from "@/data/hero";
import type { Timeline } from "./cinematic";
import type { RefObject } from "react";
export type Presentation = {
  kind: "model" | "render" | "photo" | "video" | "text";
  poster?: string;
  model?: string;
  video?: string;
};
export function wrapIndex(index: number, total: number) {
  return total ? ((index % total) + total) % total : 0;
}
export function identity(g: Pick<Exhibit, "name" | "colour" | "family">) {
  const known = (s?: string) => s?.trim() || "Not recorded";
  return {
    name: known(g.name),
    colour: known(g.colour),
    family: known(g.family),
  };
}
export function motionSignature(slug: string) {
  let hash = 2166136261;
  for (const letter of slug)
    hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  const v = hash >>> 0;
  return {
    direction: v & 1 ? 1 : -1,
    speed: 0.075 + ((v >>> 1) % 100) / 1550,
    phase: ((v >>> 10) % 100) / 16,
    amplitude: 3 + ((v >>> 17) % 5),
    duration: 7 + ((v >>> 20) % 65) / 10,
  };
}
export const slots = [
  { x: 49, y: 48, size: 46, depth: 1 },
  { x: 80, y: 23, size: 23, depth: 0.54 },
  { x: 80, y: 78, size: 27, depth: 0.75 },
  { x: 20, y: 76, size: 22, depth: 0.6 },
  { x: 18, y: 23, size: 19, depth: 0.35 },
] as const;
const smallSlots = [
  { x: 49, y: 47, size: 52, depth: 1 },
  { x: 83, y: 22, size: 26, depth: 0.55 },
  { x: 18, y: 77, size: 25, depth: 0.65 },
] as const;
// Place the left-hand featured stones at the end of the loop so they
// precede the opening centre stone when the carousel wraps.
export function carouselOrder(rows: Exhibit[], config: HeroConfig) {
  const bySlug = new Map(rows.map(g => [g.slug, g]));
  const ordered = [...new Set([...config.featured, ...bySlug.keys()])]
    .map(slug => bySlug.get(slug))
    .filter((g): g is Exhibit => !!g);
  const count = Math.min(ordered.length, config.positions.length);
  const split = 1 + Math.floor(count / 2);
  return [...ordered.slice(0, split), ...ordered.slice(count), ...ordered.slice(split, count)];
}

export function visibleGems(
  rows: Exhibit[],
  focus: number,
  compact: boolean,
  alternate = false,
  config?: HeroConfig,
  intro = false,
) {
  if (!rows.length) return [];
  const layout = config?.positions ?? (compact ? smallSlots : slots);
  const n = Math.min(rows.length, layout.length);
  const all = rows.map((_, i) => i);
  // Centre, upper right, lower right, lower left, upper left.
  // Each step shifts the window by one while retaining the other four keys.
  const visible = Array.from({ length: n }, (_, slot) =>
    wrapIndex(focus + (slot <= Math.floor(n / 2) ? slot : slot - n), rows.length),
  );
  const initial = rows.findIndex(g => g.slug === config?.initial);
  const indices = config && intro
    ? [...new Set([initial, ...all])].filter(i => i >= 0)
    : visible;
  return indices.map((index, i) => {
    const gem = rows[index];
    const finalIndex = visible.indexOf(index);
    return {
      gem,
      index,
      slot: layout[Math.max(0, finalIndex)] as HeroPosition,
      finalSlot: finalIndex >= 0 ? layout[finalIndex] as HeroPosition : undefined,
      media: {
        kind: "model",
        model:
          i === 0 && alternate && gem.alternate ? gem.alternate : gem.model,
        poster: gem.poster,
      } as Presentation,
      motion: motionSignature(gem.slug),
    };
  });
}
export type VisibleGem = ReturnType<typeof visibleGems>[number];
export const assetKey = (entry: VisibleGem) =>
  entry.gem.slug + "|" + (entry.media.model ?? "");
export type Gesture = {
  pointerX: number;
  pointerY: number;
  turnX: number;
  turnY: number;
  zoom?: number;
  reset?: number;
};
export type StudioState = {
  entries: VisibleGem[];
  active: boolean;
  paused: boolean;
  compact: boolean;
  hover: string | null;
  selected: string | null;
  rotating: boolean;
  config: HeroConfig;
  timeline: RefObject<Timeline>;
};
