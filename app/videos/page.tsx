import VideoShowcase from "@/components/collection/VideoShowcase";
import { seo } from "@/lib/seo";
export const metadata = seo(
  "Video Showcase",
  "/videos",
  "Original gemstone and fine jewellery videos from the K Gems collection.",
);
export default function Videos() {
  return <VideoShowcase />;
}
