import { site } from "@/lib/site";
import { publicRoutes } from "@/lib/seo";
import { storage } from "@/server/local";
import { publicInventory } from "@/server/storage";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  return [
    ...publicRoutes,
    ...publicInventory(await storage.list())
      .filter((g) => !g.demo)
      .map((g) => "/collection/" + g.slug),
  ].map((path) => ({ url: site.url + path }));
}
