"use client";

import { useSyncExternalStore } from "react";

export const SMALL_VIEWPORT_QUERY = "(max-width: 819px)";
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = () => () => {};

let webglCache: boolean | null = null;

function subscribeToSmallViewport(callback: () => void) {
  const mediaQuery = window.matchMedia(SMALL_VIEWPORT_QUERY);
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function isSmallViewport() {
  return window.matchMedia(SMALL_VIEWPORT_QUERY).matches;
}

function subscribeToReducedMotion(callback: () => void) {
  const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function prefersReducedMotion() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function detectWebGL() {
  return typeof WebGL2RenderingContext !== "undefined";
}

/** Returns null during server rendering, then a stable capability result. */
export function useSmallViewport() {
  return useSyncExternalStore(
    subscribeToSmallViewport,
    isSmallViewport,
    () => false,
  );
}

export function useWebGLSupport(enabled = true) {
  return useSyncExternalStore(
    subscribe,
    () => {
      if (!enabled || prefersReducedMotion()) return false;
      if (webglCache === null) webglCache = detectWebGL();
      return webglCache;
    },
    () => null,
  );
}

export function useReducedMotionPreference() {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    prefersReducedMotion,
    () => false,
  );
}
