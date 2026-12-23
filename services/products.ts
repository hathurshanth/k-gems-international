import { requestApi, readApi } from "../lib/api/client";
import type { PublicProduct, Page } from "../types/api";
import type { Gemstone } from "../data/gemstones";
import { ApiError, publicInventory, type Store } from "../server/storage";

function mediaPath(url?: string) {
  if (!url) return undefined;
  const id = new URL(url).pathname.match(
    /^\/api\/v1\/media\/([0-9a-f-]{36})$/i,
  )?.[1];
  if (!id) throw new ApiError(502, "Invalid media reference.");
  return "/api/catalogue-media/" + id;
}

function product(row: PublicProduct): Gemstone {
  if (
    !row?.slug ||
    !row.name ||
    !row.reference ||
    !row.palette ||
    !["Available", "Reserved", "Sold"].includes(row.status)
  )
    throw new ApiError(502, "Invalid product data.");
  const verificationUrl = row.verificationUrl && new URL(row.verificationUrl);
  if (
    verificationUrl &&
    !["http:", "https:"].includes(verificationUrl.protocol)
  )
    throw new ApiError(502, "Invalid report link.");
  return {
    ...row,
    photo: mediaPath(row.photo),
    video: mediaPath(row.video),
    modelUpload: mediaPath(row.modelUpload),
    gallery: row.gallery?.map((item) => ({
      ...item,
      url: mediaPath(item.url)!,
      thumbnail: mediaPath(item.thumbnail),
    })),
    attributes: Object.fromEntries(
      Object.entries(row.attributes ?? {}).filter(
        ([, v]) => v != null && v !== "",
      ),
    ),
  };
}

export async function catalogue(
  store: Store,
  base?: string,
  signal?: AbortSignal,
) {
  if (!base) return publicInventory(await store.list());
  const rows: Gemstone[] = [];
  for (let page = 1; ; page++) {
    const result = await readApi<Page<PublicProduct>>(
      await requestApi(base, "products?per_page=100&page=" + page, { signal }),
    );
    if (
      result.meta?.current_page !== page ||
      !Number.isSafeInteger(result.meta.last_page) ||
      result.meta.last_page < page ||
      !Array.isArray(result.data)
    )
      throw new ApiError(502, "Invalid catalogue response.");
    rows.push(...result.data.map(product));
    if (page === result.meta.last_page) {
      if (
        rows.length !== result.meta.total ||
        new Set(rows.map((g) => g.slug)).size !== rows.length
      )
        throw new ApiError(503, "Inventory changed. Please refresh.");
      break;
    }
  }
  return rows.sort(
    (a, b) => Number(a.status === "Sold") - Number(b.status === "Sold"),
  );
}

export async function productBySlug(store: Store, slug: string, base?: string) {
  if (!base) return (await catalogue(store)).find((g) => g.slug === slug);
  if (!/^[a-z0-9-]+$/.test(slug)) return undefined;
  const response = await requestApi(
    base,
    "products/" + encodeURIComponent(slug),
  );
  if (response.status === 404) return undefined;
  return product((await readApi<{ data: PublicProduct }>(response)).data);
}

export async function streamMedia(base: string, id: string, request: Request) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, "Media not found.");
  const headers = new Headers({ Accept: "*/*" });
  const range = request.headers.get("range");
  if (range) headers.set("Range", range);
  const upstream = await requestApi(base, "media/" + id, {
    method: request.method,
    headers,
    signal: request.signal,
  });
  if (![200, 206, 416].includes(upstream.status))
    throw new ApiError(
      upstream.status === 404 ? 404 : 503,
      "Media unavailable.",
    );
  const out = new Headers({
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-cache",
  });
  for (const key of [
    "content-length",
    "content-range",
    "content-type",
    "accept-ranges",
    "last-modified",
    "etag",
  ]) {
    const value = upstream.headers.get(key);
    if (value) out.set(key, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers: out });
}
