"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Exhibit } from "@/data/exhibition";
import Universe from "@/components/hero/UniverseView";
import HeroSettings from "./HeroSettings";
import { exhibitFileError } from "@/components/hero/exhibition-media";
import "@/components/hero/universe.css";
import { bytesLabel, request } from "./client";
const base = "/api/admin/exhibition";
const blank = (): Exhibit => ({
  slug: "",
  name: "",
  colour: "",
  family: "",
  model: "",
  poster: "",
  tilt: 0,
  yaw: 0,
  scale: 1,
  cameraX: 0,
  cameraY: 0,
  visible: false,
  revision: 0,
  profile: {
    name: "",
    species: "",
    group: "",
    colours: "",
    description: "",
    source: "",
    properties: {},
  },
});
const slots = ["model", "alternate", "poster"] as const;
type Slot = (typeof slots)[number];
const titles = {
  model: "Primary GLB",
  alternate: "Alternate GLB",
  poster: "Fallback PNG",
};
type FileDraft = { file: File; url: string };
function Editor({
  entry,
  index,
  count,
  isNew,
  finish,
  cancel,
}: {
  entry: Exhibit;
  index: number;
  count: number;
  isNew: boolean;
  finish: () => void;
  cancel: () => void;
}) {
  const [draft, setDraft] = useState(entry),
    [position, setPosition] = useState(index + 1);
  const [sectionLinks, setSectionLinks] = useState<Record<string, string>>(
    Object.fromEntries(
      Object.entries(entry.profile.references ?? {}).map(([title, urls]) => [
        title,
        urls.join("\n"),
      ]),
    ),
  );
  const [properties, setProperties] = useState(
    Object.entries(entry.profile.properties),
  );
  const [files, setFiles] = useState<Partial<Record<Slot, FileDraft>>>({});
  const [preview, setPreview] = useState(false),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const [checking, setChecking] = useState(0);
  const urls = useRef(new Set<string>());
  const versions = useRef({ model: 0, alternate: 0, poster: 0 });
  useEffect(() => {
    const created = urls.current;
    return () => {
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);
  async function select(slot: Slot, file?: File) {
    const version = ++versions.current[slot];
    setError("");
    setChecking((n) => n + 1);
    try {
      if (file) {
        const issue = await exhibitFileError(file, slot === "poster");
        if (issue) throw new Error(issue);
      }
      if (version !== versions.current[slot]) return;
      const url = file ? URL.createObjectURL(file) : "";
      if (url) urls.current.add(url);
      const previous = files[slot]?.url;
      setFiles((f) => ({ ...f, [slot]: file ? { url, file } : undefined }));
      if (previous) {
        URL.revokeObjectURL(previous);
        urls.current.delete(previous);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setChecking((n) => n - 1);
    }
  }
  const p = {
    ...draft.profile,
    properties: Object.fromEntries(properties),
    references: Object.fromEntries(
      Object.entries(sectionLinks).map(([title, value]) => [
        title,
        value.split(/\s+/).filter(Boolean),
      ]),
    ),
  };
  const view: Exhibit = {
    ...draft,
    profile: p,
    name: p.name,
    colour: p.colours,
    family: p.group || p.species,
    model: files.model?.url || draft.model,
    poster: files.poster?.url || draft.poster,
    alternate: files.alternate?.url || draft.alternate,
  };
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!view.model || !view.poster) {
      setError("Provide the primary GLB and matching PNG preview.");
      return;
    }
    if (
      properties.some(([k, v]) => !k.trim() || !v.trim()) ||
      new Set(properties.map(([k]) => k.trim())).size !== properties.length
    ) {
      setError("Each educational property needs a unique name and value.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const data = new FormData();
      data.set(
        "entry",
        JSON.stringify({ ...draft, profile: p, position: position - 1 }),
      );
      slots.forEach((k) => {
        if (files[k]) data.set(k, files[k].file);
      });
      const saved = await request<Exhibit>(
        base + (isNew ? "" : "/" + entry.slug),
        {
          method: isNew ? "POST" : "PATCH",
          body: data,
        },
      );
      try {
        localStorage.setItem(
          "kg-exhibition-revision",
          saved.slug + "/" + saved.revision,
        );
      } catch {}
      finish();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const profileFields = {
    name: "Study name",
    species: "Mineral species",
    group: "Mineral group",
    colours: "Colour range",
    description: "Educational description",
    source: "Scientific reference URL",
  } as const;
  return (
    <section className="editor portal">
      <h3>{isNew ? "New educational study" : entry.name}</h3>
      <form onSubmit={save} className="portal-form">
        <fieldset className="editor-block" disabled={saving}>
          <legend>Study profile</legend>
          <div className="editor-fields">
            <label>
              Study slug
              <input
                required
                value={draft.slug}
                disabled={!isNew}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
              />
            </label>
            {(Object.keys(profileFields) as (keyof typeof profileFields)[]).map(
              (k) => (
                <label key={k}>
                  {profileFields[k]}
                  {k === "description" ? (
                    <textarea
                      required
                      maxLength={2400}
                      value={p[k]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          profile: { ...p, [k]: e.target.value },
                        })
                      }
                    />
                  ) : (
                    <input
                      type={k === "source" ? "url" : "text"}
                      required={k === "name" || k === "source"}
                      value={p[k]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          profile: { ...p, [k]: e.target.value },
                        })
                      }
                    />
                  )}
                </label>
              ),
            )}
            {properties.map(([name, value], i) => (
              <div key={i} className="wide editor-fields">
                <label>
                  Property name
                  <input
                    required
                    value={name}
                    onChange={(e) =>
                      setProperties(
                        properties.map((item, n) =>
                          n === i ? [e.target.value, value] : item,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Property value
                  <input
                    required
                    value={value}
                    onChange={(e) =>
                      setProperties(
                        properties.map((item, n) =>
                          n === i ? [name, e.target.value] : item,
                        ),
                      )
                    }
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setProperties(properties.filter((_, n) => n !== i))
                  }
                >
                  Remove property
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setProperties([...properties, ["", ""]])}
            >
              Add property
            </button>
            <details className="wide">
              <summary>Section references</summary>
              {[
                "Overview",
                "Physical Properties",
                "Optical Properties",
                "Formation & Origin",
                "Identification",
                "Uses & Care",
              ].map((title) => (
                <label key={title}>
                  {title} · one HTTPS reference per line
                  <textarea
                    value={sectionLinks[title] ?? ""}
                    onChange={(e) =>
                      setSectionLinks({
                        ...sectionLinks,
                        [title]: e.target.value,
                      })
                    }
                  />
                </label>
              ))}
            </details>
          </div>
        </fieldset>
        <fieldset className="editor-block" disabled={saving}>
          <legend>Models and orbital display</legend>
          <div className="editor-fields">
            {slots.map((k) => (
              <label key={k}>
                {titles[k]}
                <input
                  type="file"
                  accept={k === "poster" ? ".png" : ".glb"}
                  onChange={(e) => void select(k, e.target.files?.[0])}
                />
                <small>
                  {files[k]
                    ? files[k].file.name +
                      " · " +
                      bytesLabel(files[k].file.size)
                    : draft[k]?.split("/").pop() || "No file selected"}
                </small>
              </label>
            ))}
            {(["yaw", "tilt", "scale", "cameraX", "cameraY"] as const).map(
              (k) => (
                <label key={k}>
                  {
                    {
                      yaw: "Yaw (radians)",
                      tilt: "Tilt (radians)",
                      scale: "Model scale",
                      cameraX: "Camera horizontal position",
                      cameraY: "Camera vertical position",
                    }[k]
                  }
                  <input
                    type="number"
                    required
                    step="any"
                    min={
                      k === "scale"
                        ? 0.35
                        : k.startsWith("camera")
                          ? -5
                          : -Math.PI
                    }
                    max={
                      k === "scale" ? 1.5 : k.startsWith("camera") ? 5 : Math.PI
                    }
                    value={draft[k]}
                    onChange={(e) =>
                      setDraft({ ...draft, [k]: Number(e.target.value) })
                    }
                  />
                </label>
              ),
            )}
            <label>
              Orbital display position
              <input
                required
                type="number"
                min={1}
                max={count + (isNew ? 1 : 0)}
                value={position}
                onChange={(e) => setPosition(Number(e.target.value))}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={draft.visible}
                onChange={(e) =>
                  setDraft({ ...draft, visible: e.target.checked })
                }
              />{" "}
              Enabled in public exhibition
            </label>
          </div>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button className="btn primary" disabled={saving || checking > 0}>
            {saving ? "Saving…" : "Save study"}
          </button>
          <button
            className="btn"
            type="button"
            disabled={!view.model || !view.poster || checking > 0}
            onClick={() => setPreview(!preview)}
          >
            {preview ? "Close preview" : "Preview study"}
          </button>
          <button
            className="quiet-link"
            type="button"
            disabled={saving}
            onClick={cancel}
          >
            Back to studies
          </button>
        </div>
      </form>
      {preview && (
        <div className="universe-hero">
          <Universe preview={view} />
        </div>
      )}
    </section>
  );
}
export default function ExhibitionManager() {
  const [rows, setRows] = useState<Exhibit[]>([]),
    [active, setActive] = useState<Exhibit | null>(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const load = useCallback((signal?: AbortSignal) => {
    return request<Exhibit[]>(base, { signal })
      .then((data) => {
        if (!signal?.aborted) {
          setRows(data);
          setError("");
        }
      })
      .catch((e: Error) => {
        if (!signal?.aborted) setError(e.message);
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  if (active) {
    const index = rows.findIndex((g) => g.slug === active.slug);
    return (
      <Editor
        key={active.slug}
        entry={active}
        index={index < 0 ? rows.length : index}
        count={rows.length}
        isNew={index < 0}
        cancel={() => setActive(null)}
        finish={() => {
          setActive(null);
          setMessage("Educational study saved.");
          void load();
        }}
      />
    );
  }
  return (
    <section className="portal">
      <div className="catalog-section-head">
        <h2>Hero Section Manager</h2>
        <button
          type="button"
          className="btn primary"
          disabled={loading}
          onClick={() => setActive(blank())}
        >
          Add educational study
        </button>
      </div>
      {error && (
        <p role="alert">
          {error} <button onClick={() => void load()}>Retry</button>
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {!loading && <HeroSettings rows={rows} />}
      {loading ? (
        <p role="status">Loading exhibition…</p>
      ) : (
        <div className="inventory-table-scroll">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Educational study</th>
                <th>Visibility</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((g, i) => (
                <tr key={g.slug}>
                  <td>{i + 1}</td>
                  <th scope="row">{g.name}</th>
                  <td>{g.visible ? "Enabled" : "Hidden"}</td>
                  <td>
                    <button
                      onClick={() => {
                        setMessage("");
                        setActive(g);
                      }}
                      aria-label={"Edit " + g.name}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
