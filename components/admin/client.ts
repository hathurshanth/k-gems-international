import type { RecordGem } from "@/server/storage";
export type InventoryRecord = RecordGem;
export class PortalError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function parse<T>(status: number, body: string): T {
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw new PortalError(
      status,
      "The inventory service could not be reached. Try again.",
    );
  }
  if (status < 200 || status >= 300)
    throw new PortalError(
      status,
      data.message || "The request could not be completed.",
    );
  return data;
}
export async function request<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const r = await fetch(url, {
    cache: "no-store",
    credentials: "same-origin",
    ...options,
  });
  return parse<T>(r.status, await r.text());
}
export function json(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
export function upload(
  url: string,
  method: string,
  body: FormData,
  onProgress: (percent: number) => void,
): Promise<{ gem: InventoryRecord }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.timeout = 120000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable)
        onProgress(Math.round((100 * e.loaded) / e.total));
    };
    xhr.onload = () => {
      try {
        resolve(parse(xhr.status, xhr.responseText));
      } catch (e) {
        reject(e);
      }
    };
    xhr.onerror = () =>
      reject(
        new PortalError(
          0,
          "The upload connection was interrupted. Check the inventory before retrying.",
        ),
      );
    xhr.ontimeout = () =>
      reject(
        new PortalError(
          0,
          "The upload timed out. Check the inventory before retrying.",
        ),
      );
    xhr.send(body);
  });
}
export function dateLabel(value?: string) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Colombo",
  }).format(new Date(value));
}
export function bytesLabel(n: number) {
  return n >= 1048576
    ? (n / 1048576).toFixed(1) + " MB"
    : Math.max(1, Math.round(n / 1024)) + " KB";
}
