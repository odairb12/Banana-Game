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
