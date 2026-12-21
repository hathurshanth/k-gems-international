"use client";
import { useShowroom } from "@/lib/showroom-settings";
import { navigation, site } from "@/lib/site";
import { useLocations, directions } from "@/components/locations/Locations";
import BrandMark from "./BrandMark";
export default function Footer() {
  const { waLink, telLink, mailLink, phoneLabel, email } = useShowroom();
  const { items: locations } = useLocations();
  return (
    <footer>
      <div className="wrap">
        <div className="foot-grid">
          <section>
            <BrandMark />
            <p>{site.tagline}</p>
            <p>
              {site.legalName}
              <br />
              Registration {site.registration}
            </p>
          </section>
          <section>
            <h2>Explore</h2>
            {navigation.map((n) => (
              <a key={n.href} href={n.href}>
                {n.label}
              </a>
            ))}
          </section>
          <section>
            <h2>Private enquiries</h2>
            <a href="/enquiry">Request a gemstone</a>
            <a href={telLink}>{phoneLabel}</a>
            <a href={waLink()}>WhatsApp</a>
            <a href={mailLink()}>{email}</a>
          </section>
          <section>
            <h2>Visit us</h2>
            {locations.map((l) => (
              <a
                key={l.id}
                href={directions(l)}
                target="_blank"
                rel="noreferrer"
              >
                {l.name}
                <br />
                {l.address}
              </a>
            ))}
          </section>
        </div>
        <div className="foot-base">
          <span>
            © {new Date().getFullYear()} {site.legalName}
          </span>
          <a href="/privacy">Privacy Policy</a>
          <a href="/terms">Terms and Conditions</a>
        </div>
      </div>
    </footer>
  );
}
