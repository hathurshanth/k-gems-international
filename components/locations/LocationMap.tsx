"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { LocationRecord } from "@/data/locations";
import { directions } from "./Locations";
export default function LocationMap({
  items,
  selected,
  onSelect,
}: {
  items: LocationRecord[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    markers = useRef(new Map<string, L.Marker>()),
    callback = useRef(onSelect);
  useEffect(() => {
    callback.current = onSelect;
  }, [onSelect]);
  useEffect(() => {
    if (!container.current) return;
    const m = L.map(container.current, {
      scrollWheelZoom: false,
      dragging: !L.Browser.mobile,
      tapHold: false,
    }).setView([6.8941733, 79.8550363], 16);
    map.current = m;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const group = markers.current;
    group.forEach((marker) => marker.remove());
    group.clear();
    items.forEach((l) => {
      const symbol = { gemstone: "◇", office: "▤", mining: "△", partner: "◎" }[
        l.marker
      ];
      const icon = L.divIcon({
        className:
          "kg-map-marker " +
          (l.status === "Coming Soon" || l.status === "Opening Soon"
            ? "is-upcoming"
            : ""),
        html: `<span aria-hidden="true">${symbol}</span>`,
        iconSize: [42, 42],
        iconAnchor: [21, 42],
      });
      const marker = L.marker([l.latitude, l.longitude], {
        icon,
        title: l.name + " — " + l.category,
        alt: l.name,
        keyboard: true,
      }).addTo(m);
      const popup = document.createElement("div");
      popup.className = "kg-map-popup";
      const logo = document.createElement("img");
      logo.src = "/brand/k-gems-badge.webp";
      logo.alt = "K Gems International";
      logo.width = 64;
      logo.height = 64;
      popup.append(logo);
      for (const [tag, text] of [
        ["strong", l.name],
        ["p", l.category],
        ["p", l.status],
        ["p", l.address],
        ["p", l.hours ? `Opening hours: ${l.hours}` : ""],
        ["p", l.contact],
      ]) {
        if (text) {
          const e = document.createElement(tag);
          e.textContent = text;
          popup.append(e);
        }
      }
      if (l.cover) {
        const image = document.createElement("img");
        image.src = l.cover;
        image.alt = l.architecturalPreview
          ? "Architectural preview"
          : l.name + " showroom";
        image.width = 220;
        popup.append(image);
        if (l.architecturalPreview) {
          const note = document.createElement("p");
          note.textContent = "Architectural preview — conceptual rendering";
          popup.append(note);
        }
      }
      for (const [text, url] of [
        ["Get Directions", directions(l)],
        ["View Showroom", "/showroom?location=" + l.id],
      ]) {
        const a = document.createElement("a");
        a.textContent = text;
        a.href = url;
        if (url.startsWith("https")) {
          a.target = "_blank";
          a.rel = "noreferrer";
        }
        popup.append(a);
      }
      marker.bindPopup(popup, { maxWidth: 280 });
      marker.on("click", () => callback.current(l.id));
      group.set(l.id, marker);
    });
    return () => {
      group.forEach((marker) => marker.remove());
      group.clear();
    };
  }, [items]);
  useEffect(() => {
    const marker = markers.current.get(selected);
    if (marker && map.current) {
      map.current.setView(marker.getLatLng(), 16, {
        animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      });
      marker.openPopup();
    }
  }, [selected, items]);
  return (
    <div
      ref={container}
      className="destination-map"
      role="region"
      aria-label="Interactive location map. Select a location card to focus its marker."
    />
  );
}
