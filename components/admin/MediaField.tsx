"use client";
import Image from "next/image";
import CertificatePreview from "./CertificatePreview";
import { useEffect, useRef, useState } from "react";
import { modelFileError, maxModelBytes } from "@/lib/model-file";
import { bytesLabel } from "./client";
export const mediaDefinitions = {
  photo: { label: "Photograph", accept: "image/jpeg,image/png,image/webp" },
  video: { label: "Video", accept: "video/mp4,video/webm" },
  certificate: {
    label: "Certificate (private)",
    accept: "image/jpeg,image/png,image/webp,application/pdf",
  },
  modelUpload: {
    label: "Illustrative 3D model",
    accept: ".glb,model/gltf-binary",
  },
} as const;
export type MediaKey = keyof typeof mediaDefinitions;
export type MediaChange = {
  file?: File;
  url?: string;
  remove?: boolean;
  pending?: boolean;
  issue?: string;
};
export default function MediaField({
  kind,
  current,
  change,
  update,
}: {
  kind: MediaKey;
  current?: string;
  change?: MediaChange;
  update: (change: MediaChange) => void;
}) {
  const input = useRef<HTMLInputElement>(null),
    sequence = useRef(0);
  const [size, setSize] = useState<number | null>(null);
  const { label, accept } = mediaDefinitions[kind];
  useEffect(() => {
    if (!current) return;
    const c = new AbortController();
    fetch(current, { method: "HEAD", cache: "no-store", signal: c.signal })
      .then((r) => {
        if (r.ok && !c.signal.aborted && r.headers.has("content-length"))
          setSize(Number(r.headers.get("content-length")));
      })
      .catch(() => {});
    return () => c.abort();
  }, [current]);
  useEffect(
    () => () => {
      sequence.current++;
    },
    [],
  );
  async function pick(file?: File) {
    if (!file) return;
    const token = ++sequence.current;
    update({ pending: true });
    let issue = "";
    try {
      if (!file.size) issue = "The selected file is empty.";
      else if (file.size > 20 * 1024 * 1024)
        issue = "Choose a file smaller than 20 MB.";
      else if (kind === "modelUpload") {
        issue =
          file.size > maxModelBytes
            ? "The GLB must be 8 MB or smaller."
            : modelFileError(await file.arrayBuffer()) || "";
      } else if (!accept.split(",").some((m) => m === file.type))
        issue = "This file type is unsupported.";
      if (token !== sequence.current) return;
      if (issue) {
        update({ issue });
        if (input.current) input.current.value = "";
        return;
      }
      update({ file, url: URL.createObjectURL(file) });
    } catch {
      if (token === sequence.current)
        update({ issue: "Couldn’t read this file." });
    }
  }
  const url = change?.remove ? undefined : change?.url || current;
  const pdf =
    kind === "certificate" &&
    (change?.file
      ? change.file.type === "application/pdf"
      : url?.endsWith(".pdf"));
  return (
    <div className="editor-media-item">
      <label>
        {label}
        <input
          ref={input}
          name={kind}
          type="file"
          accept={accept}
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </label>
      {change?.pending && <p role="status">Checking the file…</p>}
      {change?.issue && (
        <p className="field-error" role="alert">
          {change.issue}
        </p>
      )}
      {url && (
        <>
          <p className="file-info">
            {change?.file
              ? change.file.name + " · " + bytesLabel(change.file.size)
              : "Current file" +
                (size !== null ? " · " + bytesLabel(size) : "")}
          </p>
          {kind === "video" ? (
            <video
              src={url}
              controls
              playsInline
              preload="metadata"
              aria-label="Selected video preview"
            />
          ) : kind === "modelUpload" ? (
            <p className="file-info">See the model in the viewer below.</p>
          ) : pdf ? (
            <>
              <CertificatePreview key={url} src={url} />
              <a className="quiet-link" href={url} download="certificate.pdf">
                Download certificate
              </a>
            </>
          ) : (
            <Image
              width={500}
              height={260}
              unoptimized
              src={url}
              alt={"Preview of " + label.toLowerCase()}
            />
          )}
        </>
      )}
      {change?.remove && (
        <p className="file-info">File will be removed when you save.</p>
      )}
      {(url || change?.remove || change?.issue) && (
        <button
          type="button"
          className="quiet-link"
          onClick={() => {
            sequence.current++;
            if (input.current) input.current.value = "";
            update(
              change?.file || change?.remove || change?.issue
                ? {}
                : { remove: true },
            );
          }}
        >
          {change?.file
            ? "Discard replacement"
            : change?.remove
              ? "Keep current file"
              : change?.issue
                ? "Clear file selection"
                : "Remove file"}
        </button>
      )}
    </div>
  );
}
