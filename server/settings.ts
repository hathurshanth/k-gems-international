import type { Settings } from "./storage";
export function nodeSettings(): Settings {
  return {
    KG_CATALOGUE_API: process.env.KG_CATALOGUE_API,
    KG_EXHIBITION_API: process.env.KG_EXHIBITION_API,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_DOCUMENT_MODEL: process.env.OPENAI_DOCUMENT_MODEL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    ENQUIRY_WEBHOOK_URL:
      process.env.KG_E2E === "1" ? undefined : process.env.ENQUIRY_WEBHOOK_URL,
    ENQUIRY_WEBHOOK_SECRET: process.env.ENQUIRY_WEBHOOK_SECRET,
    ENQUIRY_TRUSTED_IP_HEADER: process.env.ENQUIRY_TRUSTED_IP_HEADER,
  };
}
