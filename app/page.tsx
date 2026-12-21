import { ShowroomAnnouncement } from "@/components/locations/Locations";
import {
  CorporateProvider,
  FounderSection,
  PartnerSection,
} from "@/components/corporate/Corporate";
import Hero from "@/components/hero/Hero";
import Journey from "@/components/journey/Journey";
import About from "@/components/sections/About";
import EnquirySection from "@/components/enquiry/EnquirySection";
import Contact from "@/components/sections/Contact";
import { seo } from "@/lib/seo";
export const metadata = seo(
  "Discover the Extraordinary.",
  "/",
  "Discover exceptional gemstones from Sri Lanka and beyond. Explore the collection and make a private enquiry with K Gems International.",
);
export default function Home() {
  return (
    <CorporateProvider>
      <Hero />
      <ShowroomAnnouncement />
      <Journey />
      <About />
      <FounderSection />
      <EnquirySection />
      <PartnerSection />
      <Contact />
    </CorporateProvider>
  );
}
