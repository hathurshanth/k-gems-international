"use client";

import { useShowroom } from "@/lib/showroom-settings";
import { useSyncExternalStore } from "react";
import { Search, MessageCircle } from "lucide-react";
import {
  families,
  selectGems,
  sortOptions,
  type Gemstone,
} from "@/data/gemstones";
import { useInventory } from "@/lib/inventory";
import { Cards } from "./Cards";

const sortKeys = ["featured", "name", "carat-asc", "carat-desc", "recent"];
function subscribe(fn: () => void) {
  window.addEventListener("popstate", fn);
  window.addEventListener("kg:catalogue", fn);
  return () => {
    window.removeEventListener("popstate", fn);
    window.removeEventListener("kg:catalogue", fn);
  };
}
function writeFilters(changes: Record<string, string>) {
  const url = new URL(location.href);
  if (!("page" in changes)) url.searchParams.delete("page");
  for (const [key, value] of Object.entries(changes)) {
    if (!value || value === "All" || (key === "sort" && value === "featured"))
      url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  history.replaceState(history.state, "", url);
  window.dispatchEvent(new Event("kg:catalogue"));
}
export default function Collection({
  initial,
  section,
}: {
  initial?: Gemstone[];
  section?: "Fine Jewellery" | "Gemstone";
}) {
  const { waLink, telLink, phoneLabel } = useShowroom();
  const { rows, state, retry } = useInventory(initial);
  const search = useSyncExternalStore(
    subscribe,
    () => location.search,
    () => "",
  );
  const params = new URLSearchParams(search),
    query = params.get("q") || "";
  const category = params.get("category") || "";
  const kind = section || params.get("type") || "";
  const scoped = rows.filter(
    (g) => !kind || (g.productType || "Gemstone") === kind,
  );
  const family = families.find((f) => f === params.get("family")) || "All";
  const availability =
    ["Available", "Reserved", "Sold"].find(
      (s) => s === params.get("availability"),
    ) || "All";
  const order = Math.max(0, sortKeys.indexOf(params.get("sort") || "featured"));
  const found = selectGems(
    scoped.filter((g) => !category || g.category === category),
    family,
    query,
    order,
    availability,
  );
  const page = Math.min(
    Math.max(1, Math.floor(Number(params.get("page")) || 1)),
    Math.max(1, Math.ceil(found.length / 18)),
  );
  const reset = () =>
    writeFilters({
      page: "",
      category: "",
      q: "",
      family: "",
      availability: "",
      sort: "",
      type: "",
    });
  const changed = [
    "q",
    "family",
    "availability",
    "sort",
    "type",
    "category",
    "page",
  ].some((k) => params.has(k));
  const examples = rows.filter((g) => g.demo).length,
    published = scoped.filter((g) => !g.demo).length;
  return (
    <div className="catalogue-page">
      <section
        className="catalog-intro wrap"
        aria-labelledby="collection-title"
      >
        <div className="catalog-intro-copy">
          <p className="eyebrow">K Gems International</p>
          <h1 id="collection-title">
            {kind === "Fine Jewellery"
              ? "Fine jewellery"
              : kind === "Gemstone"
                ? "The gemstone"
                : "The showroom"}
            <br />
            <em>collection.</em>
          </h1>
          <p className="catalog-lead">
            Explore the original photographs and films of each piece. Request a
            closer look or arrange a private viewing with our team.
          </p>
          <a className="btn primary" href="/enquiry">
            Make a private enquiry
          </a>
          <p className="edition-count" aria-live="polite">
            {state === "loading"
              ? "Checking the collection…"
              : state === "error"
                ? "Inventory refresh unavailable"
                : published +
                  " published " +
                  (published === 1 ? "product" : "products") +
                  (examples
                    ? " · " +
                      examples +
                      " demonstration " +
                      (examples === 1 ? "listing" : "listings")
                    : "")}
          </p>
        </div>
      </section>
      <section className="wrap catalogue-list" aria-labelledby="browse-title">
        {initial === undefined && (
          <noscript id="catalogue-index" suppressHydrationWarning />
        )}
        <div className="catalog-section-head">
          <h2 id="browse-title">Browse the collection</h2>
          <span aria-live="polite">
            {state === "loading"
              ? "Loading…"
              : state === "error" && !rows.length
                ? "Inventory unavailable"
                : found.length +
                  " " +
                  (found.length === 1 ? "result" : "results")}
          </span>
        </div>
        <div
          className="catalog-toolbar"
          role="search"
          aria-label="Filter the collection"
        >
          <label>
            Search collection
            <span className="with-icon">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={query}
                maxLength={160}
                onChange={(e) => writeFilters({ q: e.target.value })}
                placeholder="Name, reference, colour or origin"
              />
            </span>
          </label>
          <label>
            Gemstone family
            <select
              value={family}
              onChange={(e) => writeFilters({ family: e.target.value })}
            >
              <option value="All">All families</option>
              {families
                .filter(
                  (f) =>
                    f !== "All" &&
                    (rows.some((g) => g.family === f) || f === family),
                )
                .map((f) => (
                  <option key={f}>{f}</option>
                ))}
            </select>
          </label>
          {!section && (
            <label>
              Product type
              <select
                aria-label="Product type"
                value={params.get("type") || ""}
                onChange={(e) => writeFilters({ type: e.target.value })}
              >
                <option value="">All types</option>
                <option>Gemstone</option>
                <option>Fine Jewellery</option>
              </select>
            </label>
          )}
          {scoped.some((g) => g.category) && (
            <label>
              Category
              <select
                value={category}
                onChange={(e) => writeFilters({ category: e.target.value })}
              >
                <option value="">All categories</option>
                {[...new Set(scoped.map((g) => g.category).filter(Boolean))]
                  .sort()
                  .map((c) => (
                    <option key={c}>{c}</option>
                  ))}
              </select>
            </label>
          )}
          <label>
            Availability
            <select
              value={availability}
              onChange={(e) => writeFilters({ availability: e.target.value })}
            >
              <option value="All">All Products</option>
              <option>Available</option>
              <option>Reserved</option>
              <option value="Sold">Sold Out</option>
            </select>
          </label>
          <label>
            Sort by
            <select
              value={order}
              onChange={(e) =>
                writeFilters({ sort: sortKeys[Number(e.target.value)] })
              }
            >
              {sortOptions.map((s, i) => (
                <option value={i} key={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="quiet-link reset-catalog"
            disabled={!changed}
            onClick={reset}
          >
            Reset filters
          </button>
        </div>
        {examples > 0 && (
          <p className="catalog-note">
            Entries marked <strong>Demo</strong> use illustrative specifications
            and availability.
          </p>
        )}
        {state === "error" && (
          <div className="state-panel" role="alert">
            <p>We couldn’t refresh the collection.</p>
            <button type="button" className="quiet-link" onClick={retry}>
              Retry inventory
            </button>
          </div>
        )}
        {found.length > 0 ? (
          <>
            <Cards rows={found.slice((page - 1) * 18, page * 18)} />
            {found.length > 18 && (
              <nav className="pagination" aria-label="Product pages">
                <button
                  disabled={page === 1}
                  onClick={() => writeFilters({ page: String(page - 1) })}
                >
                  Previous
                </button>
                <span>
                  Page {page} of {Math.ceil(found.length / 18)}
                </span>
                <button
                  disabled={page * 18 >= found.length}
                  onClick={() => writeFilters({ page: String(page + 1) })}
                >
                  Next
                </button>
              </nav>
            )}
          </>
        ) : state === "loading" ? (
          <p className="state-panel" role="status">
            Loading gemstone records…
          </p>
        ) : (
          state !== "error" && (
            <div className="state-panel">
              <h3>
                {rows.length
                  ? "No products match this selection."
                  : "The collection is currently empty."}
              </h3>
              <p>
                {rows.length
                  ? "Try a different family, availability or search term."
                  : "Tell us what you are looking for and our team can confirm available stones."}
              </p>
              {changed ? (
                <button type="button" className="quiet-link" onClick={reset}>
                  Clear all filters
                </button>
              ) : (
                <a href="/enquiry" className="quiet-link">
                  Request a gemstone
                </a>
              )}
            </div>
          )
        )}
      </section>
      <section className="catalog-enquiry">
        <div className="wrap">
          <div>
            <p className="eyebrow">Private enquiries</p>
            <h2>
              Looking for a <em>particular stone?</em>
            </h2>
            <p>
              We confirm availability, price, certification and condition
              individually for every gemstone.
            </p>
          </div>
          <div className="enquiry-channels">
            <a className="btn" href="/enquiry">
              Contact our team
            </a>
            <a
              className="quiet-link"
              href={waLink(
                "Hello K Gems International, I would like to enquire about your gemstone collection.",
              )}
            >
              <MessageCircle size={17} /> WhatsApp
            </a>
            <a href={telLink}>{phoneLabel}</a>
          </div>
        </div>
      </section>
    </div>
  );
}
