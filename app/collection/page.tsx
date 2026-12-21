import Collection from "@/components/collection/Collection";
import { collectionMetadata } from "@/lib/seo";
import { connection } from "next/server";
import { storage } from "@/server/local";
import { publicInventory } from "@/server/storage";
export const metadata = collectionMetadata;
export default async function CollectionPage() {
  await connection();
  const initial = await storage
    .list()
    .then(publicInventory)
    .catch(() => undefined);
  return <Collection initial={initial} />;
}
