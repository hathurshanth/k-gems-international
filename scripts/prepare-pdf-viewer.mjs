import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const source = path.dirname(require.resolve("pdfjs-dist/package.json"));
const output = path.resolve("public/pdf-viewer");
await fs.mkdir(output, { recursive: true });
for (const directory of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  await fs.cp(path.join(source, directory), path.join(output, directory), {
    recursive: true,
  });
}
await fs.copyFile(path.join(source, "LICENSE"), path.join(output, "LICENSE"));
await fs.copyFile(
  path.join(source, "build/pdf.worker.min.mjs"),
  path.join(output, "pdf.worker.min.mjs"),
);
