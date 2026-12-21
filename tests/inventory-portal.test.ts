import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { api } from "../server/api";
import { localStore } from "../server/local";
import {
  gemstones,
  modelOptions,
  modelPath,
  type GemFamily,
} from "../data/gemstones";
import { modelLibrary } from "../data/models";
import { modelFileError } from "../lib/model-file";
import type { RecordGem } from "../server/storage";

test("every family and sample maps to an existing, validated mesh", async () => {
  const directory = "public/gem-vault-all";
  const families = Object.keys(modelLibrary) as GemFamily[];
  const files = await readdir(directory);
  assert.equal(families.length, 24);
  assert.deepEqual(
    [
      ...families.flatMap((f) => modelOptions(f)),
      "Natural_Clear_Quartz_Cluster.glb",
    ].sort(),
    files.filter((f) => f.endsWith(".glb")).sort(),
  );
  for (const family of families) {
    const { model } = modelLibrary[family];
    assert.ok(files.includes(model + ".png"));
    for (const filename of modelOptions(family)) {
      const bytes = Uint8Array.from(
        await readFile(join(directory, filename)),
      ).buffer;
      assert.equal(modelFileError(bytes), undefined, filename);
    }
  }
  for (const g of gemstones) {
    assert.ok(g.family);
    assert.equal(
      modelPath(g),
      "/gem-vault-all/" + modelLibrary[g.family].model + "-glass.glb",
    );
  }
  assert.ok(modelFileError(new ArrayBuffer(20)));
});

