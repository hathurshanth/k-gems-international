"use client";
import ProductGallery from "./ProductGallery";
import { priceLabel, purchaseAction, requestLink } from "@/data/commerce";
import { useShowroom } from "@/lib/showroom-settings";

import { MessageCircle } from "lucide-react";
import { useInventory } from "@/lib/inventory";
import { type Gemstone } from "@/data/gemstones";

import { Cards } from "./Cards";

export default function Detail({ initial }: { initial: Gemstone | null }) {
  const { waLink, viewing, mailLink } = useShowroom();
  const { rows, state, retry } = useInventory();
  const slug =
    initial?.slug ??
    (typeof window !== "undefined"
      ? window.location.pathname.split("/").filter(Boolean).at(-1)
      : null);
  const gem =
    rows.find((g) => g.slug === slug) ?? (state === "ready" ? null : initial);
  if (!gem)
    return (
      <div className="wrap spacious detail-pending">
        <h1>
          {state === "loading"
            ? "Loading gemstone…"
            : state === "error"
              ? "We couldn’t load this gemstone."
              : "This listing is unavailable."}
        </h1>
        <div className="actions">
          {state === "error" && (
            <button className="quiet-link" onClick={retry}>
              Retry
            </button>
          )}
          <a className="btn" href="/collection">
            View collection
          </a>
        </div>
      </div>
    );
  const related = rows
    .filter((g) => g.slug !== gem.slug)
    .sort(
      (a, b) =>
        Number(b.demo === gem.demo) - Number(a.demo === gem.demo) ||
        Number(b.family === gem.family) - Number(a.family === gem.family),
    )
    .slice(0, 3);
  const specs = [
    ["Reference", gem.reference],
    ["Family", gem.family],
    ["Weight", gem.weight],
    ["Colour", gem.colour],
    ["Cut", gem.cut],
    ["Origin", gem.origin],
    ["Treatment", gem.treatment],
    [
      "Availability",
      gem.demo
        ? "Illustrative · " + gem.status
        : gem.status === "Sold"
          ? "Sold Out"
          : gem.status,
    ],
    [
      "Certification",
      gem.certification ||
        (gem.certificationStatus === "Report on file"
          ? gem.certificationStatus
          : undefined),
    ],
    ["Laboratory", gem.laboratory],
    ["Report number", gem.reportNumber],
    ["Report details", gem.reportDetails],
    ["Category", gem.category],
    ...Object.entries(gem.attributes || {}),
  ];
  const action = purchaseAction(gem);
  return (
    <div className="wrap details editorial-detail">
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        <a href="/">Home</a>
        <span aria-hidden="true">/</span>
        <a href="/collection">Collection</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{gem.name}</span>
      </nav>
      <div className="detail-grid">
        <ProductGallery key={gem.slug} product={gem} />
        <article>
          <p className="eyebrow">{gem.family}</p>
          <h1>{gem.name}</h1>
          <p className="reference-line">{gem.reference}</p>
          <p className="price-line">{priceLabel(gem)}</p>
          {gem.demo && (
            <p className="catalog-note">
              <strong>Demonstration listing.</strong> The specifications and
              availability shown are illustrative.
            </p>
          )}
          {gem.blurb && <p className="lead">{gem.blurb}</p>}
          <dl className="specs">
            {specs
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          {gem.stones?.length ? (
            <section>
              <h2>Stones in this piece</h2>
              <ul>
                {gem.stones.map((s, i) => (
                  <li key={i}>
                    {[s.role, s.name, s.weight, s.count && s.count + " pieces"]
                      .filter(Boolean)
                      .join(" · ")}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <div className="actions product-enquiry-actions">
            <a className="btn primary" href={requestLink(gem)}>
              {action.label}
            </a>
            <a
              className="btn"
              href={waLink(
                action.label +
                  " · " +
                  gem.name +
                  " (" +
                  gem.reference +
                  ") — " +
                  (typeof location !== "undefined" ? location.origin : "") +
                  "/collection/" +
                  gem.slug,
              )}
            >
              <MessageCircle size={17} /> WhatsApp
            </a>
            <a
              className="quiet-link"
              href={mailLink(
                action.label + " — " + gem.name + " (" + gem.reference + ")",
              )}
            >
              Email
            </a>
          </div>
          {gem.linkedStudy && (
            <p>
              <a
                className="quiet-link"
                href={"/?study=" + encodeURIComponent(gem.linkedStudy)}
              >
                Learn about this gemstone
              </a>
            </p>
          )}
          {gem.verificationUrl && (
            <p>
              <a
                className="quiet-link"
                href={gem.verificationUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                Open laboratory verification page
              </a>
            </p>
          )}
          {gem.delivery && (
            <section>
              <h2>Delivery</h2>
              <p>{gem.delivery}</p>
            </section>
          )}
          <section className="viewing-note">
            <h2>Private viewing</h2>
            <p>{viewing}</p>
          </section>
        </article>
      </div>
      {related.length > 0 && (
        <section className="related">
          <p className="eyebrow">From the collection</p>
          <h2>Related pieces</h2>
          <Cards rows={related} />
        </section>
      )}
    </div>
  );
}
