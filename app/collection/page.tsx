import Collection from "@/components/collection/Collection";
import { collectionMetadata } from "@/lib/seo";
import { connection } from "next/server";
import { storage } from "@/server/local";
import { catalogue } from "@/services/products";
export const metadata = collectionMetadata;
export default async function CollectionPage() {
  await connection();
  const initial = await catalogue(storage, process.env.KG_CATALOGUE_API).catch(
    () => undefined,
  );
  return <Collection initial={initial} />;
}
