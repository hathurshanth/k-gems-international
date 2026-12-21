import { site } from "../lib/site";
export const defaultShowroom = {
  phone: site.phoneHref as string,
  phoneLabel: site.phoneDisplay as string,
  email: site.email as string,
  whatsapp: site.whatsappNumber as string,
  viewing:
    "Include the product reference when requesting a private viewing. Our team will confirm the arrangements, availability, price, condition and documentation individually.",
};
export type ShowroomSettings = typeof defaultShowroom;
export const enquiryStatuses = [
  "New",
  "Contacted",
  "In progress",
  "Completed",
  "Closed",
] as const;
