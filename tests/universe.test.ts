import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { exhibition } from "../data/exhibition";
import { carouselOrder, visibleGems, wrapIndex } from "../components/hero/universe";
import { defaultHero } from "../data/hero";

test("the configured carousel shifts one slot at every step, including both seams", () => {
  const ring = carouselOrder(exhibition, defaultHero);
  for (const compact of [true, false]) {
    const view = (i: number) =>
      visibleGems(ring, wrapIndex(i, ring.length), compact, false, defaultHero)
        .map(entry => entry.gem.slug);
    assert.deepEqual(view(0), defaultHero.featured);
    for (let i = 0; i < 25; i++) {
      const current = view(i);
      assert.equal(new Set(current).size, 5);
      const next = view(i + 1);
      const previous = view(i - 1);
      assert.deepEqual([next[3], next[4], next[0], next[1]], [current[4], current[0], current[1], current[2]]);
      assert.deepEqual([previous[4], previous[0], previous[1], previous[2]], [current[3], current[4], current[0], current[1]]);
      assert.ok(!current.includes(next[2]));
      assert.ok(!current.includes(previous[3]));
    }
  }
});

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
