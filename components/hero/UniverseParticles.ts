import * as THREE from "three";
import type { HeroConfig } from "@/data/hero";
import type { Timeline } from "./cinematic";

export function createUniverseParticles(scene: THREE.Scene) {
  const count = 1500;
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = (i * 0.61803398875) % 1;
    seeds[i * 3 + 1] = (i * 0.41421356237) % 1;
    seeds[i * 3 + 2] = (i * 0.73205080757) % 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { time: { value: 0 }, extent: { value: new THREE.Vector2() }, intensity: { value: 0 }, pixelRatio: { value: 1 } },
    vertexShader: `
      uniform float time; uniform vec2 extent; uniform float pixelRatio;
      varying float life; varying vec3 particleColor;
      void main() {
        float phase = position.x * 6.2831853;
        float ring = floor(position.y * 3.0);
        float reveal = smoothstep(0.0, 1.5, time);
        float gather = smoothstep(7.5, 9.5, time);
        float radius = (0.22 + ring * 0.11) * reveal * (1.0 - gather * 0.88);
        float angle = phase + time * (0.24 - ring * 0.04) + gather * 2.0;
        vec2 p = vec2(cos(angle), sin(angle) * 0.78) * radius;
        p += vec2(sin(phase * 13.0), cos(phase * 17.0)) * (0.003 + position.z * 0.012);
        vec3 point = vec3(p * extent, sin(angle) * 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
        gl_PointSize = pixelRatio * (1.2 + position.z * 1.8);
        life = (0.25 + smoothstep(5.5, 8.0, time) * 0.75) * (1.0 - smoothstep(9.0, 11.5, time));
        particleColor = mix(vec3(0.08,0.19,0.55),vec3(0.63,0.48,0.22),step(0.65,position.z));
      }`,
    fragmentShader: `
      uniform float intensity; varying float life; varying vec3 particleColor;
      void main() {
        float radius = length(gl_PointCoord - 0.5);
        if(radius > 0.5) discard;
        gl_FragColor = vec4(particleColor, (1.0-smoothstep(0.1,0.5,radius))*life*intensity*0.65);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  scene.add(points);
  return {
    update(clock: Timeline, config: HeroConfig, width: number, height: number, compact: boolean, dpr: number) {
      points.visible = clock.intro && config.particleIntensity > 0;
      geometry.setDrawRange(0, compact ? 420 : count);
      material.uniforms.time.value = clock.time * 12 / config.duration;
      material.uniforms.extent.value.set(width / 85, height / 85);
      material.uniforms.intensity.value = config.particleIntensity;
      material.uniforms.pixelRatio.value = dpr;
    },
    dispose() { scene.remove(points); geometry.dispose(); material.dispose(); },
  };
}
