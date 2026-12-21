import type { R2Bucket } from "@cloudflare/workers-types";
import pages from "kg:pages";
import { api } from "../server/api";
import type { Gemstone } from "../data/gemstones";
import { publicInventory } from "../server/storage";
import { hostedStore } from "./storage";
import { publicRoutes, productStructured } from "../lib/seo";
import type { Settings } from "../server/storage";
interface Env extends Settings {
  BUCKET: R2Bucket;
  ASSETS?: { fetch(request: Request): Promise<Response> };
}
const html = (document: string, status = 200) =>
  new Response(document, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-cache",
    },
  });
const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const fail = () => html(pages["/_not-found"], 404);
function catalogueIndex(rows: Gemstone[] | null) {
  const style =
    "<style>.catalog-toolbar,.catalogue-list>.state-panel,.edition-count,.catalog-section-head>span{display:none}.catalogue-list{display:flex;flex-direction:column}.catalogue-list>.catalog-section-head{order:-1}</style>";
  if (!rows)
    return (
      style +
      '<p>The inventory is temporarily unavailable. <a href="/enquiry">Contact K Gems</a> to request a stone.</p>'
    );
  if (!rows.length)
    return (
      style +
      '<p>The collection is currently empty. <a href="/enquiry">Make a private enquiry</a>.</p>'
    );
  const entries = rows.map(
    (g) =>
      '<li><a href="/collection/' +
      encodeURIComponent(g.slug) +
      '">' +
      escapeHtml(g.name) +
      "</a> · " +
      escapeHtml(g.reference) +
      " · " +
      escapeHtml(g.weight) +
      " · " +
      (g.demo
        ? "Demonstration listing"
        : escapeHtml(g.status === "Sold" ? "Sold Out" : g.status)) +
      "</li>",
  );
  return (
    style + '<ul class="catalogue-index-list">' + entries.join("") + "</ul>"
  );
}
const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    const store = hostedStore(env.BUCKET);
    if (path.startsWith("/api/"))
      return api(request, store, {
        ...env,
        ENQUIRY_TRUSTED_IP_HEADER:
          env.ENQUIRY_TRUSTED_IP_HEADER || "cf-connecting-ip",
      });
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response("Method not allowed", {
        status: 405,
        headers: { allow: "GET, HEAD" },
      });
    if (path === "/robots.txt")
      return new Response(pages[path], {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    if (path === "/sitemap.xml") {
      const origin = env.NEXT_PUBLIC_SITE_URL || url.origin;
      const paths = [
        ...publicRoutes,
        ...publicInventory(await store.list())
          .filter((g) => !g.demo)
          .map((g) => "/collection/" + g.slug),
      ];
      return new Response(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          paths
            .map(
              (p) =>
                "<url><loc>" +
                escapeHtml(new URL(p, origin).href) +
                "</loc></url>",
            )
            .join("") +
          "</urlset>",
        {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "no-store",
          },
        },
      );
    }
    if (
      path === "/_not-found" ||
      path === "/_global-error" ||
      path === "/collection/listing-template" ||
      path === "/collection/demo-template" ||
      path === "/collection/catalogue-template"
    )
      return fail();
    if (["/collection", "/gemstones", "/fine-jewellery"].includes(path)) {
      const rows = await store
        .list()
        .then(publicInventory)
        .catch(() => null);
      return html(
        pages[path].replace(
          '<noscript id="catalogue-index"></noscript>',
          () =>
            '<noscript id="catalogue-index">' +
            catalogueIndex(
              rows &&
                rows.filter(
                  (g) =>
                    path === "/collection" ||
                    g.productType ===
                      (path === "/gemstones" ? "Gemstone" : "Fine Jewellery"),
                ),
            ) +
            "</noscript>",
        ),
        rows ? 200 : 503,
      );
    }
    if (Object.hasOwn(pages, path)) return html(pages[path]);
    if (/^\/collection\/[a-z0-9-]+$/.test(path)) {
      const slug = path.slice("/collection/".length);
      const gem = publicInventory(await store.list()).find(
        (g) => g.slug === slug,
      );
      if (!gem) return fail();
      const template = gem.demo
        ? "/collection/demo-template"
        : "/collection/listing-template";
      const source = pages[template];
      const safe = escapeHtml;
      const section =
        '<noscript id="listing-summary"><style>.detail-pending{display:none}</style><article class="wrap spacious"><h1>' +
        safe(gem.name) +
        "</h1>" +
        (gem.demo
          ? "<p>Demonstration listing. Specifications and availability are illustrative.</p>"
          : "") +
        "<p>" +
        safe(gem.blurb) +
        "</p><p>" +
        safe(
          [gem.reference, gem.weight, gem.colour, gem.cut, gem.origin]
            .filter(Boolean)
            .join(" · "),
        ) +
        (gem.status === "Sold" || gem.salesMode === "Display only"
          ? "</p><p>" +
            (gem.status === "Sold" ? "SOLD OUT" : "Display only") +
            "</p></article></noscript>"
          : '</p><a href="/enquiry?stone=' +
            encodeURIComponent(gem.reference) +
            '">Request a quotation</a></article></noscript>');
      // The DOM and Next's hydration payload both carry page metadata.
      // The latter nests a Flight JSON string inside a JavaScript string.
      const title = gem.name + " | K Gems International";
      const description = gem.blurb || "Enquire about " + gem.name + ".";
      const metadata: Record<string, string> = {
        "Gemstone details | K Gems International": title,
        "Request a private quotation and confirm gemstone details.":
          description,
        [template]: path,
      };
      const placeholders =
        /Gemstone details \| K Gems International|Request a private quotation and confirm gemstone details\.|\/collection\/(?:listing|demo)-template/g;
      const jsonText = (value: string) => JSON.stringify(value).slice(1, -1);
      function hydrationText(value: string) {
        const flight = jsonText(value.startsWith("$") ? "$" + value : value);
        // Keep tag delimiters and line separators outside the script parser.
        return jsonText(flight).replace(
          /[<>&\u2028\u2029]/g,
          (char) => "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0"),
        );
      }
      const pos = source.indexOf("</head>");
      const head = source
        .slice(0, pos)
        .replace(placeholders, (key) => safe(metadata[key]));
      const body = source
        .slice(pos)
        .replace(placeholders, (key) => hydrationText(metadata[key]))
        .replace('<noscript id="listing-summary"></noscript>', () => section);
      return html(
        head +
          '<script type="application/ld+json">' +
          productStructured(gem, env.NEXT_PUBLIC_SITE_URL || url.origin) +
          "</script>" +
          body,
      );
    }
    if (env.ASSETS) {
      const res = await env.ASSETS.fetch(request);
      if (res.status !== 404) return res;
    }
    return fail();
  },
};

export default worker;
