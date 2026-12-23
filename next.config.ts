import type { NextConfig } from "next";
const config: NextConfig = {
  ...(process.env.KG_E2E === "1"
    ? {
        distDir: "outputs/next-e2e",
        typescript: { tsconfigPath: "tsconfig.e2e.json" },
      }
    : {}),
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
