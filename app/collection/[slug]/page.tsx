import { connection } from "next/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { storage } from "@/server/local";
import { publicInventory } from "@/server/storage";
import Detail from "@/components/collection/Detail";
import Collection from "@/components/collection/Collection";
import { site } from "@/lib/site";
import { seo, collectionMetadata, productStructured } from "@/lib/seo";
type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = true;
export function generateStaticParams() {
  return [
    { slug: "demo-template" },
    { slug: "listing-template" },
    { slug: "catalogue-template" },
  ];
}
const lookup = cache(async (slug: string) => {
  if (
    ["listing-template", "demo-template"].includes(slug) &&
    process.env.KG_PACKAGING === "1"
  )
    return null;
  await connection();
  const g = publicInventory(await storage.list()).find((g) => g.slug === slug);
  if (!g) notFound();
  return g;
});
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  if (slug === "catalogue-template" && process.env.KG_PACKAGING === "1")
    return collectionMetadata;
  const g = await lookup(slug);
  return seo(
    g?.name ?? "Gemstone details",
    "/collection/" + slug,
    g?.blurb || "Request a private quotation and confirm gemstone details.",
    !!g?.demo || slug === "demo-template",
  );
}
export default async function GemPage({ params }: Props) {
  const { slug } = await params;
  if (slug === "catalogue-template" && process.env.KG_PACKAGING === "1")
    return <Collection />;
  const initial = await lookup(slug);
  return (
    <>
      {initial === null && (
        <noscript id="listing-summary" suppressHydrationWarning />
      )}
      {initial && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: productStructured(initial, site.url),
          }}
        />
      )}
      <Detail initial={initial} />
    </>
  );
}
