"use client";
import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import GlassGem, { type GlassProps } from "./GlassGem";
import ReadySignal from "./ReadySignal";
export default function GemViewer({
  visible,
  onReady,
  onError,
  onUnmount,
  compact,
  ...props
}: GlassProps & {
  visible: boolean;
  compact: boolean;
  onReady: () => void;
  onUnmount: () => void;
  onError: () => void;
}) {
  const { mode, gem } = props;
  useEffect(() => onUnmount, [onUnmount]);
  const radius =
    mode === "hero"
      ? 1.265
      : gem.model === "ruby" || gem.model === "emerald"
        ? 1.5
        : 1.27;
  return (
    <Canvas
      aria-hidden="true"
      dpr={mode === "card" || compact ? 1 : [1, 1.3]}
      camera={{
        position: [0, 0, 5.25],
        fov:
          (2 * Math.atan(radius / (5.25 * (gem.viewer?.zoom ?? 1))) * 180) /
          Math.PI,
      }}
      gl={{
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
        stencil: false,
      }}
      frameloop={visible ? "always" : "never"}
      onCreated={({ gl }) => {
        gl.debug.onShaderError = () => onError();
      }}
    >
      <Suspense fallback={null}>
        <hemisphereLight args={["#ffffff", "#74869c", 1.4]} />
        <directionalLight position={[3, 4, 4]} intensity={3} />
        <directionalLight position={[-2, 1, -2]} intensity={2} />
        <GlassGem {...props} />
        <ReadySignal onReady={onReady} onError={onError} />
      </Suspense>
    </Canvas>
  );
}
