import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { api } from "../server/api";
import { localStore } from "../server/local";
import { defaultLocations, type LocationDocument } from "../data/locations";
test("locations persist, enforce owner access, validate media and synchronize public status/visibility", async () => {
  const dir = await mkdtemp(join(tmpdir(), "kg-location-")),
    origin = "https://locations.test",
    env = {
      ADMIN_PASSWORD: crypto.randomUUID(),
      NEXT_PUBLIC_SITE_URL: origin,
      ENQUIRY_TRUSTED_IP_HEADER: "x-test-id",
    };
  let store = localStore(dir),
    cookie = "";
  const call = (path: string, method = "GET", body?: unknown, auth = true) =>
    api(
      new Request(origin + path, {
        method,
        headers: {
          origin,
          "x-test-id": "location-test",
          ...(auth ? { cookie } : {}),
          ...(body && !(body instanceof FormData)
            ? { "content-type": "application/json" }
            : {}),
        },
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
  try {
    assert.equal(
      (await call("/api/admin/locations", "GET", undefined, false)).status,
      401,
    );
    let pub = await (
      await call("/api/locations", "GET", undefined, false)
    ).json();
    assert.equal(pub[0].status, "Coming Soon");
    assert.equal(pub[0].openingDate, "");
    assert.equal(pub.length, 3);
    const login = await call("/api/admin/auth", "POST", {
      password: env.ADMIN_PASSWORD,
    });
    cookie = login.headers.get("set-cookie")!.split(";")[0];
    let doc: LocationDocument = await (
      await call("/api/admin/locations")
    ).json();
    const row = { ...doc.items[0], status: "Now Open", hours: "10:00–18:00" };
    let r = await call("/api/admin/locations", "PATCH", {
      revision: doc.revision,
      record: row,
    });
    assert.equal(r.status, 200, await r.clone().text());
    doc = await r.json();
    store = localStore(dir);
    pub = await (await call("/api/locations", "GET", undefined, false)).json();
    assert.equal(pub[0].status, "Now Open");
    assert.ok(!pub[0].description.includes("upcoming"));
    assert.equal(
      (
        await call("/api/admin/locations", "PATCH", {
          revision: 0,
          record: row,
        })
      ).status,
      409,
    );
    for (const patch of [
      { latitude: 91 },
      { longitude: Infinity },
      { mapsLink: "javascript:alert(1)" },
      { cover: "/secret.jpg" },
      { status: "Maybe" },
      { gallery: [{}] },
      { visible: "yes" },
      { openingDate: "2026-02-31" },
    ])
      assert.equal(
        (
          await call("/api/admin/locations", "PATCH", {
            revision: doc.revision,
            record: { ...row, ...patch },
          })
        ).status,
        422,
      );
    const image = await readFile(
      join(process.cwd(), "public/brand/k-gems-badge.webp"),
    );
    const form = new FormData();
    form.set(
      "file",
      new File([image], "showroom.webp", { type: "image/webp" }),
    );
    r = await call("/api/admin/corporate/upload", "POST", form);
    assert.equal(r.status, 201);
    const { url } = await r.json();
    r = await call("/api/admin/locations", "PATCH", {
      revision: doc.revision,
      record: { ...row, cover: url, gallery: [url] },
    });
    assert.equal(r.status, 200);
    doc = await r.json();
    assert.equal((await call(url, "GET", undefined, false)).status, 200);
    r = await call("/api/admin/locations", "PATCH", {
      revision: doc.revision,
      record: { ...row, cover: url, gallery: [url], visible: false },
    });
    doc = await r.json();
    assert.equal(
      (await (await call("/api/locations", "GET", undefined, false)).json())
        .length,
      2,
    );
    assert.equal((await call(url, "GET", undefined, false)).status, 404);
    r = await call("/api/admin/locations", "PATCH", {
      revision: doc.revision,
      record: { ...row, visible: true, status: "Temporarily Closed" },
    });
    assert.equal(r.status, 200);
    doc = await r.json();
    r = await call("/api/admin/locations", "PATCH", {
      revision: doc.revision,
      record: {
        ...defaultLocations.items[0],
        id: "second-branch",
        name: "Second branch",
        visible: false,
      },
    });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).items.length, 4);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
