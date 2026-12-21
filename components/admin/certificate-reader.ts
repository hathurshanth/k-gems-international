import type { ExtractionPage } from "@/server/extraction";

const assets = "/certificate-ocr/",
  pdfAssets = "/pdf-viewer/";
type RecognitionWorker = {
  recognize: (
    image: HTMLCanvasElement,
    options: { rotateAuto: boolean },
  ) => Promise<{ data: { text: string; confidence: number } }>;
  terminate: () => Promise<void>;
};
type OcrLibrary = {
  createWorker: (
    languages: string,
    engine: number,
    options: Record<string, unknown>,
  ) => Promise<RecognitionWorker>;
};
type Runtime = Window & {
  Tesseract?: OcrLibrary;
  BarcodeDetector?: new (options: { formats: string[] }) => {
    detect: (canvas: HTMLCanvasElement) => Promise<{ rawValue: string }[]>;
  };
};
let library: Promise<OcrLibrary> | undefined;
function loadOcr() {
  const runtime = window as Runtime;
  if (runtime.Tesseract) return Promise.resolve(runtime.Tesseract);
  if (!library)
    library = new Promise<OcrLibrary>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = assets + "tesseract.min.js";
      script.async = true;
      script.onload = () =>
        runtime.Tesseract
          ? resolve(runtime.Tesseract)
          : reject(new Error("Could not start local OCR."));
      script.onerror = () => {
        script.remove();
        reject(
          new Error(
            "Could not load local OCR. Try again or enter the fields manually.",
          ),
        );
      };
      document.head.appendChild(script);
    }).catch((e) => {
      library = undefined;
      throw e;
    });
  return library;
}
function rotate(canvas: HTMLCanvasElement, quarter: number) {
  if (!quarter) return canvas;
  const dest = document.createElement("canvas");
  dest.width = quarter % 2 ? canvas.height : canvas.width;
  dest.height = quarter % 2 ? canvas.width : canvas.height;
  const ctx = dest.getContext("2d");
  if (!ctx) throw new Error("Your browser could not prepare the scan.");
  ctx.translate(dest.width / 2, dest.height / 2);
  ctx.rotate((quarter * Math.PI) / 2);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return dest;
}
async function qrText(canvas: HTMLCanvasElement) {
  const Detector = (window as Runtime).BarcodeDetector;
  if (!Detector) return "";
  try {
    return (await new Detector({ formats: ["qr_code"] }).detect(canvas))
      .map((a) => "\nQR data: " + a.rawValue.slice(0, 700))
      .join("");
  } catch {
    return "";
  }
}
async function ocrText(
  worker: RecognitionWorker,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
) {
  let best = "",
    bestScore = -1,
    bestConfidence = 0;
  for (const quarter of [0, 2, 1, 3]) {
    signal.throwIfAborted();
    const oriented = rotate(canvas, quarter);
    const { data } = await worker.recognize(oriented, { rotateAuto: true });
    if (quarter) {
      oriented.width = 0;
      oriented.height = 0;
    }
    const terms =
      data.text.match(
        /\b(?:laboratory|certificate|identification|weight|colour|color|treatment|report|origin|measurements|metal|carat)\b/gi,
      )?.length ?? 0;
    const score =
      data.confidence +
      Math.min(30, terms * 5) +
      Math.min(12, data.text.trim().length / 30);
    if (score > bestScore) {
      bestScore = score;
      best = data.text;
      bestConfidence = data.confidence;
    }
    if ((terms >= 2 && data.confidence >= 69) || data.confidence >= 87) break;
  }
  return {
    text: best.trim() + (await qrText(canvas)),
    confidence: bestConfidence,
  };
}
async function photoCanvas(file: Blob) {
  const url = URL.createObjectURL(file),
    img = new Image();
  try {
    img.src = url;
    await img.decode();
    if (
      !img.naturalWidth ||
      !img.naturalHeight ||
      img.naturalWidth * img.naturalHeight > 32000000
    )
      throw new Error("Choose an image under 32 megapixels.");
    const scale = Math.min(
        1,
        2500 / Math.max(img.naturalWidth, img.naturalHeight),
      ),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not read this photograph.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function extractLocal(
  file: File,
  progress: (s: string) => void,
  signal: AbortSignal,
): Promise<ExtractionPage[]> {
  let worker: RecognitionWorker | undefined;
  const stop = () => {
    if (worker) void worker.terminate().catch(() => {});
  };
  signal.addEventListener("abort", stop, { once: true });
  const recognise = async (canvas: HTMLCanvasElement) => {
    try {
      signal.throwIfAborted();
      worker ??= await (
        await loadOcr()
      ).createWorker("eng", 1, {
        workerPath: assets + "worker.min.js",
        corePath: assets + "tesseract-core-lstm.js",
        langPath: assets.slice(0, -1),
        workerBlobURL: false,
        cacheMethod: "none",
        gzip: true,
      });
      return await ocrText(worker, canvas, signal);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  };
  try {
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      progress("Reading the image with local English OCR…");
      return [{ page: 1, ...(await recognise(await photoCanvas(file))) }];
    }
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = pdfAssets + "pdf.worker.min.mjs";
    const task = pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      cMapUrl: pdfAssets + "cmaps/",
      cMapPacked: true,
      standardFontDataUrl: pdfAssets + "standard_fonts/",
      wasmUrl: pdfAssets + "wasm/",
      iccUrl: pdfAssets + "iccs/",
      isEvalSupported: false,
      enableXfa: false,
      maxImageSize: 24000000,
      canvasMaxAreaInBytes: 40000000,
    });
    try {
      const pdf = await task.promise;
      if (pdf.numPages > 20)
        throw new Error("Split this report into files of up to 20 pages.");
      const pages: ExtractionPage[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        signal.throwIfAborted();
        progress("Reading page " + i + " of " + pdf.numPages + "…");
        const page = await pdf.getPage(i);
        try {
          const content = await page.getTextContent();
          let line = "",
            y: number | undefined;
          const lines: string[] = [];
          for (const item of content.items) {
            if (!("str" in item)) continue;
            const cy = item.transform[5];
            if (
              y !== undefined &&
              Math.abs(cy - y) > Math.max(2, item.height * 0.45) &&
              line.trim()
            ) {
              lines.push(line.trim());
              line = "";
            }
            line += (line && !line.endsWith(" ") ? " " : "") + item.str;
            y = cy;
            if (item.hasEOL) {
              if (line.trim()) lines.push(line.trim());
              line = "";
              y = undefined;
            }
          }
          if (line.trim()) lines.push(line.trim());
          let text = lines.join("\n");
          let confidence: number | undefined;
          // Some scanned reports have a searchable letterhead over an image.
          const hasSpecimenText =
            /(?:weight|colou?r|variety|species|treatment|identification)\s*[:\t ]+[^\s:]/i.test(
              text.replace(/\bidentification\s+(report|certificate)\b/gi, ""),
            );
          const hasReportImage =
            !hasSpecimenText &&
            (await page.getOperatorList()).fnArray.some(
              (op) =>
                op === pdfjs.OPS.paintImageXObject ||
                op === pdfjs.OPS.paintInlineImageXObject,
            );
          if (text.replace(/\s/g, "").length < 24 || hasReportImage) {
            progress(
              "Reading scanned page " +
                i +
                " of " +
                pdf.numPages +
                " with English OCR…",
            );
            const base = page.getViewport({ scale: 1 }),
              scale = Math.min(2.7, 2400 / Math.max(base.width, base.height));
            const vp = page.getViewport({ scale });
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.ceil(vp.width));
            canvas.height = Math.max(1, Math.ceil(vp.height));
            await page.render({ canvas, viewport: vp, annotationMode: 0 })
              .promise;
            const read = await recognise(canvas);
            if (read.text.trim()) {
              text = [text, read.text].filter(Boolean).join("\n");
              confidence = read.confidence;
            }
          }
          pages.push({ page: i, text, confidence });
          if (pages.reduce((n, p) => n + p.text.length, 0) > 100000)
            throw new Error("Split this report into smaller sections.");
        } finally {
          page.cleanup();
        }
      }
      return pages;
    } finally {
      await task.destroy();
    }
  } finally {
    signal.removeEventListener("abort", stop);
    if (worker) await worker.terminate().catch(() => {});
  }
}
