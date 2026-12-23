import * as THREE from "three";
import { facetPlanes } from "@/components/three/facets";
import type { GemOpticsProfile } from "./gemOptics";

// Trace internal reflections and Beer-Lambert volume absorption against the
// convex facet planes of a cut gemstone while preserving Three.js's physical
// Fresnel surface specular, IOR, and output color management.
const vertexInputs = `
  varying vec3 cutPosition;
  varying vec3 cutNormal;
  varying vec3 cutEye;
  varying vec3 cutViewRay;
`;

const quartzTrace = `
  // Balanced dark-flag studio lighting for crystal facets.
  float gemStudioLight(vec3 direction) {
    vec3 v = normalize(direction);
    vec2 uv = vec2(atan(v.z, v.x), asin(clamp(v.y, -1.0, 1.0)));
    float a = uv.x + 0.24 * uv.y;
    float b = uv.y + 0.16 * sin(3.0 * a);

    float flags = smoothstep(-0.12, 0.34, cos(a * 7.0 + b * 2.5));
    float strip = pow(max(0.0, cos(a * 9.0 + 0.4)), 10.0) * smoothstep(-0.45, 0.35, b);
    float keyBox = smoothstep(0.68, 0.82, cos(a * 4.2 + 0.85)) * (1.0 - smoothstep(0.16, 0.28, abs(b - 0.42)));
    float rimBox = smoothstep(0.72, 0.86, cos(a * 5.0 - 2.1)) * (1.0 - smoothstep(0.14, 0.26, abs(b - 0.18)));

    float zenithBar1 = smoothstep(0.32, 0.82, cos(v.x * 8.5 + v.z * 4.2));
    float zenithBar2 = smoothstep(0.38, 0.86, cos(v.z * 9.0 - v.x * 4.8));
    float zenithCell = smoothstep(0.42, 0.88, cos((v.x - v.z) * 11.0));
    float crownSpark = pow(max(v.y, 0.0), 3.6) * (
      0.16 +
      0.92 * zenithBar1 * (1.0 - 0.45 * zenithBar2) +
      0.68 * zenithBar2 +
      0.55 * zenithCell
    );

    float tableBounce = exp(-120.0 * (b + 0.34) * (b + 0.34)) * (0.45 + 0.55 * cos(11.0 * a));
    float baseAmbient = 0.036 + 0.045 * (0.5 + 0.5 * v.y);

    float studioTerm =
      baseAmbient +
      mix(0.08, 1.0, flags) * (
        2.8 * strip +
        5.2 * keyBox +
        3.6 * rimBox +
        1.4 * max(tableBounce, 0.0)
      ) +
      1.8 * crownSpark;

    float keyDot = pow(max(dot(v, normalize(vec3(-0.56, 0.68, 0.47))), 0.0), 48.0);
    float rimDot = pow(max(dot(v, normalize(vec3(0.74, 0.30, -0.58))), 0.0), 56.0);
    float topDot = pow(max(dot(v, normalize(vec3(0.28, 0.89, 0.36))), 0.0), 64.0);
    float frontalSoftbox = exp(-7.0 * (
      (v.x + 0.24) * (v.x + 0.24) +
      (v.y - 0.18) * (v.y - 0.18)
    ));

    return studioTerm + 3.0 * keyDot + 2.6 * rimDot + 2.0 * topDot + 0.18 * frontalSoftbox;
  }

  vec3 quartzCrystalTransmission(vec3 worldNormal, vec3 viewDir, vec3 base, vec3 deepTint, float eta) {
    vec3 n = normalize(worldNormal);
    vec3 v = normalize(viewDir);
    float cosTheta = clamp(dot(n, v), 0.0, 1.0);
    float f0 = pow((eta - 1.0) / (eta + 1.0), 2.0);
    float fresnel = f0 + (1.0 - f0) * pow(1.0 - cosTheta, 5.0);

    vec3 refractDir = refract(-v, n, 1.0 / eta);
    vec3 backDir = reflect(refractDir, -n);
    float lum = gemStudioLight(refractDir) * 0.64 + gemStudioLight(backDir) * 0.54;

    // Subtle edge depth tint gives clear hexagonal crystal facets crisp definition.
    vec3 tint = mix(deepTint, base, 0.25 + 0.75 * cosTheta);
    return (1.0 - fresnel) * tint * (0.72 + 0.12 * lum);
  }
`;

