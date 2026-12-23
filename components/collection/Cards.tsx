import { purchaseAction, priceLabel, requestLink } from "@/data/commerce";
import Image from "next/image";
import type { CSSProperties } from "react";

import { type Gemstone } from "@/data/gemstones";
export function Media({
  gem,
  detail = false,
}: {
  gem: Gemstone;
  detail?: boolean;
}) {
  if (gem.video && (detail || !gem.photo))
    return (
      <video
        key={gem.video}
        aria-label={"Video of " + gem.name}
        controls
        playsInline
        preload="none"
        poster={gem.photo}
        src={gem.video}
      />
    );
  if (gem.photo)
    return (
      <Image
        src={
          gem.gallery?.find((m) => m.kind === "photo")?.thumbnail || gem.photo
        }
        alt={"Photograph of " + gem.name}
        fill
        loading={detail ? "eager" : "lazy"}
      />
    );
  return <span>Photograph available on request</span>;
}
export function mediaStyle(g: Gemstone): CSSProperties {
  return {
    "--stone-deep": g.palette.deep,
    "--stone-light": g.palette.light,
    "--stone-accent": g.palette.glow,
  } as CSSProperties;
}
export function Cards({ rows }: { rows: Gemstone[] }) {
  return (
    <div className="editorial-grid">
      {rows.map((g) => (
        <article className="catalog-entry" key={g.slug} style={mediaStyle(g)}>
          <div className="stone-window">
            <Media gem={g} />
          </div>
          <div className="entry-caption">
            <span>
              {g.productType === "Fine Jewellery" ? g.productType : g.family}
            </span>
            <span className="mono">{g.reference}</span>
          </div>
          <h3>
            <a href={"/collection/" + g.slug}>{g.name}</a>
          </h3>
          <p className="entry-status" data-availability={g.status}>
            {g.demo && <strong>Demo</strong>}
            {g.status === "Sold" ? (
              <strong className="sold-badge">SOLD OUT</strong>
            ) : (
              g.status
            )}
          </p>
          <p className="price-line">
            {priceLabel(g)}
            {g.certificationStatus === "Report on file" && (
              <small className="report-badge">Report on file</small>
            )}
            {g.video && <small> · Video</small>}
          </p>
          <dl className="entry-specs">
            {[
              ["Weight", g.weight],
              ["Colour", g.colour],
              ["Cut", g.cut],
              ["Origin", g.origin],
            ]
              .filter(([, v]) => v)
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          <div className="entry-links">
            <a
              href={"/collection/" + g.slug}
              aria-label={"View details of " + g.name}
            >
              View details
            </a>
            <a href={requestLink(g)}>{purchaseAction(g).label}</a>
          </div>
        </article>
      ))}
    </div>
  );
}
