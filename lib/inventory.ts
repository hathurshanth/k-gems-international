"use client";
import { useEffect, useState } from "react";
import type { Gemstone } from "@/data/gemstones";

// The homepage also contains an enquiry selector. Share their concurrent read
// without keeping stale inventory between visits or storing private records.
const pending = new Map<string, Promise<Gemstone[]>>();
function readInventory(url: string) {
  const pendingRead = pending.get(url);
  if (pendingRead) return pendingRead;
  const inFlight = fetch(url, { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw new Error("Inventory unavailable");
      const rows: unknown = await response.json();
      if (!Array.isArray(rows)) throw new Error("Invalid inventory");
      return rows as Gemstone[];
    })
    .finally(() => {
      pending.delete(url);
    });
  pending.set(url, inFlight);
  return inFlight;
}
export function useInventory(
  initial?: Gemstone[],
  refreshMs = 5000,
  url = "/api/inventory",
) {
  const [rows, setRows] = useState<Gemstone[]>(initial ?? []);
  const [state, setState] = useState<"loading" | "ready" | "error">(
    initial ? "ready" : "loading",
  );
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let subscribed = true;
    let stream: EventSource | undefined;
    let generation = 0;
    function listen() {
      if (document.hidden) {
        stream?.close();
        stream = undefined;
        return;
      }
      if (
        url !== "/api/inventory" ||
        stream ||
        typeof EventSource === "undefined"
      )
        return;
      stream = new EventSource("/api/inventory/events");
      stream.onmessage = (e) => {
        if (!subscribed) return;
        try {
          const snapshot: unknown = JSON.parse(e.data);
          if (!Array.isArray(snapshot)) return;
          generation++;
          setRows(snapshot);
          setState("ready");
        } catch {
          /* The regular inventory read also handles transient stream errors. */
        }
      };
    }
    const refresh = () => {
      const requestGeneration = generation;
      void readInventory(url)
        .then((data) => {
          if (subscribed && requestGeneration === generation) {
            setRows(data);
            setState("ready");
          }
        })
        .catch(() => {
          if (subscribed && requestGeneration === generation) setState("error");
        });
    };
    const onVisible = () => {
      listen();
      if (!document.hidden && stream?.readyState !== 1) refresh();
    };
    const storageChanged = (e: StorageEvent) => {
      if (e.key === "kg-inventory-update") refresh();
    };
    window.addEventListener("storage", storageChanged);
    refresh();
    listen();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    window.addEventListener("focus", onVisible);
    const timer = refreshMs
      ? window.setInterval(onVisible, refreshMs)
      : undefined;
    return () => {
      window.removeEventListener("storage", storageChanged);
      subscribed = false;
      stream?.close();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
      window.removeEventListener("focus", onVisible);
      clearInterval(timer);
    };
  }, [version, refreshMs, url]);
  return {
    rows,
    state,
    retry: () => {
      setState("loading");
      setVersion((n) => n + 1);
    },
  };
}
