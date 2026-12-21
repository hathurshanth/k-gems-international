import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { api } from "../server/api";
import { localStore } from "../server/local";
import { blankPartner, type CorporateDocument } from "../data/corporate";
import { initialCorporate } from "../server/corporate";

test("approved originals map to the founder and all eight distinct companies", async () => {
  assert.equal(initialCorporate.founder.live?.fullName, "EM. Kiyas");
  assert.equal(initialCorporate.founder.live?.designation, "Founder");
  assert.equal(initialCorporate.partners.length, 8);
  assert.equal(
    new Set(initialCorporate.partners.map((p) => p.live?.logo)).size,
    8,
  );
  for (const path of [
    initialCorporate.founder.live!.photo,
    ...initialCorporate.partners.map((p) => p.live!.logo),
  ])
    assert.ok((await stat(join(process.cwd(), "public", path))).size > 0);
  for (const p of initialCorporate.partners) {
    assert.equal(p.live?.website, "");
    assert.equal(p.live?.registration, "");
    assert.equal(p.live?.relationship, "");
  }
});

test("corporate drafts, publishing, visibility, ordering and deletion persist without leaking private media", async () => {
  const dir = await mkdtemp(join(tmpdir(), "kg-corporate-")),
    origin = "https://corporate.test";
  const env = {
    ADMIN_PASSWORD: crypto.randomUUID(),
    NEXT_PUBLIC_SITE_URL: origin,
    ENQUIRY_TRUSTED_IP_HEADER: "x-test-id",
  };
  let store = localStore(dir),
    cookie = "";
  async function call(
    path: string,
    method = "GET",
    body?: unknown,
    auth = true,
  ) {
    return api(
      new Request(origin + path, {
        method,
        headers: {
          origin,
          "x-test-id": "corporate-flow",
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
  }
  let doc: CorporateDocument;
  const getPublic = async () =>
    (await call("/api/corporate", "GET", undefined, false)).json();
  async function change(body: Record<string, unknown>, status = 200) {
    const r = await call("/api/admin/corporate", "PATCH", {
      revision: doc.revision,
      ...body,
    });
    assert.equal(r.status, status, await r.clone().text());
    if (status === 200) doc = await r.json();
    return r;
  }
  try {
    assert.equal(
      (await call("/api/admin/corporate", "GET", undefined, false)).status,
      401,
    );
    const login = await call("/api/admin/auth", "POST", {
      password: env.ADMIN_PASSWORD,
    });
    assert.equal(login.status, 200);
    cookie = login.headers.get("set-cookie")!.split(";")[0];
    doc = await (await call("/api/admin/corporate")).json();
    assert.equal((await getPublic()).partners.length, 8);
    const form = new FormData();
    form.set(
      "file",
      new Blob([await readFile("public/corporate/elm-kiyas-founder.webp")], {
        type: "image/webp",
      }),
      "../../unsafe.webp",
    );
    assert.equal(
      (await call("/api/admin/corporate/upload", "POST", form, false)).status,
      401,
    );
    const upload = await call("/api/admin/corporate/upload", "POST", form);
    assert.equal(upload.status, 201);
    const { url } = await upload.json();
    assert.match(url, /^\/api\/corporate-media\/[a-f0-9-]+\.webp$/);
    assert.equal((await call(url, "GET", undefined, false)).status, 404);
    assert.equal((await call(url)).status, 200);
    const founder = {
      ...doc.founder.draft,
      biography: "Private draft biography",
      photo: url,
      focalX: 40,
      zoom: 1.15,
    };
    await change({ action: "save-founder", founder });
    assert.equal((await getPublic()).founder.biography, "");
    await change({ action: "publish-founder", founder }, 422);
    await change({ action: "publish-founder", founder, approved: true });
    assert.equal((await getPublic()).founder.biography, founder.biography);
    assert.equal((await call(url, "GET", undefined, false)).status, 200);
    await change({ action: "founder-visibility", visible: false });
    assert.equal((await getPublic()).founder, null);
    assert.equal((await call(url, "GET", undefined, false)).status, 404);
    await change({ action: "founder-visibility", visible: true });
    const id = crypto.randomUUID(),
      partner = {
        ...blankPartner(id, 20),
        name: "Test company",
        logo: url,
        category: "Approved category",
        website: "https://example.org",
        services: "Service one",
      };
    await change({ action: "save-partner", partner });
    assert.equal((await getPublic()).partners.length, 8);
    await change({ action: "publish-partner", partner, approved: true });
    assert.equal((await getPublic()).partners.length, 9);
    await change({
      action: "save-partner",
      partner: { ...partner, description: "Unpublished company overview" },
    });
    assert.equal(
      (await getPublic()).partners.find((p: { id: string }) => p.id === id)
        .description,
      "",
    );
    await change({ action: "partner-visibility", id, visible: false });
    assert.equal((await getPublic()).partners.length, 8);
    await change({ action: "partner-visibility", id, visible: true });
    assert.equal(
      (await getPublic()).partners.find((p: { id: string }) => p.id === id)
        .description,
      "",
    );
    const ids = doc.partners.map((p) => p.draft.id).reverse();
    await change({ action: "reorder", ids });
    assert.equal((await getPublic()).partners[0].id, id);
    await change({ action: "heading", heading: "Our Company Network" });
    assert.equal((await getPublic()).heading, "Our Company Network");
    store = localStore(dir);
    assert.equal((await getPublic()).partners[0].id, id);
    assert.equal((await getPublic()).founder.photo, url);
    await change({ action: "delete-partner", id }, 422);
    await change({ action: "delete-partner", id, confirm: true });
    assert.equal((await getPublic()).partners.length, 8);
    const stale = await call("/api/admin/corporate", "PATCH", {
      revision: 0,
      action: "heading",
      heading: "Stale",
    });
    assert.equal(stale.status, 409);
    const saved = JSON.parse(
      await readFile(join(dir, "corporate.json"), "utf8"),
    );
    assert.equal(saved.heading, "Our Company Network");
    const activity = JSON.parse(
      await readFile(join(dir, "activity.json"), "utf8"),
    );
    assert.ok(
      activity.some(
        (a: { action: string }) => a.action === "PATCH /api/admin/corporate",
      ),
    );
    await change(
      {
        action: "save-partner",
        partner: { ...partner, website: "javascript:alert(1)" },
      },
      422,
    );
    await change(
      {
        action: "save-partner",
        partner: { ...partner, logo: "/api/media/private-certificate.png" },
      },
      422,
    );
    await change(
      { action: "save-founder", founder: { ...founder, zoom: 99 } },
      422,
    );
    const bad = new FormData();
    bad.set(
      "file",
      new Blob(["<svg onload='alert(1)'></svg>"], { type: "image/png" }),
      "fake.png",
    );
    assert.equal(
      (await call("/api/admin/corporate/upload", "POST", bad)).status,
      415,
    );
    const large = new FormData();
    large.set(
      "file",
      new Blob([new Uint8Array(6 * 1024 * 1024)]),
      "oversized.webp",
    );
    assert.equal(
      (await call("/api/admin/corporate/upload", "POST", large)).status,
      413,
    );
    const cross = await api(
      new Request(origin + "/api/admin/corporate", {
        method: "PATCH",
        headers: {
          origin: "https://foreign.test",
          cookie,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          revision: doc.revision,
          action: "heading",
          heading: "Forged",
        }),
      }),
      store,
      env,
    );
    assert.equal(cross.status, 403);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("inventory staff cannot read or mutate private corporate drafts", async () => {
  const dir = await mkdtemp(join(tmpdir(), "kg-corporate-role-")),
    store = localStore(dir),
    origin = "https://roles.test",
    env = { ADMIN_PASSWORD: crypto.randomUUID(), NEXT_PUBLIC_SITE_URL: origin };
  const call = (path: string, method = "GET", body?: unknown, cookie = "") =>
    api(
      new Request(origin + path, {
        method,
        headers: { origin, cookie, "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      }),
      store,
      env,
    );
  try {
    const login = await call("/api/admin/auth", "POST", {
      password: env.ADMIN_PASSWORD,
    });
    const owner = login.headers.get("set-cookie")!.split(";")[0];
    const response = await call(
      "/api/admin/users",
      "POST",
      {
        id: "corporate-inventory",
        enabled: true,
        password: "StrongPassword-3491!",
        role: "Inventory",
      },
      owner,
    );
    assert.equal(response.status, 200, await response.clone().text());
    const staff = await call("/api/admin/auth", "POST", {
      username: "corporate-inventory",
      password: "StrongPassword-3491!",
    });
    assert.equal(staff.status, 200);
    const cookie = staff.headers.get("set-cookie")!.split(";")[0];
    assert.equal(
      (await call("/api/admin/corporate", "GET", undefined, cookie)).status,
      403,
    );
    assert.equal(
      (
        await call(
          "/api/admin/corporate",
          "PATCH",
          { action: "heading", heading: "Unauthorized", revision: 0 },
          cookie,
        )
      ).status,
      403,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
