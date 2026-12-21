"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useSmallViewport,
  useReducedMotionPreference,
} from "@/lib/useClientCapabilities";
import { chapters, chapterFor, framePath } from "@/lib/journey";
function EndLinks() {
  return (
    <div className="actions">
      <a href="/collection" className="btn primary">
        Explore Collection
      </a>
      <a href="/enquiry" className="text-link">
        Request a Gemstone
      </a>
    </div>
  );
}
function StaticStory() {
  return (
    <div className="wrap static-chapters">
      {chapters.map((c) => (
        <article key={c.title}>
          <Image
            width={1248}
            height={704}
            src={framePath(c.peak)}
            alt={c.alt}
            loading="lazy"
          />
          <h3>{c.title}</h3>
          <p>{c.text}</p>
        </article>
      ))}
      <EndLinks />
    </div>
  );
}
function ScrollStory() {
  const track = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [chapter, setChapter] = useState(0),
    [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const outer = track.current,
      screen = canvas.current;
    if (!outer || !screen) return;
    const ctx = screen.getContext("2d");
    if (!ctx) return;
    let current = 1,
      active = false,
      disposed = false,
      trigger: { kill: () => void } | undefined;
    const frames = new Map<number, HTMLImageElement>();
    const release = (i: number, img: HTMLImageElement) => {
      img.onload = img.onerror = null;
      if (!img.complete) img.removeAttribute("src");
      frames.delete(i);
    };
    function draw(i: number, image: HTMLImageElement) {
      if (disposed || !ctx || !screen || i !== current || !image.naturalWidth)
        return;
      ctx.drawImage(image, 0, 0, screen.width, screen.height);
      screen.dataset.frame = String(i);
      setFailed(false);
    }
    function render() {
      if (!active || disposed) return;
      for (const [key, img] of frames)
        if (Math.abs(current - key) > 4) release(key, img);
      for (const n of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
        const i = current + n;
        if (i < 1 || i > 200) continue;
        const found = frames.get(i);
        if (found) {
          if (found.complete && i === current) draw(i, found);
          continue;
        }
        const img = new window.Image();
        frames.set(i, img);
        img.fetchPriority = n === 0 ? "high" : "low";
        img.decoding = "async";
        img.onload = () => draw(i, img);
        img.onerror = () => {
          frames.delete(i);
          if (i === current && !disposed) setFailed(true);
        };
        img.src = framePath(i);
      }
    }
    const near = new IntersectionObserver(
      ([e]) => {
        active = e.isIntersecting;
        if (active) render();
        else for (const [k, img] of frames) release(k, img);
      },
      { rootMargin: "300px 0px" },
    );
    near.observe(outer);
    async function start() {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (disposed || !outer) return;
      gsap.registerPlugin(ScrollTrigger);
      const update = (t: { progress: number }) => {
        const i = 1 + Math.round(199 * t.progress);
        outer.style.setProperty("--progress", String(t.progress));
        if (i === current) return;
        current = i;
        setChapter(chapterFor(i));
        render();
      };
      const instance = ScrollTrigger.create({
        trigger: outer,
        start: () =>
          "top top+=" + (document.querySelector("header")?.offsetHeight || 0),
        end: "bottom bottom",
        invalidateOnRefresh: true,
        onUpdate: update,
        onRefresh: update,
      });
      trigger = instance;
      update(instance);
    }
    void start().catch(() => {
      if (!disposed) setFailed(true);
    });
    return () => {
      disposed = true;
      trigger?.kill();
      near.disconnect();
      for (const [k, img] of frames) release(k, img);
    };
  }, [attempt]);
  function go(n: number) {
    const outer = track.current;
    if (!outer) return;
    const head = document.querySelector("header")?.offsetHeight || 0;
    const offset = scrollY + outer.getBoundingClientRect().top - head;
    window.scrollTo({
      top:
        offset +
        ((chapters[n].peak - 1) / 199) *
          (outer.offsetHeight - innerHeight + head),
      behavior: "instant",
    });
  }
  const c = chapters[chapter];
  return (
    <div ref={track} className="journey-track">
      <div className="pinned">
        <div className="journey-grid wrap">
          <div className="frame">
            <Image fill alt="" src={framePath(1)} loading="lazy" />
            <canvas
              width="1248"
              height="704"
              ref={canvas}
              role="img"
              aria-label={c.alt}
            />
            {failed && (
              <button
                className="retry"
                type="button"
                onClick={() => {
                  setFailed(false);
                  setAttempt((v) => v + 1);
                }}
              >
                Retry sequence
              </button>
            )}
          </div>
          <div className="story-copy">
            <p className="mono">Chapter 0{chapter + 1} / 06</p>
            <div className="chapter-text" key={c.title}>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
              {chapter === 5 && <EndLinks />}
            </div>
            <div className="story-controls">
              <button
                type="button"
                aria-label="Previous chapter"
                disabled={chapter === 0}
                onClick={() => go(chapter - 1)}
              >
                <ChevronLeft />
              </button>
              <div className="meter">
                {chapters.map((stage, i) => (
                  <button
                    type="button"
                    key={stage.title}
                    aria-label={"Go to " + stage.title}
                    aria-current={i === chapter ? "step" : undefined}
                    onClick={() => go(i)}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="Next chapter"
                disabled={chapter === 5}
                onClick={() => go(chapter + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export default function Journey() {
  const small = useSmallViewport(),
    reduce = useReducedMotionPreference();
  return (
    <section className="journey" id="journey" aria-labelledby="journey-title">
      <div className="wrap journey-intro">
        <p className="eyebrow">Our Journey</p>
        <h2 id="journey-title">
          From Earth to <em>Elegance</em>
        </h2>
      </div>
      <a className="skip-link story-skip" href="#about">
        Skip to our standard
      </a>
      {small || reduce ? <StaticStory /> : <ScrollStory />}
    </section>
  );
}
