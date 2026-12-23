import type { HeroConfig, HeroPosition } from "@/data/hero";

export type UniverseState = "INITIAL_LOADING" | "SAPPHIRE_REVEAL" | "ALL_25_ORBITING" |
  "ORBITAL_ACCELERATION" | "PARTICLE_TRANSFORMATION" | "FINAL_FIVE_SETTLED" |
  "GEMSTONE_EXPLORER" | "GEMSTONE_SELECTED" | "FULL_DETAILS_OPEN" | "PAUSED" | "FALLBACK_MODE";
export type Timeline = { time: number; intro: boolean; motionTime: number };
export const smooth = (a: number, b: number, t: number) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
export function introPhase(time: number, duration: number): UniverseState {
  const t = time * 12 / duration;
  return t < 1.5 ? "SAPPHIRE_REVEAL" : t < 5.5 ? "ALL_25_ORBITING" :
    t < 7.5 ? "ORBITAL_ACCELERATION" : t < 12 ? "PARTICLE_TRANSFORMATION" : "FINAL_FIVE_SETTLED";
}
export function orbitFor(index: number) {
  const ring = index < 6 ? 0 : index < 14 ? 1 : 2;
  const start = [0, 6, 14][ring], count = [6, 8, 10][ring];
  return { radius: [22, 34, 44][ring], inclination: [-0.2, 0.18, -0.12][ring],
    speed: [0.22, -0.16, 0.12][ring], angle: (index - start) / count * Math.PI * 2 + ring * 0.32,
    scale: [8.4, 7.8, 7.1][ring], floatAmplitude: 0.6, floatFrequency: 0.7 + ring * 0.12 };
}
export type GemPose = HeroPosition & { opacity: number; dissolve: number };
export function cinematicPose(index: number, final: HeroPosition | undefined, clock: Timeline, config: HeroConfig): GemPose {
  const t = clock.time * 12 / config.duration;
  if (!clock.intro) {
    const p = final ?? config.positions[0];
    const phase = clock.motionTime * 0.18 * config.orbitSpeed + index * 1.7;
    return { ...p, x: p.x + (index ? Math.sin(phase) * 1.8 : 0),
      y: p.y + (index ? Math.cos(phase) * 1.25 : Math.sin(phase) * 0.45), opacity: 1, dissolve: 0 };
  }
  const orbit = orbitFor(Math.max(0, index - 1));
  // Integrated acceleration is continuous at both phase boundaries.
  const accelerated = Math.max(0, Math.min(2, t - 5.5));
  const angle = orbit.angle + orbit.speed * config.orbitSpeed * (t + accelerated * accelerated * 0.45 + Math.max(0, t - 7.5) * 1.8);
  const collapse = 1 - smooth(7.5, 9.5, t) * 0.78;
  const x = 49 + Math.cos(angle) * orbit.radius * collapse;
  const y = 49 + (Math.sin(angle) * orbit.radius * 0.82 + Math.cos(angle) * orbit.radius * orbit.inclination) * collapse;
  const from = index === 0 ? { x: 49, y: 49, size: 36 - smooth(0, 2, t) * 12, depth: 1 } :
    { x, y, size: orbit.scale, depth: 0.4 + Math.sin(angle) * 0.32 };
  const settle = smooth(8.6, 12, t);
  const reveal = index === 0 ? smooth(0, 0.6, t) : smooth(0.8 + index * 0.035, 1.7 + index * 0.035, t);
  if (!final) return { ...from, opacity: reveal * (1 - smooth(7.5, 9.5, t)), dissolve: smooth(7.5, 9.5, t) };
  return { x: from.x + (final.x - from.x) * settle, y: from.y + (final.y - from.y) * settle,
    size: from.size + (final.size - from.size) * settle, depth: from.depth + (final.depth - from.depth) * settle,
    opacity: reveal, dissolve: 0 };
}
