"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Rotate3D, RotateCw } from "lucide-react";
import type { ViewMode } from "./GlassGem";
import { stillImage, type Gemstone } from "@/data/gemstones";
import {
  useReducedMotionPreference,
  useSmallViewport,
  useWebGLSupport,
} from "@/lib/useClientCapabilities";
import ViewerBoundary from "./ViewerBoundary";
const GemViewer = dynamic(() => import("./GemViewer"), { ssr: false });
export default function GemModelPreview({
  gem,
  mode = "card",
}: {
  gem: Gemstone;
  mode?: ViewMode;
}) {
  const small = useSmallViewport(),
    reduced = useReducedMotionPreference();
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const cursor = useRef({ x: 0, y: 0 });
  const [angles, setAngles] = useState({ x: 0, y: 0 });
  const [paused, setPaused] = useState(gem.viewer?.autoRotate === false);
  const [inView, setInView] = useState(false);
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mobile3D, setMobile3D] = useState(false);
  const hero = mode === "hero",
    interactive = mode === "detail" || hero;
  const explore3D = small && interactive && !reduced;
  const canAnimate = !reduced && (!small || (interactive && mobile3D));
  const supported = useWebGLSupport((canAnimate || explore3D) && started);
  const active = supported === true && canAnimate && started && !failed;
  const show = active && ready;
  const handleReady = useCallback(() => setReady(true), []);
  const handleUnmount = useCallback(() => setReady(false), []);
  const fail = useCallback(() => {
    setReady(false);
    setFailed(true);
  }, []);
  useEffect(() => {
    if (!box.current || (!canAnimate && !explore3D)) return;
    let here = false,
      timer: ReturnType<typeof setTimeout> | undefined;
    function change() {
      clearTimeout(timer);
      const visible = here && !document.hidden;
      setInView(visible);
      if (visible) setStarted(true);
      else if (mode === "card")
        timer = setTimeout(() => {
          setReady(false);
          setStarted(false);
        }, 1200);
    }
    const observer = new IntersectionObserver(([entry]) => {
      here = entry.isIntersecting;
      change();
    });
    observer.observe(box.current);
    document.addEventListener("visibilitychange", change);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", change);
    };
  }, [canAnimate, explore3D, mode]);
  useEffect(() => {
    const region = box.current?.closest<HTMLElement>(".hero-shell");
    if (!hero || small || !active || !inView || !region) return;
    const center = () => {
      cursor.current = { x: 0, y: 0 };
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerType === "touch" || drag.current) return;
      const rect = region.getBoundingClientRect();
      const unit = (value: number) => Math.max(-1, Math.min(1, value));
      cursor.current = {
        x: unit((2 * (event.clientX - rect.left)) / rect.width - 1),
        y: unit(1 - (2 * (event.clientY - rect.top)) / rect.height),
      };
    };
    region.addEventListener("pointermove", follow, { passive: true });
    region.addEventListener("pointerleave", center);
    return () => {
      region.removeEventListener("pointermove", follow);
      region.removeEventListener("pointerleave", center);
      center();
    };
  }, [hero, small, active, inView]);
  useEffect(() => {
    if (!active || ready || !inView) return;
    const id = setTimeout(fail, 20000);
    return () => clearTimeout(id);
  }, [active, ready, inView, attempt, fail]);
  const fallback = hero ? "/renders/hero.webp" : stillImage(gem);
  return (
    <div
      ref={box}
      className={"viewer " + mode + (show ? " ready" : "")}
      data-model={gem.model}
      data-ready={show ? "true" : "false"}
    >
      <div
        className="render-square"
        aria-label={
          show && interactive
            ? gem.name +
              " illustrative 3D model. Drag or use the arrow keys to rotate."
            : undefined
        }
        role={show && interactive ? "group" : undefined}
        tabIndex={show && interactive ? 0 : undefined}
        onPointerDown={(e) => {
          if (!show || !interactive) return;
          drag.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
          setPaused(true);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x,
            dy = e.clientY - drag.current.y;
          drag.current = { x: e.clientX, y: e.clientY };
          setAngles((a) => ({ x: a.x + dy * 0.01, y: a.y + dx * 0.01 }));
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          if (
            !interactive ||
            !show ||
            !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
          )
            return;
          e.preventDefault();
          setPaused(true);
          setAngles((a) => ({
            x:
              a.x +
              (e.key === "ArrowUp" ? -0.16 : e.key === "ArrowDown" ? 0.16 : 0),
            y:
              a.y +
              (e.key === "ArrowLeft"
                ? -0.16
                : e.key === "ArrowRight"
                  ? 0.16
                  : 0),
          }));
        }}
      >
        <picture className="gem-still">
          <source srcSet={fallback} />
          <img
            aria-hidden={show}
            loading={hero || mode === "detail" ? "eager" : "lazy"}
            fetchPriority={hero ? "high" : undefined}
            alt={"Illustrative render of " + gem.name}
            src={"/gem-vault-all/" + gem.model + ".png"}
            draggable={false}
            width="1024"
            height="1024"
          />
        </picture>
        {active && (
          <div className="live-model">
            <ViewerBoundary key={attempt} onError={fail}>
              <GemViewer
                gem={gem}
                mode={mode}
                attempt={attempt}
                visible={inView}
                onReady={handleReady}
                onUnmount={handleUnmount}
                onError={fail}
                angles={angles}
                cursor={cursor}
                compact={small}
                paused={paused}
              />
            </ViewerBoundary>
          </div>
        )}
      </div>
      {((show && interactive) || (explore3D && supported)) && (
        <div className="rotate-tools">
          {show && (
            <button
              type="button"
              aria-label={paused ? "Resume rotation" : "Pause rotation"}
              title={paused ? "Resume rotation" : "Pause rotation"}
              onClick={() => setPaused((v) => !v)}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          )}
          {explore3D ? (
            <button
              type="button"
              className="view-toggle"
              aria-pressed={mobile3D}
              onClick={() => {
                setMobile3D((v) => !v);
                setPaused(gem.viewer?.autoRotate === false);
                setReady(false);
                setFailed(false);
              }}
            >
              <Rotate3D size={17} />
              {mobile3D ? "Exit 3D" : "View in 3D"}
            </button>
          ) : (
            <span>
              <Rotate3D size={17} /> Drag to rotate
            </span>
          )}
        </div>
      )}
      {explore3D && mobile3D && !show && !failed && (
        <span className="viewer-feedback" role="status">
          Loading 3D…
        </span>
      )}
      {failed && canAnimate && (
        <button
          type="button"
          className="retry"
          onClick={() => {
            setFailed(false);
            setAttempt((v) => v + 1);
          }}
        >
          <RotateCw size={16} /> Retry 3D view
        </button>
      )}
    </div>
  );
}
