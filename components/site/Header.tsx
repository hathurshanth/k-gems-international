"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { navigation } from "@/lib/site";
import "@/components/corporate/corporate.css";
import BrandMark from "./BrandMark";
export default function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false),
    [aboutOpen, setAboutOpen] = useState(false),
    [raised, setRaised] = useState(false),
    [section, setSection] = useState("home");
  const button = useRef<HTMLButtonElement>(null);
  const aboutButton = useRef<HTMLButtonElement>(null);
  const current = path === "/" ? section : path.slice(1);
  useEffect(() => {
    const update = () => {
      setRaised(scrollY > 18);
      if (path !== "/") return;
      const active = [
        "home",
        "journey",
        "about",
        "founder",
        "enquiry",
        "partners",
        "contact",
      ].filter(
        (id) =>
          (document.getElementById(id)?.getBoundingClientRect().top ??
            Infinity) <
          innerHeight * 0.36,
      );
      setSection(active.at(-1) ?? "home");
    };
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAboutOpen(false);
        if (aboutOpen) aboutButton.current?.focus();
      }
      if (e.key === "Escape" && open) {
        setOpen(false);
        button.current?.focus();
      }
    };
    const resize = () => {
      if (innerWidth > 1180) setOpen(false);
      update();
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", close);
    };
  }, [path, open, aboutOpen]);
  return (
    <header
      className={"mast" + (raised ? " raised" : "")}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div className="mast-inner">
        <BrandMark />
        <button
          className="hamburger"
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls="primary"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav aria-label="Primary" id="primary" className={open ? "open" : ""}>
          {navigation.map((n) =>
            n.section === "about" ? (
              <div
                className="about-navigation"
                key={n.section}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget))
                    setAboutOpen(false);
                }}
              >
                <button
                  type="button"
                  ref={aboutButton}
                  aria-current={
                    ["about", "founder", "partners"].includes(current)
                      ? "location"
                      : undefined
                  }
                  aria-expanded={aboutOpen}
                  aria-controls="about-submenu"
                  onClick={() => setAboutOpen(!aboutOpen)}
                >
                  About Us <span aria-hidden="true">⌄</span>
                </button>
                {aboutOpen && (
                  <div id="about-submenu" className="about-submenu">
                    {[
                      ["Our Company", "about"],
                      ["Our Founder", "founder"],
                      ["Partner Companies", "partners"],
                    ].map(([label, id]) => (
                      <a
                        key={id}
                        href={"/#" + id}
                        onClick={() => {
                          setAboutOpen(false);
                          setOpen(false);
                        }}
                      >
                        {label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <a
                key={n.section}
                href={n.href}
                aria-current={
                  current === n.section
                    ? path === "/"
                      ? "location"
                      : "page"
                    : undefined
                }
                onClick={() => setOpen(false)}
              >
                {n.label}
              </a>
            ),
          )}
        </nav>
        <button
          type="button"
          className="theme-toggle"
          onClick={() => {
            const root = document.documentElement;
            const theme = root.dataset.theme === "dark" ? "light" : "dark";
            root.dataset.theme = theme;
            try {
              localStorage.setItem("kgems-theme", theme);
            } catch {
              // Storage may be disabled in private browsing.
            }
          }}
        >
          <span className="to-light"><Sun size={19} /><span className="sr-only">Switch to light mode</span></span>
          <span className="to-dark"><Moon size={19} /><span className="sr-only">Switch to dark mode</span></span>
        </button>
      </div>
    </header>
  );
}
