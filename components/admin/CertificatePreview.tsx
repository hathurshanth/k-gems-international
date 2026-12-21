"use client";
import { useEffect, useRef, useState } from "react";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
} from "pdfjs-dist";

export default function CertificatePreview({ src }: { src: string }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null),
    [page, setPage] = useState(1);
  const [rendered, setRendered] = useState(0),
    [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    let task: PDFDocumentLoadingTask | undefined;
    async function open() {
      const [pdfjs, resp] = await Promise.all([
        import("pdfjs-dist"),
        fetch(src, {
          signal: controller.signal,
          credentials: "same-origin",
          cache: "no-store",
        }),
      ]);
      if (!resp.ok) throw new Error("Couldn’t load the certificate.");
      const data = new Uint8Array(await resp.arrayBuffer());
      if (controller.signal.aborted) return;
      const assets = "/pdf-viewer/";
      pdfjs.GlobalWorkerOptions.workerSrc = assets + "pdf.worker.min.mjs";
      task = pdfjs.getDocument({
        data,
        cMapUrl: assets + "cmaps/",
        cMapPacked: true,
        standardFontDataUrl: assets + "standard_fonts/",
        wasmUrl: assets + "wasm/",
        iccUrl: assets + "iccs/",
        isEvalSupported: false,
        enableXfa: false,
        maxImageSize: 24_000_000,
        canvasMaxAreaInBytes: 40_000_000,
      });
      const doc = await task.promise;
      if (!controller.signal.aborted) setPdf(doc);
    }
    void open().catch(() => {
      if (!controller.signal.aborted)
        setError(
          "This PDF cannot be previewed. Download it to open it separately.",
        );
    });
    return () => {
      controller.abort();
      void task?.destroy().catch(() => {});
    };
  }, [src]);
  useEffect(() => {
    if (!pdf || !canvas.current) return;
    const surface = canvas.current;
    let cancelled = false,
      task: RenderTask | undefined;
    async function draw(doc: PDFDocumentProxy) {
      const sheet = await doc.getPage(page);
      if (cancelled) return;
      const base = sheet.getViewport({ scale: 1 }),
        scale = Math.min(1000 / base.width, 1200 / base.height);
      const vp = sheet.getViewport({ scale });
      surface.width = Math.max(1, Math.ceil(vp.width));
      surface.height = Math.max(1, Math.ceil(vp.height));
      task = sheet.render({ canvas: surface, viewport: vp, annotationMode: 0 });
      await task.promise;
      if (!cancelled) setRendered(page);
    }
    void draw(pdf).catch(() => {
      if (!cancelled)
        setError(
          "This page cannot be previewed. You can download the certificate.",
        );
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [page, pdf]);
  return (
    <div className="document-proof" aria-busy={!error && rendered !== page}>
      {error ? (
        <p role="status">{error}</p>
      ) : (
        <>
          {rendered !== page && (
            <p role="status">Preparing certificate preview…</p>
          )}
          <canvas
            ref={canvas}
            role="img"
            aria-label={"Certificate preview, page " + page}
            hidden={rendered !== page}
          />
        </>
      )}
      {pdf && pdf.numPages > 1 && !error && (
        <div className="proof-controls">
          <button
            type="button"
            className="quiet-link"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous page
          </button>
          <span>
            {page} / {pdf.numPages}
          </span>
          <button
            type="button"
            className="quiet-link"
            disabled={page === pdf.numPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next page
          </button>
        </div>
      )}
    </div>
  );
}
