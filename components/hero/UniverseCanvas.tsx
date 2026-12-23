"use client";
import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  applyFacetTransmission,
  applyQuartzCrystalOptics,
} from "./facetTransmission";
import { calibrateGemAsset, getGemOptics } from "./gemOptics";
import { createUniverseParticles } from "./UniverseParticles";
import { smooth } from "./cinematic";
import {
  assetKey,
  type Gesture,
  type StudioState,
  type VisibleGem,
} from "./universe";

type Props = {
  settings: StudioState;
  stage: RefObject<HTMLDivElement | null>;
  targets: RefObject<Map<string, HTMLSpanElement>>;
  gesture: RefObject<Gesture>;
  onLive: (key: string, ready: boolean) => void;
  onFail: () => void;
};
type Source = { object: THREE.Group; center: THREE.Vector3; diameter: number };
type Instance = {
  group: THREE.Group;
  url: string;
  shown: boolean;
  yaw: number;
  speed: number;
  reset: number;
  alpha: Array<{ value: number }>;
};
type Asset = {
  source?: Source;
  controller: AbortController;
  failed?: boolean;
  used: number;
};
const zoom = 85;
function releaseObject(object: THREE.Object3D) {
  const resources = new Set<
    THREE.BufferGeometry | THREE.Material | THREE.Texture
  >();
  object.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      resources.add(node.geometry);
      const materials = Array.isArray(node.material)
        ? node.material
        : [node.material];
      for (const m of materials) {
        resources.add(m);
        for (const v of Object.values(m))
          if (v instanceof THREE.Texture) resources.add(v);
      }
    }
  });
  resources.forEach((r) => r.dispose());
}
function createStudioEnvironment(renderer: THREE.WebGLRenderer) {
  const studio = new THREE.Scene();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const disposables: Array<THREE.BufferGeometry | THREE.Material> = [
    boxGeo,
    planeGeo,
  ];

  // Deep charcoal-obsidian negative-fill dome preserves gem body saturation
  // while small crisp softbox cards create clean, jewel-like facet highlights.
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x0e131b,
    side: THREE.BackSide,
  });
  disposables.push(domeMat);
  const dome = new THREE.Mesh(boxGeo, domeMat);
  dome.scale.set(32, 28, 32);
  studio.add(dome);

  const addPanel = (
    color: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    size: [number, number],
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    disposables.push(mat);
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.position.set(...pos);
    mesh.scale.set(size[0], size[1], 1);
    mesh.lookAt(...lookAt);
    studio.add(mesh);
  };

  // Key softbox (upper-left front)
  addPanel(0xfff7ec, 3.2, [-8, 7, 7], [0, 0, 0], [4.2, 6.2]);
  // Narrow frontal card gives the table facets a clean studio reflection.
  addPanel(0xf4f8ff, 2.6, [0.8, 1.2, 9.5], [0, 0, 0], [2.2, 5.4]);
  // Crisp cool-pearl rim strip (upper-right rear)
  addPanel(0xe3edff, 3.8, [9, 4.5, -6], [0, 0, 0], [2.6, 7.5]);
  // Crown overhead soft strip
  addPanel(0xffffff, 3.0, [1.5, 11, 2.5], [0, 0, 0], [5.5, 2.8]);
  // Lateral accent strip for bevel/girdle facet separation
  addPanel(0xdce7ff, 2.5, [-9.5, -1.5, -5], [0, 0, 0], [2.2, 5.8]);
  // Subtle cool-pearl floor bounce so pavilion facets retain depth without blacking out
  addPanel(0xc8d2e0, 0.85, [0, -10, 2], [0, 0, 0], [10, 10]);

  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio, 0.02, 0.1, 100, {
    size: 128,
  });
  generator.dispose();
  disposables.forEach((d) => d.dispose());
  return environment;
}