const trace = `
  uniform vec4 facets[96];
  uniform int total;
  uniform float cutDiameter;
  uniform float gemDepthBias;
  uniform float gemDispersion;
  uniform float gemRadianceGain;
  ${vertexInputs}
  ${quartzTrace}

  vec3 incidentGemStudio(vec3 direction, float fresnelGrazing) {
    vec3 worldDir = normalize(mat3(modelMatrix) * direction);
    // Subtle spectral separation along grazing internal exit angles
    float spread = max(gemDispersion, 0.0) * (0.35 + 0.65 * fresnelGrazing);
    vec3 tangent = normalize(cross(worldDir, abs(worldDir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    float r = gemStudioLight(worldDir + tangent * spread);
    float g = gemStudioLight(worldDir);
    float b = gemStudioLight(worldDir - tangent * spread);
    return vec3(r, g, b);
  }

  vec3 gemVolumeTint(vec3 bodyColor, vec3 deepColor, float distanceScale, float pathLength) {
    float normScale = max(distanceScale, 0.15);
    float effectivePath = gemDepthBias + pathLength;
    // Beer-Lambert attenuation keeps short paths bright and long paths saturated.
    vec3 absorptionCoefficient = -log(clamp(deepColor, vec3(0.003), vec3(1.0)));
    return pow(max(bodyColor, vec3(0.003)), vec3(0.32)) *
      exp(-absorptionCoefficient * effectivePath * 0.42 / normScale);
  }

  vec3 cutTransmission(vec3 base, vec3 absorption, float distanceScale, float depth, float eta) {
    vec3 face = normalize(cutNormal);
    vec3 incident = isOrthographic ? normalize(cutViewRay) : normalize(cutPosition - cutEye);
    float cosEnter = clamp(dot(-incident, face), 0.0, 1.0);
    float f0 = pow((eta - 1.0) / (eta + 1.0), 2.0);
    float enterReflectance = f0 + (1.0 - f0) * pow(1.0 - cosEnter, 5.0);

    vec3 ray = refract(incident, face, 1.0 / eta);
    if (dot(ray, ray) < 0.0001) {
      return vec3(0.0);
    }

    vec3 point = cutPosition;
    vec3 radiance = vec3(0.0);
    // Preserve energy conservation with surface Fresnel reflection.
    float power = 1.0 - enterReflectance;
    float travel = 0.0;
    float diameter = max(cutDiameter, 0.001);
    float depthScale = max(depth, 0.5);

    for (int bounce = 0; bounce < 8; bounce++) {
      point += ray * diameter * 0.0001;
      float nearest = 1e4;
      vec3 plane = face;
      for (int i = 0; i < 96; i++) {
        if (i >= total) break;
        vec4 f = facets[i];
        float a = dot(ray, f.xyz);
        if (a <= 0.0001) continue;
        float t = (f.w - dot(point, f.xyz)) / a;
        if (t > 0.0001 && t < nearest) {
          nearest = t;
          plane = f.xyz;
        }
      }
      if (nearest > 1e3) break;

      point += nearest * ray;
      travel += (nearest * depthScale) / diameter;

      vec3 exitRay = refract(ray, -plane, eta);
      if (dot(exitRay, exitRay) > 0.001) {
        float cosExit = clamp(dot(normalize(exitRay), plane), 0.0, 1.0);
        float exitReflectance = f0 + (1.0 - f0) * pow(1.0 - cosExit, 5.0);
        vec3 volumeColor = gemVolumeTint(base, absorption, distanceScale, travel);
        vec3 studioLight = incidentGemStudio(exitRay, 1.0 - cosExit);
        radiance += power * (1.0 - exitReflectance) * volumeColor * studioLight;
        power *= exitReflectance;
      }

      ray = reflect(ray, plane);
      if (power < 0.02) break;
    }

    vec3 tailColor = gemVolumeTint(base, absorption, distanceScale, travel + 0.25);
    radiance += power * tailColor * (0.12 + 0.17 * incidentGemStudio(ray, 0.35));
    return radiance * gemRadianceGain;
  }
`;

