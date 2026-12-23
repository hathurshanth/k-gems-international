"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
const LocationsManager = dynamic(() => import("./LocationsManager"));
const CorporateManager = dynamic(() => import("./CorporateManager"));
const Workspace = dynamic(() => import("./Workspace"));
const Editor = dynamic(() => import("./Editor"));
const Operations = dynamic(() => import("./Operations"));
const Exhibition = dynamic(() => import("./ExhibitionManager"));
const Library = dynamic(() =>
  import("./ProductMedia").then((m) => m.MediaLibrary),
);
type Module =
  | "locations"
  | "founder"
  | "partners"
  | "overview"
  | "gemstones"
  | "jewellery"
  | "pricing"
  | "new"
  | "scan"
  | "exhibition"
  | "media"
  | "video"
  | "certificate"
  | "enquiries"
  | "activity"
  | "users"
  | "settings"
  | "categories";
const names: Record<Module, string> = {
  overview: "Dashboard overview",
  locations: "Showrooms & Locations",
  founder: "Founder & Leadership",
  partners: "Partner Companies",
  gemstones: "Gemstone inventory",
  jewellery: "Fine jewellery inventory",
  new: "Add product",
  pricing: "Pricing management",
  scan: "Certificate scanner",
  exhibition: "Hero, encyclopedia and 3D models",
  media: "Original media library",
  video: "Video manager",
  certificate: "Certificate management",
  categories: "Product categories",
  enquiries: "Customer enquiries",
  settings: "Website settings",
  users: "Staff accounts",
  activity: "Activity history",
};
export default function Portal({
  role,
  onExpired,
  onSignOut,
}: {
  role: string;
  onExpired: () => void;
  onSignOut: () => Promise<void>;
}) {
  const [section, select] = useState<Module>(
      role === "Enquiries" ? "enquiries" : "overview",
    ),
    [error, setError] = useState("");
  const modules = (Object.keys(names) as Module[]).filter(
    (k) =>
      role === "Owner" ||
      (role === "Enquiries"
        ? k === "enquiries"
        : ![
            "enquiries",
            "users",
            "activity",
            "settings",
            "founder",
            "partners",
            "locations",
          ].includes(k)),
  );
  return (
    <div className="admin-layout">
      <div className="portal-navigation wrap">
        <nav aria-label="Administration workspace" className="admin-sections">
          <p className="eyebrow">Workspace</p>
          {modules.map((k) => (
            <button key={k} type="button" aria-current={section === k ? "page" : undefined}
              onClick={() => { select(k); setError(""); }}>
              {names[k]}
            </button>
          ))}
        </nav>
        <label>
          Administration workspace
          <select
            value={section}
            onChange={(e) => {
              select(e.target.value as Module);
              setError("");
            }}
          >
            {modules.map((k) => (
              <option key={k} value={k}>
                {names[k]}
              </option>
            ))}
          </select>
        </label>
        <button
          className="quiet-link"
          onClick={() => void onSignOut().catch((e) => setError(e.message))}
        >
          Sign out
        </button>
      </div>
      <div className="admin-content">
      {error && <p role="alert">{error}</p>}
      {["overview", "gemstones", "jewellery", "pricing"].includes(section) ? (
        <Workspace
          key={section}
          onExpired={onExpired}
          onSignOut={onSignOut}
          scope={
            section === "gemstones"
              ? "Gemstone"
              : section === "jewellery"
                ? "Fine Jewellery"
                : undefined
          }
          pricing={section === "pricing"}
        />
      ) : section === "new" || section === "scan" ? (
        <Editor
          key={section}
          mode="new"
          startScan={section === "scan"}
          onExpired={onExpired}
          onCancel={() => select("overview")}
          onSaved={() => select("overview")}
        />
      ) : section === "locations" ? (
        <LocationsManager onExpired={onExpired} />
      ) : section === "founder" || section === "partners" ? (
        <CorporateManager
          key={section}
          section={section}
          onExpired={onExpired}
        />
      ) : section === "exhibition" ? (
        <div className="wrap portal">
          <Exhibition />
        </div>
      ) : section === "media" ||
        section === "video" ||
        section === "certificate" ? (
        <div className="wrap portal">
          <Library
            key={section}
            initialKind={
              section === "video"
                ? "video"
                : section === "certificate"
                  ? "certificate"
                  : undefined
            }
          />
        </div>
      ) : (
        <Operations
          key={section}
          section={section as import("./Operations").Operation}
        />
      )}
      </div>
    </div>
  );
}
