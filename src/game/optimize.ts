// Junta as peças paradas de um modelo em poucas malhas: cada malha é uma
// "chamada de desenho", e celular engasga com centenas delas por quadro.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Paint = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;

export interface CompactOptions {
  /** Peças que se mexem, somem ou trocam de forma: ficam separadas. Peças com nome ou userData.keep também. */
  keep?: Set<THREE.Object3D>;
  /** Material único (cor por vértice) para todas as peças lisas e opacas. */
  paint: Paint;
  /** Geometrias já juntadas: modelos iguais reaproveitam a mesma. */
  cache: Map<string, THREE.BufferGeometry>;
}

/** Cor lisa, sem textura, brilho próprio nem transparência, e que o jogo não repinta. */
function paintable(m: THREE.Material): m is THREE.MeshStandardMaterial {
  const s = m as THREE.MeshStandardMaterial;
  return !!(s.isMeshStandardMaterial || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial) &&
    !s.map && !s.bumpMap && !s.transparent && !s.userData.live && s.side === THREE.FrontSide &&
    (s.emissive.getHex() === 0 || s.emissiveIntensity === 0);
}

function prepared(mesh: THREE.Mesh, matrix: THREE.Matrix4, uv: boolean, color: THREE.Color | null): THREE.BufferGeometry {
  const source = mesh.geometry;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', source.getAttribute('position').clone());
  geo.setAttribute('normal', source.getAttribute('normal').clone());
  if (uv) geo.setAttribute('uv', source.getAttribute('uv').clone());
  const count = geo.getAttribute('position').count;
  geo.setIndex(source.index ? source.index.clone() : [...Array(count).keys()]);
  geo.applyMatrix4(matrix);
  if (color) {
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  return geo;
}

export function compact(root: THREE.Object3D, options: CompactOptions): void {
  const { paint, cache } = options;
  const keep = options.keep ?? new Set<THREE.Object3D>();
  const separate = (o: THREE.Object3D) => keep.has(o) || !!o.name || !!o.userData.keep;
  root.updateMatrixWorld(true);

  const anchors: THREE.Object3D[] = [root];
  root.traverse((o) => { if (o !== root && separate(o) && !(o as THREE.Mesh).isMesh) anchors.push(o); });

  for (const anchor of anchors) {
    const groups = new Map<string, { meshes: THREE.Mesh[]; material: THREE.Material; painted: boolean; cast: boolean; receive: boolean }>();
    const visit = (node: THREE.Object3D) => {
      for (const child of node.children) {
        if (separate(child) || !child.visible) continue;
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(mesh.material) && !mesh.children.length) {
          const painted = paintable(mesh.material);
          const key = `${painted ? 'paint' : mesh.material.uuid}|${mesh.castShadow}|${mesh.receiveShadow}`;
          let group = groups.get(key);
          if (!group) {
            group = { meshes: [], material: painted ? paint : mesh.material, painted, cast: mesh.castShadow, receive: mesh.receiveShadow };
            groups.set(key, group);
          }
          group.meshes.push(mesh);
        } else visit(child);
      }
    };
    visit(anchor);

    const toLocal = anchor.matrixWorld.clone().invert();
    for (const group of groups.values()) {
      // Uma peça só, com material próprio: já é uma chamada, não há o que juntar.
      if (group.meshes.length === 1 && !group.painted) continue;
      const uv = !group.painted && !!(group.material as THREE.MeshStandardMaterial).map;
      const matrices = group.meshes.map((m) => toLocal.clone().multiply(m.matrixWorld));
      const signature = group.meshes.map((m, i) =>
        `${m.geometry.uuid}:${matrices[i].elements.map((n) => n.toFixed(3)).join(',')}:${group.painted ? (m.material as THREE.MeshStandardMaterial).color.getHexString() : ''}`,
      ).join(';');
      let merged = cache.get(signature);
      if (!merged) {
        const parts = group.meshes.map((m, i) =>
          prepared(m, matrices[i], uv, group.painted ? (m.material as THREE.MeshStandardMaterial).color : null));
        merged = mergeGeometries(parts, false) ?? undefined;
        for (const part of parts) part.dispose();
        if (!merged) continue; // formatos diferentes: deixa como estava
        cache.set(signature, merged);
      }
      const result = new THREE.Mesh(merged, group.material);
      result.castShadow = group.cast;
      result.receiveShadow = group.receive;
      for (const m of group.meshes) m.removeFromParent();
      anchor.add(result);
    }
  }
}
