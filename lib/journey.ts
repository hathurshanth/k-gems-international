export const chapters = [
  {
    title: "Discovery",
    peak: 1,
    start: 1,
    alt: "A rough blue sapphire uncovered in the earth",
    text: "A rough sapphire emerges from the earth. Beneath the soil, a small patch of blue offers the first glimpse of the stone’s colour.",
  },
  {
    title: "Cutting & Polishing",
    peak: 40,
    start: 20,
    alt: "A lapidary working at a faceting wheel",
    text: "The cutter studies the rough, chooses an orientation and polishes each facet to bring the colour into view.",
  },
  {
    title: "Examination",
    peak: 85,
    start: 71,
    alt: "A gemologist examining a sapphire under magnification",
    text: "Under controlled light and magnification, a gemologist examines colour, clarity and the inclusions inside the stone.",
  },
  {
    title: "Craftsmanship",
    peak: 120,
    start: 106,
    alt: "A jeweller setting the cut sapphire by hand",
    text: "A jeweller shapes the setting around the sapphire, checking the fit and refining the metal by hand.",
  },
  {
    title: "Presentation",
    peak: 160,
    start: 139,
    alt: "Finished sapphire jewellery on display in a showroom",
    text: "In the showroom, the finished piece can be viewed from every angle. A turn of the setting brings a different facet into the light.",
  },
  {
    title: "The Reveal",
    peak: 200,
    start: 188,
    alt: "A woman wearing the finished sapphire pendant and earrings",
    text: "The finished jewel takes on a new character as it moves with the person wearing it.",
  },
] as const;
export function chapterFor(frame: number) {
  return chapters.filter((c) => frame >= c.start).length - 1;
}
export const framePath = (frame: number) =>
  "/journey/frame_" + String(frame).padStart(3, "0") + ".jpg";
