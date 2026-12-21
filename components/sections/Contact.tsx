"use client";
import { useState } from "react";
import { MapPin, Phone, Mail, MessageCircle } from "lucide-react";
import { useShowroom } from "@/lib/showroom-settings";
import { useLocations, directions } from "@/components/locations/Locations";
export default function Contact() {
  const { waLink, telLink, mailLink, phoneLabel, email } = useShowroom();
  const { items } = useLocations();
  const [selected, select] = useState("colombo");
  const office = items.find((l) => l.id === selected) || items[0];
  return (
    <section className="pale" id="contact" aria-labelledby="contact-title">
      <div className="wrap spacious split align-center">
        <div>
          <p className="eyebrow">Contact</p>
          <h2 id="contact-title">Visit K Gems</h2>
          <div className="filters" aria-label="Choose a location">
            {items.map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={l.id === office?.id}
                onClick={() => select(l.id)}
              >
                {l.id === "colombo"
                  ? "Colombo"
                  : l.id === "oddamavadi"
                    ? "Oddamavadi"
                    : l.id === "majestic-city"
                      ? "Majestic City"
                      : l.name}
              </button>
            ))}
          </div>
          {office && (
            <div aria-live="polite">
              <h3>{office.name}</h3>
              <address>{office.address}</address>
              <p>{office.status}</p>
              <a
                className="text-link"
                href={directions(office)}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin size={17} />
                Get directions
              </a>
            </div>
          )}
          <div className="links">
            <a href={telLink}>
              <Phone />
              {phoneLabel}
            </a>
            <a href={waLink()}>
              <MessageCircle />
              WhatsApp
            </a>
            <a href={mailLink()}>
              <Mail />
              {email}
            </a>
          </div>
          <a className="btn" href="/enquiry?type=Showroom%20appointment">
            Request a private viewing
          </a>
        </div>
        {office && (
          <div className="map">
            <iframe
              key={office.id}
              title={office.name + " map"}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              src={
                "https://www.google.com/maps?q=" +
                office.latitude +
                "," +
                office.longitude +
                "&z=16&output=embed"
              }
            />
            <a href={directions(office)} target="_blank" rel="noreferrer">
              Open location in Google Maps
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
