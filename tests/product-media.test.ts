import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  productMediaApi,
  validateGallery,
  withGalleryAssets,
} from "../server/product-media";
import { localStore } from "../server/local";
import { ApiError, type RecordGem } from "../server/storage";
import { gemstones } from "../data/gemstones";
import {
  productMediaItems,
  publicGallery,
  type LibraryAsset,
} from "../data/product-media";

test("originals are staged privately and public media follow product publication and per-certificate consent", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kgi-media-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = localStore(dir),
    url = "https://isolated.example";
  const call = (
    path: string,
    method = "GET",
    admin = false,
    body?: FormData,
    headers?: Record<string, string>,
  ) =>
    productMediaApi(
      new Request(url + path, { method, body, headers }),
      store,
      admin,
    );
  const error = (status: number) => (e: unknown) =>
    e instanceof ApiError && e.status === status;
  async function add(kind: string, bytes: Uint8Array, name: string) {
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", new Blob([Uint8Array.from(bytes).buffer]), name);
    const res = await call("/api/admin/assets", "POST", true, form);
    assert.equal(res.status, 201);
    return (await res.json()).asset as LibraryAsset;
  }
  await assert.rejects(call("/api/admin/assets"), error(401));
  await assert.rejects(
    add("photo", new TextEncoder().encode("<svg/onload=alert(1)>"), "look.png"),
    error(415),
  );
  const source = await readFile("public/gem-vault-all/sapphire.png");
  const photo = await add("photo", source, "Original.png");
  const report = await add(
    "certificate",
    new TextEncoder().encode("%PDF-1.4\n%%EOF\n"),
    "Report.pdf",
  );
  const reopen = localStore(dir);
  assert.equal((await validateGallery([photo], reopen))[0].url, photo.url);
  assert.deepEqual(
    new Uint8Array(await (await call(photo.url, "GET", true)).arrayBuffer()),
    Uint8Array.from(source),
  );
  await assert.rejects(call(photo.url), error(404));
  await assert.rejects(
    validateGallery([{ ...report, kind: "photo" }], store),
    error(422),
  );
  await assert.rejects(validateGallery([photo, photo], store), error(422));
  await assert.rejects(
    validateGallery(
      [{ ...photo, url: "https://invalid.example/q.png" }],
      store,
    ),
    error(422),
  );
  const gallery = await validateGallery(
    [{ ...photo, label: "Face-up view" }, report],
    store,
  );
  const row: RecordGem = {
    ...gemstones[0],
    slug: "fixture-original",
    demo: false,
    status: "Sold",
    publicationStatus: "Draft",
    gallery,
  };
  await withGalleryAssets(gallery, store, async () => {
    await assert.rejects(
      call("/api/admin/assets/" + photo.id, "DELETE", true),
      error(409),
    );
    await store.mutate((rows) => [...rows, row]);
  });
  await assert.rejects(call(photo.url), error(404));
  await store.mutate((rows) =>
    rows.map((r) => ({ ...r, publicationStatus: "Published" })),
  );
  const range = await call(photo.url, "GET", false, undefined, {
    range: "bytes=2-5",
  });
  assert.equal(range.status, 206);
  assert.equal(
    range.headers.get("content-range"),
    "bytes 2-5/" + source.byteLength,
  );
  assert.deepEqual(
    new Uint8Array(await range.arrayBuffer()),
    Uint8Array.from(source.subarray(2, 6)),
  );
  assert.equal(
    (await call(photo.url, "HEAD")).headers.get("content-length"),
    String(source.byteLength),
  );
  assert.equal(
    (
      await call(photo.url, "GET", false, undefined, {
        range: "bytes=10000000-",
      })
    ).status,
    416,
  );
  await assert.rejects(call(report.url), error(404));
  assert.equal(publicGallery(gallery).length, 1);
  await store.mutate((rows) =>
    rows.map((r) => ({
      ...r,
      gallery: r.gallery!.map((f) =>
        f.kind === "certificate" ? { ...f, public: true } : f,
      ),
    })),
  );
  assert.equal((await call(report.url)).status, 200);
  await store.mutate((rows) =>
    rows.map((r) => ({ ...r, publicationStatus: "Draft" })),
  );
  await assert.rejects(call(report.url), error(404));
  await assert.rejects(
    call("/api/admin/assets/" + report.id, "DELETE", true),
    error(409),
  );
  const library = await (
    await call("/api/admin/assets?kind=certificate&q=report", "GET", true)
  ).json();
  assert.equal(library.total, 1);
  assert.equal(library.items[0].linked, 1);
  await store.mutate(() => []);
  assert.equal(
    (await call("/api/admin/assets/" + report.id, "DELETE", true)).status,
    200,
  );
  await assert.rejects(call(report.url, "GET", true), error(404));
  assert.equal(await store.read(report.id), null);
  assert.equal(
    productMediaItems({ photo: "/api/media/original.png" })[0].kind,
    "photo",
  );
});
