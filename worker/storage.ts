import type { R2Bucket } from "@cloudflare/workers-types";
import {
  ApiError,
  type Store,
  type RecordGem,
  type Enquiry,
} from "../server/storage";
export function hostedStore(bucket: R2Bucket): Store {
  const name = (key: string) => {
    if (!/^[a-z0-9][a-z0-9._-]{0,109}$/.test(key))
      throw new Error("Invalid document key");
    return key === "inventory"
      ? "inventory.json"
      : "documents/" + key + ".json";
  };
  async function readDocument<T>(key: string, initial: T): Promise<T> {
    const obj = await bucket.get(name(key));
    return obj ? obj.json<T>() : initial;
  }
  async function updateDocument<T>(
    key: string,
    initial: T,
    change: (s: T) => T,
  ) {
    for (let i = 0; i < 6; i++) {
      const obj = await bucket.get(name(key)),
        previous = obj ? await obj.json<T>() : initial;
      if (
        await bucket.put(name(key), JSON.stringify(change(previous)), {
          onlyIf: obj ? { etagMatches: obj.etag } : { etagDoesNotMatch: "*" },
        })
      )
        return;
    }
    throw new ApiError(409, "Another update is in progress. Please retry.");
  }
  return {
    readDocument,
    updateDocument,
    list: () => readDocument<RecordGem[]>("inventory", []),
    mutate: (change) => updateDocument<RecordGem[]>("inventory", [], change),
    async inventoryRevision() {
      return (await bucket.head(name("inventory")))?.etag ?? "empty";
    },
    async put(id, file) {
      await bucket.put("media/" + id, file.bytes, {
        httpMetadata: { contentType: file.mime },
      });
    },
    async read(id) {
      const obj = await bucket.get("media/" + id);
      return obj ? obj.arrayBuffer() : null;
    },
    async remove(id) {
      await bucket.delete("media/" + id);
    },
    async saveEnquiry(row) {
      await bucket.put("enquiries/" + row.id + ".json", JSON.stringify(row), {
        httpMetadata: { contentType: "application/json" },
      });
    },
    async enquiries(cursor) {
      const page = await bucket.list({
        prefix: "enquiries/",
        limit: 50,
        cursor,
      });
      const items = await Promise.all(
        page.objects.map(async ({ key }) => {
          const obj = await bucket.get(key);
          return obj ? obj.json<Enquiry>() : null;
        }),
      );
      return {
        items: items
          .filter((x): x is Enquiry => !!x)
          .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)),
        cursor: page.truncated ? page.cursor : undefined,
      };
    },
  };
}
