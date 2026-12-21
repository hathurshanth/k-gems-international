"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { bytesLabel, request } from "./client";
import {
  mediaAccept,
  productMediaKinds,
  uploadSizeLimit,
  type LibraryAsset,
  type ProductMediaKind,
  type ProductMediaItem,
} from "@/data/product-media";
import "./product-media.css";

const CertificatePreview = dynamic(() => import("./CertificatePreview"), {
  ssr: false,
});
const titles: Record<ProductMediaKind, string> = {
  photo: "Photographs",
  video: "Videos",
  certificate: "Certificates",
};
const label = (err: unknown) =>
  err instanceof Error ? err.message : "The operation failed. Try again.";

async function thumbnail(
  file: File,
  kind: ProductMediaKind,
): Promise<Blob | null> {
  if (kind === "certificate") return null;
  const url = URL.createObjectURL(file);
  let video: HTMLVideoElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    let source: HTMLImageElement | HTMLVideoElement,
      width = 0,
      height = 0;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Preview timed out")), 4500);
    });
    if (kind === "photo") {
      const image = new window.Image();
      image.src = url;
      await Promise.race([image.decode(), timeout]);
      source = image;
      width = image.naturalWidth;
      height = image.naturalHeight;
    } else {
      video = document.createElement("video");
      video.preload = "auto";
      video.muted = true;
      video.playsInline = true;
      const frame = new Promise<void>((resolve, reject) => {
        if (!video) return;
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(new Error("Preview unavailable"));
      });
      video.src = url;
      await Promise.race([frame, timeout]);
      source = video;
      width = video.videoWidth;
      height = video.videoHeight;
    }
    if (!(width && height)) return null;
    const scale = Math.min(1, 640 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const output = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.88),
    );
    return output?.type === "image/webp" && output.size <= 1024 * 1024
      ? output
      : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    if (video) {
      video.removeAttribute("src");
      video.load();
    }
    URL.revokeObjectURL(url);
  }
}
export async function uploadProductFile(
  file: File,
  kind: ProductMediaKind,
  onProgress: (n: number) => void,
  signal: AbortSignal,
): Promise<ProductMediaItem> {
  if (!file.size || file.size > uploadSizeLimit)
    throw new Error("Choose a non-empty file up to 20 MB.");
  const thumb = await thumbnail(file, kind);
  if (signal.aborted) throw new Error("Upload cancelled.");
  const data = new FormData();
  data.set("kind", kind);
  data.set("file", file);
  if (thumb) data.set("thumbnail", thumb, "preview.webp");
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.open("POST", "/api/admin/assets");
    xhr.timeout = 120000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable)
        onProgress(Math.round((100 * e.loaded) / e.total));
    };
    xhr.onload = () => {
      try {
        const res = JSON.parse(xhr.responseText);
        if (xhr.status < 200 || xhr.status >= 300)
          throw new Error(res.message || "Upload failed.");
        const { url, kind, label, thumbnail } = res.asset;
        resolve({
          url,
          kind,
          label,
          ...(thumbnail ? { thumbnail } : {}),
          ...(kind === "certificate" ? { public: false } : {}),
        });
      } catch (error) {
        reject(error);
      }
    };
    xhr.onerror = () =>
      reject(
        new Error("Connection lost. Check the media library before retrying."),
      );
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.ontimeout = () =>
      reject(
        new Error("Upload timed out. Check the media library before retrying."),
      );
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    xhr.send(data);
  });
}
function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      className="original-asset-dialog"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="asset-dialog-title">
        <h3>{title}</h3>
        <button type="button" onClick={close}>
          Close
        </button>
      </div>
      {children}
    </dialog>
  );
}
function AssetPreview({
  item,
  close,
}: {
  item: ProductMediaItem;
  close: () => void;
}) {
  return (
    <Dialog title={item.label} close={close}>
      {item.kind === "video" ? (
        <video
          src={item.url}
          poster={item.thumbnail}
          controls
          preload="metadata"
          playsInline
        />
      ) : item.url.endsWith(".pdf") ? (
        <CertificatePreview src={item.url} />
      ) : (
        <Image
          width={1080}
          height={800}
          unoptimized
          src={item.url}
          alt={item.label}
        />
      )}
      <a className="quiet-link" href={item.url} download>
        Download original
      </a>
    </Dialog>
  );
}
function Miniature({ item }: { item: ProductMediaItem }) {
  if (
    item.thumbnail ||
    item.kind === "photo" ||
    (item.kind === "certificate" && !item.url.endsWith(".pdf"))
  )
    return (
      <Image
        width={60}
        height={54}
        unoptimized
        src={item.thumbnail || item.url}
        alt=""
      />
    );
  return (
    <span aria-hidden="true">{item.kind === "video" ? "Video" : "PDF"}</span>
  );
}
function UploadZone({
  kind,
  onFiles,
  busy,
}: {
  kind: ProductMediaKind;
  onFiles: (files: File[]) => void;
  busy: boolean;
}) {
  return (
    <label
      className="original-dropzone"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy) onFiles(Array.from(e.dataTransfer.files));
      }}
    >
      Add {titles[kind].toLowerCase()}{" "}
      <small>Drop files here or choose files</small>
      <input
        type="file"
        disabled={busy}
        accept={mediaAccept[kind]}
        multiple
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
}
function useUploads(onBusyChange?: (v: boolean) => void) {
  const active = useRef<AbortController | null>(null);
  const [activity, setActivity] = useState(""),
    [progress, setProgress] = useState(0),
    [error, setError] = useState("");
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  async function run(
    files: File[],
    kind: ProductMediaKind,
    accept: (item: ProductMediaItem, file: File) => void | Promise<void>,
  ) {
    if (active.current || !files.length) return;
    const controller = new AbortController();
    active.current = controller;
    const failed: string[] = [];
    setError("");
    onBusyChange?.(true);
    try {
      for (const [i, file] of files.entries()) {
        if (controller.signal.aborted) break;
        setActivity(`Uploading ${file.name} · ${i + 1} of ${files.length}`);
        setProgress(0);
        try {
          const item = await uploadProductFile(
            file,
            kind,
            setProgress,
            controller.signal,
          );
          if (!controller.signal.aborted) await accept(item, file);
        } catch (e) {
          if (!controller.signal.aborted)
            failed.push(file.name + ": " + label(e));
        }
      }
    } finally {
      if (!controller.signal.aborted) {
        setActivity("");
        setError(failed.join(" "));
        onBusyChange?.(false);
      }
      active.current = null;
    }
  }
  return {
    run,
    busy: !!activity,
    feedback: (
      <>
        {activity && (
          <p role="status">
            {activity}{" "}
            <progress value={progress} max={100} aria-label="Upload progress" />
          </p>
        )}
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
      </>
    ),
  };
}
export default function ProductMedia({
  value,
  onChange,
  onBusyChange,
  onCertificate,
  locked = false,
}: {
  value: ProductMediaItem[];
  locked?: boolean;
  onCertificate?: (item: ProductMediaItem, file?: File) => void | Promise<void>;
  onChange: (items: ProductMediaItem[]) => void;
  onBusyChange?: (v: boolean) => void;
}) {
  const current = useRef(value);
  useEffect(() => {
    current.current = value;
  }, [value]);
  const [kind, setKind] = useState<ProductMediaKind>("photo"),
    [pick, setPick] = useState(false);
  const [preview, setPreview] = useState<ProductMediaItem | null>(null);
  const upload = useUploads(onBusyChange);
  function update(items: ProductMediaItem[]) {
    current.current = items;
    onChange(items);
  }
  async function add(item: ProductMediaItem, file?: File) {
    if (current.current.some((i) => i.url === item.url)) return;
    update([...current.current, item]);
    if (item.kind === "certificate") await onCertificate?.(item, file);
  }
  function move(from: number, to: number) {
    const items = [...current.current],
      [item] = items.splice(from, 1);
    items.splice(to, 0, item);
    update(items);
  }
  const cover = value.find((f) => f.kind === "photo")?.url;
  return (
    <fieldset
      className="original-media-editor"
      disabled={upload.busy || locked}
    >
      <legend>Original product media</legend>
      <div className="asset-picker-tools">
        <label>
          Upload type{" "}
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as ProductMediaKind)}
          >
            {productMediaKinds.map((k) => (
              <option key={k} value={k}>
                {titles[k]}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => setPick(true)}>
          Choose from library
        </button>
      </div>
      <UploadZone
        kind={kind}
        onFiles={(files) => void upload.run(files, kind, add)}
        busy={upload.busy || locked}
      />
      <p className="file-info">
        Up to 20 MB per original. Photographs support JPEG, PNG and WebP. Videos
        support MP4 and WebM. Certificates can also be PDFs. English
        certificates up to 8 MiB automatically fill empty product fields.
      </p>
      {upload.feedback}
      {!!value.length && (
        <ol className="asset-rows">
          {value.map((item, i) => (
            <li key={item.url}>
              <button
                type="button"
                aria-label={"Preview " + item.label}
                className="asset-mini"
                onClick={() => setPreview(item)}
              >
                <Miniature item={item} />
              </button>
              <div className="asset-fields">
                <label>
                  {item.url === cover
                    ? "Cover photograph"
                    : item.kind === "certificate"
                      ? "Certificate"
                      : item.kind === "video"
                        ? "Video"
                        : "Photograph"}{" "}
                  label
                  <input
                    maxLength={180}
                    value={item.label}
                    onChange={(e) =>
                      update(
                        value.map((f, n) =>
                          n === i ? { ...f, label: e.target.value } : f,
                        ),
                      )
                    }
                  />
                </label>
                {item.kind === "certificate" && (
                  <label className="asset-check">
                    <input
                      type="checkbox"
                      checked={!!item.public}
                      onChange={(e) =>
                        update(
                          value.map((f, n) =>
                            n === i ? { ...f, public: e.target.checked } : f,
                          ),
                        )
                      }
                    />{" "}
                    Show this certificate on the published product
                  </label>
                )}
                <div className="asset-controls">
                  {item.kind === "certificate" && onCertificate && (
                    <button
                      type="button"
                      onClick={() => void onCertificate(item)}
                    >
                      Fill details from this certificate
                    </button>
                  )}
                  {item.kind === "photo" && item.url !== cover && (
                    <button type="button" onClick={() => move(i, 0)}>
                      Use as cover
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={i === 0}
                    aria-label={"Move " + item.label + " earlier"}
                    onClick={() => move(i, i - 1)}
                  >
                    Earlier
                  </button>
                  <button
                    type="button"
                    disabled={i === value.length - 1}
                    aria-label={"Move " + item.label + " later"}
                    onClick={() => move(i, i + 1)}
                  >
                    Later
                  </button>
                  <label className="asset-replace">
                    Replace
                    <input
                      type="file"
                      accept={mediaAccept[item.kind]}
                      aria-label={"Replace " + item.label}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file)
                          void upload.run(
                            [file],
                            item.kind,
                            async (replacement, original) => {
                              update(
                                current.current.map((prev) =>
                                  prev.url === item.url
                                    ? { ...replacement, label: prev.label }
                                    : prev,
                                ),
                              );
                              if (replacement.kind === "certificate")
                                await onCertificate?.(replacement, original);
                            },
                          );
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      update(value.filter((f) => f.url !== item.url))
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      {preview && (
        <AssetPreview item={preview} close={() => setPreview(null)} />
      )}
      {pick && (
        <Dialog title="Choose original media" close={() => setPick(false)}>
          <MediaLibrary
            selecting
            onPick={(item) => {
              setPick(false);
              void add(item);
            }}
          />
        </Dialog>
      )}
    </fieldset>
  );
}
type LibraryPage = {
  items: LibraryAsset[];
  page: number;
  pages: number;
  total: number;
};
export function MediaLibrary({
  onPick,
  selecting = false,
  initialKind,
}: {
  onPick?: (item: ProductMediaItem) => void;
  selecting?: boolean;
  initialKind?: ProductMediaKind;
} = {}) {
  const [kind, setKind] = useState<ProductMediaKind | "">(initialKind ?? ""),
    [q, setQ] = useState(""),
    [page, setPage] = useState(1),
    [revision, refresh] = useState(0);
  const [result, setResult] = useState<LibraryPage | null>(null),
    [error, setError] = useState(""),
    [deleting, setDeleting] = useState(false),
    [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<LibraryAsset | null>(null),
    [confirm, setConfirm] = useState<LibraryAsset | null>(null);
  const uploader = useUploads();
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ kind, q, page: String(page) });
    request<LibraryPage>("/api/admin/assets?" + params, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult(data);
          setError("");
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(label(e));
      });
    return () => controller.abort();
  }, [kind, q, page, revision]);
  const reload = () => {
    setResult(null);
    setError("");
    refresh((n) => n + 1);
  };
  async function remove() {
    if (!confirm || deleting) return;
    setDeleting(true);
    try {
      await request("/api/admin/assets/" + confirm.id, { method: "DELETE" });
      setNotice("File deleted.");
      setConfirm(null);
      reload();
    } catch (e) {
      setError(label(e));
      setConfirm(null);
    } finally {
      setDeleting(false);
    }
  }
  return (
    <section className="original-library" aria-label="Original media library">
      {!selecting && <h2>Original media library</h2>}
      <div className="asset-picker-tools">
        <label>
          Search files
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
              setResult(null);
            }}
          />
        </label>
        <label>
          File type
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as ProductMediaKind | "");
              setPage(1);
              setResult(null);
            }}
          >
            <option value="">All files</option>
            {productMediaKinds.map((k) => (
              <option key={k} value={k}>
                {titles[k]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!selecting && kind && (
        <UploadZone
          kind={kind}
          busy={uploader.busy}
          onFiles={(files) =>
            void uploader.run(files, kind, () => {
              reload();
              setNotice("Original file saved to the library.");
            })
          }
        />
      )}
      {uploader.feedback}
      {notice && <p role="status">{notice}</p>}
      {error ? (
        <p role="alert">
          {error}{" "}
          <button type="button" onClick={reload}>
            Retry
          </button>
        </p>
      ) : !result ? (
        <p role="status">Loading original files…</p>
      ) : result.total === 0 ? (
        <p>No matching files.</p>
      ) : (
        <>
          <p>
            {result.total} {result.total === 1 ? "file" : "files"}
          </p>
          <ul className="asset-rows">
            {result.items.map((item) => (
              <li key={item.url}>
                <button
                  type="button"
                  aria-label={"Preview " + item.label}
                  className="asset-mini"
                  onClick={() => setPreview(item)}
                >
                  <Miniature item={item} />
                </button>
                <div className="asset-fields">
                  <strong>{item.label}</strong>
                  <small>
                    {titles[item.kind]}
                    {item.bytes > 0 && " · " + bytesLabel(item.bytes)} ·{" "}
                    {item.linked
                      ? item.linked +
                        " linked product" +
                        (item.linked === 1 ? "" : "s")
                      : "Unassigned"}
                  </small>
                  <div className="asset-controls">
                    {onPick && !item.legacy && (
                      <button
                        type="button"
                        onClick={() =>
                          onPick({
                            url: item.url,
                            kind: item.kind,
                            label: item.label,
                            thumbnail: item.thumbnail,
                            ...(item.kind === "certificate"
                              ? { public: false }
                              : {}),
                          })
                        }
                      >
                        Use file
                      </button>
                    )}
                    {!selecting && !item.linked && !item.legacy && (
                      <button type="button" onClick={() => setConfirm(item)}>
                        Delete file
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {result.pages > 1 && (
            <div className="asset-controls">
              <button
                type="button"
                disabled={result.page <= 1}
                onClick={() => setPage(result.page - 1)}
              >
                Previous files
              </button>
              <span>
                {result.page} / {result.pages}
              </span>
              <button
                type="button"
                disabled={result.page >= result.pages}
                onClick={() => setPage(result.page + 1)}
              >
                Next files
              </button>
            </div>
          )}
        </>
      )}
      {preview && (
        <AssetPreview item={preview} close={() => setPreview(null)} />
      )}
      {confirm && (
        <Dialog
          title="Delete original file?"
          close={() => {
            if (!deleting) setConfirm(null);
          }}
        >
          <p>Delete “{confirm.label}” from the media library permanently?</p>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void remove()}
          >
            {deleting ? "Deleting…" : "Delete original"}
          </button>
        </Dialog>
      )}
    </section>
  );
}
