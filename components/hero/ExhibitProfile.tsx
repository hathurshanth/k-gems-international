import { useState, useRef, useEffect } from "react";
import type { Exhibit } from "@/data/exhibition";

const sections = [
  [
    "Physical Properties",
    /hardness|formula|system|habit|gravity|cleavage|fracture|density|composition/i,
  ],
  [
    "Optical Properties",
    /refractive|transparen|lustre|luster|birefring|pleochro|dispersion|optical/i,
  ],
  ["Formation & Origin", /formation|origin|deposit/i],
  ["Identification", /identif|diagnos|inclusion/i],
  ["Treatments", /treatment|enhancement/i],
  ["Uses & Care", /uses|care|clean/i],
] as const;

export default function ExhibitProfile({
  gem,
  onClose,
}: {
  gem: Exhibit;
  onClose: () => void;
}) {
  const [tab, setTab] = useState("Overview");
  const dialog = useRef<HTMLDialogElement>(null);
  const [sheet] = useState(
    () => window.matchMedia("(max-width: 600px)").matches,
  );
  useEffect(() => {
    const node = dialog.current;
    if (node && sheet) node.showModal();
    return () => node?.close();
  }, [sheet]);
  const { profile } = gem;
  const properties = Object.entries(profile.properties);
  const tabs = [
    {
      name: "Overview",
      rows: [
        ["Species", profile.species],
        ["Group", profile.group],
        ...properties.filter(
          ([key]) => !sections.some(([, re]) => re.test(key)),
        ),
      ],
    },
    ...sections.map(([name, re]) => ({
      name,
      rows: properties.filter(([key]) => re.test(key)),
    })),
  ].filter((section) => section.rows.length);
  const references = [
    ...new Set([...(profile.references?.[tab] ?? []), profile.source]),
  ].filter((url) => {
    try {
      return new URL(url).protocol === "https:";
    } catch {
      return false;
    }
  });
  const content = (
    <>
      <div className="index-heading">
        <h3>{gem.name}</h3>
        <button type="button" aria-label="Close profile" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="profile-tabs" aria-label="Profile sections">
        {tabs.map(({ name }) => (
          <button
            type="button"
            aria-pressed={tab === name}
            key={name}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <dl>
        {tabs
          .find((entry) => entry.name === tab)
          ?.rows.filter(([, v]) => v)
          .map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      <p>
        Educational representation. Properties describe the mineral or variety.{" "}
        {references.map((url, i) => (
          <span key={url}>
            {i > 0 && " · "}
            <a href={url} target="_blank" rel="noreferrer">
              Scientific reference {references.length > 1 ? i + 1 : ""} ↗
            </a>
          </span>
        ))}
      </p>
    </>
  );
  return sheet ? (
    <dialog
      ref={dialog}
      onCancel={onClose}
      className="gem-profile"
      aria-label={gem.name + " full details"}
    >
      {content}
    </dialog>
  ) : (
    <section className="gem-profile" aria-label={gem.name + " full details"}>
      {content}
    </section>
  );
}
