import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import "./prepare-pdf-viewer.mjs";
const require = createRequire(import.meta.url);
const result = spawnSync(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "build"],
  { stdio: "inherit", env: { ...process.env, KG_PACKAGING: "1" } },
);
if (result.status !== 0) process.exit(result.status ?? 1);
await import("./package-worker.mjs");
