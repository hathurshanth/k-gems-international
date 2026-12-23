import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogue, productBySlug, streamMedia } from "../services/products";
import { submitEnquiry } from "../services/enquiries";
import { initial } from "../lib/validation";
import { localStore } from "../server/local";

const base = "http://example.test/api/v1";
const store = localStore();
const id = "95219932-930d-43cd-a769-bf748c155639";
const item = {
  name: "Bridge test",
  reference: "REF",
  slug: "item",
  status: "Available",
  palette: {},
  photo: base + "/media/" + id,
};

test("Laravel catalogue reads all pages and converts file links to local paths", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async (url: URL) => {
    const page = Number(url.searchParams.get("page"));
    return Response.json({
      data: [{ ...item, slug: "item-" + page }],
      meta: { current_page: page, last_page: 2, total: 2 },
    });
  });
  const result = await catalogue(store, base);
  assert.equal(request.mock.callCount(), 2);
  assert.deepEqual(
    result.map((g) => g.slug),
    ["item-1", "item-2"],
  );
  assert.equal(result[0].photo, "/api/catalogue-media/" + id);
});

test("Laravel errors never substitute legacy inventory, and writes are not retried", async (t) => {
  const request = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(catalogue(store, base), { status: 503 });
  assert.equal(request.mock.callCount(), 2);
  await assert.rejects(
    submitEnquiry(base, initial, "General enquiry", Date.now()),
    { status: 503 },
  );
  assert.equal(request.mock.callCount(), 3);
});
test("Unavailable products stay private and invalid slugs never reach the upstream", async (t) => {
  const request = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 404 }),
  );
  assert.equal(await productBySlug(store, "../admin", base), undefined);
  assert.equal(await productBySlug(store, "draft", base), undefined);
  assert.equal(request.mock.callCount(), 1);
});
test("media requests pass byte ranges but do not expose session cookies", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    assert.equal(url.href, base + "/media/" + id);
    const headers = new Headers(init.headers);
    assert.equal(headers.get("range"), "bytes=0-2");
    assert.equal(headers.has("cookie"), false);
    return new Response("abc", {
      status: 206,
      headers: { "Content-Range": "bytes 0-2/8", "Set-Cookie": "private" },
    });
  });
  const res = await streamMedia(
    base,
    id,
    new Request("https://example.test/sample", {
      headers: { Range: "bytes=0-2", Cookie: "session=test" },
    }),
  );
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("content-range"), "bytes 0-2/8");
  assert.equal(res.headers.has("set-cookie"), false);
  assert.equal(await res.text(), "abc");
});
