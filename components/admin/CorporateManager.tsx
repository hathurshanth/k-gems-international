"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  blankPartner,
  relationshipTypes,
  type CorporateDocument,
  type Founder,
  type Partner,
} from "@/data/corporate";
import { CompanyModal, FounderView } from "@/components/corporate/Corporate";
import Confirm, { type Confirmation } from "./Confirm";
import { bytesLabel, json, PortalError, request } from "./client";

export function ImageUpload({
  label,
  value,
  onChange,
  onPending,
  onError,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  onPending: (pending: boolean) => void;
  onError: (e: Error) => void;
  disabled?: boolean;
}) {
  const [progress, setProgress] = useState<number | null>(null),
    [fileLabel, setFileLabel] = useState("");
  const xhr = useRef<XMLHttpRequest | null>(null);
  useEffect(
    () => () => {
      xhr.current?.abort();
    },
    [],
  );
  async function choose(file?: File) {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      !file.size ||
      file.size > 5 * 1024 * 1024
    ) {
      onError(new Error("Choose a JPEG, PNG or WebP image up to 5 MB."));
      return;
    }
    onPending(true);
    setProgress(0);
    setFileLabel(file.name + " · " + bytesLabel(file.size));
    const form = new FormData();
    form.set("file", file);
    const x = new XMLHttpRequest();
    xhr.current = x;
    x.open("POST", "/api/admin/corporate/upload");
    x.timeout = 90000;
    x.upload.onprogress = (e) => {
      if (e.lengthComputable)
        setProgress(Math.round((100 * e.loaded) / e.total));
    };
    const finish = () => {
      onPending(false);
      setProgress(null);
      xhr.current = null;
    };
    x.onload = () => {
      try {
        const data = JSON.parse(x.responseText);
        if (x.status < 200 || x.status >= 300)
          throw new PortalError(x.status, data.message || "Upload failed.");
        onChange(data.url);
      } catch (e) {
        onError(e instanceof Error ? e : new Error("Upload failed."));
      } finally {
        finish();
      }
    };
    x.onerror = () => {
      onError(new Error("Upload interrupted. Please try again."));
      finish();
    };
    x.ontimeout = () => {
      onError(new Error("Upload timed out. Please try again."));
      finish();
    };
    x.onabort = () => {
      onPending(false);
    };
    x.send(form);
  }
  return (
    <div className="corporate-upload">
      <label>
        {label}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled || progress !== null}
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.currentTarget.value = "";
          }}
        />
      </label>
      <small>
        JPEG, PNG or WebP · maximum 5 MB. Uploading preserves the current
        published image until you publish.
      </small>
      {fileLabel && <small>{fileLabel}</small>}
      {progress !== null && (
        <>
          <progress
            value={progress}
            max={100}
            aria-label={label + " upload progress"}
          />
          <span role="status">
            {progress === 100 ? "Validating image…" : `Uploading ${progress}%`}
          </span>
        </>
      )}
      {value && (
        <>
          <Image
            src={value}
            width={180}
            height={180}
            unoptimized
            alt={label + " preview"}
          />
          <button
            className="quiet-link"
            type="button"
            disabled={disabled || progress !== null}
            onClick={() => onChange("")}
          >
            Remove from draft
          </button>
        </>
      )}
    </div>
  );
}
export default function CorporateManager({
  section,
  onExpired,
}: {
  section: "founder" | "partners";
  onExpired: () => void;
}) {
  const [doc, setDoc] = useState<CorporateDocument | null>(null),
    [f, setF] = useState<Founder | null>(null),
    [p, setP] = useState<Partner | null>(null),
    [heading, setHeading] = useState("");
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [dirty, setDirty] = useState(false),
    [approved, setApproved] = useState(false),
    [preview, setPreview] = useState(false),
    [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const isFounder = section === "founder",
    disabled = busy || uploading;
  function failed(e: unknown) {
    if (e instanceof PortalError && e.status === 401) {
      onExpired();
      return;
    }
    setError(
      e instanceof Error ? e.message : "The update could not be completed.",
    );
  }
  async function reload() {
    setBusy(true);
    setError("");
    try {
      const d = await request<CorporateDocument>("/api/admin/corporate");
      setDoc(d);
      setF(d.founder.draft);
      setHeading(d.heading);
      setP(null);
      setDirty(false);
      setApproved(false);
      setPreview(false);
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let alive = true;
    request<CorporateDocument>("/api/admin/corporate")
      .then((d) => {
        if (alive) {
          setDoc(d);
          setF(d.founder.draft);
          setHeading(d.heading);
        }
      })
      .catch((e) => {
        if (alive) {
          if (e instanceof PortalError && e.status === 401) onExpired();
          else setError(e.message);
        }
      });
    return () => {
      alive = false;
    };
  }, [onExpired]);
  useEffect(() => {
    const stop = (e: BeforeUnloadEvent) => {
      if (dirty || uploading) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", stop);
    return () => window.removeEventListener("beforeunload", stop);
  }, [dirty, uploading]);
  async function act(body: Record<string, unknown>, message: string) {
    if (!doc) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const d = await request<CorporateDocument>(
        "/api/admin/corporate",
        json("PATCH", { revision: doc.revision, ...body }),
      );
      setDoc(d);
      setNotice(message);
      const channel =
        typeof BroadcastChannel !== "undefined"
          ? new BroadcastChannel("kg-corporate")
          : null;
      channel?.postMessage("updated");
      channel?.close();
      return d;
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  }
  function changed() {
    setDirty(true);
    setApproved(false);
    setNotice("");
  }
  function founderField<K extends keyof Founder>(key: K, value: Founder[K]) {
    if (f) {
      setF({ ...f, [key]: value });
      changed();
    }
  }
  function partnerField<K extends keyof Partner>(key: K, value: Partner[K]) {
    if (p) {
      setP({ ...p, [key]: value });
      changed();
    }
  }
  const leave = () =>
    !dirty || window.confirm("Discard the unsaved changes in this editor?");
  async function save(publish: boolean) {
    if (!doc || (publish && !approved)) return;
    const d = await act(
      {
        action:
          (publish ? "publish-" : "save-") +
          (isFounder ? "founder" : "partner"),
        ...(isFounder ? { founder: f } : { partner: p }),
        approved,
      },
      publish
        ? "Approved content published. The public website has been updated."
        : "Draft saved. The published website is unchanged.",
    );
    if (d) {
      setDirty(false);
      setApproved(false);
      if (isFounder) setF(d.founder.draft);
      else setP(d.partners.find((x) => x.draft.id === p?.id)?.draft || null);
    }
  }
  async function reorder(ids: string[]) {
    if (dirty && !leave()) return;
    const d = await act(
      { action: "reorder", ids },
      "Company order updated on the website.",
    );
    if (d) setDirty(false);
  }
  function move(id: string, delta: number) {
    if (!doc) return;
    const ids = [...doc.partners]
      .sort((a, b) => a.draft.order - b.draft.order)
      .map((v) => v.draft.id);
    const at = ids.indexOf(id),
      to = at + delta;
    if (to < 0 || to >= ids.length) return;
    ids.splice(at, 1);
    ids.splice(to, 0, id);
    void reorder(ids);
  }
  if (!doc)
    return (
      <div className="wrap portal corporate-admin">
        <h1>{isFounder ? "Founder & Leadership" : "Partner Companies"}</h1>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className="btn" onClick={() => void reload()}>
              Retry
            </button>
          </>
        ) : (
          <p role="status">Loading corporate content…</p>
        )}
      </div>
    );
  const rows = [...doc.partners].sort((a, b) => a.draft.order - b.draft.order);
  const item = p ? doc.partners.find((x) => x.draft.id === p.id) : null;
  const editField = (key: keyof Partner, label: string, multiline = false) => (
    <label key={key}>
      {label}
      {multiline ? (
        <textarea
          value={String(p?.[key] || "")}
          maxLength={key === "description" ? 5000 : 2500}
          onChange={(e) => partnerField(key, e.target.value)}
        />
      ) : (
        <input
          value={String(p?.[key] || "")}
          type={key === "email" ? "email" : key === "website" ? "url" : "text"}
          maxLength={key === "website" ? 500 : 200}
          onChange={(e) => partnerField(key, e.target.value)}
          required={key === "name"}
        />
      )}
    </label>
  );
  return (
    <div className="wrap portal corporate-admin">
      <p className="eyebrow">Corporate content</p>
      <h1>{isFounder ? "Founder & Leadership" : "Partner Companies"}</h1>
      <p>
        Save drafts privately, preview, then publish approved information.
        Hidden records remain available to restore.
      </p>
      {error && (
        <div role="alert" className="field-error">
          <p>{error}</p>
          <button
            className="quiet-link"
            disabled={disabled}
            onClick={() => {
              if (leave()) void reload();
            }}
          >
            Reload latest content
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="corporate-status">
          {notice}
        </p>
      )}
      {!isFounder && !p && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act(
                { action: "heading", heading },
                "Section heading published.",
              ).then((d) => {
                if (d) setDirty(false);
              });
            }}
          >
            <label>
              Public section heading
              <input
                value={heading}
                maxLength={120}
                required
                disabled={disabled}
                onChange={(e) => {
                  setHeading(e.target.value);
                  changed();
                }}
              />
            </label>
            <div className="actions">
              <button className="btn" disabled={disabled}>
                Publish heading
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={disabled}
                onClick={() => {
                  if (leave()) {
                    setP(blankPartner(crypto.randomUUID(), rows.length));
                    setPreview(false);
                    setApproved(false);
                    setDirty(false);
                  }
                }}
              >
                Add partner company
              </button>
            </div>
          </form>
          <p>
            Drag a company to reorder, or use its Move up / Move down buttons.
            Order changes publish immediately.
          </p>
          {!rows.length && (
            <p className="corporate-status">
              No partner companies yet. Add a company and its original logo to
              begin.
            </p>
          )}
          <ul className="corporate-list">
            {rows.map((row, i) => (
              <li
                key={row.draft.id}
                draggable={!disabled}
                onDragStart={(e) => {
                  setDragId(row.draft.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", row.draft.id);
                }}
                onDragEnd={() => setDragId(null)}
                onDragOver={(e) => {
                  if (dragId) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!dragId || disabled || dragId === row.draft.id) return;
                  const ids = rows
                    .map((x) => x.draft.id)
                    .filter((id) => id !== dragId);
                  ids.splice(ids.indexOf(row.draft.id), 0, dragId);
                  setDragId(null);
                  void reorder(ids);
                }}
              >
                {row.draft.logo && (
                  <Image
                    draggable={false}
                    src={row.draft.logo}
                    width={64}
                    height={64}
                    unoptimized
                    alt={row.draft.name + " logo"}
                  />
                )}
                <div className="company-list-copy">
                  <strong>{row.draft.name}</strong>
                  <small>
                    {row.visible && row.live
                      ? "Published"
                      : row.live
                        ? "Hidden"
                        : "Draft"}
                    {row.live &&
                    JSON.stringify(row.live) !== JSON.stringify(row.draft)
                      ? " · Unpublished edits"
                      : ""}
                  </small>
                </div>
                <button
                  type="button"
                  className="quiet-link"
                  disabled={disabled}
                  onClick={() => {
                    if (leave()) {
                      setP(row.draft);
                      setPreview(false);
                      setApproved(false);
                      setDirty(false);
                      setError("");
                    }
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="quiet-link"
                  disabled={disabled || !row.live}
                  onClick={() =>
                    void act(
                      {
                        action: "partner-visibility",
                        id: row.draft.id,
                        visible: !row.visible,
                      },
                      row.visible
                        ? "Company hidden from the website."
                        : "Company restored to the website.",
                    )
                  }
                >
                  {row.visible ? "Hide" : "Restore"}
                </button>
                <div className="reorder-buttons">
                  <button
                    className="btn"
                    type="button"
                    disabled={disabled || i === 0}
                    aria-label={"Move " + row.draft.name + " up"}
                    onClick={() => move(row.draft.id, -1)}
                  >
                    Move up
                  </button>
                  <button
                    className="btn"
                    type="button"
                    disabled={disabled || i === rows.length - 1}
                    aria-label={"Move " + row.draft.name + " down"}
                    onClick={() => move(row.draft.id, 1)}
                  >
                    Move down
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {((isFounder && f) || p) && (
        <form
          className="corporate-fields"
          onSubmit={(e) => {
            e.preventDefault();
            void save(false);
          }}
        >
          <div className="corporate-editor-top">
            <h2>
              {isFounder ? f?.fullName : p?.name || "New partner company"}
            </h2>
            {!isFounder && (
              <button
                className="quiet-link"
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (leave()) {
                    setP(null);
                    setDirty(false);
                    setPreview(false);
                    setApproved(false);
                  }
                }}
              >
                Back to companies
              </button>
            )}
          </div>
          <p className="file-info">
            {(
              isFounder
                ? doc.founder.visible && doc.founder.live
                : item?.visible && item.live
            )
              ? "Currently published"
              : (isFounder ? doc.founder.live : item?.live)
                ? "Currently hidden"
                : "Unpublished draft"}
            {dirty ? " · Unsaved edits" : ""}
          </p>
          <fieldset disabled={disabled}>
            <legend>{isFounder ? "Founder details" : "Company details"}</legend>
            <div className="admin-corporate-grid">
              {isFounder && f ? (
                <>
                  <label>
                    Full name
                    <input
                      value={f.fullName}
                      required
                      maxLength={120}
                      onChange={(e) => founderField("fullName", e.target.value)}
                    />
                  </label>
                  <label>
                    Designation
                    <input
                      value={f.designation}
                      required
                      maxLength={100}
                      onChange={(e) =>
                        founderField("designation", e.target.value)
                      }
                    />
                  </label>
                  <label className="full">
                    Company name
                    <input
                      value={f.companyName}
                      required
                      maxLength={200}
                      onChange={(e) =>
                        founderField("companyName", e.target.value)
                      }
                    />
                  </label>
                  <label className="full">
                    Short introduction
                    <textarea
                      value={f.introduction}
                      maxLength={2000}
                      onChange={(e) =>
                        founderField("introduction", e.target.value)
                      }
                    />
                  </label>
                  <label className="full">
                    Full biography
                    <textarea
                      value={f.biography}
                      maxLength={10000}
                      onChange={(e) =>
                        founderField("biography", e.target.value)
                      }
                    />
                  </label>
                  <label className="full">
                    Leadership statement
                    <input
                      value={f.statement}
                      maxLength={500}
                      onChange={(e) =>
                        founderField("statement", e.target.value)
                      }
                    />
                    <small>
                      Displayed as a corporate statement, not a personal
                      quotation.
                    </small>
                  </label>
                  <label>
                    Display order
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={f.order}
                      onChange={(e) =>
                        founderField("order", Number(e.target.value))
                      }
                    />
                    <small>The current layout has one founder profile.</small>
                  </label>
                </>
              ) : p ? (
                <>
                  {editField("name", "Company name")}
                  {editField("category", "Business category (confirmed only)")}
                  {editField("registration", "Registration number")}
                  {editField("phone", "Contact number")}
                  {editField("email", "Email address")}
                  {editField("website", "Official website (https://)")}
                  <label>
                    Relationship type
                    <select
                      value={p.relationship}
                      onChange={(e) =>
                        partnerField("relationship", e.target.value)
                      }
                    >
                      {relationshipTypes.map((v) => (
                        <option key={v} value={v}>
                          {v || "Not specified"}
                        </option>
                      ))}
                    </select>
                    <small>Select only when officially confirmed.</small>
                  </label>
                  <label>
                    Display order
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={p.order}
                      onChange={(e) =>
                        partnerField("order", Number(e.target.value))
                      }
                    />
                  </label>
                  <div className="full">
                    {editField("description", "Company overview", true)}
                  </div>
                  <div className="full">
                    {editField("services", "Company services", true)}
                  </div>
                </>
              ) : null}
            </div>
          </fieldset>
          <fieldset>
            <legend>
              {isFounder ? "Official portrait" : "Original logo & images"}
            </legend>
            <ImageUpload
              label={isFounder ? "Founder photograph" : "Company logo"}
              value={isFounder ? f!.photo : p!.logo}
              onChange={(url) =>
                isFounder
                  ? founderField("photo", url)
                  : partnerField("logo", url)
              }
              onPending={setUploading}
              onError={failed}
              disabled={disabled}
            />
            {isFounder && f ? (
              <div
                className="admin-corporate-grid"
                style={{ marginTop: "1.5rem" }}
              >
                {(["focalX", "focalY", "zoom"] as const).map((key, i) => (
                  <label key={key}>
                    {
                      [
                        "Horizontal focal point",
                        "Vertical focal point",
                        "Crop zoom",
                      ][i]
                    }
                    : {f[key]}
                    <input
                      type="range"
                      min={key === "zoom" ? 1 : 0}
                      max={key === "zoom" ? 2 : 100}
                      step={key === "zoom" ? 0.05 : 1}
                      value={f[key]}
                      disabled={disabled}
                      onChange={(e) => {
                        founderField(key, Number(e.target.value));
                        setPreview(true);
                      }}
                    />
                  </label>
                ))}
              </div>
            ) : (
              p && (
                <>
                  <div className="image-gallery-editor">
                    {p.images.map((url, i) => (
                      <div key={url}>
                        <Image
                          src={url}
                          width={320}
                          height={220}
                          unoptimized
                          alt={"Company image " + (i + 1)}
                        />
                        <button
                          type="button"
                          className="quiet-link"
                          disabled={disabled}
                          onClick={() =>
                            partnerField(
                              "images",
                              p.images.filter((_, j) => j !== i),
                            )
                          }
                        >
                          Remove image {i + 1}
                        </button>
                      </div>
                    ))}
                  </div>
                  {p.images.length < 8 && (
                    <ImageUpload
                      label="Add company image"
                      value=""
                      onChange={(url) =>
                        partnerField("images", [...p.images, url])
                      }
                      onPending={setUploading}
                      onError={failed}
                      disabled={disabled}
                    />
                  )}
                </>
              )
            )}
          </fieldset>
          <div className="actions">
            <button
              className="btn"
              type="button"
              disabled={disabled}
              onClick={() => setPreview(!preview)}
            >
              {preview ? "Close preview" : "Preview before publishing"}
            </button>
            <button className="btn" type="submit" disabled={disabled}>
              {busy ? "Saving…" : "Save draft"}
            </button>
            <button
              className="quiet-link"
              type="button"
              disabled={
                disabled || !(isFounder ? doc.founder.live : item?.live)
              }
              onClick={() =>
                void act(
                  isFounder
                    ? {
                        action: "founder-visibility",
                        visible: !doc.founder.visible,
                      }
                    : {
                        action: "partner-visibility",
                        id: p!.id,
                        visible: !item?.visible,
                      },
                  "Public visibility updated.",
                )
              }
            >
              {(isFounder ? doc.founder.visible : item?.visible)
                ? "Hide from website"
                : "Restore published version"}
            </button>
            {!isFounder && item && (
              <button
                type="button"
                className="quiet-link"
                disabled={disabled}
                onClick={() =>
                  setConfirm({
                    title: "Delete this partner company?",
                    message:
                      p!.name +
                      " will be permanently removed from the partner records and public section. This cannot be undone.",
                    action: "Delete company",
                    run: async () => {
                      const d = await act(
                        { action: "delete-partner", id: p!.id, confirm: true },
                        "Company deleted.",
                      );
                      if (d) {
                        setP(null);
                        setDirty(false);
                      }
                      setConfirm(null);
                    },
                  })
                }
              >
                Delete company
              </button>
            )}
          </div>
          {preview &&
            (isFounder ? (
              <div className="corporate-preview">
                <p className="eyebrow">Draft preview</p>
                <FounderView founder={f!} preview />
              </div>
            ) : (
              <CompanyModal company={p!} onClose={() => setPreview(false)} />
            ))}
          <label className="approval-label">
            <input
              type="checkbox"
              checked={approved}
              disabled={disabled}
              onChange={(e) => setApproved(e.target.checked)}
            />
            <span>
              I have reviewed the preview and confirm that these details, images
              and any relationship claims are approved for publication.
            </span>
          </label>
          <div className="actions">
            <button
              className="btn primary"
              type="button"
              disabled={disabled || !approved}
              onClick={() => void save(true)}
            >
              Publish updates
            </button>
            <span className="file-info">
              Blank optional fields are omitted from the public website.
            </span>
          </div>
        </form>
      )}
      {confirm && (
        <Confirm
          item={confirm}
          busy={busy}
          onClose={() => setConfirm(null)}
          onConfirm={() => void confirm.run()}
        />
      )}
    </div>
  );
}