function lighting(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const environment = createStudioEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.78;

  const fill = new THREE.HemisphereLight(0xf3f6fb, 0x2b3545, 0.36);
  const key = new THREE.DirectionalLight(0xfffaf0, 1.05);
  key.position.set(-3.8, 5.4, 4.2);
  const rim = new THREE.DirectionalLight(0xe4edff, 0.82);
  rim.position.set(4.6, 2.0, -3.4);
  scene.add(fill, key, rim);

  // High-contrast cool-slate studio card visible only to Three's transmission buffer
  // (used by non-raytraced transmissive minerals like the quartz cluster).
  const cards = new THREE.ShaderMaterial({
    uniforms: { capture: { value: false } },
    depthWrite: false,
    toneMapped: false,
    vertexShader:
      "varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.99999,1.0);}",
    fragmentShader:
      "varying vec2 p; uniform bool capture; void main(){if(!capture) discard; float x=p.x+0.26*p.y; float shade=mix(0.05,0.44,smoothstep(0.08,0.62,p.y)); shade+=0.22*(1.0-smoothstep(0.015,0.11,abs(x-0.36))); shade*=1.0-0.78*(1.0-smoothstep(0.03,0.12,abs(x-0.76))); shade*=0.65+0.35*smoothstep(-0.3,0.3,cos(p.x*14.0+p.y*9.0)); gl_FragColor=vec4(vec3(shade*0.88,shade*0.93,shade),1.0);}",
  });
  const cardGeometry = new THREE.PlaneGeometry(2, 2),
    back = new THREE.Mesh(cardGeometry, cards);
  back.frustumCulled = false;
  back.renderOrder = -10;
  back.onBeforeRender = (r) => {
    cards.uniforms.capture.value = r.getRenderTarget() !== null;
  };
  scene.add(back);
  return () => {
    scene.environment = null;
    environment.dispose();
    cards.dispose();
    cardGeometry.dispose();
  };
}
function createStudio(
  canvas: HTMLCanvasElement,
  stage: HTMLDivElement,
  targets: Props["targets"],
  gesture: Props["gesture"],
  onLive: Props["onLive"],
  onFail: Props["onFail"],
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    stencil: false,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.9;
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 120);
  camera.position.set(0, 0, 18);
  camera.zoom = zoom;
  const stopLighting = lighting(scene, renderer),
    loader = new GLTFLoader(),
    assets = new Map<string, Asset>(),
    instances = new Map<string, Instance>();
  const particles = createUniverseParticles(scene);
  const right = new THREE.Vector3(),
    up = new THREE.Vector3(),
    forward = new THREE.Vector3();
  let settings: StudioState | undefined,
    frame = 0,
    last = 0,
    start = 0,
    settleUntil = 0,
    tier = 0,
    slowTime = 0,
    previousWidth = 0,
    previousHeight = 0,
    previousDpr = 0,
    closed = false;
  const resize = new ResizeObserver(() => wake());
  resize.observe(stage);
  function wake() {
    if (closed || !settings?.active) return;
    settleUntil = performance.now() + 920;
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const lost = (e: Event) => {
    e.preventDefault();
    onFail();
  };
  canvas.addEventListener("webglcontextlost", lost);
  const parent = stage.parentElement;
  parent?.addEventListener("pointermove", wake, { passive: true });
  parent?.addEventListener("keydown", wake);
  parent?.addEventListener("input", wake);
  parent?.addEventListener("click", wake);
  function load(url: string) {
    const a: Asset = {
      controller: new AbortController(),
      used: performance.now(),
    };
    assets.set(url, a);
    void (async () => {
      try {
        const response = await fetch(url, {
          signal: a.controller.signal,
          credentials: "same-origin",
        });
        if (!response.ok) throw new Error("Model unavailable");
        const bytes = await response.arrayBuffer();
        if (a.controller.signal.aborted) return;
        const gltf = await loader.parseAsync(bytes, "");
        const object = gltf.scene;
        if (closed || a.controller.signal.aborted) {
          releaseObject(object);
          return;
        }
        const box = new THREE.Box3().setFromObject(object, true),
          span = box.getSize(new THREE.Vector3()),
          diameter = Math.max(span.x, span.y, span.z);
        if (!Number.isFinite(diameter) || diameter <= 0) {
          releaseObject(object);
          throw new Error("Model bounds unavailable");
        }
        calibrateGemAsset(object, url);
        if (url.startsWith("/gem-vault-all/") && url.endsWith("-glass.glb"))
          applyFacetTransmission(object, diameter, getGemOptics(url));
        else if (url.includes("Natural_Clear_Quartz_Cluster.glb"))
          applyQuartzCrystalOptics(object);
        // Screen-door dissolve preserves depth and avoids transparent-mesh sorting.
        const patched = new Set<THREE.Material>();
        object.traverse(node => {
          if (!(node instanceof THREE.Mesh)) return;
          for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
            if (patched.has(material)) continue;
            patched.add(material);
            const original = material.onBeforeCompile;
            const cacheKey = material.customProgramCacheKey();
            const alpha = { value: 1 };
            material.userData.cinematicAlpha = alpha;
            material.onBeforeCompile = (
              shader: THREE.WebGLProgramParametersWithUniforms,
              r: THREE.WebGLRenderer,
            ) => {
              original.call(material, shader, r);
              shader.uniforms.cinematicAlpha = alpha;
              shader.fragmentShader = "uniform float cinematicAlpha;\n" + shader.fragmentShader.replace("#include <opaque_fragment>", `
                float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453);
                if (grain > cinematicAlpha) discard;
                #include <opaque_fragment>`);
            };
            material.customProgramCacheKey = () => cacheKey + "-dissolve-v1";
          }
        });
        a.source = {
          object,
          center: box.getCenter(new THREE.Vector3()),
          diameter,
        };
        wake();
      } catch {
        if (!a.controller.signal.aborted) {
          a.failed = true;
          wake();
        }
      }
    })();
    return a;
  }
  function remove(key: string) {
    const inst = instances.get(key);
    if (!inst) return;
    scene.remove(inst.group);
    instances.delete(key);
    if (inst.shown) onLive(key, false);
  }
  function trim(wanted: Set<string>) {
    for (const [url, a] of [...assets].sort(
      ([, l], [, r]) => l.used - r.used,
    )) {
      if (wanted.has(url)) continue;
      if (!a.source || assets.size > 8) {
        a.controller.abort();
        if (a.source) releaseObject(a.source.object);
        assets.delete(url);
      }
    }
  }
  function reconcile(list: VisibleGem[]) {
    const keys = new Set(list.map(assetKey)),
      wanted = new Set(
        list.flatMap((e) => (e.media.model ? [e.media.model] : [])),
      );
    for (const key of instances.keys()) if (!keys.has(key)) remove(key);
    for (const e of list) {
      const url = e.media.model!;
      // The centre requests first. Bound concurrent decodes and progressively reveal previews.
      let a = assets.get(url);
      if (!a) {
        const pending = [...assets.values()].filter(v => !v.source && !v.failed).length;
        if (pending >= 3) continue;
        a = load(url);
      }
      a.used = performance.now();
      const key = assetKey(e);
      if (!instances.has(key) && a.source) {
        const source = a.source,
          group = new THREE.Group(),
          origin = new THREE.Group();
        origin.position
          .copy(source.center)
          .multiplyScalar(-1 / source.diameter);
        origin.scale.setScalar(1 / source.diameter);
        origin.add(source.object.clone(true));
        group.add(origin);
        scene.add(group);
        const alpha: Array<{ value: number }> = [];
        source.object.traverse(node => {
          if (node instanceof THREE.Mesh)
            for (const m of Array.isArray(node.material) ? node.material : [node.material])
              if (m.userData.cinematicAlpha) alpha.push(m.userData.cinematicAlpha);
        });
        instances.set(key, {
          group,
          url,
          yaw: 0.28 + e.motion.phase * 0.16,
          speed: 1,
          shown: false,
          reset: 0,
          alpha,
        });
      }
    }
    trim(wanted);
  }
  function size(w: number, h: number, dpr: number) {
    if (previousWidth === w && previousHeight === h && previousDpr === dpr)
      return;
    previousWidth = w;
    previousHeight = h;
    previousDpr = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    renderer.transmissionResolutionScale =
      settings?.compact || tier > 0 ? 0.65 : 0.85;
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.updateProjectionMatrix();
  }
  function draw(time: number) {
    frame = 0;
    if (closed || !settings?.active) return;
    const s = settings,
      stageRect = stage.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;
    const dt = last ? Math.min((time - last) / 1000, 0.08) : 0;
    last = time;
    const age = time - start,
      limit =
        s.timeline.current.intro && !s.compact && tier === 0 ? 25 : 5;
    const list = s.entries.filter((e) => e.media.model).slice(0, limit);
    reconcile(list);
    size(
      Math.round(stageRect.width),
      Math.round(stageRect.height),
      Math.min(
        tier >= 2 ? 0.85 : window.devicePixelRatio || 1,
        tier >= 2 ? 1 : s.compact || tier === 1 ? 1.35 : 2,
      ),
    );
    const input = gesture.current;
    const cinematicTime = s.timeline.current.time * 12 / s.config.duration;
    const cameraZoom = s.timeline.current.intro ? 1 + 0.16 * (1 - smooth(0, 3.5, cinematicTime)) : 1;
    camera.zoom = THREE.MathUtils.damp(camera.zoom, zoom * cameraZoom, 5, dt);
    camera.updateProjectionMatrix();
    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      (s.entries[0]?.gem.cameraX ?? 0) + input.pointerX * 0.31,
      5,
      dt,
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      (s.entries[0]?.gem.cameraY ?? 0) - input.pointerY * 0.21,
      5,
      dt,
    );
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.getWorldDirection(forward);
    const opening = !!stage.closest("[data-opening]");
    for (const e of list) {
      const instance = instances.get(assetKey(e)),
        element = targets.current.get(e.gem.slug);
      if (!instance) continue;
      const g = instance.group;
      const entrance = opening && element?.closest(".universe-arrival");
      const holder = element?.closest<HTMLElement>(".universe-position");
      const opacity = Number(holder?.dataset.opacity ?? 1);
      const revealing = s.timeline.current.intro && cinematicTime < 7.5;
      for (const alpha of instance.alpha) alpha.value = revealing ? 1 : opacity;
      if (e.gem.slug === s.selected && instance.reset !== (input.reset ?? 0)) {
        instance.yaw = 0;
        instance.reset = input.reset ?? 0;
      }
      g.visible =
        !!element &&
        opacity > 0.005 &&
        (!entrance || Number(getComputedStyle(entrance).opacity) > 0.82);
      if (!g.visible || !element) continue;
      const rect = element.getBoundingClientRect();
      const x =
        (rect.left - stageRect.left + (rect.width - stageRect.width) / 2) /
        camera.zoom;
      const y =
        (stageRect.top - rect.top + (stageRect.height - rect.height) / 2) /
        camera.zoom;
      const selected = e.gem.slug === s.selected,
        hover = e.gem.slug === s.hover;
      g.position
        .copy(camera.position)
        .addScaledVector(forward, 18 - Number(holder?.dataset.depth ?? e.slot.depth) * 0.6)
        .addScaledVector(right, x)
        .addScaledVector(up, y);
      const scale = (rect.width * 0.82 * e.gem.scale * (selected ? input.zoom ?? 1 : 1) * (revealing ? opacity : 1)) / zoom;
      if (!instance.shown) g.scale.setScalar(scale);
      g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, scale, 10, dt));
      instance.speed = THREE.MathUtils.damp(
        instance.speed,
        s.paused || !s.config.autoRotate || (selected && s.rotating)
          ? 0
          : selected
            ? 0.12
            : hover
              ? 0.16
                : 0.72,
        6,
        dt,
      );
      if (!s.paused && s.config.autoRotate && !(selected && s.rotating))
        instance.yaw +=
          dt * e.motion.speed * e.motion.direction * instance.speed * s.config.rotationSpeed;
      g.rotation.set(
        e.gem.tilt + (selected ? input.turnX : 0),
        e.gem.yaw + instance.yaw + (selected ? input.turnY : 0),
        0.09 + Math.sin(e.motion.phase) * 0.085,
        "ZXY",
      );
    }
    try {
      particles.update(s.timeline.current, s.config, stageRect.width, stageRect.height, s.compact || tier > 0, renderer.getPixelRatio());
      renderer.render(scene, camera);
    } catch {
      onFail();
      return;
    }
    for (const [key, instance] of instances)
      if (!instance.shown && instance.group.visible) {
        instance.shown = true;
        onLive(key, true);
      }
    if (age > 3000 && !s.paused && tier < 2) {
      slowTime = dt > 0.033 ? slowTime + dt : Math.max(0, slowTime - 0.025);
      if (slowTime > 2) {
        tier++;
        slowTime = 0;
      }
    }
    if (s.active && (!s.paused || time < settleUntil || age < 1600))
      frame = requestAnimationFrame(draw);
  }
  return {
    update(next: StudioState) {
      settings = next;
      if (!start) start = performance.now();
      if (!next.active) {
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
        return;
      }
      wake();
    },
    dispose() {
      closed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      parent?.removeEventListener("pointermove", wake);
      parent?.removeEventListener("keydown", wake);
      parent?.removeEventListener("input", wake);
      parent?.removeEventListener("click", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      for (const key of instances.keys()) remove(key);
      for (const a of assets.values()) {
        a.controller.abort();
        if (a.source) releaseObject(a.source.object);
      }
      assets.clear();
      stopLighting();
      particles.dispose();
      scene.clear();
      renderer.dispose();
    },
  };
}
export default function UniverseCanvas({
  stage,
  targets,
  gesture,
  onLive,
  onFail,
  settings,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof createStudio> | null>(null);
  useEffect(() => {
    if (!canvas.current || !stage.current) return;
    try {
      engine.current = createStudio(
        canvas.current,
        stage.current,
        targets,
        gesture,
        onLive,
        onFail,
      );
    } catch {
      onFail();
    }
    return () => {
      engine.current?.dispose();
      engine.current = null;
    };
  }, [stage, targets, gesture, onLive, onFail]);
  useEffect(() => {
    engine.current?.update(settings);
  }, [settings]);
  return <canvas className="universe-canvas" aria-hidden="true" ref={canvas} />;
}
