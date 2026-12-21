import Collection from "@/components/collection/Collection";
import { seo } from "@/lib/seo";
export const metadata = seo(
  "Fine Jewellery",
  "/fine-jewellery",
  "Explore original jewellery photographs, videos and available specifications.",
);
export default function Jewellery() {
  return <Collection section="Fine Jewellery" />;
}
