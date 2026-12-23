"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Rotate3D,
  X,
} from "lucide-react";
import type { Exhibit } from "@/data/exhibition";
import { defaultHero, type HeroConfig } from "@/data/hero";
import { cinematicPose, introPhase, type Timeline, type UniverseState } from "./cinematic";
import ExhibitProfile from "./ExhibitProfile";
import {
  useReducedMotionPreference,
  useSmallViewport,
  useWebGLSupport,
} from "@/lib/useClientCapabilities";
import {
  assetKey,
    carouselOrder,
  identity,
  visibleGems,
  wrapIndex,
  type Gesture,
  type VisibleGem,
} from "./universe";

const Studio = dynamic(() => import("./UniverseCanvas"), { ssr: false });
const clamp = (n: number) => Math.max(-1, Math.min(1, n));
type Targets = RefObject<Map<string, HTMLSpanElement>>;

function Stone({
  entry,
  primary,
  live,
  selected,
  targets,
  onHover,
  onChoose,
}: {
  entry: VisibleGem;
  primary: boolean;
  live: boolean;
  selected: boolean;
  targets: Targets;
  onHover: (s: string | null) => void;
  onChoose: (keyboard: boolean) => void;
}) {
  const { gem, media, slot, motion } = entry;
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const [failedVideo, setFailedVideo] = useState<string>();
  function bind(node: HTMLSpanElement | null) {
    if (node) targets.current.set(gem.slug, node);
    else targets.current.delete(gem.slug);
  }
  const { name } = identity(gem);
  const vars = {
    "--x": slot.x + "%",
    "--y": slot.y + "%",
    "--size": slot.size + "%",
    "--depth": slot.depth,
    "--amp": motion.amplitude + "px",
    "--duration": motion.duration + "s",
    "--phase": -motion.phase + "s",
    "--entrance": 1.18 + slot.depth * 0.5 + "s",
  } as CSSProperties;
  return (
    <div
      className="universe-position"
      style={vars}
      data-primary={primary}
      data-focused={selected}
      data-live={live}
      data-stone-slug={gem.slug}
    >
      <button
        className="universe-stone"
        type="button"
        data-hero-control=""
        data-stone={gem.slug}
        aria-label={"Select " + name}
        aria-pressed={selected}
        onClick={(e) => onChoose(e.detail === 0)}
        onPointerEnter={(e) => {
          if (e.pointerType !== "touch") onHover(gem.slug);
        }}
        onPointerLeave={() => onHover(null)}
        onFocus={() => onHover(gem.slug)}
        onBlur={() => onHover(null)}
      >
        <span className="universe-parallax">
          <span className="universe-arrival">
            <span className="universe-float">
              <span className="universe-visual" ref={bind}>
                {media.poster && failedPhoto !== media.poster ? (
                  <Image
                    unoptimized
                    src={media.poster}
                    alt=""
                    draggable={false}
                    width={768}
                    height={768}
                    loading={primary ? "eager" : "lazy"}
                    fetchPriority={primary ? "high" : "auto"}
                    data-photo={false}
                    onError={() => setFailedPhoto(media.poster)}
                  />
                ) : media.video && failedVideo !== media.video ? (
                  <video
                    src={media.video}
                    aria-hidden="true"
                    muted
                    playsInline
                    preload="metadata"
                    onError={() => setFailedVideo(media.video)}
                  />
                ) : !live ? (
                  <span className="universe-text-stone">{name}</span>
                ) : null}
              </span>
            </span>
          </span>
        </span>
        <span className="universe-tooltip" aria-hidden="true">
          {name}
        </span>
      </button>
    </div>
  );
}

