import Collection from "@/components/collection/Collection";
import { seo } from "@/lib/seo";
export const metadata = seo(
  "Gemstones",
  "/gemstones",
  "Browse original gemstone photographs, videos and private purchase enquiries.",
);
export default function Gemstones() {
  return <Collection section="Gemstone" />;
}
