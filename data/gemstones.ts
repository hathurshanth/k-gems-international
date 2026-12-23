import type { ProductMediaItem } from "./product-media";
import type { SalesMode } from "./commerce";
import { modelLibrary, type GemFamily, type GemModel } from "./models";
export type { GemFamily } from "./models";
export type GemAvailability = "Available" | "Reserved" | "Sold";
export type Publication = "Published" | "Draft";
export const certificateStates = [
  "Unconfirmed",
  "Report on file",
  "No report provided",
] as const;
export type CertificateState = (typeof certificateStates)[number];
export type ViewerSettings = {
  autoRotate: boolean;
  speed: number;
  zoom: number;
};
export const defaultViewer: ViewerSettings = {
  autoRotate: true,
  speed: 1,
  zoom: 1,
};
export type GemCut = string;

export type Gemstone = {
  productId?: string;
  category?: string;
  stones?: { name: string; role: string; weight: string; count: string }[];
  salesMode?: SalesMode;
  prices?: Partial<Record<"LKR" | "USD" | "EUR" | "GBP" | "AED", string>>;
  gallery?: ProductMediaItem[];
  attributes?: Record<string, string>;
  linkedStudy?: string;
  delivery?: string;
  productType?: "Gemstone" | "Fine Jewellery";
  slug: string;
  name: string;
  family: GemFamily | "";
  reference: string;
  /** Basename of the GLB in /public/gem-vault-all (without -glass.glb). */
  model: GemModel | "";
  modelFilename?: string;
  modelUpload?: string;
  viewer?: ViewerSettings;
  certificationStatus?: CertificateState;
  reportDetails?: string;
  demo?: boolean;
  photo?: string;
  video?: string;
  laboratory?: string;
  reportNumber?: string;
  verificationUrl?: string;
  hasCertificate?: boolean;
  weight: string;
  colour: string;
  cut: GemCut;
  origin: string;
  status: GemAvailability;
  treatment: string | null;
  certification: string | null;
  blurb: string;
  palette: {
    base: string;
    deep: string;
    light: string;
    glow: string;
  };
  featured?: boolean;
};

/**
 * Demonstration inventory. Specifications, references and availability are
 * sample content and must be replaced with verified stock before launch.
 */
export const gemstones: Gemstone[] = [
  {
    demo: true,
    slug: "ceylon-blue-sapphire",
    name: "Ceylon Blue Sapphire",
    family: "Sapphire",
    reference: "KGI-BS-1042",
    model: "sapphire",
    weight: "3.82 ct",
    colour: "Royal blue",
    cut: "Oval",
    origin: "Ratnapura, Sri Lanka",
    status: "Available",
    treatment: null,
    certification: null,
    blurb:
      "A classic Ceylon sapphire in a deep royal blue, chosen for the evenness of its colour and the balance of its oval proportions.",
    palette: {
      base: "#1b52b8",
      deep: "#061a49",
      light: "#7fb2ff",
      glow: "#2f6fe4",
    },
    featured: true,
  },
  {
    demo: true,
    slug: "ruby",
    name: "Ruby",
    family: "Ruby",
    reference: "KGI-RB-0781",
    model: "ruby",
    weight: "2.14 ct",
    colour: "Vivid red",
    cut: "Cushion",
    origin: "Mozambique",
    status: "Available",
    treatment: null,
    certification: null,
    blurb:
      "A saturated red ruby with a softly cushioned outline, selected for the intensity of its colour and lively presence.",
    palette: {
      base: "#b3172f",
      deep: "#42020f",
      light: "#ff7a8c",
      glow: "#e02040",
    },
  },
  {
    demo: true,
    slug: "emerald",
    name: "Emerald",
    family: "Emerald",
    reference: "KGI-EM-0326",
    model: "emerald",
    weight: "2.76 ct",
    colour: "Rich green",
    cut: "Emerald",
    origin: "Zambia",
    status: "Reserved",
    treatment: null,
    certification: null,
    blurb:
      "A rich green emerald in a step-cut outline, with the quiet depth of character that makes emeralds unlike any other stone.",
    palette: {
      base: "#0f7a51",
      deep: "#03291c",
      light: "#7de3b1",
      glow: "#13a06a",
    },
  },
  {
    demo: true,
    slug: "padparadscha-sapphire",
    name: "Padparadscha Sapphire",
    family: "Sapphire",
    reference: "KGI-PS-0915",
    model: "sapphire",
    weight: "1.68 ct",
    colour: "Pink-orange",
    cut: "Oval",
    origin: "Sri Lanka",
    status: "Available",
    treatment: null,
    certification: null,
    blurb:
      "A delicate pink-orange sapphire, the colour traditionally associated with the padparadscha name, in a refined oval cut.",
    palette: {
      base: "#e07a62",
      deep: "#4a1a16",
      light: "#ffc2ad",
      glow: "#f08a6c",
    },
  },
  {
    demo: true,
    slug: "yellow-sapphire",
    name: "Yellow Sapphire",
    family: "Sapphire",
    reference: "KGI-YS-0448",
    model: "sapphire",
    weight: "4.25 ct",
    colour: "Golden yellow",
    cut: "Cushion",
    origin: "Sri Lanka",
    status: "Available",
    treatment: null,
    certification: null,
    blurb:
      "A warm golden-yellow sapphire with generous size and a luminous, sunlit character.",
    palette: {
      base: "#d7a52e",
      deep: "#3d2a03",
      light: "#ffe49a",
      glow: "#f0bc48",
    },
  },
  {
    demo: true,
    slug: "rose-spinel",
    name: "Rose Spinel",
    family: "Spinel",
    reference: "KGI-SP-0612",
    model: "spinel",
    weight: "2.08 ct",
    colour: "Rose pink",
    cut: "Round",
    origin: "Sri Lanka",
    status: "Available",
    treatment: null,
    certification: null,
    blurb:
      "A rose-pink spinel in a round cut, prized for its fresh colour and the natural brilliance of the material.",
    palette: {
      base: "#cf5b81",
      deep: "#3d0b1c",
      light: "#ffb6cb",
      glow: "#e8739a",
    },
  },
];

