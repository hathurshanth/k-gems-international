import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { api } from "../server/api";
import { localStore } from "../server/local";
test("Sapphire opens first; original product pricing, enquiries, staff permissions and privacy persist", async () => {
  const dir = await mkdtemp(join(tmpdir(), "kg-showroom-")),
    store = localStore(dir),
    origin = "https://studio.test";
  const env = {
    ADMIN_PASSWORD: crypto.randomUUID(),
    NEXT_PUBLIC_SITE_URL: origin,
    ENQUIRY_TRUSTED_IP_HEADER: "x-test-id",
  };
  const call = (
    path: string,
    method = "GET",
    payload?: Record<string, unknown> | FormData,
    cookie = "",
  ) =>
    api(
      new Request(origin + path, {
        method,
        headers: {
          origin,
          cookie,
          "x-test-id": "studio-flow",
          ...(payload && !(payload instanceof FormData)
            ? { "Content-Type": "application/json" }
            : {}),
        },
        body:
          payload instanceof FormData
            ? payload
            : payload
              ? JSON.stringify(payload)
              : undefined,
      }),
      store,
      env,
    );
  const login = async (password: string, username = "") => {
    const response = await call("/api/admin/auth", "POST", {
      username,
      password,
    });
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie")!.split(";")[0];
  };
  try {
    const studies = await (await call("/api/exhibition")).json();
    assert.equal(studies[0].slug, "sapphire");
    assert.equal(studies.length, 25);
    const owner = await login(env.ADMIN_PASSWORD);
    const endpoint = "/api/admin/extraction";
    const scan = new FormData();
    scan.set("kind", "certificate");
    scan.set("mode", "local");
    scan.set("file", new Blob(["%PDF-1.4\n%%EOF"]), "review.pdf");
    scan.set(
      "pages",
      JSON.stringify([
        {
          page: 1,
          text: "Report Number: TEST-1\nWeight: 2.03 ct\nColour: Blue",
        },
      ]),
    );
    assert.equal((await call(endpoint, "POST", scan)).status, 401);
    const result = await call(endpoint, "POST", scan, owner);
    assert.equal(result.status, 201);
    const { job, autofill } = await result.json();
    assert.deepEqual(autofill, {
      reportNumber: "TEST-1",
      weight: "2.03",
      colour: "Blue",
    });
    assert.equal(job.status, "review");
    const imported = {
      productType: "Gemstone",
      publicationStatus: "Draft",
      name: "OCR workflow test",
      weight: autofill.weight,
      colour: autofill.colour,
      reportNumber: autofill.reportNumber,
      extractionJobs: [job.id],
    };
    assert.equal(
      (await call("/api/admin/gems", "POST", imported, owner)).status,
      422,
    );
    const importedDraft = await call(
      "/api/admin/gems",
      "POST",
      { ...imported, acceptLocalCertificateSources: true },
      owner,
    );
    assert.equal(importedDraft.status, 201);
    const { gem: savedScan } = await importedDraft.json();
    assert.equal(savedScan.weight, "2.03 ct");
    assert.deepEqual(savedScan.extractionJobs, [job.id]);
    assert.equal((await (await call("/api/inventory")).json()).length, 0);
    assert.equal(
      (
        await call(
          "/api/admin/gems/" + savedScan.slug,
          "DELETE",
          undefined,
          owner,
        )
      ).status,
      200,
    );
    assert.equal(job.fields[1].value, "2.03 ct");
    assert.equal(job.fields[1].page, 1);
    const review = {
      id: job.id,
      revision: job.revision,
      fields: [{ index: 1, value: "2.05 ct" }],
    };
    const approved = await call(endpoint, "PATCH", review, owner);
    assert.equal((await approved.json()).fields.weight, "2.05 ct");
    assert.equal((await call(endpoint, "PATCH", review, owner)).status, 409);
    assert.equal(
      (await call(endpoint + "?id=" + job.id + "&source=1")).status,
      401,
    );
    scan.set("mode", "provider");
    scan.set("consent", "yes");
    assert.equal((await call(endpoint, "POST", scan, owner)).status, 503);
    const staffPwd = crypto.randomUUID();
    assert.equal(
      (
        await call(
          "/api/admin/users",
          "POST",
          { id: "desk", role: "Enquiries", enabled: true, password: staffPwd },
          owner,
        )
      ).status,
      200,
    );
    const desk = await login(staffPwd, "desk");
    assert.equal(
      (await call("/api/admin/gems", "GET", undefined, desk)).status,
      403,
    );
    assert.equal(
      (await call("/api/admin/users", "GET", undefined, desk)).status,
      403,
    );
    const absent = await call(
      "/api/admin/gems",
      "POST",
      { publicationStatus: "Draft", productType: "Fine Jewellery" },
      owner,
    );
    assert.equal(absent.status, 201);
    const { gem: draft } = await absent.json();
    assert.ok(draft.reference && draft.productId);
    const pic = new FormData();
    pic.set(
      "file",
      new File(
        [Uint8Array.from(await readFile("public/gem-vault-all/sapphire.png"))],
        "fixture.png",
        { type: "image/png" },
      ),
    );
    pic.set("kind", "photo");
    const staged = await call("/api/admin/assets", "POST", pic, owner);
    assert.ok(staged.ok);
    const { asset } = await staged.json();
    const fields = {
      name: "QA ring",
      productType: "Fine Jewellery",
      gallery: [{ url: asset.url, kind: "photo", label: "QA image" }],
      publicationStatus: "Published",
      salesMode: "Fixed price",
      prices: { LKR: "120.50" },
      attributes: { "Metal type": "test metal" },
      stones: [{ name: "QA stone", role: "centre", weight: "", count: "1" }],
    };
    const create = await call("/api/admin/gems", "POST", fields, owner);
    assert.equal(create.status, 201);
    const { gem } = await create.json();
    let catalogue = await (await call("/api/inventory")).json();
    assert.equal(catalogue.length, 1);
    assert.deepEqual(catalogue[0].prices, { LKR: "120.50" });
    assert.equal(catalogue[0].family, "");
    assert.equal(catalogue[0].stones.length, 1);
    const enquiry = {
      fullName: "Local test",
      email: "local@example.test",
      phone: "+94771111111",
      country: "Sri Lanka",
      gemstone: gem.reference,
      intent: "Purchase request",
      message: "Local purchase request verification",
      consent: true,
      startedAt: Date.now() - 8000,
    };
    assert.equal((await call("/api/enquiry", "POST", enquiry)).status, 201);
    const { items } = await (
      await call("/api/admin/enquiries", "GET", undefined, desk)
    ).json();
    assert.equal(items[0].productId, gem.productId);
    assert.equal(items[0].productUrl, origin + "/collection/" + gem.slug);
    assert.equal(
      (
        await call(
          "/api/admin/enquiries",
          "PATCH",
          { id: items[0].id, status: "Contacted" },
          desk,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await (
          await call("/api/admin/enquiries", "GET", undefined, desk)
        ).json()
      ).items[0].status,
      "Contacted",
    );
    assert.ok(
      (
        await call(
          "/api/admin/gems/" + gem.slug,
          "PATCH",
          { revision: gem.revision, status: "Sold" },
          owner,
        )
      ).ok,
    );
    assert.equal((await call("/api/enquiry", "POST", enquiry)).status, 422);
    assert.equal(
      (
        await call("/api/enquiry", "POST", {
          ...enquiry,
          intent: "Similar items",
        })
      ).status,
      201,
    );
    catalogue = await (await call("/api/inventory")).json();
    assert.equal(catalogue[0].status, "Sold");
    assert.equal(catalogue[0].photo, asset.url);
    assert.ok(
      (
        await call(
          "/api/admin/users",
          "POST",
          { id: "desk", role: "Enquiries", enabled: false },
          owner,
        )
      ).ok,
    );
    assert.equal(
      (await call("/api/admin/enquiries", "GET", undefined, desk)).status,
      401,
    );
    const settings = await (await call("/api/showroom")).json();
    settings.viewing = "Test appointment text.";
    assert.ok((await call("/api/admin/settings", "PUT", settings, owner)).ok);
    assert.equal(
      (await (await call("/api/showroom")).json()).viewing,
      settings.viewing,
    );
    assert.ok(
      (
        await (
          await call("/api/admin/activity", "GET", undefined, owner)
        ).json()
      ).some((v: { subject: string }) => v.subject === gem.reference),
    );
    assert.ok((await call("/api/admin/auth", "DELETE", undefined, owner)).ok);
    assert.equal(
      (await call("/api/admin/users", "GET", undefined, owner)).status,
      401,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
