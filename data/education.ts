/** Reference properties describe mineral species and varieties, never individual inventory items. */
import { referenceDetails } from "./education-details";

export type EducationProfile = {
  name: string;
  species: string;
  group: string;
  colours: string;
  description: string;
  properties: Record<string, string>;
  source: string;
  references?: Record<string, string[]>;
};

const gia = "https://www.gia.edu/";
const handbook = "https://www.handbookofmineralogy.org/pdfs/";

const profiles: Record<string, Omit<EducationProfile, "references">> = {
  alexandrite: {
    name: "Alexandrite",
    species: "Chrysoberyl",
    group: "Oxide",
    colours:
      "Green to bluish green in daylight; red to purplish red in incandescent light",
    description:
      "The change in colour follows the light source. Chromium in the chrysoberyl crystal enables this distinctive response.",
    properties: { "Mohs hardness": "8.5", Formula: "BeAl₂O₄" },
    source: gia + "alexandrite",
  },
  amethyst: {
    name: "Amethyst",
    species: "Quartz",
    group: "Silica",
    colours: "Violet to reddish purple",
    description:
      "Amethyst is purple crystalline quartz. Alternating zones of stronger and weaker colour can record successive stages of crystal growth.",
    properties: { "Mohs hardness": "7", Formula: "SiO₂" },
    source: gia + "amethyst",
  },
  aquamarine: {
    name: "Aquamarine",
    species: "Beryl",
    group: "Silicate",
    colours: "Blue to greenish blue",
    description:
      "Iron gives this beryl its blue tones. Its crystals can grow as long hexagonal prisms.",
    properties: { "Mohs hardness": "7.5–8", Formula: "Be₃Al₂Si₆O₁₈" },
    source: gia + "aquamarine",
  },
  citrine: {
    name: "Citrine",
    species: "Quartz",
    group: "Silica",
    colours: "Yellow to brownish orange",
    description:
      "Citrine belongs to the same mineral species as amethyst. Its warm colours distinguish this transparent variety of quartz.",
    properties: { "Mohs hardness": "7", Formula: "SiO₂" },
    source: gia + "citrine",
  },
  "demantoid-garnet": {
    name: "Demantoid Garnet",
    species: "Andradite",
    group: "Garnet",
    colours: "Green to yellowish green",
    description:
      "Demantoid is the green variety of andradite. Its high dispersion separates white light into coloured flashes across a cut stone.",
    properties: { Formula: "Ca₃Fe₂(SiO₄)₃", "Crystal system": "Cubic" },
    source: gia + "FAQ/gia-faq-two-green-garnet",
  },
  diamond: {
    name: "Diamond",
    species: "Diamond",
    group: "Native element",
    colours: "Colourless and a wide range of colours",
    description:
      "Each carbon atom bonds to four neighbours in a rigid three-dimensional structure. This arrangement accounts for diamond’s exceptional scratch hardness.",
    properties: { "Mohs hardness": "10", Formula: "C" },
    source: gia + "diamond",
  },
  emerald: {
    name: "Emerald",
    species: "Beryl",
    group: "Silicate",
    colours: "Green to bluish green",
    description:
      "Chromium, vanadium or both give emerald its green colour. Internal growth features and inclusions are common in this beryl variety.",
    properties: { "Mohs hardness": "7.5–8", Formula: "Be₃Al₂Si₆O₁₈" },
    source: gia + "emerald",
  },
  garnet: {
    name: "Garnet",
    species: "Multiple mineral species",
    group: "Garnet",
    colours: "Red, orange, yellow, green, purple and other colours",
    description:
      "Garnets share a crystal structure. Substitutions among iron, magnesium, calcium and other elements produce different species and a wide range of colours.",
    properties: {
      "Mohs hardness": "6.5–7.5 across the group",
      "Crystal system": "Cubic",
    },
    source: gia + "garnet",
  },
  heliodor: {
    name: "Heliodor",
    species: "Beryl",
    group: "Silicate",
    colours: "Greenish yellow to golden yellow",
    description:
      "Heliodor belongs to the yellow range of beryl. It shares the hexagonal crystal structure of aquamarine, emerald and morganite.",
    properties: { "Mohs hardness": "7.5–8", Formula: "Be₃Al₂Si₆O₁₈" },
    source: handbook + "beryl.pdf",
  },
  "imperial-topaz": {
    name: "Imperial Topaz",
    species: "Topaz",
    group: "Silicate",
    colours: "Golden orange, pinkish orange and reddish orange",
    description:
      "Imperial is a trade term for certain warm colours of topaz. The precise range of colours included varies among dealers.",
    properties: { "Mohs hardness": "8", Formula: "Al₂SiO₄(F,OH)₂" },
    source: gia + "topaz-description",
  },
  iolite: {
    name: "Iolite",
    species: "Cordierite",
    group: "Silicate",
    colours: "Blue to violet",
    description:
      "Iolite can show markedly different colours along different crystal directions. A cutter’s choice of orientation influences which colour is most apparent face-up.",
    properties: {
      "Mohs hardness": "7–7.5",
      "Optical property": "Strong pleochroism",
    },
    source: gia + "iolite",
  },
  kunzite: {
    name: "Kunzite",
    species: "Spodumene",
    group: "Pyroxene",
    colours: "Pale pink to violet-pink",
    description:
      "Manganese lends kunzite its pink tones. Colour intensity can vary with viewing direction in this lithium-bearing mineral.",
    properties: { "Mohs hardness": "6.5–7", Formula: "LiAlSi₂O₆" },
    source: gia + "kunzite",
  },
  kyanite: {
    name: "Kyanite",
    species: "Kyanite",
    group: "Silicate",
    colours: "Commonly blue or white; other colours occur",
    description:
      "Kyanite often grows as blade-shaped crystals. Its resistance to scratching depends strongly on the direction of measurement.",
    properties: {
      "Mohs hardness": "Approximately 5.5 or 7 along different axes",
      Formula: "Al₂SiO₅",
    },
    source: handbook + "kyanite.pdf",
  },
  morganite: {
    name: "Morganite",
    species: "Beryl",
    group: "Silicate",
    colours: "Pink, peach and orangey pink",
    description:
      "Traces of manganese give morganite its pink colour. Its chemistry and hardness link it to the other gem varieties of beryl.",
    properties: { "Mohs hardness": "7.5–8", Formula: "Be₃Al₂Si₆O₁₈" },
    source: gia + "morganite",
  },
  peridot: {
    name: "Peridot",
    species: "Forsterite–fayalite series",
    group: "Olivine",
    colours: "Yellow-green to green",
    description:
      "Peridot is gem-quality olivine. Iron forms part of its chemical composition and gives the mineral its characteristic green.",
    properties: { "Mohs hardness": "6.5–7", Formula: "(Mg,Fe)₂SiO₄" },
    source: gia + "peridot",
  },
  rhodolite: {
    name: "Rhodolite",
    species: "Pyrope–almandine series",
    group: "Garnet",
    colours: "Purplish red to reddish purple",
    description:
      "Rhodolite spans compositions between magnesium-rich pyrope and iron-rich almandine. Its variety name identifies the purplish colours in this series.",
    properties: { Formula: "(Mg,Fe)₃Al₂(SiO₄)₃", "Crystal system": "Cubic" },
    source: gia + "garnet-quality-factor",
  },
  ruby: {
    name: "Ruby",
    species: "Corundum",
    group: "Oxide",
    colours: "Red, sometimes with purple or orange undertones",
    description:
      "Chromium imparts the red of ruby. Ruby and sapphire share the same aluminium oxide structure and high resistance to scratching.",
    properties: { "Mohs hardness": "9", Formula: "Al₂O₃" },
    source: gia + "ruby",
  },
  sapphire: {
    name: "Sapphire",
    species: "Corundum",
    group: "Oxide",
    colours: "Blue, pink, yellow, green, colourless and other non-ruby colours",
    description:
      "Sapphire includes blue corundum and a range of fancy colours. Trace iron and titanium together can produce blue.",
    properties: { "Mohs hardness": "9", Formula: "Al₂O₃" },
    source: gia + "sapphire",
  },
  spinel: {
    name: "Spinel",
    species: "Spinel",
    group: "Oxide",
    colours: "Red, pink, orange, blue, violet and other colours",
    description:
      "This magnesium aluminium oxide commonly forms octahedral crystals. Its red and blue varieties can resemble ruby and sapphire.",
    properties: { "Mohs hardness": "8", Formula: "MgAl₂O₄" },
    source: gia + "spinel",
  },
  tanzanite: {
    name: "Tanzanite",
    species: "Zoisite",
    group: "Epidote",
    colours: "Violet-blue to blue-violet",
    description:
      "Tanzanite is a blue to violet variety of zoisite. Its pleochroism lets cutters favour either blue or violet when orienting a stone.",
    properties: { "Mohs hardness": "6–7", "Optical property": "Pleochroism" },
    source: gia + "tanzanite",
  },
  topaz: {
    name: "Topaz",
    species: "Topaz",
    group: "Silicate",
    colours: "Colourless, yellow, orange, brown, blue, pink and other colours",
    description:
      "Trace elements and defects in the crystal structure account for topaz colours. The mineral can split readily along one crystallographic plane.",
    properties: { "Mohs hardness": "8", Formula: "Al₂SiO₄(F,OH)₂" },
    source: gia + "topaz",
  },
  tourmaline: {
    name: "Tourmaline",
    species: "Multiple mineral species",
    group: "Tourmaline",
    colours: "Many colours, including multicoloured crystals",
    description:
      "Tourmaline is a group of boron-bearing silicates. During growth, changing conditions can produce distinct colour zones within a single crystal.",
    properties: { "Mohs hardness": "7–7.5", "Crystal system": "Trigonal" },
    source: gia + "tourmaline",
  },
  tsavorite: {
    name: "Tsavorite",
    species: "Grossular",
    group: "Garnet",
    colours: "Green",
    description:
      "Tsavorite is the green variety of calcium-rich grossular. Its mineral composition distinguishes it from the other green garnet featured here, demantoid.",
    properties: { Formula: "Ca₃Al₂(SiO₄)₃", "Crystal system": "Cubic" },
    source: gia + "FAQ/gia-faq-two-green-garnet",
  },
  zircon: {
    name: "Zircon",
    species: "Zircon",
    group: "Silicate",
    colours: "Colourless, blue, brown, yellow, orange, red and green",
    description:
      "Zircon is a naturally occurring zirconium silicate. In many crystals, double refraction makes rear facet edges appear doubled through a cut gem.",
    properties: { "Mohs hardness": "6–7.5", Formula: "ZrSiO₄" },
    source: gia + "zircon",
  },
  "natural-clear-quartz-cluster": {
    name: "Natural Clear Quartz Cluster",
    species: "Quartz",
    group: "Silica",
    colours: "Colourless to milky white",
    description:
      "Quartz can grow as groups of six-sided prisms with pointed terminations. A cluster shows how neighbouring crystals developed together.",
    properties: {
      "Alternative name": "Rock crystal",
      "Mohs hardness": "7",
      Formula: "SiO₂",
      "Crystal system": "Trigonal",
      "Crystal habit": "Commonly hexagonal prisms",
      "Refractive indices": "Approximately 1.544–1.553",
      "Specific gravity": "Approximately 2.65",
      Lustre: "Vitreous",
      Transparency: "Transparent to translucent",
      Cleavage: "Indistinct",
      Fracture: "Conchoidal",
      Identification:
        "The six-sided outlines describe crystal habit. Quartz belongs to the trigonal crystal system.",
    },
    source: handbook + "quartz.pdf",
  },
};

export const education: Record<string, EducationProfile> = Object.fromEntries(
  Object.entries(profiles).map(([slug, profile]) => {
    const details = referenceDetails[slug];
    if (!details) throw new Error("Missing mineral references for " + slug);
    return [
      slug,
      {
        ...profile,
        properties: { ...profile.properties, ...details.properties },
        references: { Overview: [profile.source], ...details.references },
      },
    ];
  }),
);
