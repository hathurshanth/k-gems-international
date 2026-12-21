"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { type LocationRecord } from "@/data/locations";
import "./locations.css";
const Map = dynamic(() => import("./LocationMap"), {
  ssr: false,
  loading: () => <p className="location-map-loading">Loading map…</p>,
});
const Context = createContext<{
  items: LocationRecord[];
  error: string;
  loading: boolean;
}>({ items: [], error: "", loading: true });
export function LocationsProvider({ children }: { children: ReactNode }) {
  const [state, set] = useState({
    items: [] as LocationRecord[],
    error: "",
    loading: true,
  });
  useEffect(() => {
    let alive = true;
    let controller: AbortController | undefined;
    const refresh = async () => {
      if (document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      try {
        const r = await fetch("/api/locations", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!r.ok) throw Error();
        const items = await r.json();
        if (alive)
          set((s) =>
            JSON.stringify(items) === JSON.stringify(s.items) &&
            !s.error &&
            !s.loading
              ? s
              : { items, error: "", loading: false },
          );
      } catch (e) {
        if (alive && !(e instanceof DOMException && e.name === "AbortError"))
          set((s) => ({
            ...s,
            error:
              "Location details are temporarily unavailable. Please try again shortly.",
            loading: false,
          }));
      }
    };
    void refresh();
    const timer = setInterval(refresh, 5000);
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("kg-locations")
        : null;
    channel?.addEventListener("message", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("kg:locations", refresh);
    return () => {
      alive = false;
      controller?.abort();
      clearInterval(timer);
      channel?.close();
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("kg:locations", refresh);
    };
  }, []);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export const useLocations = () => useContext(Context);
export const directions = (l: LocationRecord) =>
  l.mapsLink ||
  `https://www.google.com/maps/dir/?api=1&destination=${l.latitude},${l.longitude}`;
export function ShowroomAnnouncement() {
  const { items } = useLocations();
  const l = items.find((x) => x.category === "Gems & Jewellery Showroom");
  if (!l) return null;
  return (
    <section
      className="destination-announcement"
      aria-label="Showroom announcement"
    >
      <div className="wrap destination-strip">
        <div>
          <span className="destination-status">{l.status}</span>
          <p className="eyebrow">{l.name}</p>
          <h2>Gems &amp; Jewellery Showroom</h2>
          <p>
            {l.id === "majestic-city" ? "MAJESTIC CITY — COLOMBO" : l.address}
          </p>
        </div>
        <div className="destination-actions">
          <Link className="btn" href={"/showroom?location=" + l.id}>
            Explore Our Showroom
          </Link>
          <Link
            className="text-link"
            href={"/showroom?location=" + l.id + "#locations"}
          >
            View Location
          </Link>
          <a
            className="text-link"
            href={directions(l)}
            target="_blank"
            rel="noreferrer"
          >
            Get Directions
          </a>
        </div>
      </div>
    </section>
  );
}
function Details({ location: l }: { location: LocationRecord }) {
  return (
    <>
      <span className="destination-status">{l.status}</span>
      <h3>{l.name}</h3>
      <p className="eyebrow">{l.category}</p>
      <address>{l.address}</address>
      {l.floor && <p>Floor: {l.floor}</p>}
      {l.unit && <p>Shop / Unit: {l.unit}</p>}
      {l.hours && <p>Opening hours: {l.hours}</p>}
      {l.openingDate && <p>Opening date: {l.openingDate}</p>}
      {l.contact && (
        <p>
          <a href={"tel:" + l.contact.replace(/[^+\d]/g, "")}>{l.contact}</a>
        </p>
      )}
      {l.whatsapp && (
        <p>
          <a
            href={"https://wa.me/" + l.whatsapp}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
        </p>
      )}
      <div className="destination-actions">
        <a
          className="btn"
          href={directions(l)}
          target="_blank"
          rel="noreferrer"
        >
          Get Directions
        </a>
        <Link className="text-link" href={"/showroom?location=" + l.id}>
          View Location Details
        </Link>
      </div>
    </>
  );
}
export function LocationsSection() {
  const { items, error, loading } = useLocations();
  const [selected, select] = useState("majestic-city");
  const [category, filter] = useState("All locations");
  const filtered = items.filter(
    (l) => category === "All locations" || l.category === category,
  );
  const active = filtered.find((l) => l.id === selected) || filtered[0];
  return (
    <section id="locations" className="wrap spacious">
      <p className="eyebrow">Our Locations</p>
      <h2>Find your destination.</h2>
      <p>
        Explore our offices and upcoming showroom. Select a destination to view
        its location and details.
      </p>
      {loading && <p role="status">Loading locations…</p>}
      {error && <p role="status">{error}</p>}
      <label className="location-filter">
        Location category
        <select value={category} onChange={(e) => filter(e.target.value)}>
          {["All locations", ...new Set(items.map((l) => l.category))].map(
            (c) => (
              <option key={c}>{c}</option>
            ),
          )}
        </select>
      </label>
      {!loading && !filtered.length && !error && (
        <p>No locations are currently published in this category.</p>
      )}
      {active && (
        <div className="destination-location-grid">
          <div>
            <div className="destination-location-cards">
              {filtered.map((l) => (
                <button
                  key={l.id}
                  className="location-card"
                  aria-pressed={active.id === l.id}
                  onClick={() => select(l.id)}
                >
                  <span>{l.category}</span>
                  <strong>{l.name}</strong>
                  <span>
                    {l.id === "majestic-city"
                      ? "Majestic City — Colombo"
                      : l.address}
                  </span>
                  <span>{l.status}</span>
                </button>
              ))}
            </div>
            <div className="location-information" aria-live="polite">
              <Details location={active} />
            </div>
          </div>
          <div>
            <Map items={filtered} selected={active.id} onSelect={select} />
            {active.id === "majestic-city" && (
              <p className="location-note">
                The pin identifies Majestic City Shopping Mall. The showroom’s
                exact floor and unit will be announced once confirmed.
              </p>
            )}
            <a
              className="text-link"
              href={directions(active)}
              target="_blank"
              rel="noreferrer"
            >
              Open in Google Maps
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
export function ShowroomPage() {
  const { items, loading, error } = useLocations();
  const id = useSearchParams().get("location") || "majestic-city";
  const l = items.find((x) => x.id === id);
  const [photo, setPhoto] = useState("");
  const images = l ? [l.cover, ...l.gallery].filter(Boolean) : [];
  return (
    <>
      <section className="wrap spacious destination-intro">
        <nav aria-label="Breadcrumb">
          <Link href="/">Home</Link> / Showroom
        </nav>
        <p className="eyebrow">Our New Destination</p>
        <h1>A New Destination for Timeless Elegance</h1>
        {loading && <p role="status">Loading showroom details…</p>}
        {error && <p role="alert">{error}</p>}
        {l && (
          <>
            <div className="destination-editorial">
              <div>
                <Details location={l} />
              </div>
              <p className="destination-description">{l.description}</p>
            </div>
            {images.length > 0 && (
              <div className="destination-gallery">
                <Image
                  src={images.includes(photo) ? photo : images[0]}
                  alt={
                    l.name +
                    (l.architecturalPreview
                      ? " — architectural preview"
                      : " showroom photograph")
                  }
                  width={1600}
                  height={1000}
                  unoptimized
                />
                <p>
                  {l.architecturalPreview
                    ? "Architectural preview — conceptual rendering, not a photograph of the completed showroom."
                    : "Showroom photographs"}
                </p>
                <div className="destination-thumbnails">
                  {images.map((src, i) => (
                    <button
                      key={src + i}
                      onClick={() => setPhoto(src)}
                      aria-label={"View photograph " + (i + 1)}
                      aria-pressed={
                        (images.includes(photo) ? photo : images[0]) === src
                      }
                    >
                      <Image
                        src={src}
                        alt={"Showroom view " + (i + 1)}
                        width={180}
                        height={120}
                        unoptimized
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
        {!loading && !l && !error && (
          <p>
            This location is not currently published. Browse our other
            destinations below.
          </p>
        )}
      </section>
      <LocationsSection />
    </>
  );
}
