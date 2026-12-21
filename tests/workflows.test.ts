import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { api } from "../server/api";
import { localStore } from "../server/local";
import { gemstones as demos, families, selectGems } from "../data/gemstones";
import { chapterFor, framePath } from "../lib/journey";

test("catalogue search, family filters and carat ordering", () => {
  for (const family of families) {
    const rows = selectGems(demos, family, "", 0);
    assert.equal(
      rows.length,
      demos.filter((g) => family === "All" || g.family === family).length,
    );
    assert.ok(rows.every((g) => family === "All" || g.family === family));
  }
  for (const q of [
    "Royal blue",
    "KGI-BS-1042",
    "Ratnapura",
    "Ceylon",
    "Sapphire",
  ])
    assert.ok(
      selectGems(demos, "All", q, 0).some(
        (g) => g.slug === "ceylon-blue-sapphire",
      ),
    );
  assert.equal(selectGems(demos, "Emerald", "Royal blue", 0).length, 0);
  for (const order of [1, 2, 3]) {
    const rows = selectGems(demos, "All", "", order);
    assert.ok(
      rows
        .slice(1)
        .every((g, i) =>
          order === 1
            ? rows[i].name.localeCompare(g.name) <= 0
            : order === 2
              ? parseFloat(rows[i].weight) <= parseFloat(g.weight)
              : parseFloat(rows[i].weight) >= parseFloat(g.weight),
        ),
    );
  }
});
test("journey covers exactly 200 frames in six chapters", async () => {
  const seen = new Set<number>();
  for (let i = 1; i <= 200; i++) {
    seen.add(chapterFor(i));
    const b = await readFile("public" + framePath(i));
    assert.equal(b.readUInt16BE(0), 0xffd8);
  }
  assert.deepEqual([...seen], [0, 1, 2, 3, 4, 5]);
});
test("administrator, upload, catalogue, enquiry and removal share one inventory", async () => {
  const dir = await mkdtemp(join(tmpdir(), "kgi-workflows-"));
  const store = localStore(dir),
    env = {
      ADMIN_PASSWORD: crypto.randomUUID(),
      NEXT_PUBLIC_SITE_URL: "https://preview.example",
      ENQUIRY_TRUSTED_IP_HEADER: "x-test-ip",
    };
  const request = (
    path: string,
    method = "GET",
    body?: unknown,
    cookie = "",
    ip = "owner",
  ) => {
    const isForm = body instanceof FormData;
    const headers: Record<string, string> = {
      Origin: env.NEXT_PUBLIC_SITE_URL,
      "x-test-ip": ip,
    };
    if (cookie) headers.Cookie = cookie;
    if (!isForm && body !== undefined)
      headers["Content-Type"] = "application/json";
    return api(
      new Request(env.NEXT_PUBLIC_SITE_URL + path, {
        method,
        headers,
        body:
          body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      }),
      store,
      env,
    );
  };
  try {
    assert.equal((await request("/api/admin/gems")).status, 401);
    const auth = await request("/api/admin/auth", "POST", {
      password: env.ADMIN_PASSWORD,
    });
    assert.equal(auth.status, 200);
    const set = auth.headers.get("Set-Cookie")!;
    assert.match(set, /HttpOnly/);
    assert.match(set, /SameSite=Strict/);
    assert.match(set, /Secure/);
    const cookie = set.split(";")[0];
    const form = new FormData();
    for (const [k, v] of Object.entries({
      name: "Preview test sapphire",
      reference: "TEST-KG-001",
      weight: "2.8",
      family: "Sapphire",
      cut: "Cushion",
      colour: "Blue",
      origin: "",
      status: "Available",
    }))
      form.set(k, v);
    const image = await readFile("public/gem-vault-all/sapphire.png");
    form.set(
      "photo",
      new File([new Uint8Array(image)], "preview.png", { type: "image/png" }),
    );
    form.set(
      "certificate",
      new File([new Uint8Array(image)], "mock-report.png", {
        type: "image/png",
      }),
    );
    const created = await request("/api/admin/gems", "POST", form, cookie);
    assert.equal(created.status, 201);
    const { gem } = await created.json();
    let rows = await (await request("/api/inventory")).json();
    const publicGem = rows.find((g: { slug: string }) => g.slug === gem.slug);
    assert.equal(rows.length, 1);
    assert.equal(publicGem.hasCertificate, false);
    assert.ok(!("certificate" in publicGem));
    assert.equal((await request(publicGem.photo)).status, 200);
    assert.equal((await request(gem.certificate)).status, 404);
    const doc = await request(gem.certificate, "GET", undefined, cookie);
    assert.equal(doc.status, 200);
    assert.match(doc.headers.get("Content-Disposition")!, /attachment/);
    assert.equal(
      (
        await request(
          "/api/admin/gems/" + gem.slug,
          "PATCH",
          { status: "Reserved" },
          cookie,
        )
      ).status,
      200,
    );
    rows = await (await request("/api/inventory")).json();
    assert.equal(
      rows.find((g: { slug: string }) => g.slug === gem.slug).status,
      "Reserved",
    );
    const enq = {
      fullName: "Preview Tester",
      email: "preview@example.test",
      phone: "+94770000000",
      country: "Sri Lanka",
      gemstone: gem.reference,
      budget: "",
      message: "Local preview workflow test.",
      consent: true,
      startedAt: Date.now() - 5000,
    };
    assert.equal(
      (await request("/api/enquiry", "POST", { ...enq, consent: false }))
        .status,
      422,
    );
    assert.equal(
      (await request("/api/enquiry", "POST", { ...enq, startedAt: Date.now() }))
        .status,
      422,
    );
    const success = await request("/api/enquiry", "POST", enq);
    assert.equal(success.status, 201);
    const data = await success.json();
    assert.match(data.reference, /^KGI-ENQ-/);
    const stored = JSON.parse(
      (await readFile(join(dir, "enquiries.jsonl"), "utf8")).trim(),
    );
    assert.equal(stored.reference, data.reference);
    assert.equal(stored.gemstone, gem.reference);
    assert.ok(stored.consent);
    assert.equal(
      (
        await request("/api/enquiry", "POST", {
          ...enq,
          website: "example.test",
        })
      ).status,
      201,
    );
    assert.equal(
      (await readFile(join(dir, "enquiries.jsonl"), "utf8")).trim().split("\n")
        .length,
      1,
    );
    assert.equal(
      (
        await request(
          "/api/admin/gems/" + gem.slug,
          "DELETE",
          undefined,
          cookie,
        )
      ).status,
      200,
    );
    assert.equal((await request(gem.photo)).status, 404);
    assert.equal((await request("/api/enquiry", "POST", enq)).status, 422);
    assert.equal((await request("/api/enquiry", "POST", enq)).status, 429);
    assert.match(
      (
        await request("/api/admin/auth", "DELETE", undefined, cookie)
      ).headers.get("Set-Cookie")!,
      /Max-Age=0/,
    );
    assert.equal(
      (await request("/api/inventory").then((r) => r.json())).length,
      0,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("enquiry API rejects wrong content type, origin and oversized requests", async () => {
  const dir = await mkdtemp(join(tmpdir(), "kgi-validation-"));
  const store = localStore(dir);
  for (const [origin, type, body, status] of [
    ["https://other.example", "application/json", "{}", 403],
    ["https://preview.test", "text/plain", "{}", 415],
    ["https://preview.test", "application/json", " ".repeat(20001), 413],
  ] as const) {
    const r = await api(
      new Request("https://preview.test/api/enquiry", {
        method: "POST",
        headers: { origin, "content-type": type },
        body,
      }),
      store,
      {},
    );
    assert.equal(r.status, status);
  }
  assert.equal(
    (
      await api(
        new Request("https://preview.test/api/admin/auth", {
          method: "POST",
          headers: {
            origin: "https://preview.test",
            "content-type": "application/json",
          },
          body: "{}",
        }),
        store,
        {},
      )
    ).status,
    503,
  );
  await rm(dir, { recursive: true, force: true });
});
