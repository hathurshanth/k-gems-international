import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { exhibition } from "../data/exhibition";
import { defaultHero } from "../data/hero";
import { storage } from "../server/local";

async function snapshot() {
  const fixture = process.argv.includes("--fixture");
  const exhibits = fixture
    ? exhibition
    : await storage.readDocument("educational-exhibition", exhibition);
  const hero = fixture
    ? defaultHero
    : await storage.readDocument("hero-configuration", defaultHero);
  const assets: Record<string, string> = {};
  for (const item of exhibits) {
    for (const path of [item.model, item.alternate, item.poster]) {
      if (!path) continue;
      if (!/^\/gem-vault-all\/[a-z0-9_-]+\.(glb|png)$/i.test(path))
        throw Error(
          "Migrate custom exhibition media before importing " + item.slug,
        );
      const bytes = await readFile("public" + path);
      if (
        path.endsWith(".glb")
          ? bytes.toString("ascii", 0, 4) !== "glTF"
          : bytes.toString("ascii", 1, 4) !== "PNG"
      )
        throw Error("Invalid asset " + path);
      assets[path] = createHash("sha256").update(bytes).digest("hex");
    }
  }
  const dir = fixture ? "outputs/e2e" : "outputs/migration";
  await mkdir(dir, { recursive: true });
  await writeFile(
    dir + "/exhibition.json",
    JSON.stringify({ exhibits, hero, assets }),
    { mode: 0o600 },
  );
  console.log(
    "Exported",
    exhibits.length,
    "exhibits and",
    Object.keys(assets).length,
    "asset checksums",
  );
}
snapshot().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
