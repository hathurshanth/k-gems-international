import { site } from "@/lib/site";
import { publicRoutes } from "@/lib/seo";
import { storage } from "@/server/local";
import { catalogue } from "@/services/products";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  return [
    ...publicRoutes,
    ...(await catalogue(storage, process.env.KG_CATALOGUE_API))
      .filter((g) => !g.demo)
      .map((g) => "/collection/" + g.slug),
  ].map((path) => ({ url: site.url + path }));
}
