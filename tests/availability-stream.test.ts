import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localStore } from "../server/local";
import { inventoryStream } from "../server/inventory-stream";
import { gemstones } from "../data/gemstones";

test(
  "a public stream observes another writer selling, hiding and restoring jewellery",
  { timeout: 10000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "kg-stream-"));
    const writer = localStore(dir);
    const controller = new AbortController();
    const response = inventoryStream(
      new Request("https://example.test/api/inventory/events", {
        signal: controller.signal,
      }),
      localStore(dir),
    );
    const reader = response.body!.getReader();
    async function next() {
      for (;;) {
        const { value, done } = await reader.read();
        assert.ok(!done);
        const frame = new TextDecoder().decode(value);
        if (frame.startsWith("data: ")) return JSON.parse(frame.slice(6));
      }
    }
    try {
      assert.deepEqual(await next(), []);
      await writer.mutate(() => [
        {
          ...gemstones[0],
          demo: false,
          slug: "ring",
          productType: "Fine Jewellery",
          publicationStatus: "Published",
          internalNotes: "private",
          photo: "/original.webp",
        },
      ]);
      assert.equal((await next())[0].status, "Available");
      await writer.mutate((rows) =>
        rows.map((g) => ({ ...g, status: "Sold" })),
      );
      const [sold] = await next();
      assert.equal(sold.photo, "/original.webp");
      assert.equal(sold.status, "Sold");
      assert.equal(sold.internalNotes, undefined);
      await writer.mutate((rows) =>
        rows.map((g) => ({ ...g, publicationStatus: "Draft" })),
      );
      assert.deepEqual(await next(), []);
      await writer.mutate((rows) =>
        rows.map((g) => ({
          ...g,
          publicationStatus: "Published",
          status: "Available",
        })),
      );
      assert.equal((await next())[0].status, "Available");
    } finally {
      controller.abort();
      await reader.cancel();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
