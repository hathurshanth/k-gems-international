import { promises as fs } from "node:fs";
import { join } from "node:path";
import { ApiError, type Store, type RecordGem, type Enquiry } from "./storage";
const missing = (e: unknown) => (e as NodeJS.ErrnoException)?.code === "ENOENT";
export function localStore(dir = join(process.cwd(), ".data")): Store {
  const ensure = () => fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const name = (key: string) => {
    if (!/^[a-z0-9][a-z0-9._-]{0,109}$/.test(key))
      throw new Error("Invalid document key");
    return join(dir, key + ".json");
  };
  async function readDocument<T>(key: string, initial: T): Promise<T> {
    try {
      return JSON.parse(await fs.readFile(name(key), "utf8"));
    } catch (e) {
      if (missing(e)) return initial;
      throw e;
    }
  }
  async function updateDocument<T>(
    key: string,
    initial: T,
    change: (s: T) => T,
  ) {
    await ensure();
    const target = name(key),
      lock = target + ".lock",
      temp = target + "." + crypto.randomUUID();
    let acquired = false;
    for (let i = 0; i < 100 && !acquired; i++) {
      try {
        await fs.mkdir(lock);
        acquired = true;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    }
    if (!acquired)
      throw new ApiError(409, "Another update is in progress. Please retry.");
    try {
      const next = change(await readDocument(key, initial));
      await fs.writeFile(temp, JSON.stringify(next), { mode: 0o600 });
      await fs.rename(temp, target);
    } finally {
      await fs.rm(temp, { force: true });
      await fs.rmdir(lock);
    }
  }
  return {
    readDocument,
    updateDocument,
    list: () => readDocument<RecordGem[]>("inventory", []),
    mutate: (change) => updateDocument<RecordGem[]>("inventory", [], change),
    async inventoryRevision() {
      try {
        const stat = await fs.stat(name("inventory"), { bigint: true });
        return stat.ino + "-" + stat.mtimeNs;
      } catch (e) {
        if (missing(e)) return "empty";
        throw e;
      }
    },
    async saveEnquiry(data) {
      await ensure();
      await fs.appendFile(
        join(dir, "enquiries.jsonl"),
        JSON.stringify(data) + "\n",
        { mode: 0o600 },
      );
    },
    async enquiries(cursor) {
      try {
        const all: Enquiry[] = (
          await fs.readFile(join(dir, "enquiries.jsonl"), "utf8")
        )
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line))
          .reverse();
        const i = Number(cursor || 0),
          items = all.slice(i, i + 50);
        return {
          items,
          cursor: all.length > i + 50 ? String(i + 50) : undefined,
        };
      } catch (e) {
        if (missing(e)) return { items: [] };
        throw e;
      }
    },
    async put(id, upload) {
      await fs.mkdir(join(dir, "media"), { recursive: true, mode: 0o700 });
      await fs.writeFile(join(dir, "media", id), new Uint8Array(upload.bytes), {
        flag: "wx",
        mode: 0o600,
      });
    },
    async read(id) {
      try {
        return new Uint8Array(await fs.readFile(join(dir, "media", id))).buffer;
      } catch (e) {
        if (missing(e)) return null;
        throw e;
      }
    },
    async remove(id) {
      await fs.rm(join(dir, "media", id), { force: true });
    },
  };
}
export const storage = localStore();
