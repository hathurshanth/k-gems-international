"use client";
import Image from "next/image";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Founder, Partner, PublicCorporate } from "@/data/corporate";
import "./corporate.css";
const Context = createContext<PublicCorporate | null>(null);
export function CorporateProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PublicCorporate | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const r = await fetch("/api/corporate", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (r.ok) setData(await r.json());
      } catch {
      } finally {
        pending = false;
      }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 15000);
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("kg-corporate")
        : null;
    if (channel) channel.onmessage = () => void refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      channel?.close();
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const anchored = useRef(false);
  useEffect(() => {
    if (!data || anchored.current) return;
    anchored.current = true;
    const id = window.location.hash.slice(1);
    if (id === "founder" || id === "partners")
      document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  }, [data]);
  return <Context.Provider value={data}>{children}</Context.Provider>;
}
function Reveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (
      !el ||
      !window.IntersectionObserver ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add("corporate-await");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.remove("corporate-await");
          observer.disconnect();
        }
      },
      { threshold: 0.08 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.classList.remove("corporate-await");
    };
  }, []);
  return (
    <div ref={ref} className={"corporate-reveal " + className}>
      {children}
    </div>
  );
}
export function FounderView({
  founder: f,
  preview = false,
}: {
  founder: Founder;
  preview?: boolean;
}) {
  return (
    <div className="founder-layout">
      <figure className="founder-portrait">
        {f.photo ? (
          <Image
            src={f.photo}
            width={1122}
            height={1402}
            unoptimized
            loading="lazy"
            alt={f.fullName + ", " + f.designation}
            style={{
              objectPosition: `${f.focalX}% ${f.focalY}%`,
              transform: `scale(${f.zoom})`,
              transformOrigin: `${f.focalX}% ${f.focalY}%`,
            }}
          />
        ) : (
          <div className="founder-photo-pending">
            <span>Official portrait forthcoming</span>
          </div>
        )}
        <figcaption>
          {f.fullName}
          <span>{f.designation}</span>
        </figcaption>
      </figure>
      <div className="founder-copy">
        <p className="eyebrow">Visionary leadership</p>
        <h2 id={preview ? undefined : "founder-heading"}>
          Meet Our <em>Founder</em>
        </h2>
        <div className="founder-identity">
          <h3>{f.fullName}</h3>
          <p>{f.designation}</p>
          <span>{f.companyName}</span>
        </div>
        {f.introduction && (
          <p className="founder-introduction">{f.introduction}</p>
        )}
        {f.biography && (
          <details className="founder-biography">
            <summary>Read full biography</summary>
            <p>{f.biography}</p>
          </details>
        )}
        {f.statement && (
          <div className="leadership-statement">
            <span>Our leadership statement</span>
            <p>{f.statement}</p>
          </div>
        )}
      </div>
    </div>
  );
}
export function FounderSection() {
  const data = useContext(Context);
  if (!data?.founder) return null;
  return (
    <section
      id="founder"
      aria-labelledby="founder-heading"
      className="corporate-founder"
    >
      <div className="wrap spacious">
        <Reveal>
          <FounderView founder={data.founder} />
        </Reveal>
      </div>
    </section>
  );
}
export function CompanyDetails({ company: p }: { company: Partner }) {
  return (
    <div className="company-details">
      {p.logo && (
        <Image
          className="company-modal-logo"
          src={p.logo}
          width={280}
          height={280}
          unoptimized
          alt={p.name + " logo"}
        />
      )}
      {p.category && <p className="eyebrow">{p.category}</p>}
      <h2 id="company-dialog-title">{p.name}</h2>
      {p.relationship && (
        <p className="company-relationship">{p.relationship}</p>
      )}
      {p.description && <p className="company-overview">{p.description}</p>}
      {p.services && (
        <div className="company-services">
          <h3>Services</h3>
          <p>{p.services}</p>
        </div>
      )}
      {(p.registration || p.phone || p.email) && (
        <dl className="company-facts">
          {p.registration && (
            <div>
              <dt>Registration</dt>
              <dd>{p.registration}</dd>
            </div>
          )}
          {p.phone && (
            <div>
              <dt>Contact</dt>
              <dd>
                <a href={"tel:" + p.phone.replace(/[^\d+]/g, "")}>{p.phone}</a>
              </dd>
            </div>
          )}
          {p.email && (
            <div>
              <dt>Email</dt>
              <dd>
                <a href={"mailto:" + p.email}>{p.email}</a>
              </dd>
            </div>
          )}
        </dl>
      )}
      {p.website && (
        <a
          className="btn"
          href={p.website}
          target="_blank"
          rel="noopener noreferrer"
        >
          Visit official website
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      {!!p.images.length && (
        <div className="company-images">
          {p.images.map((url, i) => (
            <Image
              key={url}
              src={url}
              width={720}
              height={480}
              unoptimized
              loading="lazy"
              alt={p.name + " — company image " + (i + 1)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
export function CompanyModal({
  company,
  onClose,
}: {
  company: Partner;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    const dialog = ref.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, []);
  return (
    <dialog
      className="company-dialog"
      ref={ref}
      aria-labelledby="company-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <button
        className="company-close"
        onClick={onClose}
        autoFocus
        aria-label="Close company details"
      >
        Close <span aria-hidden="true">×</span>
      </button>
      <CompanyDetails company={company} />
    </dialog>
  );
}
export function PartnerSection() {
  const data = useContext(Context),
    [selected, setSelected] = useState<string | null>(null);
  const company = data?.partners.find((p) => p.id === selected);
  if (!data?.partners.length) return null;
  return (
    <section
      id="partners"
      className="corporate-partners"
      aria-labelledby="partners-heading"
    >
      <div className="wrap spacious">
        <Reveal className="partners-intro">
          <p className="eyebrow">Our business network</p>
          <h2 id="partners-heading">{data.heading}</h2>
          <p className="partners-headline">
            United by Vision. Connected by Excellence.
          </p>
          <p>
            Explore our network of companies and organisations across diverse
            business sectors, brought together through shared values,
            collaboration and a vision for sustainable growth.
          </p>
        </Reveal>
        <Reveal>
          <ul className="partner-grid">
            {data.partners.map((p) => (
              <li key={p.id}>
                <button
                  className="partner-card"
                  onClick={() => setSelected(p.id)}
                  aria-label={"View company details: " + p.name}
                >
                  <div className="partner-logo">
                    <Image
                      src={p.logo}
                      alt={p.name + " logo"}
                      width={280}
                      height={280}
                      unoptimized
                      loading="lazy"
                    />
                  </div>
                  <span className="partner-name">{p.name}</span>
                  {p.category && (
                    <span className="partner-category">{p.category}</span>
                  )}
                  <span className="partner-details-label">View company</span>
                </button>
              </li>
            ))}
          </ul>
        </Reveal>
        {company && (
          <CompanyModal company={company} onClose={() => setSelected(null)} />
        )}
      </div>
    </section>
  );
}
