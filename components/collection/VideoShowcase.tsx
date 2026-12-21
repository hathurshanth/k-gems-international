"use client";
import { useInventory } from "@/lib/inventory";
import { productMediaItems } from "@/data/product-media";
export default function VideoShowcase() {
  const { rows, state, retry } = useInventory();
  const clips = rows.flatMap((product) =>
    productMediaItems(product)
      .filter((m) => m.kind === "video")
      .map((m) => ({ product, m })),
  );
  return (
    <section className="wrap spacious">
      <p className="eyebrow">K Gems International</p>
      <h1>
        Video <em>showcase.</em>
      </h1>
      {state === "loading" ? (
        <p role="status">Loading films…</p>
      ) : state === "error" ? (
        <button onClick={retry}>Retry video collection</button>
      ) : !clips.length ? (
        <div className="state-panel">
          <p>There are currently no product films on display.</p>
          <a className="quiet-link" href="/collection">
            View the collection
          </a>
        </div>
      ) : (
        <div className="editorial-grid">
          {clips.map(({ product, m }) => (
            <figure key={product.slug + m.url}>
              <video
                aria-label={m.label}
                className="showcase-film"
                controls
                playsInline
                preload="none"
                poster={m.thumbnail || product.photo}
                src={m.url}
              />
              <figcaption>
                <a href={"/collection/" + product.slug}>{product.name}</a> ·{" "}
                {product.reference}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