export function applyFacetTransmission(
  object: THREE.Group,
  diameter: number,
  profile?: GemOpticsProfile | null,
) {
  const depthBias = profile?.depthBias ?? 0.26;
  const dispersion = profile?.dispersion ?? 0.022;
  const radianceGain = profile?.radianceGain ?? 1.1;

  object.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const mat = mesh.material;
    if (
      !(mat instanceof THREE.MeshPhysicalMaterial) ||
      !mat.transmission ||
      mat.map ||
      mat.normalMap ||
      mat.transmissionMap ||
      mat.thicknessMap
    )
      return;
    const planes = facetPlanes(mesh.geometry, 96);
    if (!planes) return;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, planes, {
        cutDiameter: { value: diameter },
        gemDepthBias: { value: depthBias },
        gemDispersion: { value: dispersion },
        gemRadianceGain: { value: radianceGain },
      });
      shader.vertexShader =
        vertexInputs +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
         cutPosition = position;
         cutNormal = normal;
         cutEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
         cutViewRay = (inverse(modelViewMatrix) * vec4(0.0, 0.0, -1.0, 0.0)).xyz;`,
        );
      const transmission = THREE.ShaderChunk.transmission_fragment.replace(
        "material.transmissionAlpha = mix(",
        `vec3 internalLight = cutTransmission(diffuseColor.rgb, material.attenuationColor,
          material.attenuationDistance, material.thickness, material.ior);
         transmitted.rgb = internalLight;
         material.transmissionAlpha = mix(`,
      );
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", trace + "\nvoid main() {")
        .replace("#include <transmission_fragment>", transmission)
        .replace(
          "#include <opaque_fragment>",
          `vec3 viewNormal = normalize(geometryNormal);
         vec3 viewDirection = normalize(geometryViewDir);
         vec3 studioReflectionDirection = inverseTransformDirection(reflect(-viewDirection, viewNormal), viewMatrix);
         float studioReflection = gemStudioLight(studioReflectionDirection);
         float viewFacing = clamp(dot(viewNormal, viewDirection), 0.0, 1.0);
         float surfaceF0 = pow((material.ior - 1.0) / (material.ior + 1.0), 2.0);
         float surfaceReflection = mix(surfaceF0, 1.0, pow(1.0 - viewFacing, 5.0));
         // Use the same studio for internal and surface rays, avoiding a second
         // environment reflection that veils the table with an opaque grey patch.
         outgoingLight = totalDiffuse + vec3(1.0, 0.99, 0.97) * surfaceReflection * (studioReflection / (1.0 + 0.24 * studioReflection)) * 0.46;
         #include <opaque_fragment>`,
        );
    };
    mat.customProgramCacheKey = () => "kg-vault-facet-transmission-v6";
  });
}

export function applyQuartzCrystalOptics(object: THREE.Group) {
  object.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    for (const mat of materials) {
      if (!(mat instanceof THREE.MeshPhysicalMaterial) || mat.transmission <= 0.5)
        continue;
      mat.onBeforeCompile = (shader) => {
        const transmission = THREE.ShaderChunk.transmission_fragment.replace(
          "material.transmissionAlpha = mix(",
          `transmitted.rgb = quartzCrystalTransmission(n, v, material.diffuseContribution, material.attenuationColor, material.ior);
           material.transmissionAlpha = mix(`,
        );
        shader.fragmentShader = shader.fragmentShader
          .replace("void main() {", quartzTrace + "\nvoid main() {")
          .replace("#include <transmission_fragment>", transmission);
      };
      mat.customProgramCacheKey = () => "kg-quartz-crystal-optics-v1";
    }
  });
}
