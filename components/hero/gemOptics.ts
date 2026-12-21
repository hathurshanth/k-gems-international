import * as THREE from "three";

export type GemOpticsProfile = {
  bodyHex: string;
  attenuationHex: string;
  attenuationDistance: number;
  depthBias: number;
  ior: number;
  dispersion: number;
  roughness: number;
  envIntensity: number;
  specularIntensity: number;
  radianceGain: number;
  transmission?: number;
};

const defaultProfile: GemOpticsProfile = {
  bodyHex: "#1847cf",
  attenuationHex: "#0a2585",
  attenuationDistance: 0.92,
  depthBias: 0.26,
  ior: 1.68,
  dispersion: 0.024,
  roughness: 0.038,
  envIntensity: 0.42,
  specularIntensity: 0.64,
  radianceGain: 1.1,
  transmission: 0.82,
};

export const gemOpticsBySlug: Record<string, GemOpticsProfile> = {
  sapphire: {
    bodyHex: "#1847cf",
    attenuationHex: "#0a2585",
    attenuationDistance: 0.85,
    depthBias: 0.28,
    ior: 1.77,
    dispersion: 0.024,
    roughness: 0.036,
    envIntensity: 0.44,
    specularIntensity: 0.68,
    radianceGain: 1.15,
    transmission: 0.88,
  },
  ruby: {
    bodyHex: "#b50c27",
    attenuationHex: "#5c0314",
    attenuationDistance: 0.82,
    depthBias: 0.28,
    ior: 1.77,
    dispersion: 0.024,
    roughness: 0.036,
    envIntensity: 0.42,
    specularIntensity: 0.66,
    radianceGain: 1.18,
    transmission: 0.82,
  },
  emerald: {
    bodyHex: "#067d40",
    attenuationHex: "#023d1d",
    attenuationDistance: 0.85,
    depthBias: 0.28,
    ior: 1.58,
    dispersion: 0.014,
    roughness: 0.042,
    envIntensity: 0.38,
    specularIntensity: 0.58,
    radianceGain: 1.12,
    transmission: 0.82,
  },
  spinel: {
    bodyHex: "#d61548",
    attenuationHex: "#6b0622",
    attenuationDistance: 0.88,
    depthBias: 0.26,
    ior: 1.72,
    dispersion: 0.028,
    roughness: 0.035,
    envIntensity: 0.44,
    specularIntensity: 0.68,
    radianceGain: 1.15,
  },
  alexandrite: {
    bodyHex: "#0e8f79",
    attenuationHex: "#1b3e5e",
    attenuationDistance: 0.9,
    depthBias: 0.27,
    ior: 1.75,
    dispersion: 0.022,
    roughness: 0.038,
    envIntensity: 0.42,
    specularIntensity: 0.64,
    radianceGain: 1.22,
  },
  amethyst: {
    bodyHex: "#6f1ec4",
    attenuationHex: "#310766",
    attenuationDistance: 0.88,
    depthBias: 0.27,
    ior: 1.54,
    dispersion: 0.016,
    roughness: 0.04,
    envIntensity: 0.38,
    specularIntensity: 0.58,
    radianceGain: 1.14,
  },
  aquamarine: {
    bodyHex: "#2ab5d6",
    attenuationHex: "#0d6988",
    attenuationDistance: 1.32,
    depthBias: 0.22,
    ior: 1.58,
    dispersion: 0.016,
    roughness: 0.036,
    envIntensity: 0.4,
    specularIntensity: 0.6,
    radianceGain: 1.05,
    transmission: 0.84,
  },
  citrine: {
    bodyHex: "#d97a04",
    attenuationHex: "#823400",
    attenuationDistance: 0.92,
    depthBias: 0.26,
    ior: 1.54,
    dispersion: 0.016,
    roughness: 0.038,
    envIntensity: 0.4,
    specularIntensity: 0.6,
    radianceGain: 1.1,
  },
  "demantoid-garnet": {
    bodyHex: "#3aa612",
    attenuationHex: "#144d03",
    attenuationDistance: 0.88,
    depthBias: 0.26,
    ior: 1.89,
    dispersion: 0.075,
    roughness: 0.032,
    envIntensity: 0.48,
    specularIntensity: 0.72,
    radianceGain: 1.12,
  },
  diamond: {
    bodyHex: "#edf2fc",
    attenuationHex: "#cfdcf2",
    attenuationDistance: 3.2,
    depthBias: 0.14,
    ior: 2.42,
    dispersion: 0.085,
    roughness: 0.028,
    envIntensity: 0.58,
    specularIntensity: 0.82,
    radianceGain: 0.96,
    transmission: 0.92,
  },
  garnet: {
    bodyHex: "#9e0e26",
    attenuationHex: "#4a0411",
    attenuationDistance: 0.82,
    depthBias: 0.28,
    ior: 1.79,
    dispersion: 0.032,
    roughness: 0.036,
    envIntensity: 0.44,
    specularIntensity: 0.68,
    radianceGain: 1.32,
  },
  heliodor: {
    bodyHex: "#cfa60a",
    attenuationHex: "#755300",
    attenuationDistance: 1.0,
    depthBias: 0.25,
    ior: 1.58,
    dispersion: 0.016,
    roughness: 0.038,
    envIntensity: 0.4,
    specularIntensity: 0.6,
    radianceGain: 1.06,
  },
  "imperial-topaz": {
    bodyHex: "#d4530b",
    attenuationHex: "#701d02",
    attenuationDistance: 0.92,
    depthBias: 0.27,
    ior: 1.62,
    dispersion: 0.018,
    roughness: 0.036,
    envIntensity: 0.42,
    specularIntensity: 0.62,
    radianceGain: 1.12,
  },
  iolite: {
    bodyHex: "#3b4ad6",
    attenuationHex: "#182078",
    attenuationDistance: 0.92,
    depthBias: 0.26,
    ior: 1.54,
    dispersion: 0.018,
    roughness: 0.04,
    envIntensity: 0.38,
    specularIntensity: 0.58,
    radianceGain: 1.22,
  },
  kunzite: {
    bodyHex: "#cc4ac0",
    attenuationHex: "#691463",
    attenuationDistance: 1.08,
    depthBias: 0.24,
    ior: 1.66,
    dispersion: 0.02,
    roughness: 0.038,
    envIntensity: 0.4,
    specularIntensity: 0.62,
    radianceGain: 1.06,
    transmission: 0.84,
  },
  kyanite: {
    bodyHex: "#1557c4",
    attenuationHex: "#07256b",
    attenuationDistance: 0.88,
    depthBias: 0.28,
    ior: 1.72,
    dispersion: 0.022,
    roughness: 0.038,
    envIntensity: 0.42,
    specularIntensity: 0.65,
    radianceGain: 1.15,
  },
  morganite: {
    bodyHex: "#de7680",
    attenuationHex: "#872934",
    attenuationDistance: 1.18,
    depthBias: 0.24,
    ior: 1.58,
    dispersion: 0.016,
    roughness: 0.038,
    envIntensity: 0.38,
    specularIntensity: 0.58,
    radianceGain: 1.02,
  },
  peridot: {
    bodyHex: "#68ab0e",
    attenuationHex: "#2a5202",
    attenuationDistance: 0.96,
    depthBias: 0.26,
    ior: 1.67,
    dispersion: 0.024,
    roughness: 0.038,
    envIntensity: 0.42,
    specularIntensity: 0.62,
    radianceGain: 1.08,
  },
  rhodolite: {
    bodyHex: "#b81252",
    attenuationHex: "#540524",
    attenuationDistance: 0.86,
    depthBias: 0.27,
    ior: 1.76,
    dispersion: 0.028,
    roughness: 0.036,
    envIntensity: 0.44,
    specularIntensity: 0.66,
    radianceGain: 1.24,
  },
  tanzanite: {
    bodyHex: "#362bc7",
    attenuationHex: "#190f6e",
    attenuationDistance: 0.88,
    depthBias: 0.28,
    ior: 1.69,
    dispersion: 0.034,
    roughness: 0.036,
    envIntensity: 0.42,
    specularIntensity: 0.64,
    radianceGain: 1.16,
  },
  topaz: {
    bodyHex: "#1882e3",
    attenuationHex: "#083e85",
    attenuationDistance: 1.12,
    depthBias: 0.24,
    ior: 1.62,
    dispersion: 0.018,
    roughness: 0.036,
    envIntensity: 0.4,
    specularIntensity: 0.62,
    radianceGain: 1.06,
  },
  tourmaline: {
    bodyHex: "#0b8c6b",
    attenuationHex: "#034031",
    attenuationDistance: 0.9,
    depthBias: 0.27,
    ior: 1.63,
    dispersion: 0.02,
    roughness: 0.038,
    envIntensity: 0.4,
    specularIntensity: 0.62,
    radianceGain: 1.12,
  },
  tsavorite: {
    bodyHex: "#099931",
    attenuationHex: "#024514",
    attenuationDistance: 0.86,
    depthBias: 0.27,
    ior: 1.74,
    dispersion: 0.032,
    roughness: 0.036,
    envIntensity: 0.44,
    specularIntensity: 0.66,
    radianceGain: 1.14,
  },
  zircon: {
    bodyHex: "#14ade8",
    attenuationHex: "#055b8a",
    attenuationDistance: 1.08,
    depthBias: 0.24,
    ior: 1.93,
    dispersion: 0.068,
    roughness: 0.032,
    envIntensity: 0.48,
    specularIntensity: 0.74,
    radianceGain: 1.24,
    transmission: 0.86,
  },
};

