// Keep normal Next CLI options while accepting the managed preview's host flags.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import "./prepare-pdf-viewer.mjs";
const args = process.argv
  .slice(2)
  .filter((s) => s !== "--strictPort")
  .map((s) => (s === "--host" ? "--hostname" : s));
const child = spawn(
  process.execPath,
  [
    createRequire(import.meta.url).resolve("next/dist/bin/next"),
    "dev",
    ...args,
  ],
  { stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