test("drafts, publication, media, duplication and bulk sale use the same durable records", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kgi-editor-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = localStore(dir),
    origin = "https://isolated.example";
  const env = {
    ADMIN_PASSWORD: crypto.randomUUID(),
    NEXT_PUBLIC_SITE_URL: origin,
    ENQUIRY_TRUSTED_IP_HEADER: "x-test-ip",
  };
  let cookie = "";
  const req = (
    path: string,
    method = "GET",
    body?: FormData | object,
    signed = true,
    extra: Record<string, string> = {},
  ) => {
    const headers: Record<string, string> = {
      origin,
      "x-test-ip": "portal-flow",
      ...extra,
    };
    if (signed && cookie) headers.cookie = cookie;
    if (body && !(body instanceof FormData))
      headers["content-type"] = "application/json";
    return api(
      new Request(origin + path, {
        method,
        headers,
        body:
          body instanceof FormData
            ? body
            : body
              ? JSON.stringify(body)
              : undefined,
      }),
      store,
      env,
    );
  };
  const admin = "/api/admin/gems",
    bulk = "/api/admin/availability";
  const publicRows = async (): Promise<RecordGem[]> =>
    (await req("/api/inventory", "GET", undefined, false)).json();
  const edit = async (g: RecordGem, values: object): Promise<RecordGem> => {
    const response = await req(admin + "/" + g.slug, "PATCH", {
      ...values,
      revision: g.revision,
    });
    assert.equal(response.status, 200);
    return (await response.json()).gem;
  };
  for (const [endpoint, method] of [
    [admin, "GET"],
    [admin, "POST"],
    [admin + "/private", "PATCH"],
    [admin + "/private", "DELETE"],
    [bulk, "POST"],
  ])
    assert.equal((await req(endpoint, method)).status, 401);
  assert.equal(
    (await req("/api/admin/auth", "POST", { password: "incorrect-test-value" }))
      .status,
    401,
  );
  const session = await req("/api/admin/auth", "POST", {
    password: env.ADMIN_PASSWORD,
  });
  assert.equal(session.status, 200);
  cookie = session.headers.get("set-cookie")!.split(";")[0];
  const form = new FormData();
  for (const [key, val] of Object.entries({
    name: "QA test sapphire",
    reference: "QA-109",
    weight: "1.75",
    colour: "Blue",
    family: "Sapphire",
    cut: "Cushion",
    status: "Available",
    publicationStatus: "Draft",
    internalNotes: "Private bench note",
    certificationStatus: "Report on file",
    modelFilename: "sapphire-jewel.glb",
  }))
    form.set(key, val);
  const file = async (f: string, type: string) =>
    new File(
      [Uint8Array.from(await readFile("public/gem-vault-all/" + f))],
      f,
      { type },
    );
  form.set("photo", await file("sapphire.png", "image/png"));
  form.set(
    "modelUpload",
    await file("sapphire-glass.glb", "model/gltf-binary"),
  );
  form.set(
    "certificate",
    new File(["%PDF-1.4\n% isolated test document\n%%EOF"], "test.pdf", {
      type: "application/pdf",
    }),
  );
  const created = await req(admin, "POST", form);
  assert.equal(created.status, 201);
  let stone: RecordGem = (await created.json()).gem;
  assert.equal(stone.publicationStatus, "Draft");
  assert.ok(stone.createdAt);
  assert.equal(stone.revision, 1);
  assert.equal((await localStore(dir).list())[0].slug, stone.slug);
  assert.equal(
    (await publicRows()).some((g) => g.reference === stone.reference),
    false,
  );
  for (const asset of [stone.photo!, stone.modelUpload!, stone.certificate!]) {
    assert.equal((await req(asset, "GET", undefined, false)).status, 404);
    assert.equal((await req(asset)).status, 200);
  }
  const preview = await req(stone.certificate! + "?preview=1");
  assert.match(preview.headers.get("content-disposition")!, /inline/);
  const photo = stone.photo!;
  stone = await edit(stone, {
    publicationStatus: "Published",
    origin: "",
    reportNumber: "QA-ONLY",
    viewer: { autoRotate: false, speed: 0.75, zoom: 1.1 },
  });
  const listing = (await publicRows()).find(
    (g) => g.reference === stone.reference,
  )!;
  assert.equal(listing.hasCertificate, false);
  assert.equal(listing.viewer?.autoRotate, false);
  for (const key of [
    "internalNotes",
    "certificate",
    "publicationStatus",
    "revision",
    "updatedAt",
    "createdAt",
  ])
    assert.ok(!(key in listing), key);
  assert.equal((await req(photo, "HEAD", undefined, false)).status, 200);
  assert.equal(
    (await req(stone.certificate!, "GET", undefined, false)).status,
    404,
  );
  assert.equal(
    (await req(stone.modelUpload!, "GET", undefined, false)).status,
    404,
  );
  const range = await req(stone.modelUpload!, "GET", undefined, true, {
    range: "bytes=0-3",
  });
  assert.equal(range.status, 206);
  assert.equal(await range.text(), "glTF");
  assert.equal(
    (
      await req(admin + "/" + stone.slug, "PATCH", {
        revision: 0,
        colour: "Pink",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await req(admin + "/" + stone.slug, "PATCH", {
        modelFilename: "ruby-glass.glb",
      })
    ).status,
    422,
  );
  const unsupported = new FormData();
  unsupported.set(
    "photo",
    new File(["A plain text attachment"], "note.txt", { type: "text/plain" }),
  );
  assert.equal(
    (await req(admin + "/" + stone.slug, "PATCH", unsupported)).status,
    415,
  );
  const copied = await req(admin, "POST", {
    duplicateFrom: stone.slug,
    sourceRevision: stone.revision,
    reference: "QA-110",
    slug: "qa-copy",
  });
  assert.equal(copied.status, 201);
  const copy: RecordGem = (await copied.json()).gem;
  assert.equal(copy.publicationStatus, "Draft");
  assert.equal(copy.photo, photo);
  assert.equal(copy.certificate, undefined);
  assert.equal(copy.internalNotes, "");
  assert.equal(copy.reportNumber, "");
  assert.equal(
    (
      await req(admin, "POST", {
        duplicateFrom: stone.slug,
        reference: stone.reference,
        slug: "qa-copy-two",
      })
    ).status,
    409,
  );
  const replacement = new FormData();
  replacement.set("photo", await file("sapphire.png", "image/png"));
  replacement.set("revision", String(stone.revision));
  const updated = await req(admin + "/" + stone.slug, "PATCH", replacement);
  assert.equal(updated.status, 200);
  stone = (await updated.json()).gem;
  assert.notEqual(stone.photo, photo);
  assert.equal((await req(photo, "GET", undefined, false)).status, 404);
  assert.equal((await req(photo)).status, 200);
  const items = [
    { slug: stone.slug, revision: stone.revision },
    { slug: copy.slug, revision: copy.revision },
  ];
  assert.equal(
    (
      await req(bulk, "POST", {
        items: [items[0], { ...items[1], revision: 99 }],
        status: "Sold",
      })
    ).status,
    409,
  );
  assert.ok((await publicRows()).some((g) => g.reference === stone.reference));
  assert.equal(
    (await req(bulk, "POST", { items, status: "Sold" })).status,
    200,
  );
  assert.ok(
    (await publicRows()).some(
      (g) => g.slug === stone.slug && g.status === "Sold",
    ),
  );
  assert.equal((await req(stone.photo!, "GET", undefined, false)).status, 200);
  stone = (await (await req(admin)).json()).find(
    (g: RecordGem) => g.slug === stone.slug,
  );
  assert.equal(stone.publicationStatus, "Published");
  stone = await edit(stone, { publicationStatus: "Draft" });
  stone = await edit(stone, { status: "Available" });
  assert.ok(!(await publicRows()).some((g) => g.slug === stone.slug));
  stone = await edit(stone, {
    publicationStatus: "Published",
    remove_modelUpload: true,
  });
  assert.ok((await publicRows()).some((g) => g.slug === stone.slug));
  assert.equal(stone.modelUpload, undefined);
  assert.equal(
    (await req(admin + "/ruby", "PATCH", { publicationStatus: "Published" }))
      .status,
    404,
  );
  assert.ok(!(await publicRows()).some((g) => g.demo));
  assert.equal((await req(admin + "/" + copy.slug, "DELETE")).status, 200);
  assert.equal((await req(photo)).status, 404);
  assert.equal((await req(admin + "/" + stone.slug, "DELETE")).status, 200);
  assert.equal((await publicRows()).length, 0);
  for (const productType of ["Gemstone", "Fine Jewellery"]) {
    const minimal = new FormData();
    minimal.set("productType", productType);
    minimal.set("name", "QA product");
    minimal.set("publicationStatus", "Published");
    assert.equal((await req(admin, "POST", minimal)).status, 422);
    minimal.set("photo", await file("sapphire.png", "image/png"));
    const created = await req(admin, "POST", minimal);
    assert.equal(created.status, 201);
    let item: RecordGem = (await created.json()).gem;
    item = await edit(item, { status: "Reserved" });
    item = await edit(item, { status: "Sold" });
    assert.ok(
      (await publicRows()).some(
        (p) =>
          p.slug === item.slug &&
          p.productType === productType &&
          p.status === "Sold",
      ),
    );
    item = await edit(item, { publicationStatus: "Draft" });
    assert.ok(!(await publicRows()).some((p) => p.slug === item.slug));
    item = await edit(item, { publicationStatus: "Published" });
    item = await edit(item, { status: "Available" });
    assert.ok(
      (await publicRows()).some(
        (p) => p.slug === item.slug && p.status === "Available",
      ),
    );
    assert.equal((await req(admin + "/" + item.slug, "DELETE")).status, 200);
  }
  const signedOut = await req("/api/admin/auth", "DELETE");
  assert.match(signedOut.headers.get("set-cookie")!, /Max-Age=0/);
  cookie = "";
  assert.equal((await req(admin)).status, 401);
});