export function resolveVaultSlug(url: string): string | null {
  const match = url.match(/\/gem-vault-all\/([a-z0-9-]+)-(?:glass|jewel)\.glb$/i);
  return match ? match[1].toLowerCase() : null;
}

export function getGemOptics(url: string): GemOpticsProfile | null {
  const slug = resolveVaultSlug(url);
  if (!slug) return null;
  return gemOpticsBySlug[slug] ?? defaultProfile;
}

function calibrateCutGlassMaterial(
  mat: THREE.MeshPhysicalMaterial,
  profile: GemOpticsProfile,
) {
  // Replace washed-out sRGB-as-linear GLB colors with true linear gem colors.
  mat.color.set(profile.bodyHex);
  mat.attenuationColor.set(profile.attenuationHex);
  mat.attenuationDistance = profile.attenuationDistance;
  mat.thickness = 0.82;
  mat.ior = profile.ior;
  mat.transmission = profile.transmission ?? defaultProfile.transmission ?? 0.52;
  mat.roughness = profile.roughness;
  mat.flatShading = true;
  mat.metalness = 0;
  mat.clearcoat = 0.46;
  mat.clearcoatRoughness = 0.035;
  mat.specularIntensity = Math.min(0.9, profile.specularIntensity * 1.12);
  mat.specularColor.set("#ffffff");
  mat.envMapIntensity = Math.min(1.8, Math.max(1.2, profile.envIntensity * 2.2));
  mat.side = THREE.FrontSide;
  mat.needsUpdate = true;
}