export default function Universe({ preview, heroPreview }: { preview?: Exhibit; heroPreview?: HeroConfig }) {
  const [heroConfig, setHeroConfig] = useState(defaultHero);
  const config = heroPreview ?? heroConfig;
  const [intro, setIntro] = useState(false);
  const [phase, setPhase] = useState<UniverseState>("INITIAL_LOADING");
  const timeline = useRef<Timeline>({ time: 0, intro: false, motionTime: 0 });
  const initialized = useRef(false);
  const [exploring, setExploring] = useState(false);
  const [search, setSearch] = useState("");
  const [family, setFamily] = useState("");
  const [colour, setColour] = useState("");
  const [zoomLevel, setZoomLevel] = useState(1);
  const [selected, setSelected] = useState<string | null>(
      preview?.slug ?? null,
    ),
    [hover, setHover] = useState<string | null>(null);
  const [records, setRecords] = useState<Exhibit[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const [retry, setRetry] = useState(0);
  const catalogue = useMemo(
    () => (preview ? [preview] : carouselOrder(records, config)),
    [preview, records, config],
  );
  useEffect(() => {
    if (preview) return;
    let ended = false;
    let inflight = false;
    let previous = "";
    let initial = true;
    const controller = new AbortController();
    async function refresh() {
      if (inflight || document.hidden) return;
      inflight = true;
      try {
        const [response, settingsResponse] = await Promise.all([fetch("/api/exhibition", {
          cache: "no-store",
          signal: controller.signal,
        }), fetch("/api/hero-config", { cache: "no-store", signal: controller.signal })]);
        if (!response.ok) throw new Error();
        if (settingsResponse.ok) {
          const next: HeroConfig = await settingsResponse.json();
          if (!ended) setHeroConfig(old => old.revision === next.revision ? old : next);
        }
        const studies: Exhibit[] = await response.json();
        if (ended || !Array.isArray(studies)) return;
        const versions = JSON.stringify(
          studies.map((g) => [g.slug, g.revision]),
        );
        if (previous !== versions) {
          previous = versions;
          setRecords(studies);
          if (initial) {
            const study = new URL(location.href).searchParams.get("study");
            if (study && studies.some((g) => g.slug === study))
              setSelected(study);
          } else {
            setSelected((s) => (studies.some((g) => g.slug === s) ? s : null));
          }
        }
        initial = false;
        setLoadState("ready");
      } catch {
        if (!ended && initial) setLoadState("failed");
      } finally {
        inflight = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("kg-hero-updated", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ended = true;
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("kg-hero-updated", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [preview, retry]);
  const shell = useRef<HTMLDivElement>(null),
    stage = useRef<HTMLDivElement>(null),
    targets = useRef(new Map<string, HTMLSpanElement>());
  const gesture = useRef<Gesture>({
    pointerX: 0,
    pointerY: 0,
    turnX: 0,
    turnY: 0,
  });
  const drag = useRef<{
      id: number;
      x: number;
      y: number;
      startX: number;
      startY: number;
      slug?: string;
      moved: boolean;
    } | null>(null),
    suppressClick = useRef(0);
  const [visible, setVisible] = useState(false),
    [entered, setEntered] = useState(false),
    [paused, setPaused] = useState(false),
    [rotating, setRotating] = useState(false);
  const [ready, setReady] = useState<ReadonlySet<string>>(new Set()),
    [gpuFailed, setGpuFailed] = useState(false);
  const compact = useSmallViewport(),
    reduced = useReducedMotionPreference();
  const picker = useRef<HTMLDialogElement>(null);
  const [alternate, setAlternate] = useState(false);
  const [details, setDetails] = useState(false);
  useEffect(() => {
    if (preview) return;
    const open = (e: MouseEvent) => {
      if ((e.target as Element).closest('a[href="#gemstone-index"]')) {
        e.preventDefault();
        setIntro(false);
        timeline.current.intro = false;
        setExploring(true);
        picker.current?.showModal();
      }
    };
    document.addEventListener("click", open);
    return () => document.removeEventListener("click", open);
  }, [preview]);
  const hasEntries = catalogue.length > 0;
  const focus = Math.max(
      0,
      catalogue.findIndex((g) => g.slug === (selected ?? config.featured[0])),
    ),
    chosen = catalogue[focus]?.slug === selected ? catalogue[focus] : null;
  const entries = useMemo(
    () => visibleGems(catalogue, focus, compact, alternate, config, intro),
    [catalogue, focus, compact, alternate, config, intro],
  );
  const hasGeometry = entries.some((e) => e.media.model);
  const supported = useWebGLSupport(entered && hasGeometry && !reduced);
  const saver =
    typeof navigator !== "undefined" &&
    !!(navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData;
  const gpu = !!supported && !gpuFailed && !saver && !reduced;
  const primary = entries[0],
    active3D = !!(primary && gpu && ready.has(assetKey(primary)));
  const field = chosen ? identity(chosen) : null;
  const updateLive = useCallback(
    (key: string, on: boolean) =>
      setReady((prev) => {
        if (prev.has(key) === on) return prev;
        const next = new Set(prev);
        if (on) next.add(key);
        else next.delete(key);
        return next;
      }),
    [],
  );
  const failGPU = useCallback(() => {
    setReady(new Set());
    setGpuFailed(true);
    setRotating(false);
  }, []);
  const endIntro = useCallback(() => {
    timeline.current.intro = false;
    setIntro(false);
  }, []);
  const choose = useCallback(
    (slug: string | null) => {
      endIntro();
      gesture.current.turnX = 0;
      gesture.current.turnY = 0;
      gesture.current.zoom = 1;
      setZoomLevel(1);
      setRotating(!!slug);
      setAlternate(false);
      setDetails(false);
      setSelected(slug);
      setHover(null);
    },
    [endIntro],
  );
  const close = useCallback(
    (restoreFocus = false) => {
      choose(null);
      gesture.current.pointerX = 0;
      gesture.current.pointerY = 0;
      stage.current?.style.removeProperty("--pan-x");
      stage.current?.style.removeProperty("--pan-y");
      if (restoreFocus)
        requestAnimationFrame(() =>
          stage.current
            ?.querySelector<HTMLElement>('[data-primary="true"] button')
            ?.focus({ preventScroll: true }),
        );
    },
    [choose],
  );
  const move = (delta: number) => {
    if (catalogue.length)
      choose(catalogue[wrapIndex(focus + delta, catalogue.length)].slug);
  };
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let inView = false;
    const update = () => {
      const show = inView && !document.hidden;
      setVisible(show);
      if (show) setEntered(true);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    watcher.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      watcher.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  useEffect(() => {
    if (preview || !entered || !hasEntries || initialized.current || loadState !== "ready") return;
    if (reduced || saver || selected || exploring || !config.introEnabled) {
      initialized.current = true;
      return;
    }
    const startFrame = requestAnimationFrame(() => {
      initialized.current = true;
      timeline.current = { time: 0, intro: true, motionTime: 0 };
      setIntro(true);
    });
    return () => cancelAnimationFrame(startFrame);
  }, [preview, entered, hasEntries, reduced, saver, selected, exploring, config.introEnabled, loadState, heroPreview]);
  useEffect(() => {
    let frame = 0, last = 0;
    const draw = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      const clock = timeline.current;
      clock.intro = intro && !reduced;
      if (visible && !paused && !reduced && !exploring) {
        clock.motionTime += dt * (selected ? 0.18 : 1);
        if (clock.intro) clock.time += dt;
      }
      if (intro && reduced) endIntro();
      if (clock.intro) {
        setPhase(introPhase(clock.time, config.duration));
        if (clock.time >= config.duration) endIntro();
      }
      for (const [index, entry] of entries.entries()) {
        const target = targets.current.get(entry.gem.slug)?.closest<HTMLElement>(".universe-position");
        if (!target) continue;
        const pose = cinematicPose(index, entry.finalSlot, clock, config);
        target.style.setProperty("--x", pose.x + "%");
        target.style.setProperty("--y", pose.y + "%");
        target.style.setProperty("--size", pose.size + "%");
        target.style.opacity = String(pose.opacity);
        target.dataset.opacity = String(pose.opacity);
        target.dataset.depth = String(pose.depth);
        target.inert = pose.opacity < 0.1;
      }
      if (visible && !paused && !reduced && !exploring) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [entries, intro, visible, paused, reduced, exploring, selected, config, endIntro]);
  useEffect(() => {
    const el = stage.current,
      region = shell.current?.closest("section");
    if (!region || !el || !visible || paused || reduced) return;
    const pan = (x: number, y: number) => {
      gesture.current.pointerX = x;
      gesture.current.pointerY = y;
      el.style.setProperty("--pan-x", (x * 10).toFixed(2) + "px");
      el.style.setProperty("--pan-y", (y * 7).toFixed(2) + "px");
    };
    const follow = (e: PointerEvent) => {
      if (drag.current || e.pointerType === "touch") return;
      const b = region.getBoundingClientRect();
      pan(
        clamp((2 * (e.clientX - b.left)) / b.width - 1),
        clamp((2 * (e.clientY - b.top)) / b.height - 1),
      );
    };
    const reset = () => {
      if (!drag.current) pan(0, 0);
    };
    region.addEventListener("pointermove", follow, { passive: true });
    region.addEventListener("pointerleave", reset);
    return () => {
      region.removeEventListener("pointermove", follow);
      region.removeEventListener("pointerleave", reset);
      pan(0, 0);
    };
  }, [visible, paused, reduced]);
  useEffect(() => {
    if (!selected) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        close(true);
      }
    };
    const outside = (e: MouseEvent) => {
      if (
        (e.detail > 0 &&
          stage.current?.contains(e.target as Node) &&
          performance.now() < suppressClick.current) ||
        !(e.target instanceof Element)
      )
        return;
      if (
        !shell.current?.contains(e.target) ||
        !e.target.closest("[data-hero-control]")
      )
        close();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("click", outside, true);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("click", outside, true);
    };
  }, [selected, close]);
  function down(e: ReactPointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    suppressClick.current = 0;
    const slug = (e.target as Element).closest<HTMLElement>("[data-stone]")
      ?.dataset.stone;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      slug,
      moved: false,
    };
  }
  function track(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX,
      dy = e.clientY - d.startY;
    if (!d.moved) {
      if (
        Math.hypot(dx, dy) < 8 ||
        (e.pointerType === "touch" && Math.abs(dy) > Math.abs(dx))
      )
        return;
      d.moved = true;
      endIntro();
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (rotating && d.slug === selected && active3D) {
      gesture.current.turnX += (e.clientY - d.y) * 0.012;
      gesture.current.turnY += (e.clientX - d.x) * 0.014;
    } else if (!reduced) {
      const nx = clamp(dx / 125),
        ny = clamp(dy / 110);
      gesture.current.pointerX = nx;
      gesture.current.pointerY = ny;
      e.currentTarget.style.setProperty("--pan-x", nx * 17 + "px");
      e.currentTarget.style.setProperty("--pan-y", ny * 10 + "px");
    }
    d.x = e.clientX;
    d.y = e.clientY;
  }
  function up(e: ReactPointerEvent<HTMLDivElement>, cancel = false) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved) {
      suppressClick.current = performance.now() + 440;
      const dx = e.clientX - d.startX,
        dy = e.clientY - d.startY;
      if (
        !cancel &&
        !(rotating && d.slug === selected && active3D) &&
        Math.abs(dx) > 40 &&
        Math.abs(dx) > Math.abs(dy) * 1.25
      )
        move(dx < 0 ? 1 : -1);
      gesture.current.pointerX = 0;
      gesture.current.pointerY = 0;
      e.currentTarget.style.removeProperty("--pan-x");
      e.currentTarget.style.removeProperty("--pan-y");
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  }
  function keys(e: ReactKeyboardEvent) {
    if (
      (e.target as Element).closest("dialog, input, select, textarea") ||
      !catalogue.length ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey
    )
      return;
    if (
      rotating &&
      (e.target as Element).closest("[data-primary=true]") &&
      active3D &&
      ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)
    ) {
      e.preventDefault();
      gesture.current.turnY +=
        e.key === "ArrowRight" ? 0.22 : e.key === "ArrowLeft" ? -0.22 : 0;
      gesture.current.turnX +=
        e.key === "ArrowDown" ? 0.17 : e.key === "ArrowUp" ? -0.17 : 0;
      return;
    }
    if (["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "Home" || e.key === "End")
        choose(catalogue[e.key === "Home" ? 0 : catalogue.length - 1].slug);
      else move(e.key === "ArrowRight" ? 1 : -1);
    }
  }
  const studio = useMemo(
    () => ({
      entries,
      active: visible,
      paused: paused || reduced || exploring,
      compact,
      hover,
      selected: chosen?.slug ?? null,
      rotating,
      config,
      timeline,
    }),
    [entries, visible, paused, reduced, exploring, compact, hover, chosen?.slug, rotating, config],
  );
  const state: UniverseState = loadState === "loading" && !preview ? "INITIAL_LOADING" : paused ? "PAUSED" :
    details ? "FULL_DETAILS_OPEN" : exploring ? "GEMSTONE_EXPLORER" : chosen ? "GEMSTONE_SELECTED" :
    intro ? phase : !gpu ? "FALLBACK_MODE" : "FINAL_FIVE_SETTLED";
  const filtered = catalogue.filter(g => (!search || (g.name + " " + g.profile.species).toLowerCase().includes(search.toLowerCase())) &&
    (!family || g.family === family) && (!colour || g.colour.toLowerCase().includes(colour)));
  return (
    <div
      className="universe-exhibit"
      ref={shell}
      onKeyDown={keys}
      role="region"
      aria-label="Interactive gemstone collection"
      data-universe-state={state}
    >
      <div className="universe-edition">
        <span>Mineral studies</span>
        <button
          id="gemstone-index"
          className="index-trigger"
          data-hero-control=""
          type="button"
          onClick={() => { endIntro(); setExploring(true); picker.current?.showModal(); }}
        >
          Gemstone index ↗
        </button>
        <dialog
          ref={picker}
          data-hero-control=""
          className="gem-index"
          aria-labelledby="gem-index-title"
          onClose={() => setExploring(false)}
        >
          <div className="index-heading">
            <h2 id="gem-index-title">Gemstone index</h2>
            <button
              type="button"
              aria-label="Close gemstone index"
              onClick={() => picker.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <div className="index-filters">
            <label>Search gemstones<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or mineral species" /></label>
            <label>Mineral family<select value={family} onChange={e => setFamily(e.target.value)}><option value="">All families</option>{[...new Set(catalogue.map(g => g.family))].sort().map(f => <option key={f}>{f}</option>)}</select></label>
            <label>Colour<select value={colour} onChange={e => setColour(e.target.value)}><option value="">All colours</option>{["blue", "green", "red", "pink", "violet", "purple", "yellow", "orange", "colourless", "white"].map(c => <option key={c}>{c}</option>)}</select></label>
          </div>
          <p role="status">{filtered.length === 1 ? "1 gemstone" : filtered.length + " gemstones"} {filtered.length < catalogue.length && <button type="button" className="story-link" onClick={() => { setColour(""); setFamily(""); setSearch(""); }}>Clear filters</button>}</p>
          <div className="index-grid">
            {filtered.map((g) => (
              <button
                key={g.slug}
                onClick={() => {
                  picker.current?.close();
                  choose(g.slug);
                  requestAnimationFrame(() =>
                    stage.current
                      ?.querySelector<HTMLButtonElement>(
                        '[data-primary="true"] button',
                      )
                      ?.focus(),
                  );
                }}
              >
                <Image unoptimized src={g.poster} width={64} height={64} alt="" loading="lazy" />
                {g.name}
              </button>
            ))}
          </div>
        </dialog>
      </div>
      <div
        className="universe-stage"
        data-colour={(chosen ?? primary?.gem)?.colour.toLowerCase()}
        ref={stage}
        data-motion={visible && !paused && !reduced ? "on" : "off"}
        data-chosen={!!chosen}
        data-rotating={rotating && active3D}
        data-hover={!!hover}
        data-cinematic={intro}
        onPointerDown={down}
        onPointerMove={track}
        onPointerUp={(e) => up(e)}
        onPointerCancel={(e) => up(e, true)}
      >
        <div className="universe-traces" aria-hidden="true">
          <i />
          <i />
          {intro && <i />}
        </div>
        {gpu && hasGeometry && (
          <Studio
            settings={studio}
            stage={stage}
            targets={targets}
            gesture={gesture}
            onLive={updateLive}
            onFail={failGPU}
          />
        )}
        {entries.map((entry, i) => (
          <Stone
            key={entry.gem.slug}
            entry={entry}
            primary={i === 0}
            live={gpu && ready.has(assetKey(entry))}
            selected={chosen?.slug === entry.gem.slug}
            targets={targets}
            onHover={setHover}
            onChoose={(keyboard) => {
              if (keyboard || performance.now() >= suppressClick.current)
                choose(entry.gem.slug);
            }}
          />
        ))}
      </div>
      <div className="universe-console" data-hero-control="">
        <div className="universe-controls">
          <span className="universe-count">
            <b>{String(catalogue.length ? focus + 1 : 0).padStart(2, "0")}</b> /{" "}
            {String(catalogue.length).padStart(2, "0")} <span>gemstones</span>
          </span>
          <div className="universe-tools">
            {gpuFailed && <button type="button" onClick={() => { setGpuFailed(false); setReady(new Set()); }}>Retry 3D</button>}
            {intro && <button type="button" onClick={endIntro}>Skip intro</button>}
            {!intro && !reduced && !preview && <button type="button" onClick={() => {
              choose(null); setPaused(false); timeline.current = { time: 0, intro: true, motionTime: 0 }; setIntro(true);
            }}>Replay</button>}
            {!reduced && catalogue.length > 0 && (
              <button
                type="button"
                className="motion-button"
                aria-label={
                  paused
                    ? "Resume collection motion"
                    : "Pause collection motion"
                }
                title={paused ? "Resume motion" : "Pause motion"}
                onClick={() => {
                  setPaused((v) => !v);
                }}
              >
                {paused ? <Play size={15} /> : <Pause size={15} />}
              </button>
            )}
            <button
              type="button"
              disabled={catalogue.length < 2}
              aria-label="Previous gemstone"
              title="Previous gemstone"
              onClick={() => move(-1)}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              disabled={catalogue.length < 2}
              aria-label="Next gemstone"
              title="Next gemstone"
              onClick={() => move(1)}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
        <div className="universe-reading" aria-live="polite" aria-atomic="true">
          {chosen && field ? (
            <div className="universe-panel" key={chosen.slug}>
              <div className="universe-record">
                <div>
                  <span className="universe-label">Gemstone name</span>
                  <h2>{field.name}</h2>
                </div>
                <button
                  type="button"
                  className="universe-close"
                  aria-label="Close gemstone information"
                  onClick={() => close(true)}
                >
                  <X size={18} />
                </button>
              </div>
              <dl>
                <div>
                  <dt>Colour</dt>
                  <dd>{field.colour}</dd>
                </div>
                <div>
                  <dt>Mineral group or species</dt>
                  <dd>{field.family}</dd>
                </div>
                {Object.entries(chosen.profile.properties)
                  .filter(([k]) => /hardness/i.test(k))
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
              </dl>
              <p className="profile-summary">{chosen.profile.description}</p>
              <div className="universe-panel-actions">
                <button className="model-control" onClick={() => close(true)}>Restore featured gems</button>
                {active3D && <>
                  <label className="gem-zoom">Zoom<input type="range" min="0.8" max="1.25" step="0.05" value={zoomLevel} onChange={e => { const value = Number(e.target.value); setZoomLevel(value); gesture.current.zoom = value; }} /></label>
                  <button className="model-control" onClick={() => { gesture.current.reset = (gesture.current.reset ?? 0) + 1; setRotating(true); gesture.current.turnX = 0; gesture.current.turnY = 0; gesture.current.zoom = 1; setZoomLevel(1); }}>Reset view</button>
                </>}
                <button
                  className="story-link"
                  aria-expanded={details}
                  onClick={() => setDetails(!details)}
                >
                  {details ? "Close full details" : "View Full Details"}
                </button>
                {chosen.alternate && gpu && (
                  <button
                    className="model-control"
                    aria-pressed={alternate}
                    onClick={() => setAlternate(!alternate)}
                  >
                    {alternate ? "Show glass model" : "Show jewel model"}
                  </button>
                )}
                {active3D && (
                  <button
                    type="button"
                    className="model-control"
                    aria-pressed={rotating}
                    onClick={() => setRotating((v) => !v)}
                  >
                    <Rotate3D size={16} />
                    {rotating ? "Finish rotation" : "Rotate model"}
                  </button>
                )}
                <span>
                  {active3D ? "Educational 3D model" : "Educational render"}
                </span>
              </div>
              {details && (
                <ExhibitProfile
                  key={chosen.slug}
                  gem={chosen}
                  onClose={() => setDetails(false)}
                />
              )}
              {rotating && active3D && (
                <p className="universe-help">
                  Drag the selected stone or use the arrow keys to rotate.
                </p>
              )}
            </div>
          ) : catalogue.length > 0 ? (
            <p className="universe-hint">
              Select any gemstone to discover its identity.
            </p>
          ) : (
            <p role="status">
              {loadState === "loading" ? (
                "Loading gemstone studies…"
              ) : loadState === "ready" ? (
                "No gemstone studies are currently on display."
              ) : (
                <>
                  Gemstone studies could not be loaded.{" "}
                  <button onClick={() => setRetry((n) => n + 1)}>Retry</button>
                </>
              )}
            </p>
          )}
        </div>
      </div>
      <noscript>
        <a className="story-link" href="/collection">
          Browse the gemstone catalogue
        </a>
      </noscript>
    </div>
  );
}
