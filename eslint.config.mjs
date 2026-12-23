import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {rules:{"@next/next/no-html-link-for-pages":"off"}},
  // Override default ignores of eslint-config-next.
  globalIgnores([
    "backend/**",
    "outputs/**",
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "dist/**", ".sites-runtime/**",
    "build/**",
    "next-env.d.ts",
    "scripts/**",
    "assets-candidates/**",
    "public/pdf-viewer/**",
    "public/certificate-ocr/**",
    ".data/**",
  ]),
]);

export default eslintConfig;