export const families: Array<GemFamily | "All"> = [
  "All",
  ...(Object.keys(modelLibrary) as GemFamily[]),
];

export const availabilityOptions: Array<GemAvailability | "All"> = [
  "All",
  "Available",
  "Reserved",
  "Sold",
];

export const cuts: GemCut[] = ["Oval", "Cushion", "Emerald", "Round"];
export const demos: Gemstone[] = [];
export function isPublished(g: Gemstone & { publicationStatus?: Publication }) {
  return g.publicationStatus !== "Draft";
}
export function resolveInventory(
  custom: (Gemstone & { publicationStatus?: Publication })[],
) {
  const rows = [...custom, ...demos];
  const slugs = new Set<string>(),
    refs = new Set<string>();
  return rows.filter((g) => {
    const id = g.reference.toUpperCase();
    if (refs.has(id) || slugs.has(g.slug)) return false;
    refs.add(id);
    slugs.add(g.slug);
    return isPublished(g) && (!g.demo || demos.some((d) => d.slug === g.slug));
  });
}
export const sortOptions = [
  "Featured",
  "Name A–Z",
  "Carat weight, low to high",
  "Carat weight, high to low",
  "Recently added",
] as const;
export function selectGems(
  list: Gemstone[],
  family: string,
  query: string,
  sort: number,
  availability = "All",
) {
  const q = query.trim().toLowerCase();
  return list
    .filter(
      (g) =>
        (family === "All" || g.family === family) &&
        (availability === "All" || g.status === availability) &&
        [
          g.name,
          g.reference,
          g.family,
          g.colour,
          g.origin,
          g.category || "",
        ].some((s) => s.toLowerCase().includes(q)),
    )
    .sort((a, b) =>
      sort === 1
        ? a.name.localeCompare(b.name)
        : sort === 4
          ? 0
          : sort > 1
            ? ((parseFloat(a.weight) || (sort === 2 ? Infinity : -Infinity)) -
                (parseFloat(b.weight) || (sort === 2 ? Infinity : -Infinity))) *
              (sort === 2 ? 1 : -1)
            : Number(a.status === "Sold") - Number(b.status === "Sold") ||
              Number(!!b.featured) - Number(!!a.featured),
    );
}
export function exampleFor(family: GemFamily | "", colour: string) {
  if (!family)
    return {
      slug: "",
      model: "",
      palette: {
        base: "#e8e8e6",
        deep: "#132033",
        light: "#f7f6f3",
        glow: "#9c875f",
      },
    };
  const key = colour.toLowerCase();
  const colourIndex =
    family === "Sapphire"
      ? /yellow|gold/.test(key)
        ? 4
        : /pink|peach|orange|padparadscha/.test(key)
          ? 3
          : 0
      : gemstones.findIndex((g) => g.family === family);
  if (gemstones[colourIndex]) return gemstones[colourIndex];
  const { model, colour: base } = modelLibrary[family];
  return {
    slug: "",
    model,
    palette: { base, deep: "#101d30", light: "#eff3f8", glow: base },
  };
}
export function modelOptions(family: GemFamily | "") {
  if (!family) return [];
  const name = modelLibrary[family].model;
  return [name + "-glass.glb", name + "-jewel.glb"];
}
export function modelPath(gem: Gemstone) {
  return (
    gem.modelUpload ||
    "/gem-vault-all/" + (gem.modelFilename || gem.model + "-glass.glb")
  );
}
export function stillImage(gem: Gemstone) {
  const sample = exampleFor(gem.family, gem.colour);
  return sample.slug
    ? "/renders/" + sample.slug + ".webp"
    : "/gem-vault-all/" + gem.model + ".png";
}
export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/, "");
}
export const quoteLink = (gem: Gemstone) =>
  "/enquiry?stone=" + encodeURIComponent(gem.reference);
