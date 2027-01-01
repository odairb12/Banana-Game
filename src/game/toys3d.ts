// Modelos dos brinquedos: poucos polígonos, porque há vários por fase.
import * as THREE from 'three';
import { mat } from './characters';

const add = (g: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z = 0): THREE.Mesh => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
};
const shape = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, make: () => THREE.BufferGeometry) => {
  let g = shape.get(key);
  if (!g) shape.set(key, (g = make()));
  return g;
};

/** Melancia: o grupo de dentro gira quando ela rola. Centro a 0,45 do chão. */
export function makeMelon(): THREE.Group {
  const g = new THREE.Group();
  const ball = new THREE.Group();
  ball.name = 'ball';
  add(ball, geo('melon', () => new THREE.SphereGeometry(0.45, 16, 10)), mat('#2f9e44', 0.35), 0, 0);
  for (let i = 0; i < 3; i++) {
    add(ball, geo('stripe', () => new THREE.TorusGeometry(0.445, 0.035, 6, 24)), mat('#14532d', 0.5), 0, 0).rotation.y = (i * Math.PI) / 3;
  }
  g.add(ball);
  return g;
}

/** Panela de boca para baixo: caia em cima para fazer BONG. */
export function makePan(): THREE.Group {
  const g = new THREE.Group();
  const steel = mat('#94a3b8', 0.25);
  add(g, geo('pan', () => new THREE.CylinderGeometry(0.55, 0.68, 0.34, 18)), steel, 0, 0.17);
  add(g, geo('rim', () => new THREE.TorusGeometry(0.68, 0.05, 6, 24)), mat('#475569', 0.4), 0, 0.03).rotation.x = Math.PI / 2;
  add(g, geo('knob', () => new THREE.SphereGeometry(0.12, 10, 8)), mat('#ef4444', 0.4), 0, 0.4);
  add(g, geo('handle', () => new THREE.BoxGeometry(0.6, 0.09, 0.16)), mat('#334155', 0.5), 0.86, 0.14);
  return g;
}

export function makePepper(): THREE.Group {
  const g = new THREE.Group();
  const red = mat('#e11d48', 0.25);
  add(g, geo('chili', () => new THREE.ConeGeometry(0.22, 0.7, 12)), red, 0, -0.08).rotation.z = Math.PI - 0.25;
  add(g, geo('cap', () => new THREE.SphereGeometry(0.22, 12, 8)), red, -0.08, 0.27);
  add(g, geo('stem', () => new THREE.CylinderGeometry(0.04, 0.06, 0.24, 8)), mat('#3f6212', 0.6), -0.13, 0.52).rotation.z = 0.45;
  return g;
}

/** Bico de chaleira no chão, de onde sai o vapor. */
export function makeVent(): THREE.Group {
  const g = new THREE.Group();
  add(g, geo('spout', () => new THREE.CylinderGeometry(0.42, 0.6, 0.22, 16)), mat('#64748b', 0.3), 0, 0.11);
  add(g, geo('mouth', () => new THREE.TorusGeometry(0.34, 0.07, 8, 20)), mat('#e2e8f0', 0.3), 0, 0.24).rotation.x = Math.PI / 2;
  return g;
}

// ------------------------------------------------------------- partículas e água

/** Bolinha desenhada na hora: miolo cheio até `core` e borda que some aos poucos. */
function roundTexture(core: number): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
      const u = Math.min(1, Math.max(0, (1 - r) / (1 - core)));
      data.set([255, 255, 255, Math.round(255 * u * u * (3 - 2 * u))], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Um lote de partículas redondas, sempre de frente para a câmera. */
export function makePuffs(count: number, core: number, opacity: number): THREE.InstancedMesh {
  const material = new THREE.MeshBasicMaterial({ map: roundTexture(core), transparent: true, opacity, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, count);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

/** Bloco de água com o topo dividido, para poder ondular. */
export function waterBox(w: number, h: number, d: number): THREE.BoxGeometry {
  return new THREE.BoxGeometry(w, h, d, Math.max(6, Math.min(200, Math.ceil(w * 4))), 1, 1);
}

/** Mexe só os vértices de cima: duas ondas somadas, no lugar do mundo em x. */
export function ripple(mesh: THREE.Mesh, t: number): void {
  const geometry = mesh.geometry as THREE.BoxGeometry;
  const top = geometry.parameters.height / 2;
  const at = geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    if (at.getY(i) <= 0) continue;
    const x = at.getX(i) + mesh.position.x;
    at.setY(i, top + Math.sin(x * 2.6 + t * 3) * 0.09 + Math.sin(x * 5.3 - t * 4.2) * 0.04);
  }
  at.needsUpdate = true;
}
