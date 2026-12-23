export type HeroPosition = { x: number; y: number; size: number; depth: number };
export type HeroConfig = {
  revision: number;
  initial: string;
  featured: string[];
  positions: HeroPosition[];
  introEnabled: boolean;
  autoRotate: boolean;
  duration: number;
  orbitSpeed: number;
  rotationSpeed: number;
  particleIntensity: number;
};

export const defaultHero: HeroConfig = {
  revision: 0,
  initial: "sapphire",
  featured: ["sapphire", "ruby", "emerald", "diamond", "amethyst"],
  positions: [
    { x: 49, y: 48, size: 43, depth: 1 },
    { x: 81, y: 22, size: 20, depth: 0.54 },
    { x: 81, y: 79, size: 23, depth: 0.75 },
    { x: 19, y: 79, size: 20, depth: 0.6 },
    { x: 18, y: 22, size: 20, depth: 0.35 },
  ],
  introEnabled: true,
  autoRotate: true,
  duration: 12,
  orbitSpeed: 1,
  rotationSpeed: 1,
  particleIntensity: 0.65,
};
