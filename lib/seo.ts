import type { Metadata } from "next";
import { site } from "./site";
export function seo(
  title: string,
  path: string,
  description: string,
  hidden = false,
): Metadata {
  const full = title + " | " + site.name;
  return {
    title: full,
    description,
    alternates: { canonical: path },
    robots: hidden ? { index: false, follow: false } : undefined,
    openGraph: {
      title: full,
      description,
      type: "website",
      siteName: site.name,
      locale: "en_GB",
      url: path,
      images: [{ url: "/og.jpg", alt: site.name, width: 1200, height: 630 }],
    },
    twitter: {
      title: full,
      description,
      card: "summary_large_image",
      images: ["/og.jpg"],
    },
  };
}
export const collectionMetadata = seo(
  "Gemstone Collection",
  "/collection",
  "Explore sapphires, rubies, emeralds and spinels. Ask K Gems International for availability and a quotation.",
);
export const publicRoutes = [
  "/",
  "/collection",
  "/gemstones",
  "/fine-jewellery",
  "/videos",
  "/showroom",
  "/enquiry",
  "/privacy",
  "/terms",
];
export const structured = {
  "@context": "https://schema.org",
  "@type": "JewelryStore",
  name: site.name,
  legalName: site.legalName,
  identifier: site.registration,
  url: site.url,
  description: site.description,
  email: site.email,
  telephone: site.phoneHref,
  logo: site.url + "/brand/k-gems-badge.webp",
  image: site.url + "/og.jpg",
  address: {
    "@type": "PostalAddress",
    streetAddress: "199 2/1, Galle Road",
    addressLocality: "Colombo 03",
    addressCountry: "LK",
  },
  department: [
    {
      "@type": "JewelryStore",
      name: site.name + " — Oddamavadi Branch",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Oddamavadi",
        addressCountry: "LK",
      },
    },
  ],
};

export function productStructured(
  g: import("../data/gemstones").Gemstone,
  origin: string,
) {
  const url = new URL("/collection/" + g.slug, origin).href;
  const item: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: g.name,
    sku: g.reference,
    url,
  };
  if (g.blurb) item.description = g.blurb;
  if (g.category || g.family) item.category = g.category || g.family;
  if (g.photo) item.image = new URL(g.photo, origin).href;
  if (g.salesMode === "Fixed price" && g.prices)
    item.offers = (["LKR", "USD"] as const)
      .filter((c) => g.prices?.[c])
      .map((c) => ({
        "@type": "Offer",
        url,
        priceCurrency: c,
        price: g.prices![c],
        availability:
          "https://schema.org/" +
          (g.status === "Available"
            ? "InStock"
            : g.status === "Sold"
              ? "SoldOut"
              : "OutOfStock"),
      }));
  return JSON.stringify(item).replaceAll("<", "\\u003c");
}
