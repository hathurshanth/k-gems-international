import type { ReactNode } from "react";
export default function LegalLayout({
  eyebrow,
  title,
  intro,
  updated,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <div className="wrap spacious split legal">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="lead">{intro}</p>
        <p className="mono">Last updated {updated}</p>
      </div>
      <div className="legal-body">{children}</div>
    </div>
  );
}
export function LegalSection({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={"sec-" + number}>
      <h2 id={"sec-" + number}>
        <span className="mono">{number}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}
