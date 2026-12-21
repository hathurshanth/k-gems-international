"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  families,
  certificateStates,
  availabilityOptions,
  exampleFor,
  type GemFamily,
} from "@/data/gemstones";
import {
  gemAttributes,
  jewelleryAttributes,
  jewelleryCategories,
  salesModes,
  priceLabel,
} from "@/data/commerce";
import { productMediaItems } from "@/data/product-media";
import { request, json, PortalError, type InventoryRecord } from "./client";
import ProductMedia, { uploadProductFile } from "./ProductMedia";
import ExtractionAssistant, {
  type CertificateScanner,
} from "./ExtractionAssistant";
import { applyImportedFields } from "./import-fields";
import ProductGallery from "../collection/ProductGallery";
type Props = {
  mode: "new" | "edit" | "duplicate";
  row?: InventoryRecord;
  initialType?: "Gemstone" | "Fine Jewellery";
  startScan?: boolean;
  onCancel: () => void;
  onSaved: (g: InventoryRecord) => void;
  onExpired: () => void;
};
const fresh = (type: InventoryRecord["productType"]): InventoryRecord => ({
  name: "",
  slug: "",
  reference: "",
  family: "",
  cut: "",
  status: "Available",
  weight: "",
  colour: "",
  origin: "",
  treatment: "",
  certification: "",
  blurb: "",
  model: "",
  palette: exampleFor("", "").palette,
  publicationStatus: "Draft",
  productType: type || "Gemstone",
  salesMode: "Price on request",
  gallery: [],
});
export default function Editor({
  mode,
  row,
  initialType,
  startScan,
  onCancel,
  onSaved,
  onExpired,
}: Props) {
  const [g, set] = useState<InventoryRecord>(() => {
    if (!row) return fresh(initialType);
    const v = {
      ...row,
      weight: row.weight.replace(/\s*ct$/i, ""),
      gallery: productMediaItems(row),
    };
    if (mode === "duplicate")
      return {
        ...v,
        name: row.name + " (copy)",
        reference: "",
        slug: "",
        internalNotes: "",
        certificate: undefined,
        certificatePublic: false,
        reportNumber: "",
        laboratory: "",
        reportDetails: "",
        certification: "",
        certificationStatus: "Unconfirmed",
        gallery: v.gallery.filter((m) => m.kind !== "certificate"),
        extractionJobs: [],
        featured: false,
        status: "Available",
        publicationStatus: "Draft",
      };
    return v;
  });
  const [categories, setCategories] = useState<string[]>([]),
    [studies, setStudies] = useState<{ name: string; slug: string }[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [preview, setPreview] = useState(false),
    [extra, setExtra] = useState(""),
    [custom, setCustom] = useState<string[]>([]);
  useEffect(() => {
    const c = new AbortController();
    Promise.all([
      request<string[]>("/api/admin/categories", { signal: c.signal }),
      request<{ name: string; slug: string }[]>("/api/exhibition", {
        signal: c.signal,
      }),
    ])
      .then(([cats, rows]) => {
        setCategories(cats);
        setStudies(rows);
      })
      .catch(() => {});
    return () => c.abort();
  }, []);
  function field<K extends keyof InventoryRecord>(
    key: K,
    v: InventoryRecord[K],
  ) {
    set((prev) => ({ ...prev, [key]: v }));
    setError("");
  }
  function input(key: keyof InventoryRecord, label: string, max = 160) {
    return (
      <label key={key}>
        {label}
        <input
          value={String(g[key] ?? "")}
          maxLength={max}
          onChange={(e) => field(key, e.target.value)}
        />
      </label>
    );
  }
  const scanner = useRef<CertificateScanner>(null);
  const specifications = useRef<HTMLDetailsElement>(null);
  const [scanning, setScanning] = useState(false);
  function apply(values: Record<string, string>, jobId: string, auto = false) {
    if (auto && specifications.current) specifications.current.open = true;
    set((prev) => applyImportedFields(prev, values, jobId, auto));
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || uploading || scanning) return;
    const state =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ||
      g.publicationStatus ||
      "Draft";
    if (
      state === "Published" &&
      (!g.name.trim() || !g.gallery?.some((m) => m.kind === "photo"))
    ) {
      setError("Add a name and an original photograph before publishing.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const {
        model,
        modelFilename,
        modelUpload,
        palette,
        viewer,
        photo,
        video,
        certificate,
        createdAt,
        updatedAt,
        productId,
        ...values
      } = g;
      void [
        model,
        modelFilename,
        modelUpload,
        palette,
        viewer,
        photo,
        video,
        certificate,
        createdAt,
        updatedAt,
        productId,
      ];
      const url = "/api/admin/gems" + (mode === "edit" ? "/" + row!.slug : "");
      const result = await request<{ gem: InventoryRecord }>(
        url,
        json(mode === "edit" ? "PATCH" : "POST", {
          ...values,
          publicationStatus: state,
          ...(g.extractionJobs?.length
            ? { acceptLocalCertificateSources: true }
            : {}),
          ...(mode === "duplicate"
            ? { duplicateFrom: row!.slug, sourceRevision: row!.revision }
            : {}),
        }),
      );
      onSaved(result.gem);
    } catch (e) {
      if (e instanceof PortalError && e.status === 401) onExpired();
      else setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }
  const jewellery = g.productType === "Fine Jewellery",
    attrs = g.attributes || {},
    keys = Array.from(
      new Set([
        ...(jewellery ? jewelleryAttributes : gemAttributes),
        ...Object.keys(attrs),
        ...custom,
      ]),
    );
  return (
    <div className="wrap portal editor-shell">
      <button type="button" className="quiet-link" onClick={onCancel}>
        Back to inventory
      </button>
      <p className="eyebrow">Inventory portal</p>
      <h1>
        {mode === "new"
          ? "Add a product"
          : mode === "duplicate"
            ? "Duplicate product"
            : "Edit product"}
      </h1>
      <p>
        A published product needs a name, a product type and an original cover
        photograph. Additional details are optional.
      </p>
      <div className="fields">
        <fieldset>
          <legend>Product</legend>
          <div className="form-grid">
            <label>
              Product type
              <select
                value={g.productType || "Gemstone"}
                onChange={(e) =>
                  field(
                    "productType",
                    e.target.value as InventoryRecord["productType"],
                  )
                }
              >
                <option>Gemstone</option>
                <option>Fine Jewellery</option>
              </select>
            </label>
            {input("name", "Product name", 100)}
            <label>
              Category
              <input
                list="product-categories"
                value={g.category || ""}
                onChange={(e) => field("category", e.target.value)}
              />
              <datalist id="product-categories">
                {[
                  ...new Set([
                    ...categories,
                    ...(jewellery ? jewelleryCategories : families.slice(1)),
                  ]),
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </datalist>
            </label>
            {input("reference", "Reference (generated if blank)", 48)}
            {input("slug", "URL slug (generated if blank)", 120)}
          </div>
        </fieldset>
        <ProductMedia
          value={g.gallery || []}
          onChange={(v) => field("gallery", v)}
          onBusyChange={setUploading}
          locked={scanning || busy}
          onCertificate={(item, file) =>
            scanner.current?.readAttached(item, file)
          }
        />
        <ExtractionAssistant
          ref={scanner}
          startOpen={startScan}
          locked={uploading || busy}
          onWorking={setScanning}
          onAttachSource={async (file, kind, signal) => {
            const item = await uploadProductFile(file, kind, () => {}, signal);
            set((prev) => ({
              ...prev,
              gallery: [...(prev.gallery || []), item],
            }));
          }}
          onApply={apply}
          initialJobId={
            mode === "edit" ? row?.extractionJobs?.at(-1) : undefined
          }
        />
        <details className="editor-section" ref={specifications}>
          <summary>Specifications and description</summary>
          <div className="form-grid">
            <label>
              Gemstone family
              <select
                value={g.family}
                onChange={(e) =>
                  field("family", e.target.value as GemFamily | "")
                }
              >
                <option value="">Unspecified</option>
                {families.slice(1).map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            {input("weight", "Carat weight", 24)}
            {input("colour", "Colour", 70)}
            {input("cut", "Cut", 80)}
            {input("origin", "Origin")}
            {input("treatment", "Treatment")}
            <label>
              Educational profile
              <select
                value={g.linkedStudy || ""}
                onChange={(e) => field("linkedStudy", e.target.value)}
              >
                <option value="">No linked study</option>
                {studies.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Description
            <textarea
              maxLength={1400}
              value={g.blurb}
              onChange={(e) => field("blurb", e.target.value)}
            />
          </label>
          <div className="form-grid">
            {keys.map((k) => (
              <label key={k}>
                {k}
                <input
                  value={attrs[k] || ""}
                  maxLength={1800}
                  onChange={(e) =>
                    field("attributes", { ...attrs, [k]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
          <label>
            Custom attribute name
            <input
              value={extra}
              maxLength={100}
              onChange={(e) => setExtra(e.target.value)}
            />
          </label>
          <button
            className="quiet-link"
            type="button"
            onClick={() => {
              if (extra.trim()) setCustom([...custom, extra.trim()]);
              setExtra("");
            }}
          >
            Add attribute
          </button>
          {jewellery && (
            <fieldset>
              <legend>Stones in this piece</legend>
              {(g.stones || []).map((s, i) => (
                <div className="form-grid" key={i}>
                  {(["name", "role", "weight", "count"] as const).map((k) => (
                    <label key={k}>
                      {k}
                      <input
                        value={s[k]}
                        onChange={(e) =>
                          field(
                            "stones",
                            g.stones!.map((x, j) =>
                              i === j ? { ...x, [k]: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      field(
                        "stones",
                        g.stones!.filter((_, j) => i !== j),
                      )
                    }
                  >
                    Remove stone
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  field("stones", [
                    ...(g.stones || []),
                    { name: "", role: "", weight: "", count: "" },
                  ])
                }
              >
                Add stone
              </button>
            </fieldset>
          )}
        </details>
        <fieldset>
          <legend>Availability and sales</legend>
          <div className="form-grid">
            <label>
              Availability
              <select
                value={g.status}
                onChange={(e) =>
                  field("status", e.target.value as InventoryRecord["status"])
                }
              >
                {availabilityOptions.slice(1).map((s) => (
                  <option key={s} value={s}>
                    {s === "Sold" ? "Sold Out" : s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Sales mode
              <select
                value={g.salesMode || "Price on request"}
                onChange={(e) =>
                  field(
                    "salesMode",
                    e.target.value as InventoryRecord["salesMode"],
                  )
                }
              >
                {salesModes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            {g.salesMode === "Fixed price" &&
              (["LKR", "USD"] as const).map((c) => (
                <label key={c}>
                  {c} selling price
                  <input
                    inputMode="decimal"
                    value={g.prices?.[c] || ""}
                    onChange={(e) =>
                      field("prices", { ...g.prices, [c]: e.target.value })
                    }
                  />
                </label>
              ))}
          </div>
          <label>
            <input
              type="checkbox"
              checked={!!g.featured}
              onChange={(e) => field("featured", e.target.checked)}
            />{" "}
            Featured product
          </label>
        </fieldset>
        <details className="editor-section">
          <summary>Report details, delivery and private notes</summary>
          <div className="form-grid">
            <label>
              Certification status
              <select
                value={g.certificationStatus || "Unconfirmed"}
                onChange={(e) =>
                  field(
                    "certificationStatus",
                    e.target.value as InventoryRecord["certificationStatus"],
                  )
                }
              >
                {certificateStates.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {input("laboratory", "Laboratory")}
            {input("reportNumber", "Report number")}
            {input(
              "verificationUrl",
              "Issuing laboratory verification URL",
              1000,
            )}
            {input("certification", "Certification")}
          </div>
          <label>
            Report details
            <textarea
              value={g.reportDetails || ""}
              onChange={(e) => field("reportDetails", e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!g.certificatePublic}
              onChange={(e) => field("certificatePublic", e.target.checked)}
            />{" "}
            Show approved report details on product page
          </label>
          {input("delivery", "Delivery information", 800)}
          <label>
            Internal notes
            <textarea
              value={g.internalNotes || ""}
              onChange={(e) => field("internalNotes", e.target.value)}
            />
          </label>
        </details>
        <button
          type="button"
          className="quiet-link"
          onClick={() => setPreview(!preview)}
        >
          {preview ? "Close preview" : "Preview product"}
        </button>
        {preview && (
          <section aria-label="Unsaved preview">
            <h2>{g.name || "Untitled draft"}</h2>
            <p>{priceLabel(g)}</p>
            <ProductGallery
              product={{
                ...g,
                gallery: g.gallery?.filter(
                  (m) => m.kind !== "certificate" || m.public,
                ),
              }}
            />
            <p>{g.blurb}</p>
          </section>
        )}
        <form onSubmit={save}>
          {!!g.extractionJobs?.length && (
            <p>
              Check the imported details against the certificate before saving
              or publishing.
            </p>
          )}
          {error && (
            <p role="alert" className="portal-alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button
              className="btn"
              value="Draft"
              disabled={busy || uploading || scanning}
            >
              {busy ? "Saving…" : "Save as draft"}
            </button>
            <button
              className="btn primary"
              value="Published"
              disabled={busy || uploading || scanning}
            >
              {g.publicationStatus === "Published"
                ? "Save published product"
                : "Publish product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
