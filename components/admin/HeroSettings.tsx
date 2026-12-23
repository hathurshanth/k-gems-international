"use client";
import { useEffect, useState } from "react";
import { defaultHero, type HeroConfig } from "@/data/hero";
import type { Exhibit } from "@/data/exhibition";
import Universe from "@/components/hero/UniverseView";
import { request } from "./client";

export default function HeroSettings({ rows }: { rows: Exhibit[] }) {
  const [draft, setDraft] = useState<HeroConfig | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request<HeroConfig>("/api/admin/hero-config", { signal: controller.signal })
      .then(setDraft).catch((error: Error) => { if (!controller.signal.aborted) setMessage(error.message); });
    return () => controller.abort();
  }, [reload]);
  if (!draft) return <p role="status">{message || "Loading Hero settings…"} <button onClick={() => setReload(v => v + 1)}>Reload settings</button></p>;
  const field = <K extends keyof HeroConfig>(key: K, value: HeroConfig[K]) => setDraft({ ...draft, [key]: value });
  const options = rows.filter(g => g.visible).map(g => <option key={g.slug} value={g.slug}>{g.name}</option>);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setMessage("");
    try {
      const next = await request<HeroConfig>("/api/admin/hero-config", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
      setDraft(next); setMessage("Hero settings saved.");
      localStorage.setItem("kg-hero-revision", String(next.revision));
      window.dispatchEvent(new Event("kg-hero-updated"));
    } catch (error) { setMessage((error as Error).message); }
    finally { setSaving(false); }
  }
  return <details className="hero-settings">
    <summary>Cinematic Hero settings</summary>
    <form onSubmit={save}>
      <p>Choose five featured studies. The first is the central gemstone. Every visible study stays available in the explorer.</p>
      <div className="index-filters">
        <label>Initial gemstone<select value={draft.initial} onChange={e => field("initial", e.target.value)}>{options}</select></label>
        <label><input type="checkbox" checked={draft.introEnabled} onChange={e => field("introEnabled", e.target.checked)} /> Play introduction once per session</label>
        <label><input type="checkbox" checked={draft.autoRotate} onChange={e => field("autoRotate", e.target.checked)} /> Automatic gemstone rotation</label>
      </div>
      <div className="hero-featured-settings">
        {draft.featured.map((slug, index) => <fieldset key={index}>
          <legend>{index === 0 ? "Central gemstone" : "Supporting gemstone " + index}</legend>
          <label>Study<select value={slug} onChange={e => field("featured", draft.featured.map((v, i) => i === index ? e.target.value : v))}>{options}</select></label>
          {(["x", "y", "size"] as const).map(key => <label key={key}>{key === "x" ? "Horizontal position (%)" : key === "y" ? "Vertical position (%)" : "Size (%)"}<input type="number" min={12} max={key === "size" ? 46 : 88} value={draft.positions[index][key]} onChange={e => field("positions", draft.positions.map((p, i) => i === index ? { ...p, [key]: Number(e.target.value) } : p))} /></label>)}
        </fieldset>)}
      </div>
      <div className="index-filters">
        {([
          ["duration", "Introduction duration (seconds)", 8, 20, 1],
          ["orbitSpeed", "Orbital speed", 0, 2, 0.1],
          ["rotationSpeed", "Model rotation speed", 0, 2, 0.1],
          ["particleIntensity", "Particle intensity", 0, 1, 0.05],
        ] as const).map(([key, label, min, max, step]) => <label key={key}>{label}<input type="number" min={min} max={max} step={step} value={draft[key]} onChange={e => field(key, Number(e.target.value))} /></label>)}
      </div>
      <div className="actions">
        <button className="btn primary" disabled={saving}>{saving ? "Saving…" : "Save Hero settings"}</button>
        <button className="btn" type="button" onClick={() => setPreview(v => !v)}>{preview ? "Close preview" : "Preview Hero"}</button>
        <button className="btn" type="button" onClick={() => setDraft({ ...structuredClone(defaultHero), revision: draft.revision })}>Restore defaults</button>
        <button type="button" onClick={() => setReload(v => v + 1)}>Reload saved settings</button>
      </div>
      {message && <p role="status">{message}</p>}
    </form>
    {preview && <div className="universe-hero hero-settings-preview"><Universe key={JSON.stringify(draft)} heroPreview={draft} /></div>}
  </details>;
}
