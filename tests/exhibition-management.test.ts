import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localStore } from "../server/local";
import { exhibitionApi } from "../server/exhibition";
import { exhibition, type Exhibit } from "../data/exhibition";
import { heroConfigApi } from "../server/hero-config";
import { defaultHero } from "../data/hero";
import { visibleGems } from "../components/hero/universe";

test("hero settings persist, reject duplicate studies and keep all studies selectable", async t => {
  const dir = await mkdtemp(join(tmpdir(), "kg-hero-"));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const url = "https://example.test/api/admin/hero-config";
  const save = (featured: string[], admin = true) => heroConfigApi(new Request(url, {
    method:"PATCH", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({...defaultHero, featured}),
  }), localStore(dir), admin);
  await assert.rejects(save(defaultHero.featured,false), {status:403});
  await assert.rejects(save(Array(5).fill("ruby")), {status:422});
  const featured = ["zircon", ...defaultHero.featured.slice(1)];
  await save(featured);
  await assert.rejects(save(featured), {status:409});
  const saved = await (await heroConfigApi(new Request(url),localStore(dir),false)).json();
  assert.deepEqual(saved.featured,featured);
  for (const compact of [true,false]) {
    for (const [i,g] of exhibition.entries()) {
      const view = visibleGems(exhibition,i,compact,false,saved);
      assert.equal(new Set(view.map(v=>v.gem.slug)).size,5);
      assert.equal(view[0].gem,g);
    }
    const opening = visibleGems(exhibition,0,compact,false,defaultHero,true);
    assert.equal(opening.length,25);
    assert.equal(opening[0].gem.slug,"sapphire");
    assert.equal(opening.filter(v=>v.finalSlot).length,5);
  }
});

test("educational visibility, order, profile and camera settings persist independently of inventory", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kg-study-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = localStore(dir),
    origin = "https://example.test";
  const call = (path: string, admin = false, body?: Record<string, unknown>) =>
    exhibitionApi(
      new Request(
        origin + path,
        body
          ? {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {},
      ),
      store,
      admin,
    );
  const publicRows = async () =>
    (await (await call("/api/exhibition")).json()) as Exhibit[];
  assert.equal((await publicRows()).length, 25);
  assert.equal((await publicRows())[0].slug, "sapphire");
  await assert.rejects(call("/api/admin/exhibition"), { status: 401 });
  const path = "/api/admin/exhibition/sapphire";
  await call(path, true, {
    revision: 0,
    visible: false,
    yaw: 0.5,
    tilt: 0.3,
    scale: 1.1,
    cameraX: 2,
    cameraY: -1,
    position: 4,
  });
  assert.ok(!(await publicRows()).some((e) => e.slug === "sapphire"));
  await assert.rejects(call(path, true, { revision: 0, visible: true }), {
    status: 409,
  });
  const e = (
    (await (await call("/api/admin/exhibition", true)).json()) as Exhibit[]
  )[4];
  assert.equal(e.slug, "sapphire");
  assert.equal(e.cameraX, 2);
  await assert.rejects(
    call(path, true, {
      revision: 1,
      profile: { ...e.profile, source: "javascript:alert(1)" },
    }),
    { status: 422 },
  );
  await assert.rejects(
    call(path, true, {
      revision: 1,
      profile: {
        ...e.profile,
        references: { Overview: ["http://example.test"] },
      },
    }),
    { status: 422 },
  );
  await call(path, true, {
    revision: 1,
    visible: true,
    profile: { ...e.profile, description: "Revised description." },
  });
  const persisted = (await (
    await exhibitionApi(
      new Request(origin + "/api/exhibition"),
      localStore(dir),
      false,
    )
  ).json()) as Exhibit[];
  assert.equal(persisted[4].profile.description, "Revised description.");
  assert.equal(persisted[4].revision, 2);
  assert.deepEqual(await store.list(), []);
});

test("studio uploads validate real assets and gate hidden media", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kg-study-media-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = localStore(dir),
    origin = "https://example.test",
    orig = exhibition[0];
  async function create(valid: boolean) {
    const data = new FormData();
    data.set(
      "entry",
      JSON.stringify({
        slug: "study-test",
        profile: orig.profile,
        visible: false,
      }),
    );
    for (const [field, url] of [
      ["poster", orig.poster],
      ["model", orig.model],
      ["alternate", orig.alternate!],
    ]) {
      const content =
        field === "model" && !valid
          ? new Uint8Array([42])
          : new Uint8Array(await readFile("public" + url));
      data.set(field, new Blob([content]), url.split("/").pop());
    }
    return exhibitionApi(
      new Request(origin + "/api/admin/exhibition", {
        method: "POST",
        body: data,
      }),
      store,
      true,
    );
  }
  await assert.rejects(create(false), { status: 415 });
  const saved = (await (await create(true)).json()) as Exhibit;
  for (const url of [saved.model, saved.alternate!, saved.poster]) {
    await assert.rejects(
      exhibitionApi(new Request(origin + url), store, false),
      { status: 404 },
    );
    assert.ok(
      (
        await (
          await exhibitionApi(new Request(origin + url), store, true)
        ).arrayBuffer()
      ).byteLength > 100,
    );
  }
  await exhibitionApi(
    new Request(origin + "/api/admin/exhibition/" + saved.slug, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revision: 1, visible: true }),
    }),
    store,
    true,
  );
  assert.equal(
    (
      await exhibitionApi(new Request(origin + saved.poster), store, false)
    ).headers.get("content-type"),
    "image/png",
  );
  await assert.rejects(create(true), { status: 409 });
});
