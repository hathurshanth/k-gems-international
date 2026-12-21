import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { exhibition } from "../data/exhibition";
import { visibleGems, wrapIndex } from "../components/hero/universe";

test("every educational exhibit maps to a distinct uploaded model and matching PNG", async () => {
  assert.equal(exhibition.length, 25);
  assert.equal(new Set(exhibition.map((g) => g.slug)).size, 25);
  const assets = exhibition.flatMap((g) => [
    g.model,
    ...(g.alternate ? [g.alternate] : []),
  ]);
  assert.equal(new Set(assets).size, 49);
  for (const url of assets)
    assert.equal(
      (await readFile("public" + url)).toString("ascii", 0, 4),
      "glTF",
    );
  for (const gem of exhibition) {
    assert.equal(
      (await readFile("public" + gem.poster)).toString("ascii", 1, 4),
      "PNG",
    );
    assert.ok(gem.name && gem.colour && gem.family && gem.profile.source);
  }
});
test("all 25 studies can occupy the focus position in either layout and material", () => {
  for (const compact of [true, false])
    for (const [index, g] of exhibition.entries()) {
      const view = visibleGems(exhibition, index, compact, true);
      assert.equal(view.length, compact ? 3 : 5);
      assert.equal(new Set(view.map((e) => e.gem.slug)).size, view.length);
      assert.equal(view[0].gem, g);
      assert.equal(view[0].media.model, g.alternate ?? g.model);
      assert.equal(wrapIndex(index + 25, 25), index);
    }
});
