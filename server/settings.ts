import type { Settings } from "./storage";
export function nodeSettings(): Settings {
  return {
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_DOCUMENT_MODEL: process.env.OPENAI_DOCUMENT_MODEL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    ENQUIRY_WEBHOOK_URL: process.env.ENQUIRY_WEBHOOK_URL,
    ENQUIRY_WEBHOOK_SECRET: process.env.ENQUIRY_WEBHOOK_SECRET,
    ENQUIRY_TRUSTED_IP_HEADER: process.env.ENQUIRY_TRUSTED_IP_HEADER,
  };
}
