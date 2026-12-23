import { locationsApi } from "./locations";
import { exhibitList, heroSettings } from "../services/exhibition";
import { catalogue, streamMedia } from "../services/products";
import { submitEnquiry } from "../services/enquiries";
import { corporateApi } from "./corporate";
import { exhibitionApi } from "./exhibition";
import { heroConfigApi } from "./hero-config";
import { productMediaApi } from "./product-media";
import { extractionApi } from "./extraction";
import { actorFor, sessionCookie } from "./accounts";
import { audit, operations } from "./operations";
import { defaultShowroom } from "../data/showroom";
import { intents } from "../data/commerce";
import { inventoryStream } from "./inventory-stream";
import { validate } from "../lib/validation";
import { type Enquiry, type Settings, type Store, ApiError } from "./storage";
import { checkOrigin, jsonBody, limit } from "./security";
import { adminRows, changeAvailability, edit } from "./inventory";
import { serveMedia } from "./media";
const send = (
  data: unknown,
  status = 200,
  extra: Record<string, string> = {},
) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
async function notify(row: Enquiry, env: Settings) {
  if (!env.ENQUIRY_WEBHOOK_URL) return;
  try {
    const url = new URL(env.ENQUIRY_WEBHOOK_URL);
    if (url.protocol !== "https:") throw new Error("HTTPS required");
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.ENQUIRY_WEBHOOK_SECRET
          ? { Authorization: "Bearer " + env.ENQUIRY_WEBHOOK_SECRET }
          : {}),
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify(row),
      redirect: "error",
    });
    if (!resp.ok) console.warn("Webhook failed", resp.status);
  } catch {
    console.warn("Webhook delivery failed. The enquiry remains in storage.");
  }
}
async function enquiry(req: Request, store: Store, env: Settings) {
  const body = await jsonBody(req);
  limit(req, env, "enquiry", 5);
  const date = new Date();
  let reference =
    "KGI-ENQ-" +
    date.toISOString().slice(2, 10).replaceAll("-", "") +
    "-" +
    crypto.randomUUID().slice(0, 8).toUpperCase();
  const success = () =>
    send(
      { ok: true, reference, message: "Your enquiry has been received." },
      201,
    );
  if (typeof body.website === "string" && body.website.trim()) return success();
  const { fields, errors } = validate(body, Date.now());
  const intent = (intents as readonly string[]).includes(String(body.intent))
    ? String(body.intent)
    : "General enquiry";
  const gem = fields.gemstone
    ? (await catalogue(store, env.KG_CATALOGUE_API, req.signal)).find(
        (g) =>
          g.reference === fields.gemstone &&
          (g.status !== "Sold" || intent === "Similar items"),
      )
    : null;
  if (fields.gemstone && !gem)
    errors.gemstone =
      "This reference is no longer available. Select another stone or make a general enquiry.";
  if (
    intent === "Purchase request" &&
    (!gem || gem.status !== "Available" || gem.salesMode !== "Fixed price")
  )
    errors.gemstone = "This product is unavailable for a purchase request.";
  if (Object.keys(errors).length)
    return send(
      {
        ok: false,
        message: "Please check the highlighted fields.",
        fieldErrors: errors,
      },
      422,
    );
  const {
    fullName,
    email,
    phone,
    country,
    message,
    budget,
    consent,
    gemstone,
  } = fields;
  const row: Enquiry = {
    id: crypto.randomUUID(),
    reference,
    receivedAt: date.toISOString(),
    source: "website",
    fullName,
    email,
    phone,
    country,
    message,
    budget,
    consent,
    gemstone,
    stoneName: gem?.name,
    productId: gem?.productId || gem?.reference,
    productUrl: gem
      ? new URL("/collection/" + gem.slug, env.NEXT_PUBLIC_SITE_URL || req.url)
          .href
      : undefined,
    intent,
    demo: gem?.demo,
  };
  if (env.KG_CATALOGUE_API) {
    reference = await submitEnquiry(
      env.KG_CATALOGUE_API,
      fields,
      intent,
      body.startedAt,
      gem?.slug,
    );
    row.reference = reference;
  } else await store.saveEnquiry(row);
  await notify(row, env);
  return success();
}
export async function api(req: Request, store: Store, env: Settings) {
  try {
    const p = new URL(req.url).pathname.replace(/\/$/, ""),
      method = req.method;
    if (!["GET", "HEAD"].includes(method)) checkOrigin(req, env);
    if (p === "/api/enquiry" && method === "POST")
      return await enquiry(req, store, env);
    if (
      env.KG_CATALOGUE_API &&
      p.startsWith("/api/catalogue-media/") &&
      ["GET", "HEAD"].includes(method)
    )
      return await streamMedia(
        env.KG_CATALOGUE_API,
        p.slice("/api/catalogue-media/".length),
        req,
      );
    if (p === "/api/inventory/events" && method === "GET")
      return env.KG_CATALOGUE_API
        ? new Response(null, { status: 204 })
        : inventoryStream(req, store);
    if (p === "/api/inventory" && method === "GET")
      return send(await catalogue(store, env.KG_CATALOGUE_API, req.signal));
    if (p === "/api/exhibition" && method === "GET")
      return env.KG_EXHIBITION_API
        ? send(await exhibitList(env.KG_EXHIBITION_API, req.signal))
        : await exhibitionApi(req, store, false);
    if (p === "/api/hero-config" && method === "GET")
      return env.KG_EXHIBITION_API
        ? send(await heroSettings(env.KG_EXHIBITION_API, req.signal))
        : await heroConfigApi(req, store, false);
    if (p === "/api/locations" && method === "GET")
      return await locationsApi(req, store, false);
    if (p === "/api/corporate" && method === "GET")
      return await corporateApi(req, store, false);
    if (p === "/api/showroom" && method === "GET")
      return send(await store.readDocument("settings", defaultShowroom));
    const actor = await actorFor(req, store, env),
      admin = !!actor && actor.role !== "Enquiries";
    if (p === "/api/admin/auth") {
      if (method === "GET")
        return send({
          authenticated: !!actor,
          configured: !!env.ADMIN_PASSWORD?.trim(),
          role: actor?.role,
          username: actor?.id,
        });
      if (method === "POST" || method === "DELETE") {
        if (method === "POST") limit(req, env, "admin", 8);
        const cookie = await sessionCookie(req, store, env);
        return send({ ok: true }, 200, { "Set-Cookie": cookie });
      }
    }
    if (p.startsWith("/api/admin/")) {
      if (!actor) throw new ApiError(401, "Sign in to continue.");
      if (
        env.KG_EXHIBITION_API &&
        /^\/api\/admin\/(exhibition|hero-config)(\/|$)/.test(p)
      )
        throw new ApiError(
          409,
          "Manage the exhibition in Laravel under Gemstone Universe.",
        );
      if (
        env.KG_CATALOGUE_API &&
        /^\/api\/admin\/(gems|availability|enquiries|categories|assets)(\/|$)/.test(
          p,
        )
      )
        throw new ApiError(
          409,
          "Manage inventory and enquiries in the Laravel administration portal.",
        );
      if (
        ["settings", "activity", "users"].some(
          (v) => p === "/api/admin/" + v,
        ) &&
        actor.role !== "Owner"
      )
        throw new ApiError(403, "Owner access required.");
      if (actor.role === "Enquiries" && p !== "/api/admin/enquiries")
        throw new ApiError(403, "Inventory access required.");
      if (actor.role === "Inventory" && p === "/api/admin/enquiries")
        throw new ApiError(403, "Enquiry access required.");
    }
    const logged = async (result: Promise<Response>) => {
      const response = await result;
      if (actor && response.ok && !["GET", "HEAD"].includes(method))
        await audit(store, actor, method + " " + p);
      return response;
    };
    if (p === "/api/admin/hero-config")
      return await logged(heroConfigApi(req, store, admin));
    if (
      p.startsWith("/api/admin/corporate") ||
      p.startsWith("/api/corporate-media/")
    )
      return await logged(corporateApi(req, store, actor?.role === "Owner"));
    if (
      p.startsWith("/api/admin/exhibition") ||
      p.startsWith("/api/exhibition-media/")
    )
      return await logged(exhibitionApi(req, store, admin));
    if (
      p.startsWith("/api/admin/assets") ||
      p.startsWith("/api/product-assets/")
    )
      return await logged(productMediaApi(req, store, admin));
    if (p === "/api/admin/extraction")
      return await logged(extractionApi(req, store, env));
    if (p === "/api/admin/locations")
      return await logged(locationsApi(req, store, actor?.role === "Owner"));
    const op =
      /^\/api\/admin\/(settings|users|categories|activity|enquiries)$/.exec(p);
    if (op)
      return await logged(operations(req, store, op[1]).then((v) => send(v)));
    if (p.startsWith("/api/media/") && (method === "GET" || method === "HEAD"))
      return await serveMedia(req, store, p.slice(11), admin);
    if (p === "/api/admin/availability" && method === "POST") {
      if (!admin) throw new ApiError(401, "Sign in to manage inventory.");
      return await logged(
        changeAvailability(req, store).then((count) =>
          send({ ok: true, count }),
        ),
      );
    }
    const match = /^\/api\/admin\/gems(?:\/([a-z0-9-]+))?$/.exec(p);
    if (match) {
      if (!admin) throw new ApiError(401, "Sign in to manage inventory.");
      const slug = match[1];
      if (!slug && method === "GET") return send(adminRows(await store.list()));
      if (
        (!slug && method === "POST") ||
        (slug && (method === "PATCH" || method === "DELETE"))
      ) {
        const gem = await edit(req, store, slug);
        await audit(
          store,
          actor!,
          method + " inventory",
          gem?.reference || slug,
        );
        return send({ ok: true, gem }, method === "POST" ? 201 : 200);
      }
    }
    if (
      match ||
      ["/api/enquiry", "/api/admin/auth", "/api/inventory"].includes(p)
    )
      return send({ ok: false, message: "Method not allowed." }, 405);
    return send({ ok: false, message: "Not found." }, 404);
  } catch (e) {
    if (e instanceof ApiError)
      return send({ ok: false, message: e.message }, e.status);
    console.error(
      "Request failed during processing or storage.",
      e instanceof Error ? e.name : "Unknown error",
    );
    return send(
      {
        ok: false,
        message:
          "We couldn’t complete this request. Please try again or contact us directly.",
      },
      500,
    );
  }
}
