/** The viewer imports one self-contained, static gemstone mesh. */
export const maxModelBytes = 8 * 1024 * 1024;
const materialExtensions = new Set([
  "KHR_materials_transmission",
  "KHR_materials_volume",
  "KHR_materials_clearcoat",
  "KHR_materials_iridescence",
  "KHR_materials_ior",
  "KHR_materials_specular",
  "KHR_materials_unlit",
  "KHR_materials_sheen",
]);
type View = {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
};
type Accessor = {
  bufferView: number;
  componentType: number;
  count: number;
  type: string;
  byteOffset?: number;
  sparse?: unknown;
};
type Asset = {
  asset: { version: string };
  buffers: { byteLength: number; uri?: string }[];
  bufferViews: View[];
  accessors: Accessor[];
  meshes: {
    primitives: {
      attributes: Record<string, number>;
      mode?: number;
      indices?: number;
      targets?: unknown;
      extensions?: unknown;
    }[];
  }[];
  nodes: {
    mesh: number;
    children?: number[];
    matrix?: number[];
    scale?: number[];
    translation?: number[];
    rotation?: number[];
  }[];
  scenes: { nodes: number[] }[];
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  images?: unknown[];
  textures?: unknown[];
  animations?: unknown[];
  skins?: unknown[];
  cameras?: unknown[];
};
export function modelFileError(bytes: ArrayBuffer): string | undefined {
  const invalid =
    "Use a self-contained GLB 2.0 with one static triangle mesh. External resources and textures are unsupported.";
  if (bytes.byteLength > maxModelBytes)
    return "The GLB must be 8 MB or smaller.";
  try {
    const b = new DataView(bytes),
      u = (i: number) => b.getUint32(i, true),
      uint = (v: number) => Number.isSafeInteger(v) && v >= 0;
    if (
      bytes.byteLength < 32 ||
      u(0) !== 0x46546c67 ||
      u(4) !== 2 ||
      u(8) !== bytes.byteLength ||
      u(16) !== 0x4e4f534a
    )
      return invalid;
    const n = u(12),
      bin = 28 + n;
    if (
      !n ||
      n % 4 ||
      n > 512 * 1024 ||
      bin > bytes.byteLength ||
      u(24 + n) !== 0x004e4942 ||
      u(20 + n) !== bytes.byteLength - bin
    )
      return invalid;
    const json = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        new Uint8Array(bytes, 20, n),
      ),
    ) as Asset;
    const pending: unknown[] = [json];
    while (pending.length) {
      const item = pending.pop();
      if (!item || typeof item !== "object") continue;
      if ("uri" in item) return invalid;
      if (
        "extensions" in item &&
        (!item.extensions ||
          typeof item.extensions !== "object" ||
          Object.keys(item.extensions).some((k) => !materialExtensions.has(k)))
      )
        return invalid;
      for (const child of Object.values(item))
        if (child && typeof child === "object") pending.push(child);
    }
    if (
      json.asset.version !== "2.0" ||
      json.buffers.length !== 1 ||
      "uri" in json.buffers[0] ||
      json.nodes.length !== 1 ||
      json.meshes.length !== 1 ||
      json.nodes[0].mesh !== 0 ||
      json.nodes[0].children?.length ||
      json.scenes.length !== 1 ||
      json.scenes[0].nodes.join(",") !== "0" ||
      json.meshes[0].primitives.length !== 1
    )
      return invalid;
    if (
      [
        json.images,
        json.textures,
        json.animations,
        json.skins,
        json.cameras,
      ].some((v) => v?.length) ||
      [...(json.extensionsUsed || []), ...(json.extensionsRequired || [])].some(
        (v) => !materialExtensions.has(v),
      )
    )
      return invalid;
    const node = json.nodes[0];
    for (const [values, len] of [
      [node.matrix, 16],
      [node.scale, 3],
      [node.translation, 3],
      [node.rotation, 4],
    ] as const) {
      if (values && (values.length !== len || !values.every(Number.isFinite)))
        return invalid;
    }
    const size = json.buffers[0].byteLength;
    if (
      !uint(size) ||
      !size ||
      size > bytes.byteLength - bin ||
      !json.bufferViews.length ||
      json.bufferViews.length > 128 ||
      json.accessors.length > 128
    )
      return invalid;
    for (const v of json.bufferViews) {
      const offset = v.byteOffset ?? 0;
      if (
        v.buffer !== 0 ||
        !uint(offset) ||
        !uint(v.byteLength) ||
        offset + v.byteLength > size
      )
        return invalid;
    }
    const parts: Record<string, number> = {
      SCALAR: 1,
      VEC2: 2,
      VEC3: 3,
      VEC4: 4,
    };
    const lengths: Record<number, number> = {
      5120: 1,
      5121: 1,
      5122: 2,
      5123: 2,
      5125: 4,
      5126: 4,
    };
    for (const a of json.accessors) {
      const view = json.bufferViews[a.bufferView],
        len = parts[a.type] * lengths[a.componentType],
        stride = view?.byteStride ?? len,
        start = a.byteOffset ?? 0;
      if (
        !view ||
        !len ||
        !uint(a.count) ||
        a.count < 1 ||
        a.count > 300000 ||
        !uint(start) ||
        !uint(stride) ||
        stride < len ||
        stride > 252 ||
        start + (a.count - 1) * stride + len > view.byteLength ||
        a.sparse
      )
        return invalid;
    }
    const prim = json.meshes[0].primitives[0],
      pos = json.accessors[prim.attributes.POSITION];
    if (
      (prim.mode ?? 4) !== 4 ||
      prim.extensions ||
      prim.targets ||
      !pos ||
      pos.type !== "VEC3" ||
      pos.componentType !== 5126 ||
      pos.count > 100000 ||
      Object.values(prim.attributes).some(
        (i) =>
          !Number.isInteger(i) ||
          !json.accessors[i] ||
          json.accessors[i].count !== pos.count,
      )
    )
      return invalid;
    const pv = json.bufferViews[pos.bufferView],
      start = bin + (pv.byteOffset ?? 0) + (pos.byteOffset ?? 0);
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.count; i++)
      for (let j = 0; j < 3; j++) {
        const val = b.getFloat32(
          start + i * (pv.byteStride ?? 12) + 4 * j,
          true,
        );
        if (!Number.isFinite(val) || Math.abs(val) > 1e8) return invalid;
        min[j] = Math.min(min[j], val);
        max[j] = Math.max(max[j], val);
      }
    if (Math.max(...max.map((v, i) => v - min[i])) < 1e-8) return invalid;
    if (prim.indices !== undefined) {
      const indices = json.accessors[prim.indices];
      if (
        !indices ||
        indices.type !== "SCALAR" ||
        ![5121, 5123, 5125].includes(indices.componentType) ||
        indices.count % 3
      )
        return invalid;
      const v = json.bufferViews[indices.bufferView],
        w = lengths[indices.componentType],
        off = bin + (v.byteOffset ?? 0) + (indices.byteOffset ?? 0);
      for (let i = 0; i < indices.count; i++) {
        const k = off + i * (v.byteStride ?? w);
        const ix =
          w === 1 ? b.getUint8(k) : w === 2 ? b.getUint16(k, true) : u(k);
        if (ix >= pos.count) return invalid;
      }
    } else if (pos.count % 3) return invalid;
  } catch {
    return invalid;
  }
}
