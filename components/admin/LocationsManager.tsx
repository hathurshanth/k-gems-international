"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  blankLocation,
  locationCategories,
  locationStatuses,
  type LocationDocument,
  type LocationRecord,
} from "@/data/locations";
import { ImageUpload } from "./CorporateManager";
import { request, json, PortalError } from "./client";
export default function LocationsManager({
  onExpired,
}: {
  onExpired: () => void;
}) {
  const [doc, setDoc] = useState<LocationDocument | null>(null),
    [row, setRow] = useState<LocationRecord | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [dirty, setDirty] = useState(false);
  const fail = (e: unknown) => {
    if (e instanceof PortalError && e.status === 401) onExpired();
    setError(
      e instanceof Error ? e.message : "Unable to save. Please try again.",
    );
  };
  useEffect(() => {
    let active = true;
    request<LocationDocument>("/api/admin/locations")
      .then((d) => {
        if (active) {
          setDoc(d);
          setRow(d.items[0] || null);
        }
      })
      .catch((e) => {
        if (active) {
          if (e instanceof PortalError && e.status === 401) onExpired();
          setError(e.message);
        }
      });
    return () => {
      active = false;
    };
  }, [onExpired]);
  function select(r: LocationRecord) {
    if (dirty && !window.confirm("Discard unsaved location changes?")) return;
    setRow(structuredClone(r));
    setDirty(false);
    setError("");
    setNotice("");
  }
  function change<K extends keyof LocationRecord>(
    key: K,
    value: LocationRecord[K],
  ) {
    setRow((r) => (r ? { ...r, [key]: value } : r));
    setDirty(true);
    setNotice("");
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!row || !doc) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const d = await request<LocationDocument>(
        "/api/admin/locations",
        json("PATCH", { revision: doc.revision, record: row }),
      );
      setDoc(d);
      setRow(d.items.find((l) => l.id === row.id) || row);
      setDirty(false);
      setNotice(
        row.visible
          ? "Published. The website has been updated."
          : "Saved privately. This location is hidden from the website.",
      );
      window.dispatchEvent(new Event("kg:locations"));
      if (typeof BroadcastChannel !== "undefined") {
        const c = new BroadcastChannel("kg-locations");
        c.postMessage("updated");
        c.close();
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  const textFields: [keyof LocationRecord, string, string?][] = [
    ["name", "Showroom / location name"],
    ["address", "Full address"],
    ["latitude", "Latitude", "number"],
    ["longitude", "Longitude", "number"],
    ["mapsLink", "Google Maps link", "url"],
    ["floor", "Floor number"],
    ["unit", "Shop / unit number"],
    ["contact", "Contact number", "tel"],
    ["whatsapp", "WhatsApp number (international digits only)", "tel"],
    ["openingDate", "Confirmed opening date (optional)", "date"],
    ["hours", "Confirmed opening hours"],
    ["order", "Display order", "number"],
  ];
  return (
    <section className="wrap spacious locations-editor">
      <p className="eyebrow">Administration</p>
      <h1>Showrooms &amp; Locations</h1>
      <p>
        Publish confirmed location details. Leave unconfirmed dates, hours and
        unit numbers blank.
      </p>
      {error && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => window.location.reload()}>
            Reload workspace
          </button>
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {!doc && !error && <p role="status">Loading locations…</p>}
      {doc && (
        <>
          <div className="actions">
            <button
              className="btn"
              disabled={busy || uploading}
              onClick={() =>
                select({
                  ...blankLocation,
                  id: "location-" + crypto.randomUUID(),
                  order: doc.items.length,
                })
              }
            >
              Add showroom or location
            </button>
            <Link className="text-link" href="/showroom" target="_blank">
              View public showroom page
            </Link>
          </div>
          <div className="destination-location-grid">
            <div className="destination-location-cards">
              {doc.items.map((l) => (
                <button
                  disabled={busy || uploading}
                  className="location-card"
                  key={l.id}
                  aria-pressed={l.id === row?.id}
                  onClick={() => select(l)}
                >
                  <strong>{l.name}</strong>
                  <span>
                    {l.status} · {l.visible ? "Published" : "Hidden"}
                  </span>
                  <span>{l.address}</span>
                </button>
              ))}
            </div>
            {row ? (
              <form onSubmit={save}>
                <fieldset disabled={busy || uploading}>
                  <div className="location-form-grid">
                    {textFields.map(([k, label, type]) => (
                      <label key={k}>
                        {label}
                        <input
                          type={type || "text"}
                          step={type === "number" ? "any" : undefined}
                          required={[
                            "name",
                            "address",
                            "latitude",
                            "longitude",
                          ].includes(k)}
                          value={String(row[k])}
                          maxLength={700}
                          onChange={(e) =>
                            change(
                              k,
                              type === "number"
                                ? Number(e.target.value)
                                : e.target.value,
                            )
                          }
                        />
                      </label>
                    ))}
                    <label>
                      Business category
                      <select
                        value={row.category}
                        onChange={(e) => change("category", e.target.value)}
                      >
                        {locationCategories.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Opening status
                      <select
                        value={row.status}
                        onChange={(e) => change("status", e.target.value)}
                      >
                        {locationStatuses.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Custom map marker
                      <select
                        value={row.marker}
                        onChange={(e) =>
                          change(
                            "marker",
                            e.target.value as LocationRecord["marker"],
                          )
                        }
                      >
                        {["gemstone", "office", "mining", "partner"].map(
                          (v) => (
                            <option key={v}>{v}</option>
                          ),
                        )}
                      </select>
                    </label>
                    <label className="wide">
                      Showroom description
                      <textarea
                        value={row.description}
                        maxLength={5000}
                        onChange={(e) => change("description", e.target.value)}
                      />
                    </label>
                    <label>
                      <span>
                        <input
                          type="checkbox"
                          checked={row.visible}
                          onChange={(e) => change("visible", e.target.checked)}
                        />{" "}
                        Publish this location
                      </span>
                    </label>
                    <label>
                      <span>
                        <input
                          type="checkbox"
                          checked={row.architecturalPreview}
                          onChange={(e) =>
                            change("architecturalPreview", e.target.checked)
                          }
                        />{" "}
                        Images are conceptual architectural previews
                      </span>
                    </label>
                  </div>
                </fieldset>
                <p>
                  Photographs: JPEG, PNG or WebP, up to 5 MB each. Existing
                  images are kept unless you replace or remove them. Up to 12
                  gallery images.
                </p>
                <ImageUpload
                  label="Cover photograph"
                  value={row.cover}
                  onChange={(v) => change("cover", v)}
                  onPending={setUploading}
                  onError={fail}
                  disabled={busy || uploading}
                />
                {row.gallery.map((url, i) => (
                  <ImageUpload
                    key={row.id + "-" + i}
                    label={"Gallery photograph " + (i + 1)}
                    value={url}
                    onChange={(v) =>
                      change(
                        "gallery",
                        v
                          ? row.gallery.map((s, n) => (n === i ? v : s))
                          : row.gallery.filter((_, n) => n !== i),
                      )
                    }
                    onPending={setUploading}
                    onError={fail}
                    disabled={busy || uploading}
                  />
                ))}
                {row.gallery.length < 12 && (
                  <ImageUpload
                    label="Add gallery photograph"
                    value=""
                    onChange={(v) => {
                      if (v) change("gallery", [...row.gallery, v]);
                    }}
                    onPending={setUploading}
                    onError={fail}
                    disabled={busy || uploading}
                  />
                )}
                <div className="actions">
                  <button
                    className="btn"
                    type="submit"
                    disabled={busy || uploading}
                  >
                    {busy
                      ? "Saving…"
                      : row.visible
                        ? "Save and publish"
                        : "Save hidden location"}
                  </button>
                  {dirty && <span>Unsaved changes</span>}
                </div>
              </form>
            ) : (
              <p>No locations yet. Add your first showroom above.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