function calibrateJewelMaterial(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  profile: GemOpticsProfile,
) {
  mat.color.set(profile.bodyHex).lerp(new THREE.Color(profile.attenuationHex), 0.22);
  mat.emissive.set("#000000");
  mat.emissiveIntensity = 0;
  mat.metalness = 0;
  mat.roughness = Math.max(0.045, profile.roughness * 1.35);
  mat.flatShading = true;
  mat.envMapIntensity = Math.min(1.1, profile.envIntensity * 1.7);
  mat.side = THREE.FrontSide;
  if (mat instanceof THREE.MeshPhysicalMaterial) {
    mat.ior = profile.ior;
    mat.clearcoat = 0.46;
    mat.clearcoatRoughness = 0.035;
    mat.specularIntensity = Math.min(0.9, profile.specularIntensity * 1.12);
    mat.specularColor.set("#ffffff");
  }
  mat.needsUpdate = true;
}

function calibrateQuartzClusterMaterial(mat: THREE.MeshStandardMaterial) {
  if (mat instanceof THREE.MeshPhysicalMaterial && mat.transmission > 0.2) {
    // Strip the matte roughness map so hexagonal quartz prisms refract sharp
    // internal contrast instead of blurring into flat opaque white.
    mat.color.set("#d4dfed");
    mat.attenuationColor.set("#6e88a6");
    mat.attenuationDistance = 0.9;
    mat.thickness = 0.75;
    mat.ior = 1.546;
    mat.roughnessMap = null;
    mat.roughness = 0.065;
    mat.normalScale.set(0.18, 0.18);
    mat.specularIntensity = 0.92;
    mat.specularColor.set("#ffffff");
    mat.envMapIntensity = 0.85;
  } else {
    // Deepen opaque mineral matrix so translucent crystal points read crisply.
    mat.color.multiplyScalar(0.56);
    mat.roughness = Math.max(mat.roughness, 0.72);
    mat.envMapIntensity = 0.34;
  }
  mat.needsUpdate = true;
}

export function calibrateGemAsset(object: THREE.Group, url: string) {
  const profile = getGemOptics(url);
  const isGlass = url.startsWith("/gem-vault-all/") && url.endsWith("-glass.glb");
  const isJewel = url.startsWith("/gem-vault-all/") && url.endsWith("-jewel.glb");
  const isQuartzCluster = url.includes("Natural_Clear_Quartz_Cluster.glb");

  object.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];
    for (const mat of materials) {
      if (isGlass && profile && mat instanceof THREE.MeshPhysicalMaterial) {
        calibrateCutGlassMaterial(mat, profile);
      } else if (
        isJewel &&
        profile &&
        mat instanceof THREE.MeshStandardMaterial
      ) {
        calibrateJewelMaterial(mat, profile);
      } else if (
        isQuartzCluster &&
        mat instanceof THREE.MeshStandardMaterial
      ) {
        calibrateQuartzClusterMaterial(mat);
      } else if (mat instanceof THREE.MeshPhysicalMaterial && mat.transmission > 0) {
        mat.clearcoat = 0;
        mat.envMapIntensity = Math.min(mat.envMapIntensity ?? 1, 0.45);
        mat.needsUpdate = true;
      }
    }
  });
}
