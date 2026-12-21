import type { Exhibit } from "@/data/exhibition";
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
export function visibleGems(
  rows: Exhibit[],
  focus: number,
  compact: boolean,
  alternate = false,
) {
  if (!rows.length) return [];
  const layout = compact ? smallSlots : slots;
  // Keep neighbouring catalogue entries around the focus as visitors move forward.
  const n = Math.min(rows.length, layout.length);
  const offsets = [
    0,
    ...Array.from({ length: n - 1 }, (_, i) =>
      i < Math.ceil((n - 1) / 2) ? i + 1 : i - (n - 1),
    ),
  ];
  return offsets.map((d, i) => {
    const index = wrapIndex(focus + d, rows.length),
      gem = rows[index];
    return {
      gem,
      index,
      slot: layout[i],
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
};
export type StudioState = {
  entries: VisibleGem[];
  active: boolean;
  paused: boolean;
  compact: boolean;
  hover: string | null;
  selected: string | null;
  rotating: boolean;
};
