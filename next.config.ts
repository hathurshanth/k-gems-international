import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  images: { unoptimized: true },
  allowedDevOrigins: [
    "localhost",
    "127.0.0.1",
    "terminal.local",
    ...(process.env.NEXT_ALLOWED_DEV_ORIGINS?.split(",")
      .map((v) => v.trim())
      .filter(Boolean) ?? []),
  ],
  turbopack: {
    root: process.cwd(),
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};
export default config;
