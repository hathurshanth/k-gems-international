"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { facetPlanes } from "./facets";
import { vertex, fragment } from "./optics";
import { exampleFor, modelPath, type Gemstone } from "@/data/gemstones";
export type ViewMode = "hero" | "detail" | "card" | "about";
const studios: Record<string, [number[], number]> = {
  "ceylon-blue-sapphire": [[0.005, 0.075, 0.98], 1.77],
  "yellow-sapphire": [[0.96, 0.48, 0.045], 1.77],
  "padparadscha-sapphire": [[0.93, 0.235, 0.155], 1.77],
  ruby: [[0.97, 0.008, 0.055], 1.76],
  emerald: [[0.008, 0.615, 0.21], 1.58],
  "rose-spinel": [[0.995, 0.107, 0.32], 1.72],
};
export type GlassProps = {
  gem: Gemstone;
  mode: ViewMode;
  attempt: number;
  angles: { x: number; y: number };
  cursor: React.RefObject<{ x: number; y: number }>;
  paused: boolean;
};
export default function GlassGem({
  gem,
  mode,
  attempt,
  angles,
  cursor,
  paused,
}: GlassProps) {
  const url = modelPath(gem);
  const path =
    url + (attempt && !url.startsWith("blob:") ? "?retry=" + attempt : "");
  const { scene } = useGLTF(path);
  const model = scene.children[0];
  const geometry: THREE.BufferGeometry = useMemo(() => {
    if (!(model instanceof THREE.Mesh))
      throw new Error("A gemstone mesh is required");
    const mesh: THREE.BufferGeometry = model.geometry;
    const copy = mesh.index ? mesh.toNonIndexed() : mesh.clone();
    if (gem.modelUpload) {
      model.updateWorldMatrix(true, false);
      copy.applyMatrix4(model.matrixWorld);
      copy.center();
      copy.computeBoundingSphere();
      const r = copy.boundingSphere?.radius;
      if (!r || !Number.isFinite(r)) {
        copy.dispose();
        throw new Error("Invalid model bounds");
      }
      copy.scale(1 / r, 1 / r, 1 / r);
    }
    copy.computeVertexNormals();
    return copy;
  }, [model, gem.modelUpload]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const uniforms = useMemo(() => {
    const example = exampleFor(gem.family, gem.colour);
    const studio = studios[example.slug];
    const facets = facetPlanes(geometry);
    if (!facets) return null;
    const pigment =
      studio && example.palette.base === gem.palette.base
        ? new THREE.Vector3().fromArray(studio[0])
        : new THREE.Color(gem.palette.base);
    return {
      ...facets,
      tint: { value: pigment },
      ior: { value: studio?.[1] ?? 1.65 },
    };
  }, [geometry, gem.family, gem.colour, gem.palette.base]);
  const product = useRef<THREE.Group>(null);
  const main = mode === "hero";
  const yaw = useRef(main ? 0.68 : 0.29);
  const elapsed = useRef(0);
  const tilt = useRef({ x: 0, y: 0 });
  useFrame(({ camera }, delta) => {
    const root = product.current;
    if (!root) return;
    const dt = Math.min(0.05, delta);
    if (!paused) {
      elapsed.current += dt;
      yaw.current += dt * (main ? 0.115 : 0.16) * (gem.viewer?.speed ?? 1);
    }
    const t = elapsed.current;
    root.position.y =
      (main ? 0.075 : 0.04) + Math.sin(t * 0.82) * (main ? 0.035 : 0.016);
    if (main) {
      tilt.current.x = THREE.MathUtils.damp(
        tilt.current.x,
        -cursor.current.y * 0.2,
        4.5,
        dt,
      );
      tilt.current.y = THREE.MathUtils.damp(
        tilt.current.y,
        cursor.current.x * 0.35,
        4.5,
        dt,
      );
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        cursor.current.x * 0.22,
        3,
        dt,
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        cursor.current.y * 0.16,
        3,
        dt,
      );
      camera.lookAt(0, 0, 0);
    }
    root.rotation.set(
      (main ? 0.77 : 0.96) +
        angles.x +
        tilt.current.x +
        (main ? 0.056 * Math.sin(0.36 * t) : 0),
      yaw.current + angles.y + tilt.current.y,
      (main ? 0.3 : 0.11) + (main ? 0.046 * Math.sin(t * 0.28) : 0),
      "ZXY",
    );
  });
  return (
    <group ref={product}>
      <mesh geometry={geometry}>
        {uniforms ? (
          <shaderMaterial
            vertexShader={vertex}
            fragmentShader={fragment}
            uniforms={uniforms}
            toneMapped={false}
          />
        ) : (
          <meshPhysicalMaterial
            color={gem.palette.base}
            roughness={0.12}
            metalness={0.28}
            clearcoat={1}
            flatShading
            side={THREE.DoubleSide}
          />
        )}
      </mesh>
    </group>
  );
}
