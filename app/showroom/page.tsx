import { Suspense } from "react";
import { ShowroomPage } from "@/components/locations/Locations";
import Contact from "@/components/sections/Contact";
import { seo } from "@/lib/seo";
export const metadata = seo(
  "Our Showroom",
  "/showroom",
  "Discover the upcoming K Gems International Gems & Jewellery Showroom at Majestic City, Colombo.",
);
export default function Page() {
  return (
    <>
      <Suspense fallback={<p className="wrap spacious">Loading showroom…</p>}>
        <ShowroomPage />
      </Suspense>
      <Contact />
    </>
  );
}
