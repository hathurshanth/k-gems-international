"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { defaultShowroom, type ShowroomSettings } from "@/data/showroom";
const Context = createContext<ShowroomSettings>(defaultShowroom);
export function ShowroomProvider({ children }: { children: ReactNode }) {
  const [settings, set] = useState(defaultShowroom);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/showroom", { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (r.ok) set(await r.json());
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return <Context.Provider value={settings}>{children}</Context.Provider>;
}
export function useShowroom() {
  const settings = useContext(Context);
  const waLink = (text?: string) =>
    "https://wa.me/" +
    settings.whatsapp +
    (text ? "?text=" + encodeURIComponent(text) : "");
  const mailLink = (text?: string) =>
    "mailto:" +
    settings.email +
    (text ? "?subject=" + encodeURIComponent(text) : "");
  return { ...settings, waLink, mailLink, telLink: "tel:" + settings.phone };
}
