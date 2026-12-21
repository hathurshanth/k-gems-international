"use client";
import { useEffect, useRef, useState, type TouchEvent } from "react";
import Image from "next/image";
import type { Gemstone } from "@/data/gemstones";
import {
  productMediaItems,
  publicGallery,
  type ProductMediaItem,
} from "@/data/product-media";
import "./product-gallery.css";

function ExpandedPhoto({
  item,
  onClose,
}: {
  item: ProductMediaItem;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={"Full photograph: " + item.label}
      className="gallery-full"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="gallery-full-tools">
        <strong>{item.label}</strong>
        <button
          type="button"
          aria-pressed={zoom}
          onClick={() => setZoom(!zoom)}
        >
          {zoom ? "Fit to screen" : "Zoom in"}
        </button>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      <div
        className="photo-scroll"
        data-zoom={zoom}
        tabIndex={zoom ? 0 : undefined}
        aria-label={zoom ? "Scrollable enlarged photograph" : undefined}
      >
        <Image
          src={item.url}
          width={1600}
          height={1200}
          unoptimized
          alt={item.label}
        />
      </div>
    </dialog>
  );
}
export default function ProductGallery({ product }: { product: Gemstone }) {
  const items = publicGallery(productMediaItems(product)),
    media = items.filter((f) => f.kind !== "certificate"),
    certificates = items.filter((f) => f.kind === "certificate");
  const [selected, setSelected] = useState<string>(),
    [expanded, setExpanded] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const suppressClickUntil = useRef(0);
  const current = media.find((f) => f.url === selected) ?? media[0],
    index = media.indexOf(current);
  function change(delta: number) {
    if (media.length > 1) {
      setExpanded(false);
      setSelected(media[(index + delta + media.length) % media.length].url);
    }
  }
  function finishSwipe(e: TouchEvent) {
    const initial = start.current;
    start.current = null;
    if (!initial || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - initial.x,
      dy = e.changedTouches[0].clientY - initial.y;
    if (
      Math.abs(dx) >= 48 &&
      Math.abs(dx) > 1.8 * Math.abs(dy) &&
      media.length > 1
    ) {
      suppressClickUntil.current = performance.now() + 400;
      change(dx < 0 ? 1 : -1);
    }
  }
  if (!current && !certificates.length) return null;
  return (
    <div className="original-product-gallery">
      {current && (
        <figure className="detail-plate">
          <div
            className="detail-media original-gallery-stage"
            onKeyDown={(e) => {
              if (e.target instanceof HTMLVideoElement) return;
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                change(e.key === "ArrowLeft" ? -1 : 1);
              }
            }}
            onTouchStart={(e) => {
              start.current =
                e.touches.length === 1
                  ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
                  : null;
            }}
            onTouchEnd={finishSwipe}
            onTouchCancel={() => {
              start.current = null;
            }}
          >
            {current.kind === "photo" ? (
              <button
                type="button"
                className="expand-original"
                aria-label={"Enlarge " + current.label}
                onClick={(e) => {
                  if (
                    !e.detail ||
                    performance.now() >= suppressClickUntil.current
                  )
                    setExpanded(true);
                }}
              >
                <Image
                  fill
                  unoptimized
                  priority
                  sizes="(max-width: 800px) 100vw, 50vw"
                  src={current.url}
                  alt={current.label}
                />
              </button>
            ) : (
              <video
                key={current.url}
                src={current.url}
                poster={current.thumbnail}
                aria-label={current.label}
                controls
                playsInline
                preload="metadata"
              />
            )}
          </div>
          <figcaption>
            <span>{current.label}</span>
            {media.length > 1 && (
              <span aria-live="polite">
                {index + 1} / {media.length}
              </span>
            )}
          </figcaption>
          {media.length > 1 && (
            <div className="original-gallery-nav" aria-label="Product media">
              <button
                type="button"
                onClick={() => change(-1)}
                aria-label="Previous product media"
              >
                Previous
              </button>
              <div className="original-thumbnails">
                {media.map((item, n) => (
                  <button
                    key={item.url}
                    type="button"
                    aria-label={`Show ${item.kind} ${n + 1}: ${item.label}`}
                    aria-pressed={item.url === current.url}
                    onClick={() => setSelected(item.url)}
                  >
                    {item.thumbnail || item.kind === "photo" ? (
                      <Image
                        width={64}
                        height={52}
                        src={item.thumbnail || item.url}
                        unoptimized
                        loading="lazy"
                        alt=""
                      />
                    ) : (
                      <span>Video {n + 1}</span>
                    )}
                    {item.kind === "video" && item.thumbnail && (
                      <span className="gallery-video-label">Video</span>
                    )}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => change(1)}
                aria-label="Next product media"
              >
                Next
              </button>
            </div>
          )}
        </figure>
      )}
      {certificates.length > 0 && (
        <section
          className="original-documents"
          aria-label="Public certificates"
        >
          <h2>Certificates</h2>
          <ul>
            {certificates.map((c) => (
              <li key={c.url}>
                <a
                  className="quiet-link"
                  href={c.url + "?preview=1"}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {c.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {expanded && current?.kind === "photo" && (
        <ExpandedPhoto item={current} onClose={() => setExpanded(false)} />
      )}
    </div>
  );
}
