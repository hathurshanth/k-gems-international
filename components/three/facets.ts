import * as THREE from "three";

export function facetPlanes(geometry: THREE.BufferGeometry, maxPlanes = 64) {
  const a = geometry.getAttribute("position");
  const x = new THREE.Vector3(),
    y = x.clone(),
    z = x.clone(),
    n = x.clone();
  const planes: THREE.Vector4[] = [];
  const point = (i: number) => geometry.index?.getX(i) ?? i;
  for (let i = 0; i < (geometry.index?.count ?? a.count); i += 3) {
    x.fromBufferAttribute(a, point(i));
    y.fromBufferAttribute(a, point(i + 1));
    z.fromBufferAttribute(a, point(i + 2));
    n.crossVectors(y.sub(x), z.sub(x)).normalize();
    const v = new THREE.Vector4(n.x, n.y, n.z, n.dot(x));
    if (!planes.some((p) => p.clone().sub(v).manhattanLength() < 0.0001))
      planes.push(v);
    if (planes.length > maxPlanes) return null;
  }
  if (planes.length > maxPlanes || planes.length < 4) return null;
  const total = planes.length;
  while (planes.length < maxPlanes) planes.push(new THREE.Vector4());
  return { facets: { value: planes }, total: { value: total } };
}
