"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useImperativeHandle,
  type Ref,
} from "react";
import type { ExtractionJob, ExtractionKind } from "@/server/extraction";
import { request, json } from "./client";

import type { ProductMediaItem } from "@/data/product-media";
import { extractLocal } from "./certificate-reader";
const endpoint = "/api/admin/extraction";
export type CertificateScanner = {
  readAttached: (item: ProductMediaItem, file?: File) => Promise<void>;
};
type ScanSource = {
  file?: File;
  item?: ProductMediaItem;
  attach?: boolean;
};
type Props = {
  ref?: Ref<CertificateScanner>;
  startOpen?: boolean;
  locked?: boolean;
  onWorking: (active: boolean) => void;
  onApply: (
    fields: Record<string, string>,
    jobId: string,
    auto?: boolean,
  ) => void;
  initialJobId?: string;
  onAttachSource?: (
    file: File,
    kind: ExtractionKind,
    signal: AbortSignal,
  ) => void | Promise<void>;
};
export default function ExtractionAssistant({
  onApply,
  initialJobId,
  onAttachSource,
  ref,
  startOpen = false,
  locked = false,
  onWorking,
}: Props) {
  const prefix = useId();
  const [open, setOpen] = useState(startOpen),
    [provider, setProvider] = useState(false);
  const [kind, setKind] = useState<ExtractionKind>("certificate"),
    [mode, setMode] = useState<"local" | "provider">("local"),
    [consent, setConsent] = useState(false),
    [file, setFile] = useState<File | null>(null);
  const [job, setJob] = useState<ExtractionJob | null>(null),
    [chosen, setChosen] = useState<Record<number, string>>({}),
    [edits, setEdits] = useState<Record<number, string>>({});
  const [progress, setProgress] = useState(""),
    [issue, setIssue] = useState(""),
    [note, setNote] = useState("");
  const [attached, setAttached] = useState(false);
  const newSource = useRef(false);
  const runner = useRef<AbortController | null>(null);
  useEffect(() => () => runner.current?.abort(), []);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    request<{ provider: boolean }>(endpoint, { signal: controller.signal })
      .then((data) => setProvider(data.provider))
      .catch((e) => {
        if (!controller.signal.aborted) setIssue(e.message);
      });
    if (initialJobId && !newSource.current)
      request<{ job: ExtractionJob }>(
        endpoint + "?id=" + encodeURIComponent(initialJobId),
        { signal: controller.signal },
      )
        .then(({ job: current }) => {
          if (newSource.current || controller.signal.aborted) return;
          setJob(current);
          setKind(current.kind);
          setMode(current.mode);
          setConsent(false);
          setFile(null);
          const approved = Object.fromEntries(
            current.reviewed.map((row) => [row.index, row.value]),
          );
          setChosen(approved);
          setEdits(approved);
        })
        .catch((e) => {
          if (!controller.signal.aborted) setIssue(e.message);
        });
    return () => controller.abort();
  }, [open, initialJobId]);
  function chooseFile(value: File | null) {
    newSource.current = true;
    setAttached(false);
    setFile(value);
    setConsent(false);
    setJob(null);
    setChosen({});
    setEdits({});
    setIssue("");
    setNote("");
    if (value && value.size > 8 * 1024 * 1024)
      setIssue("Choose a file up to 8 MiB.");
  }
  async function sourceFile(signal?: AbortSignal) {
    if (file) return file;
    if (!job) throw new Error("Choose a certificate or photograph first.");
    const response = await fetch(
      endpoint + "?id=" + encodeURIComponent(job.id) + "&source=1",
      { credentials: "same-origin", cache: "no-store", signal },
    );
    if (!response.ok)
      throw new Error("Could not open the original file. Select it again.");
    return new File([await response.blob()], job.filename, { type: job.mime });
  }
  useImperativeHandle(ref, () => ({
    readAttached: (item, original) => scan({ item, file: original }),
  }));
  async function scan(source?: ScanSource) {
    if (runner.current) return;
    const controller = new AbortController();
    runner.current = controller;
    onWorking(true);
    newSource.current = true;
    const scanKind = source ? "certificate" : kind;
    const method = source ? "local" : mode;
    setOpen(true);
    if (source) {
      setFile(source.file ?? null);
      setJob(null);
      setChosen({});
      setEdits({});
      setKind("certificate");
      setMode("local");
      setAttached(!!source.item || (!source.attach && attached));
    }
    setIssue("");
    setNote("");
    setProgress("Preparing the file…");
    try {
      let original = source?.file;
      if (!original && source?.item) {
        const response = await fetch(source.item.url, {
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error("Could not open the selected certificate.");
        const blob = await response.blob();
        original = new File([blob], source.item.label, { type: blob.type });
      }
      original ??= await sourceFile(controller.signal);
      setFile(original);
      if (original.size > 8 * 1024 * 1024 || !original.size)
        throw new Error(
          source?.item
            ? "The original is attached. Choose a nonempty copy up to 8 MiB for automatic reading."
            : "Choose a nonempty file up to 8 MiB.",
        );
      if (source?.attach && onAttachSource) {
        setProgress("Attaching the private certificate…");
        await onAttachSource(original, "certificate", controller.signal);
        controller.signal.throwIfAborted();
        setAttached(true);
      }
      const pages =
        method === "local"
          ? await extractLocal(original, setProgress, controller.signal)
          : [];
      controller.signal.throwIfAborted();
      const form = new FormData();
      form.append("file", original);
      form.append("kind", scanKind);
      form.append("mode", method);
      form.append("pages", JSON.stringify(pages));
      if (consent && method === "provider") form.append("consent", "yes");
      setProgress(
        method === "local"
          ? "Matching certificate details to product fields…"
          : "Reading with the AI document service…",
      );
      const response = await request<{
        job: ExtractionJob;
        autofill?: Record<string, string>;
      }>(endpoint, {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      controller.signal.throwIfAborted();
      setJob(response.job);
      setFile(original);
      setChosen({});
      setEdits({});
      setConsent(false);
      if (response.autofill && Object.keys(response.autofill).length) {
        onApply(response.autofill, response.job.id, true);
        setNote(
          "Certificate read. Matching empty product fields have been filled. Check the values in the product form.",
        );
      } else
        setNote(
          response.job.status === "failed"
            ? "The original is saved privately. Choose a different reading method or enter the item manually."
            : method === "local"
              ? "No clear matching fields could be filled. Review the transcript, try a clearer scan or enter the details manually."
              : "Review each field you want to use.",
        );
    } catch (e) {
      if (!controller.signal.aborted)
        setIssue(e instanceof Error ? e.message : "Could not read the file.");
    } finally {
      if (runner.current === controller) {
        runner.current = null;
        setProgress("");
        onWorking(false);
      }
    }
  }
  async function apply() {
    if (!job || runner.current) return;
    const controller = new AbortController();
    runner.current = controller;
    setIssue("");
    setNote("");
    onWorking(true);
    setProgress("Saving your review…");
    try {
      const response = await request<{
        job: ExtractionJob;
        fields: Record<string, string>;
      }>(endpoint, {
        ...json("PATCH", {
          id: job.id,
          revision: job.revision,
          fields: Object.keys(chosen).map((index) => ({
            index: Number(index),
            value: edits[Number(index)] ?? chosen[Number(index)],
          })),
        }),
        signal: controller.signal,
      });
      setJob(response.job);
      onApply(response.fields, response.job.id);
      setNote("Approved values applied. Save the product to keep your edits.");
    } catch (e) {
      if (!controller.signal.aborted)
        setIssue(e instanceof Error ? e.message : "Could not save the review.");
    } finally {
      if (runner.current === controller) {
        runner.current = null;
        setProgress("");
        onWorking(false);
      }
    }
  }
  return (
    <details
      className="editor-section admin-extraction"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>Certificate scanner &amp; autofill</summary>
      {open && (
        <div>
          <label htmlFor={prefix + "kind"}>Source</label>
          <select
            id={prefix + "kind"}
            disabled={!!progress || locked}
            value={kind}
            onChange={(e) => {
              const k = e.target.value as ExtractionKind;
              setKind(k);
              setMode(k === "photo" ? "provider" : "local");
              chooseFile(null);
            }}
          >
            <option value="certificate">
              Gemstone or jewellery certificate
            </option>
            <option value="photo">Original product photograph</option>
          </select>
          <label htmlFor={prefix + "file"}>
            {kind === "photo" ? "Product photograph" : "Certificate file"} ·
            optional
          </label>
          <input
            key={kind}
            id={prefix + "file"}
            disabled={!!progress || locked}
            type="file"
            accept={
              kind === "photo"
                ? "image/jpeg,image/png,image/webp"
                : ".pdf,image/jpeg,image/png,image/webp"
            }
            onChange={(e) => {
              const selected = e.target.files?.[0];
              e.target.value = "";
              if (!selected) return;
              chooseFile(selected);
              if (kind === "certificate" && mode === "local")
                void scan({ file: selected, attach: true });
            }}
          />
          <small>
            PDF certificates and JPEG, PNG or WebP images up to 8 MiB.
          </small>
          {kind === "certificate" && (
            <>
              <label htmlFor={prefix + "method"}>Reading method</label>
              <select
                id={prefix + "method"}
                value={mode}
                disabled={!!progress || locked}
                onChange={(e) => {
                  const next = e.target.value as "local" | "provider";
                  setMode(next);
                  setConsent(false);
                  if (next === "local" && file)
                    void scan({ file, attach: !attached });
                }}
              >
                <option value="local">Local text and English OCR</option>
                <option value="provider" disabled={!provider}>
                  AI document understanding
                </option>
              </select>
            </>
          )}
          {mode === "provider" ? (
            provider ? (
              <label>
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={!!progress || locked}
                  onChange={(e) => setConsent(e.target.checked)}
                />{" "}
                Send this file to OpenAI for this analysis. I have permission to
                share it.
              </label>
            ) : (
              <p>
                The AI provider is not configured. Certificate text and English
                OCR are available locally. Photo suggestions require a
                server-side API key.
              </p>
            )
          ) : (
            <p>
              Select a certificate to fill empty product fields automatically.
              English scans are read in this browser. Check any uncertain
              readings before saving.
            </p>
          )}
          <div className="form-actions">
            <button
              className="quiet-link"
              type="button"
              disabled={
                !!progress ||
                locked ||
                (!file && !job) ||
                (mode === "provider" && (!provider || !consent)) ||
                !!(file && file.size > 8 * 1024 * 1024)
              }
              onClick={() => void scan()}
            >
              {job
                ? "Read original again"
                : kind === "photo"
                  ? "Suggest visible details"
                  : "Read certificate"}
            </button>
          </div>
          {progress && (
            <p role="status" aria-live="polite">
              {progress}
            </p>
          )}
          {issue && <p role="alert">{issue}</p>}
          {note && <p role="status">{note}</p>}
          {job && (
            <details key={job.id} open={job.kind === "photo" || undefined}>
              <summary>
                {job.kind === "photo"
                  ? "Photo suggestions"
                  : "Review certificate fields and transcript"}
                {job.fields.some(
                  (f) =>
                    f.status === "requires_review" ||
                    f.status === "conflicting",
                ) && " · Check flagged readings"}
              </summary>
              <p>
                {job.filename}
                {job.documentType ? " · " + job.documentType : ""}
              </p>
              <a
                className="quiet-link"
                href={
                  endpoint + "?id=" + encodeURIComponent(job.id) + "&source=1"
                }
                download
              >
                Download original for comparison
              </a>
              {onAttachSource && !attached && (
                <button
                  className="quiet-link"
                  type="button"
                  disabled={!!progress || locked}
                  onClick={async () => {
                    setIssue("");
                    setNote("");
                    setProgress("Attaching original…");
                    try {
                      const controller = new AbortController();
                      runner.current = controller;
                      onWorking(true);
                      await onAttachSource(
                        await sourceFile(controller.signal),
                        job.kind,
                        controller.signal,
                      );
                      setAttached(true);
                      setNote("Original added to the product form.");
                    } catch (error) {
                      setIssue(
                        error instanceof Error
                          ? error.message
                          : "The attachment failed. Please try again.",
                      );
                    } finally {
                      runner.current = null;
                      onWorking(false);
                      setProgress("");
                    }
                  }}
                >
                  Attach original to product
                </button>
              )}
              {job.warnings.length > 0 && (
                <ul>
                  {job.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
              {job.fields.map((field, index) => {
                const value = edits[index] ?? field.value ?? "",
                  selected = Object.hasOwn(chosen, index);
                return (
                  <fieldset
                    key={job.id + index}
                    disabled={!!progress || locked}
                  >
                    <legend>
                      {field.stone ? "Stone " + field.stone + " · " : ""}
                      {field.label}
                    </legend>
                    <small>
                      {field.status.replaceAll("_", " ")}
                      {field.page ? " · Page " + field.page : ""}
                    </small>
                    {field.wording && <p>Original wording · {field.wording}</p>}
                    {field.excerpt && field.excerpt !== field.wording && (
                      <blockquote>{field.excerpt}</blockquote>
                    )}
                    {field.value && (
                      <>
                        <label htmlFor={prefix + "v" + index}>
                          Reviewed value
                        </label>
                        <input
                          id={prefix + "v" + index}
                          maxLength={700}
                          value={value}
                          onChange={(e) =>
                            setEdits({ ...edits, [index]: e.target.value })
                          }
                        />
                        <label>
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(e) => {
                              setChosen((old) => {
                                const next = { ...old };
                                if (e.target.checked) next[index] = value;
                                else delete next[index];
                                return next;
                              });
                            }}
                          />{" "}
                          Approve {field.label}
                        </label>
                      </>
                    )}
                  </fieldset>
                );
              })}
              {!!job.pages.length && (
                <details>
                  <summary>Original transcript</summary>
                  {job.pages.map((page) => (
                    <section key={page.page}>
                      <h4>Page {page.page}</h4>
                      <p
                        style={{
                          whiteSpace: "pre-wrap",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {page.text || "No readable text."}
                      </p>
                    </section>
                  ))}
                </details>
              )}
              {!!job.missing.length && (
                <details>
                  <summary>Fields not found ({job.missing.length})</summary>
                  <p>{job.missing.join(" · ")}</p>
                </details>
              )}
              {!!job.fields.length && (
                <button
                  type="button"
                  className="btn primary"
                  disabled={!!progress || locked || !Object.keys(chosen).length}
                  onClick={() => void apply()}
                >
                  Apply approved fields
                </button>
              )}
            </details>
          )}
        </div>
      )}
    </details>
  );
}
