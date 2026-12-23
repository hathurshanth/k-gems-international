"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Plus, Search } from "lucide-react";
import {
  families,
  availabilityOptions,
  certificateStates,
  type GemAvailability,
} from "@/data/gemstones";
import { Media, mediaStyle } from "@/components/collection/Cards";
import { priceLabel } from "@/data/commerce";
import {
  request,
  json,
  dateLabel,
  PortalError,
  type InventoryRecord,
} from "./client";
import Confirm, { type Confirmation } from "./Confirm";
import Editor from "./Editor";
type Filters = {
  q: string;
  family: string;
  availability: string;
  cert: string;
  featured: string;
  publication: string;
  sort: string;
};
const defaults: Filters = {
  q: "",
  family: "All",
  availability: "All",
  cert: "All",
  featured: "All",
  publication: "All",
  sort: "Recently updated",
};
const pageSize = 12;
function Filter({
  label,
  value,
  values,
  onChange,
}: {
  label: string;
  value: string;
  values: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function PrivatePreview({ g, back }: { g: InventoryRecord; back: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <div className="wrap portal">
      <button className="quiet-link" onClick={back}>
        Back to inventory
      </button>
      <p className="eyebrow">Private listing preview</p>
      <h1 ref={heading} tabIndex={-1}>
        {g.name || "Untitled draft"}
      </h1>
      <div className="editor-studio">
        <div className="detail-media" style={mediaStyle(g)}>
          <Media gem={g} detail />
        </div>
        <div>
          <p className="mono">{g.reference}</p>
          <p>{g.blurb}</p>
          <dl className="specs">
            {[
              ["Family", g.family],
              ["Availability", g.status],
              ["Publication", g.publicationStatus],
              ["Weight", g.weight],
              ["Colour", g.colour],
              ["Cut", g.cut],
              ["Origin", g.origin || "Unconfirmed"],
              ["Treatment", g.treatment || "Unconfirmed"],
              ["Certification", g.certification || g.certificationStatus],
              ["Laboratory", g.laboratory],
              ["Report", g.reportNumber],
              ["Report details", g.reportDetails],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
          {g.demo && (
            <p className="catalog-note">
              Demonstration listing. The specifications and availability are
              illustrative.
            </p>
          )}
          {g.publicationStatus === "Published" && (
            <a className="quiet-link" href={"/collection/" + g.slug}>
              Open collection page
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
export default function Workspace({
  onExpired,
  scope,
  pricing,
}: {
  onExpired: () => void;
  onSignOut: () => Promise<void>;
  scope?: "Gemstone" | "Fine Jewellery";
  pricing?: boolean;
}) {
  const [rows, setRows] = useState<InventoryRecord[]>([]),
    [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<{
      mode: "new" | "edit" | "duplicate";
      row?: InventoryRecord;
    } | null>(null),
    [preview, setPreview] = useState<InventoryRecord | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null),
    [filters, setFilters] = useState<Filters>(defaults),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<string[]>([]),
    [bulk, setBulk] = useState<GemAvailability>("Available");
  const heading = useRef<HTMLHeadingElement>(null),
    tableStart = useRef<HTMLHeadingElement>(null),
    sequence = useRef(0);
  const report = useCallback(
    (err: unknown) => {
      if (err instanceof PortalError && err.status === 401) {
        onExpired();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "The request could not be completed.",
      );
    },
    [onExpired],
  );
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const ticket = ++sequence.current;
      try {
        const list = await request<InventoryRecord[]>("/api/admin/gems", {
          signal,
        });
        if (signal?.aborted || ticket !== sequence.current) return;
        setRows(list);
        setSelected((s) =>
          s.filter((id) => list.some((r) => r.slug === id && !r.demo)),
        );
        setState("ready");
      } catch (err) {
        if (signal?.aborted || ticket !== sequence.current) return;
        setState("error");
        report(err);
      }
    },
    [report],
  );
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);
  async function perform(work: () => Promise<void>, message = "") {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
      try {
        localStorage.setItem("kg-inventory-update", crypto.randomUUID());
      } catch {}
      if (message) {
        setNotice(message);
        await load();
      }
    } catch (err) {
      report(err);
    } finally {
      setBusy(false);
      setConfirmation(null);
    }
  }
  const real = rows.filter(
      (g) => !g.demo && (!scope || (g.productType || "Gemstone") === scope),
    ),
    samples = rows.filter((g) => g.demo);
  const recent = real
    .filter((g) => g.updatedAt || g.createdAt)
    .sort((a, b) =>
      (b.updatedAt || b.createdAt || "").localeCompare(
        a.updatedAt || a.createdAt || "",
      ),
    )
    .slice(0, 3);
  const q = filters.q.trim().toLowerCase();
  const filtered = real
    .filter(
      (g) =>
        (!q ||
          [
            g.name,
            g.slug,
            g.reference,
            g.family,
            g.colour,
            g.origin,
            g.cut,
          ].some((s) => s.toLowerCase().includes(q))) &&
        (filters.family === "All" || g.family === filters.family) &&
        (filters.availability === "All" || g.status === filters.availability) &&
        (filters.cert === "All" || g.certificationStatus === filters.cert) &&
        (filters.publication === "All" ||
          g.publicationStatus === filters.publication) &&
        (filters.featured === "All" ||
          !!g.featured === (filters.featured === "Featured")),
    )
    .sort((a, b) =>
      filters.sort === "Name A–Z"
        ? a.name.localeCompare(b.name)
        : filters.sort === "Carat weight"
          ? parseFloat(b.weight) - parseFloat(a.weight)
          : filters.sort === "Reference"
            ? a.reference.localeCompare(b.reference)
            : (b.updatedAt || "").localeCompare(a.updatedAt || "") ||
              a.name.localeCompare(b.name),
    );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize)),
    number = Math.min(page, pages),
    shown = filtered.slice((number - 1) * pageSize, number * pageSize);
  function change(k: keyof Filters, v: string) {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
    setSelected([]);
  }
  function shortcut(k: keyof Filters | "all", v: string) {
    setFilters(k === "all" ? defaults : { ...defaults, [k]: v });
    setPage(1);
    setSelected([]);
    tableStart.current?.focus();
  }
  function toggle(g: InventoryRecord) {
    setSelected((s) =>
      s.includes(g.slug) ? s.filter((id) => id !== g.slug) : [...s, g.slug],
    );
  }
  function statusChange(items: InventoryRecord[], status: GemAvailability) {
    if (!items.length) return;
    if (items.length > 100) {
      setError("Select up to 100 records for a single availability change.");
      return;
    }
    const sold = status === "Sold",
      what = items.length === 1 ? items[0].name : items.length + " gemstones";
    setConfirmation({
      title: sold ? "Mark Sold Out?" : "Change availability?",
      message: sold
        ? what +
          " will be marked Sold Out. Its current visibility and media will be preserved."
        : what +
          " will be marked " +
          status.toLowerCase() +
          ". Drafts stay private.",
      action: sold ? "Mark Sold Out" : "Change availability",
      run: () =>
        perform(
          async () => {
            await request(
              "/api/admin/availability",
              json("POST", {
                status,
                items: items.map((g) => ({
                  slug: g.slug,
                  revision: g.revision ?? 0,
                })),
              }),
            );
            setSelected([]);
          },
          sold ? "Marked Sold Out." : "Availability updated.",
        ),
    });
  }
  function visibility(g: InventoryRecord) {
    const show = g.publicationStatus !== "Published";
    setConfirmation({
      title: show
        ? "Publish to the collection?"
        : "Withdraw from the collection?",
      message:
        g.name +
        (show
          ? " will be visible to visitors."
          : " will stay in the portal as a draft. Its detail and enquiry links will close."),
      action: show ? "Publish listing" : "Withdraw listing",
      run: () =>
        perform(
          async () => {
            await request(
              "/api/admin/gems/" + g.slug,
              json("PATCH", {
                publicationStatus: show ? "Published" : "Draft",
                revision: g.revision ?? 0,
              }),
            );
          },
          show ? "Listing published." : "Listing withdrawn.",
        ),
    });
  }
  function remove(g: InventoryRecord) {
    setConfirmation({
      title: "Delete this gemstone?",
      message:
        "Permanently delete " +
        g.name +
        " (" +
        g.reference +
        ") and its unshared media. To retain the record, withdraw it instead.",
      action: "Delete permanently",
      run: () =>
        perform(async () => {
          await request(
            "/api/admin/gems/" + g.slug + "?revision=" + (g.revision ?? 0),
            { method: "DELETE" },
          );
        }, "Gemstone deleted."),
    });
  }
  function edit(mode: "new" | "edit" | "duplicate", row?: InventoryRecord) {
    setNotice("");
    setError("");
    setEditor({ mode, row });
  }
  function close() {
    setEditor(null);
    setPreview(null);
    requestAnimationFrame(() => heading.current?.focus());
  }
  if (editor)
    return (
      <Editor
        initialType={scope}
        {...editor}
        onExpired={onExpired}
        onCancel={close}
        onSaved={(g) => {
          setEditor(null);
          setNotice(
            g.status === "Sold"
              ? "Saved as Sold Out."
              : "Gemstone saved · " + g.name,
          );
          setError("");
          void load();
          requestAnimationFrame(() => heading.current?.focus());
        }}
      />
    );
  if (preview) return <PrivatePreview g={preview} back={close} />;
  return (
    <div className="wrap portal">
      <div className="portal-top">
        <div>
          <p className="eyebrow">Administration</p>
          <h1 ref={heading} tabIndex={-1}>
            {pricing ? "Product pricing" : scope || "Product"}{" "}
            <em>{pricing ? "" : "inventory"}</em>
          </h1>
        </div>
        <div className="actions">
          <button
            className="btn primary"
            disabled={busy || state !== "ready"}
            onClick={() => edit("new")}
          >
            <Plus size={16} /> Add product
          </button>
        </div>
      </div>
      {error && (
        <div className="portal-alert" role="alert">
          {error}{" "}
          <button
            className="quiet-link"
            onClick={() => {
              setError("");
              void load();
            }}
          >
            Reload inventory
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="portal-notice">
          {notice}
        </p>
      )}
      {state === "loading" ? (
        <p className="state-panel" role="status">
          Loading inventory…
        </p>
      ) : state === "error" ? (
        <p className="state-panel">
          Inventory is unavailable. Reload to try again.
        </p>
      ) : (
        <>
          <div className="portal-counts">
            {[
              ["All inventory", real.length, "all", ""],
              [
                "Published",
                real.filter((g) => g.publicationStatus === "Published").length,
                "publication",
                "Published",
              ],
              [
                "Draft",
                real.filter((g) => g.publicationStatus === "Draft").length,
                "publication",
                "Draft",
              ],
              ...(["Available", "Reserved", "Sold"] as const).map((s) => [
                s,
                real.filter((g) => g.status === s).length,
                "availability",
                s,
              ]),
            ].map(([label, n, k, v]) => (
              <button
                type="button"
                key={label}
                onClick={() => shortcut(k as keyof Filters | "all", String(v))}
              >
                <span>{label}</span>
                <strong>{n}</strong>
              </button>
            ))}
          </div>
          <section className="recent-panel">
            <h2>Recent activity</h2>
            {recent.length ? (
              <ul>
                {recent.map((g) => (
                  <li key={g.slug}>
                    <button
                      className="quiet-link"
                      onClick={() => edit("edit", g)}
                    >
                      {g.name || "Untitled draft"}
                    </button>
                    <span>
                      {g.reference} · {dateLabel(g.updatedAt || g.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>New and edited inventory records will appear here.</p>
            )}
          </section>
          <section aria-labelledby="inventory-table-title">
            <div className="catalog-section-head">
              <h2 ref={tableStart} tabIndex={-1} id="inventory-table-title">
                Inventory records
              </h2>
              <span role="status">
                {filtered.length} {filtered.length === 1 ? "record" : "records"}
              </span>
            </div>
            <div className="inventory-filters">
              <label>
                Search inventory
                <span className="with-icon">
                  <Search size={17} />
                  <input
                    type="search"
                    value={filters.q}
                    onChange={(e) => change("q", e.target.value)}
                    placeholder="Name, reference or origin"
                  />
                </span>
              </label>
              <Filter
                label="Family filter"
                value={filters.family}
                values={families}
                onChange={(v) => change("family", v)}
              />
              <Filter
                label="Availability filter"
                value={filters.availability}
                values={availabilityOptions}
                onChange={(v) => change("availability", v)}
              />
              <Filter
                label="Certification filter"
                value={filters.cert}
                values={["All", ...certificateStates]}
                onChange={(v) => change("cert", v)}
              />
              <Filter
                label="Featured filter"
                value={filters.featured}
                values={["All", "Featured", "Standard"]}
                onChange={(v) => change("featured", v)}
              />
              <Filter
                label="Publication filter"
                value={filters.publication}
                values={["All", "Published", "Draft"]}
                onChange={(v) => change("publication", v)}
              />
              <Filter
                label="Sort inventory"
                value={filters.sort}
                values={[
                  "Recently updated",
                  "Name A–Z",
                  "Carat weight",
                  "Reference",
                ]}
                onChange={(v) => change("sort", v)}
              />
              <button
                className="quiet-link"
                disabled={Object.keys(defaults).every(
                  (k) =>
                    filters[k as keyof Filters] ===
                    defaults[k as keyof Filters],
                )}
                onClick={() => shortcut("all", "")}
              >
                Reset filters
              </button>
            </div>
            {!!selected.length && (
              <div className="bulk-bar">
                <span>{selected.length} selected</span>
                <label>
                  Bulk availability
                  <select
                    value={bulk}
                    onChange={(e) => setBulk(e.target.value as GemAvailability)}
                  >
                    {availabilityOptions.slice(1).map((s) => (
                      <option key={s} value={s}>
                        {s === "Sold" ? "Sold Out" : s}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    statusChange(
                      real.filter((g) => selected.includes(g.slug)),
                      bulk,
                    )
                  }
                >
                  Apply to selected
                </button>
                <button className="quiet-link" onClick={() => setSelected([])}>
                  Clear selection
                </button>
              </div>
            )}
            {shown.length ? (
              <>
                <div
                  className="inventory-table-scroll"
                  tabIndex={0}
                  aria-label="Inventory records table"
                >
                  <table className="inventory-table">
                    <thead>
                      <tr>
                        <th>
                          <input
                            type="checkbox"
                            aria-label="Select this page"
                            checked={shown.every((g) =>
                              selected.includes(g.slug),
                            )}
                            onChange={(e) =>
                              setSelected((s) =>
                                e.target.checked
                                  ? [
                                      ...new Set([
                                        ...s,
                                        ...shown.map((g) => g.slug),
                                      ]),
                                    ]
                                  : s.filter(
                                      (id) => !shown.some((g) => g.slug === id),
                                    ),
                              )
                            }
                          />
                        </th>
                        {[
                          "Gemstone",
                          "Specifications",
                          "Origin",
                          "Availability",
                          "Publication",
                          "Certification",
                          "Updated",
                          "Actions",
                        ].map((s) => (
                          <th scope="col" key={s}>
                            {s}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((g) => (
                        <tr key={g.slug}>
                          <td data-label="Select">
                            <input
                              type="checkbox"
                              aria-label={"Select " + g.name}
                              checked={selected.includes(g.slug)}
                              onChange={() => toggle(g)}
                            />
                          </td>
                          <th scope="row">
                            <div className="table-stone">
                              {g.photo && (
                                <Image
                                  width={56}
                                  height={50}
                                  src={
                                    g.gallery?.find((m) => m.kind === "photo")
                                      ?.thumbnail || g.photo
                                  }
                                  alt=""
                                  loading="lazy"
                                />
                              )}
                              <div>
                                <button
                                  className="quiet-link"
                                  onClick={() => edit("edit", g)}
                                >
                                  {g.name || "Untitled draft"}
                                </button>
                                <small>
                                  {g.reference}
                                  {pricing && <small> · {priceLabel(g)}</small>}
                                </small>
                              </div>
                            </div>
                          </th>
                          <td data-label="Specifications">
                            {g.family} · {g.cut}
                            <small>
                              {g.weight} · {g.colour}
                            </small>
                          </td>
                          <td data-label="Origin">
                            {g.origin || "Unconfirmed"}
                          </td>
                          <td data-label="Availability">
                            <select
                              data-availability={g.status}
                              aria-label={"Availability for " + g.reference}
                              value={g.status}
                              disabled={busy}
                              onChange={(e) =>
                                statusChange(
                                  [g],
                                  e.target.value as GemAvailability,
                                )
                              }
                            >
                              {availabilityOptions.slice(1).map((s) => (
                                <option key={s} value={s}>
                                  {s === "Sold" ? "Sold Out" : s}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td data-label="Publication">
                            {g.publicationStatus}
                            <small>
                              {g.featured ? "Featured" : "Standard"}
                            </small>
                          </td>
                          <td data-label="Certification">
                            {g.certificationStatus}
                          </td>
                          <td data-label="Updated">{dateLabel(g.updatedAt)}</td>
                          <td data-label="Actions">
                            <details className="row-actions">
                              <summary>
                                Manage<span className="sr-only"> {g.name}</span>
                              </summary>
                              <div>
                                <button onClick={() => edit("edit", g)}>
                                  Edit
                                </button>
                                <button onClick={() => setPreview(g)}>
                                  Preview
                                </button>
                                <button onClick={() => edit("duplicate", g)}>
                                  Duplicate
                                </button>
                                {g.status !== "Sold" && (
                                  <button
                                    onClick={() => statusChange([g], "Sold")}
                                  >
                                    Mark Sold Out
                                  </button>
                                )}
                                {g.status !== "Available" && !g.demo && (
                                  <button
                                    onClick={() =>
                                      statusChange([g], "Available")
                                    }
                                  >
                                    Restore Availability
                                  </button>
                                )}
                                <button onClick={() => visibility(g)}>
                                  {g.publicationStatus === "Published"
                                    ? "Hide Product"
                                    : "Publish"}
                                </button>
                                <button
                                  className="danger-text"
                                  onClick={() => remove(g)}
                                >
                                  Delete
                                </button>
                              </div>
                            </details>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="pagination">
                  <button
                    className="btn"
                    disabled={number === 1}
                    onClick={() => setPage(number - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    Page {number} of {pages}
                  </span>
                  <button
                    className="btn"
                    disabled={number === pages}
                    onClick={() => setPage(number + 1)}
                  >
                    Next
                  </button>
                </div>
              </>
            ) : (
              <div className="state-panel">
                <h3>
                  {real.length
                    ? "No matching records"
                    : "Your inventory is empty"}
                </h3>
                <p>
                  {real.length
                    ? "Change a filter to see more records."
                    : "Add your first gemstone as a draft or publish its verified details."}
                </p>
                <button
                  className="quiet-link"
                  onClick={() =>
                    real.length ? shortcut("all", "") : edit("new")
                  }
                >
                  {real.length ? "Clear all filters" : "Create first record"}
                </button>
              </div>
            )}
          </section>
          {!!samples.length && (
            <details className="demo-workspace">
              <summary>Demonstration listings · {samples.length}</summary>
              <p>
                Examples are excluded from stock counts. You can show or
                withdraw each example individually.
              </p>
              {samples.map((g) => (
                <div key={g.slug}>
                  <span>
                    {g.name || "Untitled draft"}
                    <small>
                      {g.reference} ·{" "}
                      {g.publicationStatus === "Published"
                        ? "Visible example"
                        : "Hidden example"}
                    </small>
                  </span>
                  <button className="quiet-link" onClick={() => setPreview(g)}>
                    Preview
                  </button>
                  <button
                    className="quiet-link"
                    aria-label={
                      (g.publicationStatus === "Published"
                        ? "Hide "
                        : "Show ") +
                      g.name +
                      " example"
                    }
                    onClick={() => visibility(g)}
                  >
                    {g.publicationStatus === "Published"
                      ? "Hide example"
                      : "Show example"}
                  </button>
                </div>
              ))}
            </details>
          )}
        </>
      )}
      {confirmation && (
        <Confirm
          item={confirmation}
          busy={busy}
          onClose={() => setConfirmation(null)}
          onConfirm={() => void confirmation.run()}
        />
      )}
    </div>
  );
}
