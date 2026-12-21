// Package the production Next pages and their real assets for the private Site.
import fs from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const appDir = ".next/server/app";
const out = "dist";
const pages = {};
for (const entry of await fs.readdir(appDir, {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
  const filename = path.join(entry.parentPath, entry.name);
  const route = path
    .relative(appDir, filename)
    .replaceAll(path.sep, "/")
    .replace(/\.html$/, "");
  // Next renders the live catalogue per request. The Worker fills a built
  // copy of the same page using the inventory in its storage binding.
  const publicPath =
    route === "collection/catalogue-template" ? "collection" : route;
  pages["/" + (publicPath === "index" ? "" : publicPath)] = await fs.readFile(
    filename,
    "utf8",
  );
}
pages["/robots.txt"] = await fs.readFile(appDir + "/robots.txt.body", "utf8");
for (const route of [
  "/",
  "/collection",
  "/enquiry",
  "/privacy",
  "/terms",
  "/admin",
  "/_not-found",
  "/collection/listing-template",
  "/collection/demo-template",
]) {
  if (!pages[route]) throw new Error("Missing built page " + route);
}
await fs.rm(out, { recursive: true, force: true });
await fs.mkdir(out + "/server", { recursive: true });
await fs.mkdir(out + "/.openai", { recursive: true });
await fs.copyFile(".openai/hosting.json", out + "/.openai/hosting.json");
await fs.cp("public", out + "/client", { recursive: true });
await fs.cp(".next/static", out + "/client/_next/static", {
  recursive: true,
  filter: (p) => !p.endsWith(".map"),
});
await build({
  entryPoints: ["worker/index.ts"],
  outfile: out + "/server/index.js",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  minify: true,
  define: {
    "process.env.NEXT_PUBLIC_SITE_URL": JSON.stringify(
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    ),
    "process.env.NEXT_PUBLIC_SHOW_DEMOS": JSON.stringify(
      process.env.NEXT_PUBLIC_SHOW_DEMOS || "true",
    ),
  },
  plugins: [
    {
      name: "prerendered-pages",
      setup(b) {
        b.onResolve({ filter: /^kg:pages$/ }, () => ({
          path: "pages",
          namespace: "kg",
        }));
        b.onLoad({ filter: /.*/, namespace: "kg" }, () => ({
          contents: JSON.stringify(pages),
          loader: "json",
        }));
      },
    },
  ],
});
console.log(
  "Prepared " +
    Object.keys(pages).length +
    " page documents, Worker APIs and local assets.",
);
