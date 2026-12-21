import EnquirySection from "@/components/enquiry/EnquirySection";
import { seo } from "@/lib/seo";
export const metadata = seo(
  "Private Enquiries",
  "/enquiry",
  "Request a gemstone, quotation or private viewing in Colombo or Oddamavadi.",
);
export default function EnquiryPage() {
  return <EnquirySection standalone />;
}
