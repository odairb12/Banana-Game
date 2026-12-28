import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import * as THREE from 'three';
import { LEVELS } from '../game3d/levels';
import { Soundtrack, adaptiveIntensity } from '../game3d/music';
import { UltraAudio, ambientSceneFor, strideLength, surfaceFor } from '../game3d/ultraAudio';
import { BOSSES, MONSTERS, bossForLevel, rosterForLevel, type MonsterInfo } from '../game3d/monsters';
import {
  FLAG_X, MOON_BOXES, MOON_PHYSICS, MOON_PICKUPS, MOON_ROBOT_POS, MOON_SPAWN,
  ROBOT_DIALOGUE, ROBOT_GREETING, ROBOT_NAME, ROBOT_X, RPS_CHOICES,
  robotChoiceFor, robotInLevel, rpsLine, rpsOutcome, sideBoxes, sideProgress,
  type GameMode, type RpsChoice,
} from '../game3d/robotMoon';
import { animateMoonScene, makeMoonScene, makeRocket, makeRpsProp } from '../game3d/moonScene';
import {
  boxesForLevel, clampDt, distance3D, enemyCountForLevel, findClearGroundX, fleeStep, scoreFor, stepPlayer,
  touchInputFromPointers,
  type Box3D, type PlayerState, type TouchAction, type Vec3,
} from '../game3d/logic';
import {
  RARITY_COLOR, SKINS, isUnlocked, loadProgress, loadSkinId, newlyUnlocked,
  saveProgress, saveSkinId, skinById, type CombatSkin, type SkinProgress,
} from '../game3d/skins';
import { blog, bootStep, checkWebGL, markBooted, showFatal } from '../debug';
import { bananaCenter, bananaColor, bananaRadius, ridgeFactor } from '../game3d/bananaShape';
import { addAnimalRealism } from '../game3d/animalRealism';
import { applyMonsterRealism, applyObjectRealism, isCachedMat } from '../game3d/realism';
import { governorStep, initialTier, maxTierFor, newGovernor, pixelRatioFor, shadowSizeFor, type QualityTier } from '../game3d/perf';
import { makeEnvironment, makeSkyDome, paletteForLevel, polishMaterials, shadowTypeForTier, softDotTexture } from '../game3d/premiumGraphics';
import { buildWonderWorld } from '../game3d/wonderWorld';
import {
  blendPose, damp, dampAngle, heroPose, landingSquash, springStep,
  type HeroPose, type Spring,
} from '../game3d/feel';
import { BOSS_SCALE, CAMERA_FOV, HERO_SCALE, MONSTER_SCALE, PINEAPPLE_SCALE, ROBOT_SCALE, cameraDistanceForAspect, sideCameraFrame } from '../game3d/framing';
import { chaosEffects, endChaosEvent, hurtStyle, newChaos, rankFor, registerStyle, styledPoints, tickChaos, type StyleAction } from '../game3d/chaos';

type Status = 'idle' | 'countdown' | 'playing' | 'paused' | 'gameOver' | 'win' | 'stageClear';
interface Hud { score: number; bananas: number; level: number; hp: number; bossHp?: number; bossName?: string; bossMax?: number; status: Status; message: string; countdown: number; introId: number; progress: SkinProgress; mode: GameMode; robotNear: boolean; sidePct: number; style: number; rank: string; mult: number; chaos: string }

// flatShading em tudo: um estilo low-poly só, coerente entre herói,
// monstros, plataformas e cenário (antes cada objeto tinha um brilho).
const mat = (color: string, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, flatShading: true });
function mesh(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z); m.castShadow = false; m.receiveShadow = true;
  return m;
}

/** Personagem projeta sombra; cenário só recebe (passe de sombra barato). */
function castAll<T extends THREE.Object3D>(g: T): T {
  // Whitelist de sombra: só peças grandes projetam (corpo/cabeça). Dente,
  // garra, fio de juba e detalhe de realismo fora do passe de sombra —
  // era o maior custo de draw calls no celular (deep review).
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const m = o.material as THREE.MeshStandardMaterial;
      o.geometry.computeBoundingSphere();
      const r = (o.geometry.boundingSphere?.radius ?? 0) * Math.max(o.scale.x, o.scale.y, o.scale.z);
      o.castShadow = !m.transparent && r >= 0.3 && o.name !== 'blobShadow' && o.name !== 'aura' && o.name !== 'bossAura' && o.name !== 'realism';
      if (r < 0.18) o.receiveShadow = false;
    }
  });
  return g;
}

// Cache de partes animadas: getObjectByName varre a árvore inteira
// (centenas de nós com o realismo) e era chamado ~30x por frame.
const partCache = new WeakMap<THREE.Object3D, Map<string, THREE.Object3D | null>>();
function part(g: THREE.Object3D, name: string): THREE.Object3D | null {
  let map = partCache.get(g);
  if (!map) { map = new Map(); partCache.set(g, map); }
  if (!map.has(name)) map.set(name, g.getObjectByName(name) ?? null);
  return map.get(name) ?? null;
}

function makeAccessory(skin: CombatSkin): THREE.Group {
  const g = new THREE.Group();
  const c = skin.colors;
  switch (skin.accessory) {
    case 'bandana': {
      const band = mesh(new THREE.TorusGeometry(0.34, 0.11, 8, 18), c.accent, 0.06, 1.76, 0);
      band.rotation.x = Math.PI / 2.4; g.add(band);
      for (const s of [-1, 1]) {
        const tail = mesh(new THREE.BoxGeometry(0.5, 0.09, 0.16), c.accent, -0.36, 1.64, 0.14 * s);
        tail.rotation.z = 0.5; tail.name = s < 0 ? 'tailL' : 'tailR'; g.add(tail);
      }
      break;
    }
    case 'helmet': {
      const dome = mesh(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), c.accent, 0.02, 1.68, 0);
      g.add(dome);
      g.add(mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.09, 16), c.limb, 0.02, 1.68, 0));
      break;
    }
    case 'pirate': {
      const brim = mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.08, 18), '#111827', 0.0, 1.88, 0);
      brim.scale.set(1, 1, 0.78); g.add(brim);
      const top = mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.34, 14), '#1f2937', 0.0, 2.06, 0);
      g.add(top);
      g.add(mesh(new THREE.SphereGeometry(0.11, 10, 10), '#f8fafc', 0.37, 2.06, 0));
      break;
    }
    case 'visor': {
      const visor = mesh(new THREE.BoxGeometry(0.18, 0.2, 0.62), c.accent, 0.5, 1.46, 0);
      (visor.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(c.accent);
      g.add(visor);
      g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), c.limb, -0.1, 2.24, 0));
      const tip = mesh(new THREE.SphereGeometry(0.08, 10, 10), c.accent, -0.1, 2.52, 0);
      (tip.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(c.accent);
      g.add(tip);
      break;
    }
    case 'mohawk': {
      for (let i = 0; i < 6; i++) {
        const flame = mesh(new THREE.ConeGeometry(0.13 - i * 0.008, 0.62 - Math.abs(i - 2.5) * 0.07, 7),
          i % 2 ? '#facc15' : '#ef4444', 0.3 - i * 0.13, 2.0 + Math.sin(i) * 0.04, 0);
        flame.rotation.z = 0.35 - i * 0.12; flame.name = `flame${i}`; g.add(flame);
      }
      break;
    }
    case 'hood': {
      const hood = mesh(new THREE.ConeGeometry(0.5, 0.95, 14), c.accent, -0.06, 1.92, 0);
      hood.rotation.z = 0.18; g.add(hood);
      const cape = mesh(new THREE.ConeGeometry(0.52, 1.35, 12, 1, true), c.shoe, -0.22, 0.95, 0);
      (cape.material as THREE.MeshStandardMaterial).transparent = true;
      (cape.material as THREE.MeshStandardMaterial).opacity = 0.82;
      cape.name = 'cape'; g.add(cape);
      break;
    }
    case 'crown': {
      g.add(mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.24, 10), '#facc15', -0.02, 2.02, 0));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.add(mesh(new THREE.ConeGeometry(0.09, 0.3, 6), '#fde047', -0.02 + Math.cos(a) * 0.34, 2.26, Math.sin(a) * 0.34));
      }
      g.add(mesh(new THREE.SphereGeometry(0.09, 10, 10), '#dc2626', 0.36, 2.04, 0));
      break;
    }
    default: break;
  }
  return g;
}

/**
 * Geometria da casca: varredura ao longo da crescente com raio variável,
 * seção de 5 quinas e cor por vértice (gradiente + vales + pintinhas).
 * É isto que faz ler "banana" em vez de tubo amarelo.
 */
function bananaGeometry(baseColor: string, rings = 28, sides = 20): THREE.BufferGeometry {
  const pos: number[] = []; const col: number[] = []; const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const c = bananaCenter(t);
    const r = bananaRadius(t);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const rr = r * ridgeFactor(a);
      // Seção levemente achatada nas costas (-x), barriga cheia na frente.
      pos.push(c.x + Math.cos(a) * rr, c.y, Math.sin(a) * rr * 0.92);
      const rgb = bananaColor(baseColor, t, a);
      col.push(rgb[0], rgb[1], rgb[2]);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeBananaHero(skin: CombatSkin): THREE.Group {
  const g = new THREE.Group();
  const c = skin.colors;
  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02, flatShading: true,
    emissive: new THREE.Color(c.body), emissiveIntensity: 0.16 });
  const body = new THREE.Mesh(bananaGeometry(c.body), bodyMat);
  body.castShadow = true; body.receiveShadow = true; body.name = 'body';
  if (skin.id === 'robo') bodyMat.metalness = 0.55;
  if (skin.id === 'fantasma') {
    bodyMat.transparent = true; bodyMat.opacity = 0.9;
    bodyMat.emissive = new THREE.Color(c.accent); bodyMat.emissiveIntensity = 0.3;
  }
  g.add(body);
  // Talo verde-marrom inclinado, com a ponta cortada clara.
  const stem = mesh(new THREE.CylinderGeometry(0.075, 0.13, 0.42, 7), skin.accessory === 'none' ? '#4d7c0f' : c.accent, -0.02, 2.0, 0);
  stem.rotation.z = 0.38; stem.name = 'stem'; g.add(stem);
  const stemTop = mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.05, 7), '#d9f99d', -0.1, 2.19, 0);
  stemTop.rotation.z = 0.38; stemTop.name = 'stemTop'; g.add(stemTop);
  // Collar de casca aberta: 3 abas dobradas para fora no topo, interior
  // creme — o sinal visual mais forte de "banana" depois da crescente.
  for (const [fi, [ang, tilt]] of [[-1.15, 1.0], [0, 1.25], [1.15, 1.0]].entries()) {
    const flap = new THREE.Group();
    flap.name = `peel${fi}`; // follow-through: casca atrasa atrás do corpo
    flap.position.set(0.06, 1.8, 0);
    flap.rotation.y = ang;
    const outer = mesh(new THREE.ConeGeometry(0.15, 0.55, 6), c.body, 0.26, -0.2, 0);
    outer.scale.set(1, 1, 0.42); outer.rotation.z = tilt;
    const inner = mesh(new THREE.ConeGeometry(0.12, 0.48, 6), '#fef9c3', 0.29, -0.19, 0);
    inner.scale.set(1, 1, 0.3); inner.rotation.z = tilt;
    flap.add(outer, inner); g.add(flap);
  }
  // Rosto na barriga superior: olhos grandes com branco, pupila e brilho,
  // bochechas e sorriso — legível de longe, no celular.
  for (const s of [-1, 1]) {
    const white = mesh(new THREE.SphereGeometry(0.115, 14, 12), '#ffffff', 0.47, 1.5, 0.17 * s);
    white.scale.set(0.62, 1.15, 0.9); g.add(white);
    g.add(mesh(new THREE.SphereGeometry(0.06, 10, 10), '#111827', 0.53, 1.52, 0.17 * s));
    const glint = mesh(new THREE.SphereGeometry(0.022, 6, 6), '#ffffff', 0.575, 1.57, 0.145 * s);
    glint.castShadow = false; g.add(glint);
    const cheek = mesh(new THREE.SphereGeometry(0.075, 10, 8), '#fb923c', 0.5, 1.3, 0.27 * s);
    cheek.scale.set(0.4, 0.7, 1); cheek.castShadow = false; g.add(cheek);
    const brow = mesh(new THREE.BoxGeometry(0.05, 0.035, 0.16), '#713f12', 0.52, 1.68, 0.17 * s);
    brow.rotation.x = s * 0.25; g.add(brow);
  }
  const smile = mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 18, Math.PI), '#7c2d12', 0.56, 1.32, 0);
  smile.rotation.set(0, Math.PI / 2, Math.PI); g.add(smile);
  // Cinto de combate seguindo a barriga.
  const belt = mesh(new THREE.TorusGeometry(0.37, 0.085, 8, 22), c.accent, 0.36, 0.88, 0);
  belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.94, 1); g.add(belt);
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.17, 0.22), c.shot, 0.72, 0.88, 0));
  // Braços e pernas com pivô no ombro/quadril: o balanço da corrida
  // gira em torno da articulação, não do centro da peça.
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = s < 0 ? 'armL' : 'armR';
    arm.position.set(0.28, 1.12, 0.34 * s);
    const armMesh = mesh(new THREE.CapsuleGeometry(0.075, 0.42, 5, 9), c.limb, 0, -0.28, 0.1 * s);
    armMesh.rotation.x = s * 0.35; arm.add(armMesh);
    const glove = mesh(new THREE.SphereGeometry(0.135, 12, 10), c.accent, 0.02, -0.58, 0.2 * s);
    glove.scale.set(1, 1.1, 1); arm.add(glove);
    g.add(arm);
    const leg = new THREE.Group();
    leg.name = s < 0 ? 'legL' : 'legR';
    leg.position.set(0.14, 0.54, 0.19 * s);
    leg.add(mesh(new THREE.CapsuleGeometry(0.085, 0.24, 5, 9), c.limb, 0, -0.2, 0));
    // Tênis alongado com sola branca e biqueira — pé, não bolinha.
    const shoe = mesh(new THREE.BoxGeometry(0.42, 0.15, 0.2), c.shoe, 0.1, -0.42, 0);
    leg.add(shoe);
    leg.add(mesh(new THREE.BoxGeometry(0.46, 0.06, 0.23), '#f8fafc', 0.1, -0.51, 0));
    const toe = mesh(new THREE.SphereGeometry(0.105, 10, 8), c.shoe, 0.31, -0.42, 0);
    toe.scale.set(1, 0.72, 0.95); leg.add(toe);
    g.add(leg);
  }
  g.add(makeAccessory(skin));
  // Sombra de contato: ancora o herói no chão mesmo com sombra suave.
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshBasicMaterial({ color: '#052e16', transparent: true, opacity: 0.32, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; blob.name = 'blobShadow';
  g.add(blob);
  // Aura giratória no chão, cor da skin (lendárias brilham mais).
  const aura = mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 36), c.aura, 0.1, 0.06, 0);
  aura.rotation.x = Math.PI / 2; aura.castShadow = false; aura.name = 'aura';
  (aura.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(c.aura);
  (aura.material as THREE.MeshStandardMaterial).emissiveIntensity = skin.rarity === 'lendária' ? 1.4 : 0.7;
  (aura.material as THREE.MeshStandardMaterial).transparent = true;
  (aura.material as THREE.MeshStandardMaterial).opacity = 0.85;
  g.add(aura);
  return g;
}

function makeShot(skin: CombatSkin): THREE.Mesh {
  const geo = skin.shotShape === 'shuriken'
    ? new THREE.CylinderGeometry(0.24, 0.24, 0.05, 4)
    : skin.shotShape === 'spike'
      ? new THREE.ConeGeometry(0.15, 0.55, 8)
      : skin.shotShape === 'star'
        ? new THREE.OctahedronGeometry(0.24)
        : new THREE.SphereGeometry(0.17, 12, 10);
  const s = mesh(geo, skin.colors.shot);
  (s.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(skin.colors.shotGlow);
  (s.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.1;
  return s;
}

function makePineapple(): THREE.Group {
  const g = new THREE.Group();
  // Corpo oval com padrão diamante: anéis inclinados cruzados sobre a
  // casca dourada — antes era uma esfera lisa laranja.
  const body = mesh(new THREE.SphereGeometry(0.52, 20, 16), '#f59e0b', 0, 0.74, 0);
  body.scale.set(1, 1.32, 1); g.add(body);
  for (let i = 0; i < 5; i++) {
    const y = 0.34 + i * 0.21;
    const r = 0.5 * Math.sqrt(Math.max(0.15, 1 - Math.pow((y - 0.74) / 0.7, 2)));
    const ring = mesh(new THREE.TorusGeometry(r, 0.028, 6, 28), '#b45309', 0, y, 0);
    ring.rotation.x = Math.PI / 2; ring.castShadow = false; g.add(ring);
  }
  // Losangos da casca: pontinhos escuros em fileiras alternadas.
  for (let row = 0; row < 5; row++) {
    const y = 0.36 + row * 0.2;
    const r = 0.5 * Math.sqrt(Math.max(0.15, 1 - Math.pow((y - 0.74) / 0.7, 2)));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (row % 2) * 0.31;
      const dot = mesh(new THREE.SphereGeometry(0.045, 6, 6), '#92400e', Math.cos(a) * r, y, Math.sin(a) * r);
      dot.castShadow = false; g.add(dot);
    }
  }
  // Coroa em duas camadas de folhas.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const leaf = mesh(new THREE.ConeGeometry(0.13, 0.9, 6), i % 2 ? '#15803d' : '#16a34a',
      Math.cos(a) * 0.2, 1.78, Math.sin(a) * 0.2);
    leaf.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); leaf.scale.z = 0.45; g.add(leaf);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const leaf = mesh(new THREE.ConeGeometry(0.1, 0.75, 6), '#22c55e', Math.cos(a) * 0.09, 1.92, Math.sin(a) * 0.09);
    leaf.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); leaf.scale.z = 0.45; g.add(leaf);
  }
  // Rosto travesso de quem foge: olhos grandes, sorriso de lado, bochechas.
  for (const s of [-1, 1]) {
    const white = mesh(new THREE.SphereGeometry(0.1, 12, 10), '#ffffff', 0.44, 0.98, 0.19 * s);
    white.scale.set(0.6, 1.1, 0.9); g.add(white);
    g.add(mesh(new THREE.SphereGeometry(0.052, 10, 10), '#111827', 0.5, 1.0, 0.19 * s));
    const cheek = mesh(new THREE.SphereGeometry(0.07, 10, 8), '#f97316', 0.46, 0.8, 0.3 * s);
    cheek.scale.set(0.4, 0.7, 1); cheek.castShadow = false; g.add(cheek);
    const arm = mesh(new THREE.CapsuleGeometry(0.06, 0.3, 5, 8), '#b45309', 0, 0.72, 0.55 * s);
    arm.rotation.x = s * 1.15; arm.name = s < 0 ? 'armL' : 'armR'; g.add(arm);
    g.add(mesh(new THREE.BoxGeometry(0.34, 0.12, 0.17), '#7c2d12', 0.06, 0.06, 0.2 * s));
  }
  const smile = mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 16, Math.PI), '#7c2d12', 0.52, 0.82, 0.04);
  smile.rotation.set(0, Math.PI / 2, Math.PI); g.add(smile);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24),
    new THREE.MeshBasicMaterial({ color: '#052e16', transparent: true, opacity: 0.3, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; g.add(blob);
  return g;
}

// ---- Monstros híbridos: corpo de um animal + cabeça de outro ----
function eyes(g: THREE.Group, x: number, y: number, spread: number, r = 0.06, color = '#111827') {
  for (const sd of [-1, 1]) {
    const white = mesh(new THREE.SphereGeometry(r * 1.55, 10, 8), '#ffffff', x - r * 0.4, y, spread * sd);
    white.scale.x = 0.65; g.add(white);
    const pupil = mesh(new THREE.SphereGeometry(r, 8, 8), color, x + r * 0.55, y, spread * sd);
    (pupil.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(color);
    (pupil.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35;
    g.add(pupil);
  }
}
function legs4(g: THREE.Group, color: string, x1: number, x2: number, y: number, z: number, len = 0.45) {
  for (const x of [x1, x2]) for (const sd of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.07, 0.06, len, 7), color, x, y, z * sd);
    leg.rotation.x = sd * 0.35; leg.name = sd < 0 ? 'armL' : 'armR'; g.add(leg);
  }
}
function wingPair(g: THREE.Group, color: string, y = 0.25, size = 1) {
  for (const sd of [-1, 1]) {
    const w = mesh(new THREE.ConeGeometry(0.34 * size, 1.15 * size, 4), color, -0.1, y, 0.62 * size * sd);
    w.rotation.x = sd * Math.PI / 2; w.scale.set(1, 1, 0.16);
    w.name = sd < 0 ? 'wingL' : 'wingR'; g.add(w);
  }
}
function makeHead(info: MonsterInfo): THREE.Group {
  const g = new THREE.Group(); const c = info.headColor; const a = info.accent;
  switch (info.head) {
    case 'mosca': {
      g.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), '#374151'));
      eyes(g, 0.2, 0.1, 0.17, 0.15, c);
      g.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.34, 6), '#111827', 0.34, -0.12, 0));
      break;
    }
    case 'mosquito': {
      g.add(mesh(new THREE.SphereGeometry(0.24, 12, 10), c));
      eyes(g, 0.16, 0.08, 0.12, 0.07, '#7f1d1d');
      const beak = mesh(new THREE.ConeGeometry(0.045, 0.72, 6), '#111827', 0.5, -0.05, 0);
      beak.rotation.z = -Math.PI / 2; g.add(beak);
      for (const sd of [-1, 1]) { const ant = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 5), c, 0.05, 0.32, 0.14 * sd); ant.rotation.x = sd * 0.7; g.add(ant); }
      break;
    }
    case 'aranha': {
      g.add(mesh(new THREE.SphereGeometry(0.32, 14, 10), c));
      for (let i = 0; i < 4; i++) eyes(g, 0.26, 0.14 - i * 0.09, 0.08 + i * 0.05, 0.045, '#ef4444');
      for (const sd of [-1, 1]) { const fang = mesh(new THREE.ConeGeometry(0.06, 0.3, 6), '#f8fafc', 0.28, -0.28, 0.13 * sd); fang.rotation.z = Math.PI; g.add(fang); }
      break;
    }
    case 'lagartixa': {
      const h = mesh(new THREE.SphereGeometry(0.28, 12, 10), c); h.scale.set(1.35, 0.75, 0.9); g.add(h);
      eyes(g, 0.18, 0.14, 0.17, 0.08, '#111827');
      const tongue = mesh(new THREE.BoxGeometry(0.34, 0.03, 0.07), '#ef4444', 0.5, -0.05, 0); tongue.name = 'tongue'; g.add(tongue);
      break;
    }
    case 'larva': {
      g.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), c));
      eyes(g, 0.22, 0.08, 0.13, 0.06);
      for (const sd of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.07, 8, 8), '#f472b6', 0.2, -0.1, 0.2 * sd));
      break;
    }
    case 'leao': {
      const mane = mesh(new THREE.SphereGeometry(0.52, 14, 10), '#92400e', -0.08, 0, 0); mane.scale.set(0.72, 1.15, 1.15); g.add(mane);
      for (let i = 0; i < 10; i++) { const ang = (i / 10) * Math.PI * 2; const spike = mesh(new THREE.ConeGeometry(0.11, 0.42, 6), '#b45309', -0.12, Math.sin(ang) * 0.55, Math.cos(ang) * 0.55); spike.rotation.x = -ang + Math.PI / 2; g.add(spike); }
      g.add(mesh(new THREE.SphereGeometry(0.36, 14, 10), c, 0.12, 0, 0));
      g.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), '#fde68a', 0.4, -0.12, 0));
      eyes(g, 0.4, 0.12, 0.15, 0.055);
      const nose = mesh(new THREE.ConeGeometry(0.09, 0.16, 6), '#7f1d1d', 0.58, -0.02, 0); nose.rotation.z = -Math.PI / 2; nose.scale.z = 1.4; g.add(nose);
      break;
    }
    case 'coruja': {
      g.add(mesh(new THREE.SphereGeometry(0.36, 14, 10), c));
      for (const sd of [-1, 1]) {
        const disc = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 14), '#fef3c7', 0.3, 0.08, 0.16 * sd);
        disc.rotation.z = Math.PI / 2; g.add(disc);
        g.add(mesh(new THREE.SphereGeometry(0.07, 8, 8), '#111827', 0.36, 0.08, 0.16 * sd));
        const tuft = mesh(new THREE.ConeGeometry(0.09, 0.34, 6), c, -0.05, 0.42, 0.22 * sd); tuft.rotation.x = sd * 0.4; g.add(tuft);
      }
      const beak = mesh(new THREE.ConeGeometry(0.09, 0.26, 6), '#f59e0b', 0.42, -0.12, 0); beak.rotation.z = -Math.PI / 2; g.add(beak);
      break;
    }
    case 'macaco': {
      g.add(mesh(new THREE.SphereGeometry(0.34, 14, 10), c));
      g.add(mesh(new THREE.SphereGeometry(0.24, 12, 10), '#f5d0a9', 0.2, -0.06, 0));
      for (const sd of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.13, 8, 8), c, -0.05, 0.08, 0.36 * sd));
      eyes(g, 0.36, 0.08, 0.12, 0.05);
      break;
    }
    case 'sapo': {
      const h = mesh(new THREE.SphereGeometry(0.34, 14, 10), c); h.scale.set(1, 0.72, 1.1); g.add(h);
      for (const sd of [-1, 1]) {
        g.add(mesh(new THREE.SphereGeometry(0.13, 10, 8), c, 0.1, 0.26, 0.2 * sd));
        g.add(mesh(new THREE.SphereGeometry(0.07, 8, 8), '#111827', 0.16, 0.32, 0.2 * sd));
      }
      break;
    }
    case 'cobra': {
      const h = mesh(new THREE.SphereGeometry(0.3, 12, 10), c); h.scale.set(1.4, 0.7, 0.95); g.add(h);
      eyes(g, 0.22, 0.12, 0.16, 0.06, '#facc15');
      const tongue = mesh(new THREE.BoxGeometry(0.42, 0.03, 0.06), '#dc2626', 0.62, -0.04, 0); tongue.name = 'tongue'; g.add(tongue);
      break;
    }
    case 'morcego': {
      g.add(mesh(new THREE.SphereGeometry(0.34, 14, 10), c));
      for (const sd of [-1, 1]) {
        const ear = mesh(new THREE.ConeGeometry(0.12, 0.44, 6), c, -0.05, 0.42, 0.18 * sd); ear.rotation.x = sd * 0.3; g.add(ear);
        const fang = mesh(new THREE.ConeGeometry(0.05, 0.26, 6), '#f8fafc', 0.3, -0.26, 0.12 * sd); fang.rotation.z = Math.PI; g.add(fang);
      }
      eyes(g, 0.28, 0.08, 0.14, 0.06, '#facc15');
      break;
    }
    case 'abacaxi-podre': {
      const body = mesh(new THREE.SphereGeometry(0.42, 16, 12), '#a16207'); body.scale.set(1, 1.3, 1); g.add(body);
      for (let i = 0; i < 6; i++) g.add(mesh(new THREE.SphereGeometry(0.11, 8, 8), i % 2 ? '#365314' : '#713f12', Math.sin(i * 2.4) * 0.34, Math.cos(i * 1.7) * 0.34, Math.cos(i * 2.4) * 0.34));
      for (let i = 0; i < 7; i++) { const leaf = mesh(new THREE.ConeGeometry(0.11, 0.72, 6), c, Math.cos(i) * 0.15, 0.72, Math.sin(i) * 0.15); leaf.rotation.set(Math.sin(i) * 0.7, 0, Math.cos(i) * 0.7); g.add(leaf); }
      eyes(g, 0.36, 0.08, 0.16, 0.07, '#dc2626');
      const mouth = mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 12, Math.PI), '#111827', 0.4, -0.22, 0); mouth.rotation.set(0, Math.PI / 2, 0); g.add(mouth);
      void a;
      break;
    }
  }
  return g;
}
function makeHybrid(info: MonsterInfo): THREE.Group {
  const g = new THREE.Group(); const c = info.bodyColor; const a = info.accent;
  let headAt: [number, number, number] = [0.75, 0.55, 0];
  switch (info.body) {
    case 'lagartixa': {
      const b = mesh(new THREE.SphereGeometry(0.42, 14, 10), c, 0, 0.38, 0); b.scale.set(1.7, 0.62, 0.85); g.add(b);
      const tail = mesh(new THREE.ConeGeometry(0.16, 1.15, 8), c, -1.05, 0.34, 0); tail.rotation.z = Math.PI / 2.15; tail.name = 'tail'; g.add(tail);
      legs4(g, c, 0.42, -0.45, 0.2, 0.4, 0.42); headAt = [0.82, 0.48, 0]; break;
    }
    case 'larva': {
      for (let i = 0; i < 5; i++) { const seg = mesh(new THREE.SphereGeometry(0.34 - Math.abs(i - 2) * 0.035, 12, 10), i % 2 ? a : c, 0.55 - i * 0.34, 0.34 + Math.sin(i * 1.4) * 0.05, 0); seg.name = `seg${i}`; g.add(seg); }
      headAt = [1.0, 0.45, 0]; break;
    }
    case 'mosca': case 'mosquito': {
      const b = mesh(new THREE.SphereGeometry(0.36, 14, 10), c); b.scale.set(1.45, 0.9, 0.9); g.add(b);
      wingPair(g, '#bfdbfe', 0.3, 0.85);
      for (let i = 0; i < 3; i++) legs4(g, '#111827', 0.3 - i * 0.3, 0.3 - i * 0.3, -0.3, 0.3, 0.5);
      headAt = [0.62, 0.12, 0]; break;
    }
    case 'aranha': {
      const b = mesh(new THREE.SphereGeometry(0.52, 16, 12), c); b.scale.set(1.15, 0.9, 1); g.add(b);
      g.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), a, -0.42, 0.22, 0));
      for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) {
        const leg = mesh(new THREE.CylinderGeometry(0.045, 0.035, 1.15, 6), c, 0.42 - i * 0.3, -0.28, 0.72 * sd);
        leg.rotation.x = sd * 0.95; leg.rotation.z = 0.5 - i * 0.32; leg.name = sd < 0 ? 'armL' : 'armR'; g.add(leg);
      }
      if (info.move === 'hang') {
        const thread = mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.4, 4), '#e5e7eb', -0.2, 2.0, 0); thread.castShadow = false; g.add(thread);
      }
      if (info.head === 'morcego') wingPair(g, a, 0.3, 1.5);
      headAt = [0.68, 0.05, 0]; break;
    }
    case 'sapo': {
      const b = mesh(new THREE.SphereGeometry(0.52, 16, 12), c, 0, 0.42, 0); b.scale.set(1.1, 0.78, 1.05); g.add(b);
      g.add(mesh(new THREE.SphereGeometry(0.36, 12, 10), '#bbf7d0', 0.28, 0.3, 0));
      legs4(g, c, 0.35, -0.4, 0.18, 0.48, 0.4); headAt = [0.62, 0.72, 0]; break;
    }
    case 'cobra': {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.15, 0.22, 0.3), new THREE.Vector3(-0.55, 0.2, -0.35), new THREE.Vector3(0.05, 0.24, 0.32), new THREE.Vector3(0.55, 0.55, 0), new THREE.Vector3(0.8, 0.95, 0)]);
      g.add(mesh(new THREE.TubeGeometry(curve, 24, 0.21, 9), c));
      for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(0.22, 0.045, 6, 14), a, -0.85 + i * 0.42, 0.23, (i % 2 ? -1 : 1) * 0.2));
      headAt = [0.95, 1.05, 0]; break;
    }
    case 'morcego': {
      g.add(mesh(new THREE.SphereGeometry(0.38, 14, 10), c));
      wingPair(g, a === '#c084fc' ? '#6d28d9' : c, 0.1, 1.25);
      headAt = [0.5, 0.12, 0]; break;
    }
    case 'macaco': case 'gorila': {
      const b = mesh(new THREE.SphereGeometry(0.55, 16, 12), c, 0, 0.75, 0); b.scale.set(1, 1.15, 0.9); g.add(b);
      for (const sd of [-1, 1]) {
        const arm = mesh(new THREE.CylinderGeometry(0.11, 0.09, 1.05, 8), c, -0.05, 0.78, 0.62 * sd);
        arm.rotation.x = sd * 0.5; arm.name = sd < 0 ? 'armL' : 'armR'; g.add(arm);
        g.add(mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.55, 8), c, 0, 0.25, 0.28 * sd));
      }
      headAt = [0.28, 1.55, 0]; break;
    }
    case 'onca': {
      const b = mesh(new THREE.SphereGeometry(0.5, 16, 12), c, 0, 0.62, 0); b.scale.set(1.65, 0.85, 0.85); g.add(b);
      for (let i = 0; i < 9; i++) g.add(mesh(new THREE.SphereGeometry(0.09, 7, 7), a, -0.65 + (i % 3) * 0.55, 0.72 + Math.sin(i * 2.2) * 0.22, (i % 2 ? 1 : -1) * 0.4));
      const tail = mesh(new THREE.CylinderGeometry(0.06, 0.045, 1.0, 7), c, -1.05, 0.85, 0); tail.rotation.z = 0.9; tail.name = 'tail'; g.add(tail);
      legs4(g, c, 0.55, -0.55, 0.3, 0.34, 0.62); headAt = [0.95, 0.78, 0]; break;
    }
    case 'escorpiao': {
      const b = mesh(new THREE.SphereGeometry(0.48, 14, 10), c, 0, 0.42, 0); b.scale.set(1.5, 0.65, 0.9); g.add(b);
      for (let i = 0; i < 4; i++) { const seg = mesh(new THREE.SphereGeometry(0.2 - i * 0.025, 10, 8), c, -0.75 - i * 0.24, 0.55 + i * 0.3, 0); g.add(seg); }
      const sting = mesh(new THREE.ConeGeometry(0.13, 0.5, 8), a, -1.72, 1.85, 0); sting.rotation.z = 0.7; sting.name = 'tail'; g.add(sting);
      for (const sd of [-1, 1]) {
        const claw = mesh(new THREE.SphereGeometry(0.3, 12, 10), c, 0.85, 0.42, 0.55 * sd); claw.scale.set(1.25, 0.7, 0.7); g.add(claw);
        const pincer = mesh(new THREE.ConeGeometry(0.14, 0.45, 7), a, 1.25, 0.5, 0.62 * sd); pincer.rotation.z = -Math.PI / 2; g.add(pincer);
      }
      legs4(g, c, 0.35, -0.4, 0.2, 0.45, 0.45); headAt = [0.72, 0.68, 0]; break;
    }
    case 'jacare': {
      const b = mesh(new THREE.SphereGeometry(0.52, 16, 12), c, 0, 0.42, 0); b.scale.set(2.0, 0.62, 0.95); g.add(b);
      for (let i = 0; i < 6; i++) { const scute = mesh(new THREE.ConeGeometry(0.13, 0.3, 5), a === '#facc15' ? '#365314' : a, 0.65 - i * 0.34, 0.78, 0); g.add(scute); }
      const tail = mesh(new THREE.ConeGeometry(0.3, 1.5, 8), c, -1.55, 0.38, 0); tail.rotation.z = Math.PI / 2.1; tail.name = 'tail'; g.add(tail);
      legs4(g, c, 0.62, -0.62, 0.2, 0.5, 0.45); headAt = [1.18, 0.62, 0]; break;
    }
  }
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.72, 24),
    new THREE.MeshBasicMaterial({ color: '#052e16', transparent: true, opacity: 0.28, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.04; blob.name = 'blobShadow';
  g.add(blob);
  const headScale: Partial<Record<MonsterInfo['head'], number>> = {
    mosquito: 1.4, leao: 0.82, 'abacaxi-podre': 0.78, aranha: 1.15, larva: 1.1,
  };
  const collar = mesh(new THREE.TorusGeometry(0.3, 0.1, 8, 16), a, headAt[0] - 0.18, headAt[1] - 0.08, headAt[2]);
  collar.rotation.y = Math.PI / 2; g.add(collar);
  const head = makeHead(info);
  head.scale.setScalar(headScale[info.head] ?? 1);
  head.position.set(headAt[0], headAt[1], headAt[2]);
  head.name = 'head';
  g.add(head);
  if (info.boss) {
    const aura = mesh(new THREE.TorusGeometry(1.05, 0.07, 8, 36), '#ef4444', 0, 0.08, 0);
    aura.rotation.x = Math.PI / 2; aura.castShadow = false; aura.name = 'bossAura';
    (aura.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#ef4444');
    (aura.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2;
    g.add(aura);
  }
  // Animais mais reais: escamas/pelo/rosetas, olhos com íris e pupila,
  // dentes, garras e asas com nervuras (teto de meshes por monstro).
  addAnimalRealism(g, info);
  // Superfícies reais: textura procedural por espécie (escama, pelo,
  // casca, pele úmida) com relevo, sobre o detalhe anatômico acima.
  applyMonsterRealism(g, info);
  g.name = 'monster';
  g.scale.setScalar(info.scale * (info.boss ? BOSS_SCALE : MONSTER_SCALE));
  return g;
}

function makeRobot(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.CapsuleGeometry(0.42, 0.55, 6, 14), '#cbd5e1', 0, 0.95, 0); g.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.3, 14, 14), '#38bdf8', 0, 0.92, 0.3); belly.scale.set(1, 1.15, 0.55); g.add(belly);
  const head = mesh(new THREE.SphereGeometry(0.42, 18, 18), '#e2e8f0', 0, 1.85, 0); g.add(head);
  const visor = mesh(new THREE.SphereGeometry(0.34, 18, 18), '#0f172a', 0, 1.88, 0.14); visor.scale.set(1.05, 0.72, 0.72); g.add(visor);
  for (const sx of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.075, 10, 10), '#22d3ee', sx * 0.15, 1.92, 0.42);
    (eye.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#22d3ee'); g.add(eye);
    const ear = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12), '#facc15', sx * 0.46, 1.85, 0);
    ear.rotation.z = Math.PI / 2; g.add(ear);
    const arm = new THREE.Group(); arm.name = sx < 0 ? 'robotArmL' : 'robotArmR'; arm.position.set(sx * 0.48, 1.25, 0);
    arm.add(mesh(new THREE.CapsuleGeometry(0.11, 0.42, 5, 10), '#94a3b8', sx * 0.08, -0.3, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.15, 10, 10), '#facc15', sx * 0.12, -0.62, 0));
    g.add(arm);
    g.add(mesh(new THREE.CapsuleGeometry(0.13, 0.3, 5, 10), '#94a3b8', sx * 0.2, 0.32, 0));
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.14, 0.44), '#334155', sx * 0.2, 0.07, 0.06));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), '#94a3b8', 0, 2.42, 0));
  const bulb = mesh(new THREE.SphereGeometry(0.13, 12, 12), '#f472b6', 0, 2.68, 0);
  (bulb.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#f472b6'); bulb.name = 'robotBulb'; g.add(bulb);
  const ring = mesh(new THREE.TorusGeometry(0.85, 0.05, 10, 36), '#22d3ee', 0, 0.06, 0);
  ring.rotation.x = Math.PI / 2; ring.name = 'robotRing';
  (ring.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#0891b2'); g.add(ring);
  return g;
}

function makeCollectible(): THREE.Group {
  // Mini-banana de verdade (mesma casca do herói), não um arco de toro.
  const g = new THREE.Group();
  const mini = new THREE.Mesh(bananaGeometry('#fde047', 18, 14),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, flatShading: true,
      emissive: new THREE.Color('#a16207'), emissiveIntensity: 0.35 }));
  mini.castShadow = true;
  mini.scale.setScalar(0.34);
  mini.position.set(-0.12, -0.34, 0);
  mini.rotation.z = 0.5;
  g.add(mini);
  const stem = mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.16, 6), '#4d7c0f', -0.26, 0.36, 0);
  stem.rotation.z = 0.9; g.add(stem);
  g.name = 'pickup';
  return g;
}

interface Enemy3D { group: THREE.Group; pos: Vec3; info: MonsterInfo; hp: number; maxHp: number; dir: number; minX: number; maxX: number; baseY: number; baseZ: number; phase: number; alive: boolean }
interface Shot { mesh: THREE.Mesh; vel: Vec3; life: number }
interface TrailDot { mesh: THREE.Mesh; life: number }
interface Pickup { group: THREE.Group; pos: Vec3; taken: boolean }

export default function Game3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const touchRef = useRef({ x: 0, z: 0, jump: false, fire: false });
  const commandRef = useRef<{ start?: number; pause?: boolean; rebuild?: boolean }>({});
  const modeRef = useRef<GameMode>('plataforma');
  const [mode, setMode] = useState<GameMode>('plataforma');
  const freezeRef = useRef(false);
  const bonusRef = useRef(0);
  const rpsPaidRef = useRef(0); // anti-farm: só 1ª vitória da sessão pontua
  const robotTimersRef = useRef<number[]>([]);
  const robotOpenRef = useRef(false);
  // Cena lunar interativa: comandos React -> loop 3D (entrar/sair da Lua,
  // decolagem e gesto/revelação do pedra-papel-tesoura com props 3D).
  const moonCmdRef = useRef<{ enter?: boolean; exit?: boolean; launchAt?: number; rpsShakeAt?: number; rpsReveal?: { player: RpsChoice; robot: RpsChoice } }>({});
  const [rpsPhase, setRpsPhase] = useState<'idle' | 'shake' | 'reveal'>('idle');
  const robotNearRef = useRef(false);
  const [robotOpen, setRobotOpen] = useState(false);
  const [robotStage, setRobotStage] = useState<'talk' | 'launch' | 'moon'>('talk');
  const [robotSays, setRobotSays] = useState(ROBOT_GREETING);
  const [rps, setRps] = useState<{ player?: RpsChoice; robot?: RpsChoice; wins: number; losses: number }>({ wins: 0, losses: 0 });
  const openRobot = () => { if (robotOpenRef.current) return; ultra().ensureStarted(); ultra().robot('greeting'); robotOpenRef.current = true; freezeRef.current = true; setRobotStage('talk'); setRobotSays(ROBOT_GREETING); setRobotOpen(true); };
  const closeRobot = () => {
    if (robotStage === 'moon') moonCmdRef.current.exit = true; // loop restaura a selva
    robotTimersRef.current.forEach((t) => window.clearTimeout(t)); robotTimersRef.current = []; robotOpenRef.current = false; freezeRef.current = false; setRobotOpen(false); setRobotStage('talk'); setRpsPhase('idle'); ultra().uiBack();
  };
  const goToMoon = () => {
    setRobotStage('launch'); setRobotSays('Segura firme! 3… 2… 1… decolando para a Lua! 🚀');
    moonCmdRef.current.launchAt = performance.now();
    ultra().ensureStarted(); ultra().moonTravel();
    robotTimersRef.current.push(window.setTimeout(() => {
      moonCmdRef.current.enter = true;
      freezeRef.current = false; // na Lua a banana anda e pula (gravidade baixa)
      setRobotStage('moon');
      setRobotSays('Chegamos! 🌙 Ande e pule na gravidade baixinha, colete as bananas lunares e venha jogar pedra, papel e tesoura comigo!');
    }, 2600));
  };
  const playRps = (choice: RpsChoice) => {
    if (rpsPhase === 'shake') return;
    const robot = robotChoiceFor(Math.random());
    setRpsPhase('shake');
    setRps((r) => ({ ...r, player: choice, robot: undefined }));
    setRobotSays('Pedra… papel… tesoura… JÁ! ✊✋✌️');
    moonCmdRef.current.rpsShakeAt = performance.now();
    [0, 1, 2].forEach((step) => robotTimersRef.current.push(window.setTimeout(() => ultra().rpsSuspense(step), step * 300)));
    robotTimersRef.current.push(window.setTimeout(() => {
      const outcome = rpsOutcome(choice, robot);
      if (outcome === 'vitoria' && rpsPaidRef.current < 250) { bonusRef.current += 250; rpsPaidRef.current += 250; }
      ultra().rpsReveal(outcome, choice); ultra().robot(outcome === 'vitoria' ? 'happy' : outcome === 'derrota' ? 'sad' : 'curious');
      setRps((r) => ({ player: choice, robot, wins: r.wins + (outcome === 'vitoria' ? 1 : 0), losses: r.losses + (outcome === 'derrota' ? 1 : 0) }));
      setRobotSays(outcome === 'vitoria' && rps.wins >= 1 ? 'Você venceu de novo! Os 250 pontos lunares da sessão já foram pagos — agora é pela honra! 🌙' : rpsLine(outcome, choice, robot));
      moonCmdRef.current.rpsReveal = { player: choice, robot };
      setRpsPhase('reveal');
    }, 980));
  };
  const chooseMode = (m: GameMode) => {
    if (m === modeRef.current) return;
    if (hud.status === 'paused' || hud.status === 'playing' || hud.status === 'countdown' || hud.status === 'stageClear') return; // trocar no pause curava/farmava
    modeRef.current = m; setMode(m); commandRef.current.rebuild = true;
  };
  const [hud, setHud] = useState<Hud>({ score: 0, bananas: 0, level: 1, hp: 3, status: 'idle', message: '', countdown: 0, introId: 0, progress: loadProgress(), mode: 'plataforma', robotNear: false, sidePct: 0, style: 0, rank: 'D', mult: 1, chaos: '' });
  const [skinId, setSkinId] = useState<string>(() => loadSkinId(loadProgress()));
  const skinRef = useRef(skinId);
  const [showSkins, setShowSkins] = useState(false);
  const [showMonsters, setShowMonsters] = useState(false);
  const chooseSkin = (id: string) => {
    if (!isUnlocked(skinById(id), hud.progress)) return;
    setSkinId(id); skinRef.current = id; saveSkinId(id);
    ultra().ensureStarted(); ultra().powerup();
  };
  const [showStages, setShowStages] = useState(false);
  // Introdução cinematográfica de abertura (pulável) + cartão de fase.
  const [bootIntro, setBootIntro] = useState(true);
  const [levelCard, setLevelCard] = useState(0);
  // ?play=N entra direto na fase (smoke visual e link compartilhável).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const play = Number(params.get('play'));
    if (play >= 1 && play <= 10) startGame(play);
    // ?moon=1: smoke direto da cena lunar (fase 2 -> robô -> decolagem -> Lua).
    if (params.get('moon') === '1') {
      startGame(2);
      window.setTimeout(() => openRobot(), 1700);
      window.setTimeout(() => goToMoon(), 2100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!bootIntro) return;
    const t = window.setTimeout(() => setBootIntro(false), 3400);
    return () => window.clearTimeout(t);
  }, [bootIntro]);
  useEffect(() => {
    if (!hud.introId) return;
    setLevelCard(hud.introId);
    const t = window.setTimeout(() => setLevelCard(0), 2300);
    return () => window.clearTimeout(t);
  }, [hud.introId]);
  // Sonoplastia premium procedural (ultraAudio): única fonte de SFX,
  // com ducking na trilha e o mesmo mudo do HUD. Zero assets.
  const ultraRef = useRef<UltraAudio | null>(null);
  const mutedRef = useRef(false);
  const ultra = (): UltraAudio => {
    if (!ultraRef.current) {
      ultraRef.current = new UltraAudio({ onDuck: (amount, dur) => soundtrackRef.current?.setDuck(amount, dur) });
      ultraRef.current.setMuted(mutedRef.current, false);
    }
    return ultraRef.current;
  };
  const prevStatusRef = useRef<Status>('idle');
  useEffect(() => {
    if (hud.status === 'countdown' && hud.countdown > 0) ultra().countdown(3 - hud.countdown);
    if (hud.status === 'playing' && prevStatusRef.current === 'countdown') ultra().go();
    prevStatusRef.current = hud.status;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hud.status, hud.countdown]);
  // Trilha procedural por cenário: encantada nas fases claras, macabra nas
  // sombrias e intensa no chefe. Começa no gesto de jogar (autoplay).
  const soundtrackRef = useRef<Soundtrack | null>(null);
  const [muted, setMuted] = useState(() => { try { return localStorage.getItem('banana-chase-muted') === '1'; } catch { return false; } });
  useEffect(() => {
    mutedRef.current = muted;
    soundtrackRef.current ??= new Soundtrack();
    soundtrackRef.current.setMuted(muted);
    ultraRef.current?.setMuted(muted, false); // mudo consistente: música + SFX + ambiente
    if (hud.status === 'countdown' || hud.status === 'playing') soundtrackRef.current.ensureStarted();
    soundtrackRef.current.setScene(hud.level, hud.status, { moon: robotStage === 'moon' });
  }, [hud.level, hud.status, muted, robotStage]);
  useEffect(() => () => { soundtrackRef.current?.dispose(); ultraRef.current?.dispose(); }, []);
  const toggleMuted = () => {
    const next = !muted;
    setMuted(next); mutedRef.current = next;
    try { localStorage.setItem('banana-chase-muted', next ? '1' : '0'); } catch { /* sem persistência, sem problema */ }
    soundtrackRef.current?.setMuted(next);
    ultraRef.current?.setMuted(next, false);
    if (!next) { ultra().ensureStarted(); ultra().uiClick(); }
  };
  const startGame = (atLevel: number) => {
    if (robotOpen) closeRobot();
    setBootIntro(false); setShowStages(false); setShowSkins(false); setShowMonsters(false);
    soundtrackRef.current ??= new Soundtrack();
    soundtrackRef.current.setMuted(muted);
    soundtrackRef.current.ensureStarted();
    soundtrackRef.current.setScene(atLevel, 'countdown');
    ultra().ensureStarted(); ultra().setMuted(muted, false);
    ultra().setAmbience(ambientSceneFor(atLevel, false), 0.6);
    ultra().checkpoint();
    commandRef.current.start = atLevel;
  };

  useEffect(() => {
    const mount = mountRef.current;
    bootStep('game:effect', { mount: !!mount, mountSize: mount ? [mount.clientWidth, mount.clientHeight] : null });
    if (!mount) { showFatal('O jogo não montou na tela', 'Elemento de montagem não encontrado.'); return; }
    const glInfo = checkWebGL();
    if (!glInfo.hasGL) { showFatal('Seu aparelho não liberou o gráfico 3D (WebGL)', 'Tente outro navegador ou ative a aceleração de hardware.'); return; }
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (err) {
      blog('warn', 'renderer:retry-sem-aa', String(err));
      try { renderer = new THREE.WebGLRenderer({ antialias: false }); }
      catch (err2) { showFatal('Não consegui iniciar o gráfico 3D', String((err2 as Error)?.message ?? err2)); return; }
    }
    bootStep('renderer:created', glInfo);
    // Qualidade adaptativa: celular começa leve (pixelRatio/sombra
    // menores) e o governador ajusta pelo FPS real — era o pixelRatio 2
    // + sombra suave 2048 que deixava o jogo lento no aparelho.
    const hints = {
      width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1,
      coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
      cores: navigator.hardwareConcurrency,
      memoryGb: (navigator as { deviceMemory?: number }).deviceMemory,
    };
    const governor = newGovernor(initialTier(hints), maxTierFor(hints));
    renderer.setPixelRatio(pixelRatioFor(governor.tier, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = shadowSizeFor(governor.tier) > 0;
    renderer.domElement.style.touchAction = 'none';
    renderer.shadowMap.type = shadowTypeForTier(governor.tier);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); blog('error', 'webgl:context-lost'); showFatal('O gráfico 3D foi interrompido pelo aparelho', 'Toque em Recarregar para voltar ao jogo.'); });
    renderer.domElement.addEventListener('webglcontextrestored', () => blog('info', 'webgl:context-restored'));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 260);
    // Primeira qualidade: cúpula de céu em gradiente com halo do sol,
    // ambiente PBR (PMREM) da paleta da fase e luz de contorno colorida
    // — o banho de luz vem do ambiente, então hemi/fill descem e o sol
    // vira a luz principal com sombra.
    scene.environmentIntensity = 0.55;
    const skyDome = makeSkyDome(new THREE.Vector3(8, 16, 7));
    scene.add(skyDome.mesh);
    let envTexture: THREE.Texture | null = null;
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#14532d', 0.7); scene.add(hemi);
    const fill = new THREE.DirectionalLight('#bae6fd', 0.4);
    fill.position.set(-9, 6, -8); scene.add(fill);
    const rim = new THREE.DirectionalLight('#6ee7b7', 0.9);
    rim.position.set(-6, 5, -11); scene.add(rim);
    const sun = new THREE.DirectionalLight('#fff7cc', 3.0);
    sun.position.set(8, 16, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(shadowSizeFor(governor.tier), shadowSizeFor(governor.tier));
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 45; scene.add(sun.target);
    scene.add(sun);

    let world = new THREE.Group(); scene.add(world);
    let appliedSkinId = skinRef.current;
    let hero = castAll(makeBananaHero(skinById(appliedSkinId))); scene.add(hero);
    let progress: SkinProgress = loadProgress();
    const bumpProgress = (patch: Partial<SkinProgress>): string => {
      const before = progress;
      progress = {
        totalBananas: Math.max(before.totalBananas, patch.totalBananas ?? 0),
        bestLevel: Math.max(before.bestLevel, patch.bestLevel ?? 1),
        wins: Math.max(before.wins, patch.wins ?? 0),
      };
      saveProgress(progress);
      const fresh = newlyUnlocked(before, progress);
      return fresh.length ? `🎉 Skin liberada: ${fresh.map((x) => `${x.emoji} ${x.name}`).join(', ')}!` : '';
    };
    const pineapple = castAll(makePineapple()); pineapple.scale.setScalar(PINEAPPLE_SCALE); scene.add(pineapple);
    // Chuva de folhas/confete 3D permanente: dá vida à introdução e ao jogo.
    const particleCount = 420;
    const particlePos = new Float32Array(particleCount * 3);
    const particleCol = new Float32Array(particleCount * 3);
    const palette = ['#facc15', '#34d399', '#f472b6', '#38bdf8', '#ffffff'].map((c) => new THREE.Color(c));
    for (let i = 0; i < particleCount; i++) {
      particlePos.set([(Math.random() - 0.5) * 34, Math.random() * 14, (Math.random() - 0.5) * 18 - 2], i * 3);
      const c = palette[i % palette.length];
      particleCol.set([c.r, c.g, c.b], i * 3);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(particleCol, 3));
    const particles = new THREE.Points(particleGeo, new THREE.PointsMaterial({ size: 0.16, map: softDotTexture(), vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false }));
    scene.add(particles);

    let status: Status = 'idle';
    let level = 1, score = 0, bananas = 0, hp = 3, invuln = 0, fireCooldown = 0, stageTimer = 0, time = 0;
    let introTimer = 0, introId = 0; // contagem 3-2-1-VAI + cartão de introdução da fase
    let boxes: Box3D[] = [];
    let robotGroup: THREE.Group | null = null;
    let robotPos: Vec3 | null = null;
    // Cena lunar interativa (pedido do Odair: cena completa, não só texto)
    let onMoon = false;
    let moonGroup: THREE.Group | null = null;
    let moonPickups: Pickup[] = [];
    let rocketGroup: THREE.Group | null = null;
    let rpsProps: THREE.Group[] = [];
    let savedJungle: { boxes: Box3D[]; pos: Vec3; robotPos: Vec3 | null } | null = null;
    let enemies: Enemy3D[] = [];
    let pickups: Pickup[] = [];
    let shots: Shot[] = [];
    const trailGeo = new THREE.SphereGeometry(0.09, 8, 8);
    let trail: TrailDot[] = [];
    let facing = new THREE.Vector2(1, 0);
    let runPhase = 0; let coinCombo = 0; let coinComboAt = -9; let skidWas = false;
    // Animação suave: pose aplicada amortecida, pesos chão/ar e
    // derrapagem contínuos, squash de pouso em mola (repique),
    // antecipação do pulo, casca/talo em follow-through e giro do
    // corpo pelo caminho curto (antes: tudo trocava num quadro só).
    let poseState: HeroPose | null = null;
    let airBlend = 0; let skidBlend = 0; let anticipation = 0;
    let facingAngle = 0;
    const landSpring: Spring = { x: 0, v: 0 };
    const peelSpring: Spring = { x: 0, v: 0 };
    let stepAcc = 0; let stepSide: -1 | 1 = 1; let stompChain = 0; let stompAt = -9; let audioTickAt = -9; let lastAmbientKey = '';
    let chaos = newChaos(1); // Estilo + Eventos do Caos (chaos.ts)
    let yaw = 0;
    const player: PlayerState = { pos: { x: -8.6, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, onGround: true, coyote: 0, jumpBuffer: 0 };
    const targetPos: Vec3 = { x: 8.4, y: 0, z: 0 };
    let lastHud = ''; let lastMessage = '';

    let lastEmitAt = 0; let messageAt = -99;
    const emit = (message?: string, force = false) => {
      // Sem mensagem nova, no máximo 10x/s — mas transição de status
      // (pausa!) força: o throttle engolia a pausa e o HUD travava.
      if (!force && message === undefined && time - lastEmitAt < 0.1) return;
      lastEmitAt = time;
      if (message !== undefined) { lastMessage = message; messageAt = time; }
      if (lastMessage && time - messageAt > 4.5) lastMessage = '';
      const boss = enemies.find((e) => e.info.boss && e.alive);
      const next: Hud = { score, bananas, level, hp, bossHp: boss?.hp, bossName: boss ? `${boss.info.emoji} ${boss.info.name}` : undefined, bossMax: boss?.maxHp, status, message: lastMessage, countdown: status === 'countdown' ? Math.max(1, Math.ceil(introTimer / 0.45)) : 0, introId, progress, mode: modeRef.current, robotNear: robotNearRef.current, sidePct: Math.round(sideProgress(player.pos.x) * 50) * 2, style: Math.round(chaos.style), rank: rankFor(chaos.style).letter, mult: rankFor(chaos.style).multiplier, chaos: chaos.event ? `${chaos.event.emoji} ${chaos.event.name} · ${Math.ceil(chaos.eventLeft)}s` : '' };
      const key = JSON.stringify(next);
      if (key !== lastHud) { lastHud = key; setHud(next); }
    };

    // Pontos com Estilo: rank + evento multiplicam; a ação enche o
    // medidor e pode disparar um Evento do Caos anunciado na tela.
    const award = (base: number, action: StyleAction): number => {
      const pts = styledPoints(chaos, base, action);
      score += pts;
      const ev = registerStyle(chaos, action);
      if (ev) { ultra().powerup(); emit(`${ev.emoji} EVENTO DO CAOS: ${ev.name}! ${ev.description}`); }
      return pts;
    };

    function enterMoon() {
      if (onMoon) return;
      onMoon = true;
      savedJungle = { boxes, pos: { ...player.pos }, robotPos: robotPos ? { ...robotPos } : null };
      boxes = MOON_BOXES;
      world.visible = false;
      pineapple.visible = false;
      skyDome.mesh.visible = false;
      scene.background = new THREE.Color('#050816');
      scene.fog = new THREE.Fog('#0b1026', 30, 95);
      hemi.color.set('#bfdbfe'); hemi.groundColor.set('#334155');
      rim.color.set('#93c5fd');
      if (!moonGroup) {
        moonGroup = makeMoonScene();
        scene.add(moonGroup);
        moonPickups = MOON_PICKUPS.map((pos) => {
          const group = makeCollectible();
          group.position.set(pos.x, pos.y, pos.z);
          moonGroup!.add(group);
          return { group, pos: { ...pos }, taken: false };
        });
      }
      moonGroup.visible = true;
      for (const pk of moonPickups) { pk.taken = false; pk.group.visible = true; }
      player.pos = { ...MOON_SPAWN }; player.vel = { x: 0, y: 0, z: 0 }; player.onGround = true;
      facing.set(1, 0);
      if (robotGroup) {
        robotPos = { ...MOON_ROBOT_POS };
        scene.attach(robotGroup); // sai do world escondido para a cena lunar
        robotGroup.position.set(robotPos.x, robotPos.y, robotPos.z);
      }
      if (rocketGroup) { rocketGroup.visible = false; }
      emit('🌙 Na Lua! Gravidade baixinha: pule alto e colete as bananas lunares!');
    }
    function exitMoon() {
      if (!onMoon) return;
      onMoon = false;
      if (moonGroup) moonGroup.visible = false;
      for (const prop of rpsProps) { scene.remove(prop); }
      rpsProps = [];
      world.visible = true;
      pineapple.visible = level < 10;
      skyDome.mesh.visible = true;
      if (savedJungle) {
        boxes = savedJungle.boxes;
        player.pos = { ...savedJungle.pos };
        if (robotGroup && savedJungle.robotPos) {
          robotPos = { ...savedJungle.robotPos };
          world.attach(robotGroup);
          robotGroup.position.set(robotPos.x, robotPos.y, robotPos.z);
        }
      }
      player.vel = { x: 0, y: 0, z: 0 };
      const info = LEVELS[level - 1];
      const palette = paletteForLevel(info);
      scene.background = palette.horizon.clone();
      scene.fog = new THREE.Fog(palette.fog, 48, 120);
      hemi.color.copy(palette.horizon); hemi.groundColor.copy(palette.ground);
      rim.color.copy(palette.rim);
      emit('De volta à selva! 🌿');
    }

    function buildStage(nextLevel: number) {
      endChaosEvent(chaos); // física do evento não vaza para a próxima fase
      if (onMoon) exitMoon();
      level = nextLevel; // bestLevel só ao concluir fase (abrir no seletor não desbloqueia skin)
      const info = LEVELS[level - 1];
      const palette = paletteForLevel(info);
      scene.background = palette.horizon.clone();
      scene.fog = new THREE.Fog(palette.fog, 48, 120);
      skyDome.update(palette);
      envTexture?.dispose();
      envTexture = makeEnvironment(renderer, palette);
      scene.environment = envTexture;
      hemi.color.copy(palette.horizon);
      hemi.groundColor.copy(palette.ground);
      rim.color.copy(palette.rim);
      scene.remove(world);
      world.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (!isCachedMat(o.material as THREE.Material)) (o.material as THREE.Material).dispose(); } });
      world = new THREE.Group(); scene.add(world);
      boxes = modeRef.current === 'plataforma' ? sideBoxes(boxesForLevel(info.platforms)) : boxesForLevel(info.platforms);
      enemies = []; pickups = []; shots = []; trail = [];
      player.pos = { x: -8.6, y: 0, z: 0 }; player.vel = { x: 0, y: 0, z: 0 }; player.onGround = true; invuln = 0;

      // Chão distante, colinas e nuvens: fundo com profundidade, não vazio.
      const far = mesh(new THREE.CircleGeometry(75, 40), level >= 8 ? info.ground : '#86d98a', 0, -2.4, -8);
      far.rotation.x = -Math.PI / 2; far.castShadow = false; world.add(far);
      let seed = level * 9973;
      const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 7; i++) {
        const hill = mesh(new THREE.SphereGeometry(3.2 + rand() * 2.6, 18, 12), level >= 8 ? '#365314' : '#16a34a',
          -20 + i * 6.5 + rand() * 3, -4.2, -19 - rand() * 6);
        hill.scale.y = 0.55; hill.castShadow = false; world.add(hill);
      }
      for (let i = 0; i < 6; i++) {
        const cloud = new THREE.Group();
        const cx = -18 + rand() * 36, cy = 8.5 + rand() * 4;
        for (let j = 0; j < 4; j++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9 + rand() * 0.9, 14, 12),
            new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 }));
          puff.position.set(j * 1.15 - 1.7, rand() * 0.4, 0);
          puff.scale.y = 0.55; cloud.add(puff);
        }
        cloud.position.set(cx, cy, -16 - rand() * 8); world.add(cloud);
      }
      // Plataformas: terra com estratos, topo de grama com borda clara e
      // tufos — bloco de terra legível, não caixa chapada.
      for (const b of boxes) {
        const base = mesh(new THREE.BoxGeometry(b.w, b.h + 1.4, b.d), info.platform, b.cx, b.top - (b.h + 1.4) / 2 - 0.18, b.cz);
        world.add(base);
        for (let i = 0; i < 3; i++) {
          const strata = mesh(new THREE.BoxGeometry(b.w + 0.04, 0.1, b.d + 0.04),
            i % 2 ? '#4a3f2a' : '#5d4f35', b.cx, b.top - 0.48 - i * 0.34, b.cz);
          strata.castShadow = false; world.add(strata);
        }
        const top = mesh(new THREE.BoxGeometry(b.w + 0.16, 0.24, b.d + 0.16), level >= 6 ? info.accent : '#22c55e', b.cx, b.top - 0.12, b.cz);
        world.add(top);
        const lip = mesh(new THREE.BoxGeometry(b.w + 0.22, 0.09, 0.16), level >= 6 ? '#fde68a' : '#4ade80', b.cx, b.top - 0.045, b.cz + b.d / 2 + 0.05);
        lip.castShadow = false; world.add(lip);
        const tufts = Math.max(2, Math.floor(b.w / 1.6));
        for (let i = 0; i < tufts; i++) {
          const tuft = mesh(new THREE.ConeGeometry(0.09, 0.26, 5), i % 2 ? '#16a34a' : '#22c55e',
            b.cx + (rand() - 0.5) * Math.max(1, b.w - 0.8), b.top + 0.12, b.cz + (rand() - 0.5) * (b.d - 0.7));
          tuft.rotation.z = (rand() - 0.5) * 0.5; tuft.castShadow = false; world.add(tuft);
        }
      }
      // Diorama plataforma 3D (referência do Odair): fundo em camadas
      // pastel, nuvens fofas, árvore-herói florida, tronco de bambu,
      // blocos ao fundo, grama recortada e primeiro plano na base.
      buildWonderWorld(world, boxes, { level, accent: info.accent, platformMode: modeRef.current === 'plataforma', rand });
      // Selva: palmeiras de bananeira e copas redondas (antes: pinheiros
      // de Natal em cone, que não combinavam com o tema).
      for (let i = 0; i < 18; i++) {
        const x = -19 + rand() * 38, z = -10.5 - rand() * 7, sc = 0.58 + rand() * 0.5;
        const tree = new THREE.Group();
        const trunk = mesh(new THREE.CylinderGeometry(0.14, 0.26, 2.4, 7), '#713f12', 0, 1.2, 0);
        trunk.rotation.z = (rand() - 0.5) * 0.22; tree.add(trunk);
        if (i % 2 === 0) {
          for (let j = 0; j < 7; j++) {
            const a = (j / 7) * Math.PI * 2;
            const frond = mesh(new THREE.ConeGeometry(0.3, 2.1, 5), j % 2 ? '#15803d' : '#16a34a',
              Math.cos(a) * 0.95, 2.75, Math.sin(a) * 0.95);
            frond.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
            frond.scale.z = 0.32; tree.add(frond);
          }
          tree.add(mesh(new THREE.SphereGeometry(0.22, 10, 8), '#facc15', 0.25, 2.25, 0.15));
        } else {
          for (let j = 0; j < 4; j++) {
            const blob = mesh(new THREE.SphereGeometry(0.95 - j * 0.14, 12, 10),
              ['#15803d', '#16a34a', '#166534', '#22c55e'][j],
              (rand() - 0.5) * 1.1, 2.7 + j * 0.42, (rand() - 0.5) * 1.1);
            tree.add(blob);
          }
        }
        tree.position.set(x, -2.4, z); tree.scale.setScalar(sc); world.add(tree);
      }
      for (let i = 0; i < 8; i++) {
        const rock = mesh(new THREE.DodecahedronGeometry(0.28 + rand() * 0.4, 0), '#78716c',
          -14 + rand() * 28, -2.15, -6.5 - rand() * 4);
        rock.rotation.set(rand() * 3, rand() * 3, rand() * 3); world.add(rock);
      }
      for (let i = 0; i < 14; i++) {
        const b = boxes[Math.floor(rand() * boxes.length)];
        const fx = b.cx + (rand() - 0.5) * Math.max(1, b.w - 1);
        const fz = b.cz + (rand() - 0.5) * Math.max(0.6, b.d - 0.9);
        const stemF = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 5), '#15803d', fx, b.top + 0.15, fz);
        stemF.castShadow = false; world.add(stemF);
        const headF = mesh(new THREE.SphereGeometry(0.11, 8, 8), ['#f472b6', '#facc15', '#ffffff'][i % 3], fx, b.top + 0.34, fz);
        headF.scale.y = 0.75; headF.castShadow = false; world.add(headF);
      }
      // Bananas coletáveis sobre as plataformas.
      for (const b of boxes) {
        const n = Math.max(1, Math.floor(b.w / 3));
        for (let i = 0; i < n; i++) {
          const pos = { x: b.cx - b.w / 2 + (i + 1) * (b.w / (n + 1)), y: b.top + 0.75, z: modeRef.current === 'plataforma' ? 0 : b.cz + ((i % 2) ? 1 : -1) * 0.8 };
          const group = makeCollectible(); group.position.set(pos.x, pos.y, pos.z);
          world.add(group); pickups.push({ group, pos, taken: false });
        }
      }
      // Inimigos: monstros híbridos (corpo + cabeça mesclados) e chefões.
      const roster = rosterForLevel(level, enemyCountForLevel(level) + (bossForLevel(level) && level < 10 ? 1 : 0));
      roster.forEach((info, i) => {
        const b = boxes[1 + (i % Math.max(1, boxes.length - 1))] || boxes[0];
        const group = castAll(makeHybrid(info));
        const pos = info.boss
          ? { x: findClearGroundX(boxes, 5.5, 0, 0.45), y: info.spawnLift, z: 0 }
          : { x: Math.max(-8, Math.min(8.5, b.cx + (rand() - 0.5) * Math.max(1, b.w - 2))), y: b.top + info.spawnLift, z: b.cz };
        if (Math.abs(pos.x - player.pos.x) < 3) pos.x += 4;
        group.position.set(pos.x, pos.y, pos.z); world.add(group);
        enemies.push({ group, pos, info, hp: info.hp, maxHp: info.hp, dir: i % 2 ? 1 : -1, minX: info.boss ? -8.5 : b.cx - b.w / 2 + 0.7, maxX: info.boss ? 8.8 : b.cx + b.w / 2 - 0.7, baseY: pos.y, baseZ: pos.z, phase: rand() * 6.28, alive: true });
      });
      // Bandeira da chegada (fim da pista, à direita) + robô lunar em alguns cenários.
      const pole = mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 10), '#e2e8f0', FLAG_X, 1.35, 0); world.add(pole);
      const flag = mesh(new THREE.BoxGeometry(0.95, 0.58, 0.06), '#facc15', FLAG_X + 0.52, 2.35, 0); flag.name = 'goalFlag'; world.add(flag);
      world.add(mesh(new THREE.SphereGeometry(0.13, 12, 12), '#f472b6', FLAG_X, 2.8, 0));
      robotGroup = null; robotPos = null; robotNearRef.current = false;
      if (robotInLevel(level)) {
        robotGroup = castAll(makeRobot()); robotGroup.scale.setScalar(ROBOT_SCALE);
        const rz = modeRef.current === 'plataforma' ? 0 : 1.9;
        robotPos = { x: findClearGroundX(boxes, ROBOT_X, rz, 0.45), y: 0, z: rz };
        robotGroup.position.set(robotPos.x, robotPos.y, robotPos.z);
        world.add(robotGroup);
      }
      player.pos = { x: -8.6, y: 0, z: 0 }; player.vel = { x: 0, y: 0, z: 0 }; player.onGround = true;
      targetPos.x = findClearGroundX(boxes, 8.4, 0, 0.45); targetPos.y = 0; targetPos.z = 0;
      pineapple.visible = level < 10;
      // Objetos reais: grama/terra nas plataformas, casca nos troncos,
      // folha nas copas, pedra nas rochas, tecido na bandeira, metal
      // no mastro e no robô (monstros e coletáveis ficam de fora).
      applyObjectRealism(world);
      polishMaterials(world, renderer.capabilities.getMaxAnisotropy());
      polishMaterials(hero, renderer.capabilities.getMaxAnisotropy());
      polishMaterials(pineapple, renderer.capabilities.getMaxAnisotropy());
      // Cenário parado não recalcula matriz todo frame (monstros,
      // coletáveis, robô e bandeira continuam animando).
      const freezeWalk = (o: THREE.Object3D, animated: boolean) => {
        const nowAnimated = animated || o.name === 'monster' || o.name === 'pickup' || o === robotGroup || o.name === 'goalFlag';
        if (!nowAnimated) { o.updateMatrix(); o.matrixAutoUpdate = false; }
        for (const child of o.children) freezeWalk(child, nowAnimated);
      };
      freezeWalk(world, false);
      hp = Math.min(3, hp + 1);
      emit(`${info.name} — ${info.subtitle}`);
    }

    function start(atLevel = 1) {
      score = 0; bananas = 0; hp = 3; chaos = newChaos(atLevel * 7919 + 13);
      buildStage(atLevel);
      // Introdução da fase: cartão + contagem 3-2-1 com câmera varrendo a cena.
      introId += 1; introTimer = 1.35; status = 'countdown'; yaw = -0.9;
      emit();
    }

    function damage(fromX: number) {
      if (invuln > 0 || status !== 'playing') return;
      hp -= 1; invuln = 1.1; ultra().hurt(); hurtStyle(chaos); // dano quebra o ritmo
      player.vel.y = 6;
      const kx = player.pos.x + (player.pos.x < fromX ? -0.8 : 0.8);
      const intoWall = boxes.some((b) => b.top > player.pos.y + 0.35 && Math.abs(kx - b.cx) < b.w / 2 + 0.42 && Math.abs(player.pos.z - b.cz) < b.d / 2 + 0.42);
      if (!intoWall) player.pos.x = Math.max(-10.4, Math.min(10.4, kx));
      if (hp <= 0) { status = 'gameOver'; ultra().defeat(); ultra().setAmbience('off'); emit('Os monstros híbridos venceram desta vez.'); }
      else emit('Ai! Restam ' + hp + ' corações.');
    }

    const resize = () => {
      const w = mount.clientWidth || window.innerWidth, h = mount.clientHeight || window.innerHeight;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize(); window.addEventListener('resize', resize);
    const applyTier = (tier: QualityTier) => {
      renderer.setPixelRatio(pixelRatioFor(tier, window.devicePixelRatio || 1));
      const shadowType = shadowTypeForTier(tier);
      if (renderer.shadowMap.type !== shadowType) {
        renderer.shadowMap.type = shadowType;
        scene.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) m.needsUpdate = true;
          }
        });
      }
      const size = shadowSizeFor(tier);
      renderer.shadowMap.enabled = size > 0;
      sun.castShadow = size > 0;
      if (size > 0 && sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      resize();
      blog('info', 'perf:tier', { tier });
    };
    blog('info', 'canvas:size', { mount: [mount.clientWidth, mount.clientHeight], window: [innerWidth, innerHeight] });
    try { buildStage(1); } catch (err) { showFatal('Falha ao montar a fase 1', String((err as Error)?.stack ?? err).slice(0, 800)); return; }
    bootStep('stage:built');
    status = 'idle'; emit();
    // Câmera já nasce no enquadramento afastado (antes nascia na origem,
    // dentro da plataforma, e o lerp levava segundos para sair — era
    // parte do "jogo gigante" nos primeiros instantes).
    const initialFrame = sideCameraFrame(player.pos, 1, 0, camera.aspect || 1);
    camera.position.set(initialFrame.camX, initialFrame.camY, initialFrame.camZ);
    camera.lookAt(initialFrame.lookX, initialFrame.lookY, 0);

    let dragging = false, lastPointerX = 0;
    const onPointerDown = (e: PointerEvent) => { dragging = true; lastPointerX = e.clientX; };
    const onPointerMove = (e: PointerEvent) => { if (dragging && modeRef.current !== 'plataforma') { yaw -= (e.clientX - lastPointerX) * 0.005; lastPointerX = e.clientX; } };
    const onPointerUp = () => { dragging = false; };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const clock = new THREE.Clock();
    let raf = 0; let frameCount = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const rawDt = clock.getDelta();
      const dt = clampDt(rawDt); // mesmo teto p/ jogador e inimigos
      frameCount += 1;
      const tierChange = (status === 'playing' || status === 'countdown') && !freezeRef.current ? governorStep(governor, rawDt * 1000, rawDt) : null;
      if (tierChange !== null) applyTier(tierChange);
      // Nível leve: sombra atualiza em frames alternados (metade do custo).
      renderer.shadowMap.autoUpdate = governor.tier > 0;
      time += dt;
      if (commandRef.current.start) { const l = commandRef.current.start; commandRef.current.start = undefined; start(l); }
      if (commandRef.current.pause) { commandRef.current.pause = false; if (status === 'playing' && !robotOpenRef.current) status = 'paused'; else if (status === 'paused') status = 'playing'; emit(undefined, true); }
      if (commandRef.current.rebuild) { commandRef.current.rebuild = false; buildStage(level); emit(modeRef.current === 'plataforma' ? 'Modo plataforma: avance para a direita até a bandeira! 🏁' : 'Modo 3D livre: ande em todas as direções!'); }
      if (bonusRef.current) { score += bonusRef.current; bonusRef.current = 0; emit('Pontos lunares do robô adicionados! 🌙'); }
      if (moonCmdRef.current.enter) { moonCmdRef.current.enter = false; enterMoon(); }
      if (moonCmdRef.current.exit) { moonCmdRef.current.exit = false; exitMoon(); }
      if (moonCmdRef.current.rpsShakeAt) {
        moonCmdRef.current.rpsShakeAt = undefined;
        for (const prop of rpsProps) scene.remove(prop);
        rpsProps = [makeRpsProp('pedra'), makeRpsProp('pedra')];
        for (const prop of rpsProps) scene.add(prop);
      }
      if (moonCmdRef.current.rpsReveal) {
        const reveal = moonCmdRef.current.rpsReveal; moonCmdRef.current.rpsReveal = undefined;
        for (const prop of rpsProps) scene.remove(prop);
        rpsProps = [makeRpsProp(reveal.player), makeRpsProp(reveal.robot)];
        for (const prop of rpsProps) scene.add(prop);
      }

      if (status === 'stageClear') {
        stageTimer -= dt;
        if (stageTimer <= 0) {
          bumpProgress({ bestLevel: Math.min(10, level + 1) });
          buildStage(level + 1);
          introId += 1; introTimer = 1.35; status = 'countdown'; yaw = -0.9; emit();
        }
      }
      if (status === 'countdown') {
        introTimer -= dt;
        yaw += dt * (0.9 / 1.35); // varredura cinematográfica até alinhar atrás do herói
        emit();
        if (introTimer <= 0) { status = 'playing'; yaw = 0; emit('VAI! Capture o abacaxi!'); }
      }
      // Partículas caem e giram sempre (introdução e jogo).
      particles.rotation.y = time * 0.03;
      particles.position.y = -((time * 0.55) % 3);
      particles.visible = !onMoon && status !== 'playing' && status !== 'paused';

      if (status === 'playing' && !freezeRef.current) {
        const k = keysRef.current;
        let ix = ((k['d'] || k['arrowright']) ? 1 : 0) - ((k['a'] || k['arrowleft']) ? 1 : 0) + touchRef.current.x;
        let iz = (modeRef.current === 'plataforma' && !onMoon) ? 0 : ((k['s'] || k['arrowdown']) ? 1 : 0) - ((k['w'] || k['arrowup']) ? 1 : 0) + touchRef.current.z;
        ix = Math.max(-1, Math.min(1, ix)); iz = Math.max(-1, Math.min(1, iz));
        // Plataforma (fora da Lua): eixo fixo — yaw invisível invertia
        // os controles. Livre/Lua: relativo à câmera (arrastar ou Q/E).
        let rx = ix, rz = iz;
        if (modeRef.current !== 'plataforma' || onMoon) {
          if (k['q']) yaw += dt * 1.8;
          if (k['e']) yaw -= dt * 1.8;
          const cos = Math.cos(yaw), sin = Math.sin(yaw);
          rx = ix * cos - iz * sin; rz = ix * sin + iz * cos;
        } else yaw = 0;
        const jumpHeld = !!(k[' '] || k['space'] || touchRef.current.jump);
        const jumpPressed = jumpHeld && !(animate as any)._jumpWas;
        (animate as any)._jumpWas = jumpHeld;
        stepPlayer(player, { x: rx, z: rz, jumpPressed, jumpHeld }, boxes, dt, onMoon ? MOON_PHYSICS : chaosEffects(chaos).physics);
        const surface = surfaceFor(level, onMoon, player.pos.y);
        const hSpeedNow = Math.hypot(player.vel.x, player.vel.z);
        if (player.justJumped) { anticipation = 1; ultra().jump({ velocity: Math.max(4, player.vel.y) }); }
        if (player.bumpedHead) ultra().bump();
        if (player.justLanded) { landSpring.x = landingSquash(player.justLanded); landSpring.v = 0; if (player.justLanded > 2.8) ultra().land({ fallSpeed: player.justLanded, surface }); stepAcc = strideLength(hSpeedNow) * 0.55; }
        if (player.skidding && !skidWas) ultra().skid({ speed: hSpeedNow, surface });
        skidWas = !!player.skidding;
        // Passos por superfície/velocidade: distância acumulada abre a
        // passada correndo; pé alterna o pan. Sem passo no ar/parado.
        if (player.onGround && hSpeedNow > 0.9 && !player.skidding) {
          stepAcc += hSpeedNow * dt;
          if (stepAcc >= strideLength(hSpeedNow)) {
            stepAcc = 0; stepSide = stepSide === 1 ? -1 : 1;
            ultra().step({ surface, speed: hSpeedNow, side: stepSide });
          }
        } else if (!player.onGround) stepAcc = Math.max(stepAcc, strideLength(hSpeedNow) * 0.5);
        if (modeRef.current === 'plataforma' && !onMoon) { player.pos.z = 0; player.vel.z = 0; }
        if (Math.hypot(rx, rz) > 0.1) facing.set(rx, rz).normalize();
        if (player.pos.y < -3) {
          if (onMoon) { player.pos = { ...MOON_SPAWN, y: 0.2 }; player.vel.y = 0; emit('A gravidade lunar te trouxe de volta! 🌙'); }
          else { ultra().fall(); hp -= 1; invuln = 1; player.pos = { x: -8.6, y: 0.2, z: 0 }; player.vel.x = 0; player.vel.z = 0; player.vel.y = 0; if (hp <= 0) { status = 'gameOver'; ultra().defeat(); } emit('Você caiu!'); }
        }

        invuln = Math.max(0, invuln - dt);
        fireCooldown = Math.max(0, fireCooldown - dt);
        const chaosEnded = tickChaos(chaos, dt);
        if (chaosEnded) emit(`${chaosEnded.emoji} ${chaosEnded.name} acabou. Encha o Estilo de novo!`);
        if (chaosEffects(chaos).invulnerable) invuln = Math.max(invuln, 0.25);
        if (!onMoon && (k['f'] || k['shift'] || touchRef.current.fire) && fireCooldown === 0) {
          fireCooldown = 0.3; ultra().shoot();
          const s = makeShot(skinById(appliedSkinId));
          s.position.set(player.pos.x + facing.x * 0.55, player.pos.y + 0.85, player.pos.z + facing.y * 0.55);
          world.add(s);
          shots.push({ mesh: s, vel: { x: facing.x * 15, y: 0.4, z: facing.y * 15 }, life: 1.6 });
        }
        for (const shot of shots) {
          shot.life -= dt;
          shot.mesh.rotation.x += dt * 14; shot.mesh.rotation.y += dt * 11;
          // Rastro luminoso da skin: geometria compartilhada e um ponto
          // a cada 2 frames (antes: geometria+material novos por frame,
          // nunca descartados — vazamento e GC no meio do jogo).
          if (frameCount % 2 === 0) {
            const dot = mesh(trailGeo, skinById(appliedSkinId).colors.trail,
              shot.mesh.position.x, shot.mesh.position.y, shot.mesh.position.z);
            dot.castShadow = false; dot.receiveShadow = false;
            (dot.material as THREE.MeshStandardMaterial).transparent = true;
            (dot.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(skinById(appliedSkinId).colors.trail);
            world.add(dot); trail.push({ mesh: dot, life: 0.32 });
          }
          shot.mesh.position.x += shot.vel.x * dt;
          shot.mesh.position.y += shot.vel.y * dt;
          shot.mesh.position.z += shot.vel.z * dt;
          const sp = { x: shot.mesh.position.x, y: shot.mesh.position.y, z: shot.mesh.position.z };
          if (boxes.some((b) => sp.y < b.top && sp.y > b.top - Math.max(b.h, 2.2) && Math.abs(sp.x - b.cx) < b.w / 2 && Math.abs(sp.z - b.cz) < b.d / 2)) shot.life = 0;
          for (const e of enemies) {
            if (shot.life <= 0) break;
            if (!e.alive) continue;
            const center = { x: e.pos.x, y: e.pos.y + e.info.centerY * e.info.scale * (e.info.boss ? BOSS_SCALE : MONSTER_SCALE), z: e.pos.z };
            if (distance3D(sp, center) < e.info.radius * (e.info.boss ? BOSS_SCALE : MONSTER_SCALE) + 0.25) {
              shot.life = 0; e.hp -= 1; if (e.info.boss) ultra().bossHit(); else ultra().hit();
              e.group.position.x += facing.x * 0.25;
              if (e.hp <= 0) {
                e.alive = false; e.group.visible = false;
                const pts = award(e.info.score, 'shotKill');
                if (level >= 10 && e.info.boss) { status = 'win'; ultra().victory(); ultra().setAmbience('off'); const unlockedMsg = bumpProgress({ wins: progress.wins + 1 }); emit(unlockedMsg || `${e.info.name} derrotado!`); }
                else emit(`${e.info.emoji} ${e.info.name} derrotado! +${pts}`);
              } else { registerStyle(chaos, 'bossHit'); emit(`${e.info.emoji} ${e.info.name} atingido! HP ${e.hp}/${e.maxHp}`); }
            }
          }
          if (shot.life <= 0) { world.remove(shot.mesh); shot.mesh.geometry.dispose(); (shot.mesh.material as THREE.Material).dispose(); }
        }
        shots = shots.filter((s) => s.life > 0);
        for (const t of trail) {
          t.life -= dt;
          t.mesh.scale.setScalar(Math.max(0.05, t.life / 0.32));
          (t.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, t.life / 0.32) * 0.8;
          if (t.life <= 0) { world.remove(t.mesh); (t.mesh.material as THREE.Material).dispose(); }
        }
        trail = trail.filter((t) => t.life > 0);

        for (const p of (onMoon ? moonPickups : pickups)) {
          if (p.taken) continue;
          p.group.rotation.y += dt * 3;
          p.group.position.y = p.pos.y + Math.sin(time * 3 + p.pos.x) * 0.12;
          if (distance3D({ x: player.pos.x, y: player.pos.y + 0.8, z: player.pos.z }, p.pos) < 0.95) {
            p.taken = true; p.group.visible = false; bananas += 1; award(scoreFor('banana'), 'banana');
            coinCombo = time - coinComboAt < 1.2 ? coinCombo + 1 : 0; coinComboAt = time;
            ultra().collect({ combo: coinCombo, kind: onMoon ? 'star' : 'banana' });
            const unlockedMsg = bumpProgress({ totalBananas: progress.totalBananas + 1 });
            emit(unlockedMsg);
          }
        }

        for (const e of enemies) {
          if (onMoon || !e.alive) continue;
          const mv = e.info.move;
          const fx = chaosEffects(chaos);
          let speed = (e.info.speed + level * 0.05) * (e.info.boss ? fx.bossSpeedFactor : fx.enemySpeedFactor);
          if (mv === 'dart') speed *= (Math.sin(time * 2.4 + e.phase) > 0.25 ? 1.7 : 0.08); // disparada e parada
          if (mv === 'crawl') speed *= 0.8 + Math.sin(time * 6 + e.phase) * 0.35;
          if (mv === 'boss-chase' || mv === 'boss-fly' || mv === 'chase-fly') {
            // Chefões e o mosquito farejador perseguem a banana em X e Z.
            const dx = player.pos.x - e.pos.x, dz = player.pos.z - e.pos.z;
            const d = Math.hypot(dx, dz) || 1;
            if (d > (e.info.boss ? 1.6 : 0.9)) { e.pos.x += (dx / d) * speed * dt; e.pos.z += (dz / d) * speed * dt; }
            e.dir = dx >= 0 ? 1 : -1;
            e.pos.x = Math.max(-9.2, Math.min(9.2, e.pos.x));
            e.pos.z = Math.max(-3.8, Math.min(3.8, e.pos.z));
          } else {
            e.pos.x += e.dir * speed * dt;
            if (e.pos.x < e.minX || e.pos.x > e.maxX) { e.dir *= -1; e.pos.x = Math.max(e.minX, Math.min(e.maxX, e.pos.x)); }
            e.pos.z = e.baseZ + (mv === 'slither' || mv === 'fly' ? Math.sin(time * 2.6 + e.phase) * 0.85 : 0);
          }
          if (mv === 'fly' || mv === 'chase-fly' || mv === 'boss-fly') e.pos.y = e.baseY + Math.sin(time * 3.4 + e.phase) * 0.5;
          if (mv === 'hang') e.pos.y = e.baseY - 1.15 + Math.sin(time * 1.7 + e.phase) * 1.05; // sobe e desce no fio
          if (mv === 'hop') e.pos.y = e.baseY + Math.abs(Math.sin(time * 4.2 + e.phase)) * 0.85;
          e.group.position.set(e.pos.x, e.pos.y, e.pos.z);
          if (fx.dancing && !e.info.boss) { // Evento do Caos: girando e pulando no lugar
            e.group.rotation.y = time * 6 + e.phase;
            e.group.position.y = e.pos.y + Math.abs(Math.sin(time * 7 + e.phase)) * 0.35;
          } else e.group.rotation.y = e.dir > 0 ? -0.38 : Math.PI + 0.38;
          const swing = Math.sin(time * 9 + e.phase) * 0.55;
          const armL = part(e.group, 'armL'), armR = part(e.group, 'armR');
          if (armL) armL.rotation.z = swing;
          if (armR) armR.rotation.z = -swing;
          const wingL = part(e.group, 'wingL'), wingR = part(e.group, 'wingR');
          if (wingL) wingL.rotation.y = Math.sin(time * 20 + e.phase) * 0.55;
          if (wingR) wingR.rotation.y = -Math.sin(time * 20 + e.phase) * 0.55;
          const tail = part(e.group, 'tail');
          if (tail) tail.rotation.y = Math.sin(time * 7 + e.phase) * 0.4;
          const head = part(e.group, 'head');
          if (head && e.info.head === 'coruja') head.rotation.y = Math.sin(time * 2.2 + e.phase) * 0.9;
          const aura = part(e.group, 'bossAura');
          if (aura) { aura.rotation.z = time * 2.8; const pu = 1 + Math.sin(time * 5 + e.phase) * 0.12; aura.scale.set(pu, pu, 1); }
          const center = { x: e.pos.x, y: e.pos.y + e.info.centerY * e.info.scale * (e.info.boss ? BOSS_SCALE : MONSTER_SCALE), z: e.pos.z };
          const d = distance3D({ x: player.pos.x, y: player.pos.y + 0.8, z: player.pos.z }, center);
          if (d < e.info.radius * (e.info.boss ? BOSS_SCALE : MONSTER_SCALE) + 0.35 && Math.abs((player.pos.y + 0.8) - center.y) < e.info.radius + 0.9) {
            // Pisada por cima machuca: monstro comum morre, chefão perde 1 HP.
            if (player.vel.y < -2 && player.pos.y > e.pos.y + 0.55 * e.info.scale * (e.info.boss ? BOSS_SCALE : MONSTER_SCALE)) {
              e.hp -= 1; player.vel.y = jumpHeld ? 11.5 : 8.5; invuln = Math.max(invuln, 0.7); stompChain = time - stompAt < 1.4 ? stompChain + 1 : 0; stompAt = time; ultra().stomp({ chain: stompChain }); if (e.info.boss && e.hp > 0) ultra().bossHit();
              if (e.hp <= 0) {
                e.alive = false; e.group.visible = false;
                const pts = award(e.info.score, 'stomp');
                if (level >= 10 && e.info.boss) { status = 'win'; ultra().victory(); ultra().setAmbience('off'); const unlockedMsg = bumpProgress({ wins: progress.wins + 1 }); emit(unlockedMsg || `${e.info.name} derrotado!`); }
                else emit(`Pisada certeira! ${e.info.emoji} ${e.info.name} +${pts}`);
              } else { registerStyle(chaos, 'bossHit'); emit(`Pisada no chefão! HP ${e.hp}/${e.maxHp}`); }
            } else damage(e.pos.x);
          }
        }

        if (!onMoon && level < 10) {
          fleeStep(targetPos, player.pos, dt, 3.1 + level * 0.12, boxes);
          if (modeRef.current === 'plataforma') { targetPos.z = 0; targetPos.x = Math.max(7.6, Math.min(8.9, targetPos.x)); }
          pineapple.position.set(targetPos.x, targetPos.y + Math.abs(Math.sin(time * 7)) * 0.22, targetPos.z);
          pineapple.rotation.y = player.pos.x < targetPos.x ? -0.4 : Math.PI + 0.4;
          const pArmL = part(pineapple, 'armL'), pArmR = part(pineapple, 'armR');
          if (pArmL) pArmL.rotation.z = Math.sin(time * 11) * 0.7;
          if (pArmR) pArmR.rotation.z = -Math.sin(time * 11) * 0.7;
          if (status === 'playing' && distance3D({ x: player.pos.x, y: player.pos.y + 0.7, z: player.pos.z }, { x: targetPos.x, y: 0.8, z: targetPos.z }) < 1.05) {
            award(scoreFor('catch') + scoreFor('stage'), 'catch');
            status = 'stageClear'; stageTimer = 1.6; ultra().flag();
            emit(`Abacaxi capturado! Fase ${level} completa.`);
          }
        }
      }

      // Troca de skin ao vivo (menu ou pausa), sem reiniciar a fase.
      if (skinRef.current !== appliedSkinId) {
        appliedSkinId = skinRef.current;
        const pos = hero.position.clone(), rot = hero.rotation.y;
        scene.remove(hero);
        hero.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
        hero = castAll(makeBananaHero(skinById(appliedSkinId)));
        hero.position.copy(pos); hero.rotation.y = rot;
        scene.add(hero);
      }
      const aura = part(hero, 'aura');
      if (aura) { aura.rotation.z = time * 2.4; const pulse = 1 + Math.sin(time * 5) * 0.1; aura.scale.set(pulse, pulse, 1); }
      for (let i = 0; i < 6; i++) {
        const flame = part(hero, `flame${i}`);
        if (flame) flame.scale.y = 1 + Math.sin(time * 16 + i * 1.7) * 0.28;
      }
      const cape = part(hero, 'cape');
      if (cape) cape.rotation.x = Math.sin(time * 4) * 0.12 + peelSpring.x * 0.45;

      // Robô lunar: flutua, acena e chama para conversar quando a banana chega perto.
      if (robotGroup && robotPos) {
        robotGroup.position.y = robotPos.y + Math.abs(Math.sin(time * 2.4)) * 0.16;
        robotGroup.rotation.y = player.pos.x >= robotPos.x ? Math.PI / 2 : -Math.PI / 2;
        const wave = part(robotGroup, 'robotArmR');
        if (wave) wave.rotation.z = rpsProps.length
          ? -1.9 + Math.abs(Math.sin(time * 10)) * 0.9 // bombeia o braço no pedra-papel-tesoura
          : -2.2 + Math.sin(time * 7) * 0.55;
        const ring = part(robotGroup, 'robotRing');
        if (ring) { const pu = 1 + Math.sin(time * 4) * 0.16; ring.scale.set(pu, pu, 1); }
        const bulb = part(robotGroup, 'robotBulb');
        if (bulb) bulb.scale.setScalar(1 + Math.sin(time * 6) * 0.25);
        const near = !onMoon && status === 'playing' && Math.abs(player.pos.x - robotPos.x) < 2.1 && Math.abs(player.pos.z - robotPos.z) < 2.1 && Math.abs(player.pos.y - robotPos.y) < 2;
        if (near !== robotNearRef.current) { robotNearRef.current = near; emit(); }
      }
      if (onMoon && moonGroup) animateMoonScene(moonGroup, time);
      if (rpsProps.length === 2) {
        const bounce = Math.abs(Math.sin(time * 10)) * 0.35;
        rpsProps[0].position.set(player.pos.x, player.pos.y + 2.1 + bounce, player.pos.z);
        rpsProps[0].rotation.y = time * 2.2;
        if (robotPos) {
          rpsProps[1].position.set(robotPos.x, robotPos.y + 2.9 + bounce, robotPos.z);
          rpsProps[1].rotation.y = -time * 2.2;
        }
      }
      // Culling por distância (plataforma): longe não desenha nem projeta.
      if (modeRef.current === 'plataforma') {
        for (const e of enemies) if (e.alive) e.group.visible = Math.abs(e.pos.x - player.pos.x) < 26;
        for (const pk of pickups) if (!pk.taken) pk.group.visible = Math.abs(pk.pos.x - player.pos.x) < 26;
      }
      sun.position.set(player.pos.x + 8, 16, 7); sun.target.position.set(player.pos.x, 0, 0);
      const goalFlag = part(world, 'goalFlag');
      if (goalFlag) goalFlag.rotation.y = Math.sin(time * 5) * 0.28;
      if (status === 'playing') emit();
      // Música adaptativa + ambiente (4x/s, sem custo por frame): tensão
      // do chefão/perigo/combo vira intensidade; cena vira ambiente.
      if (time - audioTickAt > 0.25 && (status === 'playing' || status === 'countdown')) {
        audioTickAt = time;
        const boss = enemies.find((e) => e.info.boss && e.alive);
        let danger = 99;
        for (const e of enemies) if (e.alive && !onMoon) danger = Math.min(danger, Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z));
        const intensity = adaptiveIntensity({
          status, boss: !!boss && !onMoon, bossHpFrac: boss ? boss.hp / boss.maxHp : undefined,
          dangerDist: danger === 99 ? undefined : danger, hp,
          combo: time - coinComboAt < 1.2 ? coinCombo : 0, moon: onMoon,
        });
        soundtrackRef.current?.setIntensity(intensity);
        const scene = ambientSceneFor(level, onMoon);
        const key = `${scene}|${Math.round(intensity * 4)}`;
        if (key !== lastAmbientKey && ultraRef.current?.isStarted) {
          lastAmbientKey = key;
          ultra().setAmbience(scene, intensity);
          soundtrackRef.current?.setScene(level, status, { moon: onMoon, intensity });
        }
      }
      // Animação do herói suave: pose-alvo contínua (feel.ts) perseguida
      // com amortecimento por canal, ciclo de corrida pela distância
      // percorrida (velocidade real, sem limiar que congela a fase),
      // giro pelo caminho curto e follow-through de casca/talo/capa.
      hero.position.set(player.pos.x, player.pos.y, player.pos.z);
      const hSpeed = Math.hypot(player.vel.x, player.vel.z);
      if (status === 'playing') runPhase += dt * hSpeed * 2.15 * (player.onGround ? 1 : 0.35);
      else if (status === 'idle') runPhase += dt * 9; // perseguição da abertura corre de verdade
      else if (status === 'countdown') runPhase += dt * 5; // aquecendo na largada
      airBlend = damp(airBlend, player.onGround || status !== 'playing' ? 0 : 1, player.onGround ? 17 : 12, dt);
      skidBlend = damp(skidBlend, player.skidding && status === 'playing' ? 1 : 0, 14, dt);
      anticipation = damp(anticipation, 0, 15, dt);
      springStep(landSpring, 0, 95, 11, dt); // achata, repica e assenta
      const speed01 = status === 'playing' ? hSpeed / 7.2 : status === 'idle' ? 0.8 : status === 'countdown' ? 0.35 : 0;
      const targetPose = heroPose({
        speed01,
        onGround: player.onGround, velY: status === 'playing' ? player.vel.y : 0,
        skidding: !!player.skidding && status === 'playing',
        runPhase, landSquash: landSpring.x, time,
        airBlend, skidBlend, anticipation,
      });
      poseState = poseState ? blendPose(poseState, targetPose, dt) : targetPose;
      const pose = poseState;
      facingAngle = dampAngle(facingAngle, Math.atan2(facing.x, facing.y) - Math.PI / 2, 13, dt);
      hero.rotation.order = 'YXZ';
      hero.rotation.y = facingAngle;
      const armL = part(hero, 'armL'), armR = part(hero, 'armR');
      const legL = part(hero, 'legL'), legR = part(hero, 'legR');
      if (armL) { armL.rotation.z = pose.armL; armL.rotation.x = Math.sin(runPhase - 1.2) * 0.14 * speed01 - airBlend * 0.25; }
      if (armR) { armR.rotation.z = pose.armR; armR.rotation.x = Math.sin(runPhase + Math.PI - 1.2) * 0.14 * speed01 + airBlend * 0.25; }
      if (legL) legL.rotation.z = pose.legL;
      if (legR) legR.rotation.z = pose.legR;
      hero.scale.set(pose.scaleX * HERO_SCALE, pose.scaleY * HERO_SCALE, ((pose.scaleX + 1) / 2) * HERO_SCALE);
      hero.rotation.x = pose.lean;
      hero.rotation.z = pose.roll;
      if (status === 'playing') hero.position.y = player.pos.y + pose.bob;
      // Follow-through: casca, talo, capa e caudas da bandana atrasam
      // atrás do corpo (mola), reagindo a pulo/queda/velocidade.
      const peelTarget = Math.max(-0.75, Math.min(0.75,
        (status === 'playing' ? -player.vel.y * 0.04 : 0) + speed01 * 0.22 - skidBlend * 0.45));
      springStep(peelSpring, peelTarget, 58, 7.5, dt);
      for (let fi = 0; fi < 3; fi++) {
        const peel = part(hero, `peel${fi}`);
        if (peel) peel.rotation.z = peelSpring.x * (0.3 + fi * 0.07);
      }
      const stemPart = part(hero, 'stem'), stemTopPart = part(hero, 'stemTop');
      if (stemPart) stemPart.rotation.z = 0.38 + peelSpring.x * 0.32;
      if (stemTopPart) stemTopPart.rotation.z = 0.38 + peelSpring.x * 0.32;
      const tailL = part(hero, 'tailL'), tailR = part(hero, 'tailR');
      if (tailL) tailL.rotation.z = 0.5 + peelSpring.x * 0.55;
      if (tailR) tailR.rotation.z = 0.5 + peelSpring.x * 0.55;
      const heroBlob = part(hero, 'blobShadow');
      if (heroBlob) {
        heroBlob.position.y = (-player.pos.y + 0.03) / HERO_SCALE; // compensa a escala visual do herói
        const shrink = Math.max(0.45, 1 - player.pos.y * 0.09);
        heroBlob.scale.set(shrink, shrink, 1);
      }
      hero.visible = invuln <= 0 || Math.floor(time * 5) % 2 === 0; // 2,5Hz (WCAG <3 flashes/s)
      if (status === 'idle') {
        // Encenação da introdução: herói persegue o abacaxi em círculo no palco.
        const a = time * 0.9;
        hero.position.set(Math.cos(a) * 3.4, Math.abs(Math.sin(time * 9)) * 0.28, Math.sin(a) * 2.1);
        hero.rotation.y = -a; facingAngle = -a;
        pineapple.position.set(Math.cos(a + 0.85) * 3.4, Math.abs(Math.sin(time * 11)) * 0.34, Math.sin(a + 0.85) * 2.1);
        pineapple.rotation.y = -(a + 0.85);
        for (const p of pickups) { if (!p.taken) p.group.rotation.y += dt * 3; }
        for (const e of enemies) { if (e.alive) e.group.position.y = e.pos.y + Math.abs(Math.sin(time * 6 + e.phase)) * 0.16; }
      }
      if (status === 'countdown') {
        hero.position.y = player.pos.y + Math.abs(Math.sin(time * 10)) * 0.22; // aquecendo na largada
        hero.rotation.y = Math.PI / 2; facingAngle = Math.PI / 2;
        pineapple.position.set(targetPos.x, Math.abs(Math.sin(time * 12)) * 0.3, targetPos.z);
        pineapple.rotation.y += dt * 6;
      }

      // Decolagem para a Lua: cena de verdade na selva, não só texto.
      const launchAt = moonCmdRef.current.launchAt;
      const launchT = launchAt ? (performance.now() - launchAt) / 2600 : 1;
      if (launchAt && launchT < 1 && robotPos) {
        if (!rocketGroup) { rocketGroup = makeRocket(); scene.add(rocketGroup); }
        rocketGroup.visible = true;
        const lift = Math.pow(Math.max(0, launchT - 0.18) / 0.82, 1.7) * 26;
        const shake = launchT < 0.2 ? Math.sin(time * 55) * 0.05 : 0;
        rocketGroup.position.set(robotPos.x + 1.6 + shake, lift, robotPos.z);
        const flame = part(rocketGroup, 'rocketFlame');
        if (flame) flame.scale.set(1, 0.7 + Math.abs(Math.sin(time * 26)) * 0.9, 1);
        hero.position.set(robotPos.x + 0.9 + shake, lift + 1.1, robotPos.z + 0.4);
        hero.rotation.y = Math.PI / 2;
        if (robotGroup) robotGroup.position.set(robotPos.x + 2.3 + shake, lift + 1.1, robotPos.z - 0.3);
      } else if (launchAt && launchT >= 1) {
        moonCmdRef.current.launchAt = undefined;
        if (rocketGroup) rocketGroup.visible = false;
      }

      // Câmera: orbital cinematográfica na introdução; terceira pessoa no jogo.
      if (launchAt && launchT < 1 && robotPos) {
        const lift = Math.pow(Math.max(0, launchT - 0.18) / 0.82, 1.7) * 26;
        camera.position.lerp(new THREE.Vector3(robotPos.x + 1.4, 4.6 + lift * 0.82, 17.5), 1 - Math.exp(-dt * 5));
        camera.lookAt(robotPos.x + 1.4, 2.2 + lift, 0);
      } else if (onMoon) {
        const frame = sideCameraFrame(player.pos, facing.x, player.vel.x, camera.aspect || 1);
        camera.position.lerp(new THREE.Vector3(frame.camX, frame.camY + 0.5, frame.camZ * 0.94), 1 - Math.exp(-dt * 5));
        camera.lookAt(frame.lookX, frame.lookY, 0);
      } else if (status === 'idle') {
        const a = time * 0.22;
        const orbit = cameraDistanceForAspect(camera.aspect || 1) + 3;
        camera.position.lerp(new THREE.Vector3(Math.sin(a) * orbit, 7.2 + Math.sin(time * 0.5) * 1.1, Math.cos(a) * orbit), 0.045);
        camera.lookAt(0, 1.6, 0);
      } else if (modeRef.current === 'plataforma') {
        // Câmera lateral afastada (framing.ts): herói pequeno no
        // quadro, muito cenário, lookahead pela direção do movimento.
        const frame = sideCameraFrame(player.pos, facing.x, player.vel.x, camera.aspect || 1, status === 'countdown');
        camera.position.lerp(new THREE.Vector3(frame.camX, frame.camY, frame.camZ), 1 - Math.exp(-dt * 4.5));
        camera.lookAt(frame.lookX, frame.lookY, 0);
      } else {
        const camTarget = new THREE.Vector3(player.pos.x, player.pos.y + 1.0, player.pos.z);
        const desired = new THREE.Vector3(
          player.pos.x - Math.sin(yaw) * 14.5,
          player.pos.y + 8.2,
          player.pos.z + Math.cos(yaw) * 14.5,
        );
        camera.position.lerp(desired, status === 'countdown' ? 0.12 : 0.07);
        camera.lookAt(camTarget);
      }
      try { renderer.render(scene, camera); (window as any).__bananaDrawCalls = renderer.info.render.calls; markBooted(); }
      catch (err) { if (!(animate as any)._renderErr) { (animate as any)._renderErr = true; blog('error', 'render:failed', String((err as Error)?.stack ?? err).slice(0, 800)); showFatal('Falha ao desenhar o jogo', String((err as Error)?.message ?? err)); } }
    };
    animate();

    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keysRef.current[key] = true;
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
      if (e.repeat) return;
      if ((key === 'p' || key === 'escape') && !robotOpenRef.current) commandRef.current.pause = true;
      if (key === 't' && robotNearRef.current && status === 'playing' && !robotOpenRef.current) openRobot();
      const onButton = (e.target as HTMLElement | null)?.closest?.('button');
      if (key === 'enter' && !onButton && !robotOpenRef.current && status !== 'playing' && status !== 'countdown' && status !== 'paused') commandRef.current.start = 1;
    };
    const up = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = false; };
    const resetInput = () => { keysRef.current = {}; touchRef.current = { x: 0, z: 0, jump: false, fire: false }; dragging = false; };
    const onVis = () => { if (document.hidden) resetInput(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', resetInput);
    document.addEventListener('visibilitychange', onVis);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', resetInput);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      skyDome.dispose(); envTexture?.dispose();
      try { renderer.dispose(); renderer.forceContextLoss(); } catch { /* cleanup */ }
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  // Controles de toque por ponteiro (multitoque de verdade). Causas do
  // "esquerda não funciona" no celular: botão de 44px colado na borda
  // (12px — dentro da zona do gesto de voltar do Android, que cancela
  // o toque), captura no `target` sem tratar deslizar entre botões e
  // eixo compartilhado (direita sobrescrevia esquerda; soltar um
  // zerava os dois). Agora: mapa ponteiro→ação na ordem do toque,
  // entrada derivada (logic.ts, última direção vence), deslizar o
  // dedo de um botão para o outro troca a ação, soltar fora/cancelar/
  // perder o foco limpa só aquele ponteiro, e o botão acende ao tocar.
  const touchPointersRef = useRef(new Map<number, TouchAction>());
  const [pressedActions, setPressedActions] = useState<ReadonlySet<TouchAction>>(new Set());
  const syncTouch = () => {
    touchRef.current = touchInputFromPointers(touchPointersRef.current.values());
    setPressedActions(new Set(touchPointersRef.current.values()));
  };
  useEffect(() => {
    const releaseId = (id: number) => { if (touchPointersRef.current.delete(id)) syncTouch(); };
    const onUp = (e: PointerEvent) => releaseId(e.pointerId);
    const clearAll = () => { if (touchPointersRef.current.size) { touchPointersRef.current.clear(); syncTouch(); } };
    const onVis = () => { if (document.hidden) clearAll(); };
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', clearAll);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', clearAll);
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const press = (action: TouchAction) => {
    const release = (e: ReactPointerEvent) => {
      e.preventDefault();
      if (touchPointersRef.current.delete(e.pointerId)) syncTouch();
    };
    return {
      'data-touch-action': action,
      'aria-pressed': pressedActions.has(action),
      onPointerDown: (e: ReactPointerEvent) => {
        e.preventDefault(); e.stopPropagation();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sem captura, o mapa ainda segura */ }
        touchPointersRef.current.delete(e.pointerId); // reentra no fim: última direção vence
        touchPointersRef.current.set(e.pointerId, action);
        syncTouch();
      },
      onPointerMove: (e: ReactPointerEvent) => {
        if (!touchPointersRef.current.has(e.pointerId)) return;
        // Deslizar entre botões (ex.: direita → esquerda sem levantar
        // o dedo) troca a ação deste ponteiro; deslizar para fora dos
        // botões mantém a última (dedo na borda não cancela o andar).
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-touch-action]') as HTMLElement | null;
        const next = el?.dataset.touchAction as TouchAction | undefined;
        if (next && next !== touchPointersRef.current.get(e.pointerId)) {
          touchPointersRef.current.delete(e.pointerId);
          touchPointersRef.current.set(e.pointerId, next);
          syncTouch();
        }
      },
      onPointerUp: release, onPointerCancel: release, onLostPointerCapture: release,
      onContextMenu: (e: ReactPointerEvent) => e.preventDefault(),
    };
  };
  const btn = (action: TouchAction, extra = '', tone = 'border-white/25 bg-black/45 text-white') =>
    `pointer-events-auto flex h-[3.4rem] w-[3.4rem] sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl border text-xl font-black backdrop-blur touch-none select-none [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent] transition-transform duration-75 ${
      pressedActions.has(action)
        ? 'scale-95 border-yellow-200 bg-yellow-300/85 text-emerald-950'
        : tone
    } ${extra}`;

  return (
    <div className="relative h-dvh min-h-dvh w-full overflow-hidden bg-emerald-950 select-none">
      <style>{`
        @keyframes bc-slam { 0% { transform: translateY(-70vh) rotate(-14deg) scale(2.4); opacity: 0; } 55% { transform: translateY(3vh) rotate(3deg) scale(.94); opacity: 1; } 75% { transform: translateY(-1.2vh) rotate(-1deg) scale(1.04); } 100% { transform: none; opacity: 1; } }
        @keyframes bc-rise { from { transform: translateY(46px); opacity: 0; } to { transform: none; opacity: 1; } }
        @keyframes bc-pop { 0% { transform: scale(.2) rotate(-16deg); opacity: 0; } 60% { transform: scale(1.25) rotate(4deg); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
        @keyframes bc-count { 0% { transform: scale(2.6) rotate(-8deg); opacity: 0; } 35% { transform: scale(1) rotate(2deg); opacity: 1; } 80% { transform: scale(.92); opacity: 1; } 100% { transform: scale(.7) translateY(-30px); opacity: 0; } }
        @keyframes bc-float { 0%,100% { transform: translateY(0) rotate(-6deg); } 50% { transform: translateY(-18px) rotate(8deg); } }
        @keyframes bc-fall { 0% { transform: translateY(-12vh) rotate(0deg); opacity: 0; } 12% { opacity: 1; } 100% { transform: translateY(112vh) rotate(680deg); opacity: .9; } }
        @keyframes bc-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @keyframes bc-shine { from { background-position: 200% center; } to { background-position: -200% center; } }
        @keyframes bc-rays { from { transform: rotate(0deg) scale(1.6); } to { transform: rotate(360deg) scale(1.6); } }
        @keyframes bc-card { 0% { transform: translateX(-110vw) skewX(-12deg); opacity: 0; } 18% { transform: translateX(2vw) skewX(-6deg); opacity: 1; } 26%,82% { transform: none; opacity: 1; } 100% { transform: translateX(110vw) skewX(10deg); opacity: 0; } }
        @keyframes bc-warn { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
        @keyframes bc-btnshine { 0% { left: -80%; } 100% { left: 130%; } }
        .bc-letter { display: inline-block; opacity: 0; animation: bc-slam .72s cubic-bezier(.2,1.6,.35,1) forwards; text-shadow: 0 6px 0 rgba(0,0,0,.35), 0 18px 44px rgba(0,0,0,.45); }
        .bc-rise { opacity: 0; animation: bc-rise .7s cubic-bezier(.2,1.2,.3,1) forwards; }
        .bc-gradient { background: linear-gradient(100deg,#facc15,#34d399,#38bdf8,#f472b6,#facc15); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: bc-shine 3.2s linear infinite; }
        .bc-particle { position: absolute; top: -8vh; animation: bc-fall linear infinite; will-change: transform; }
        .bc-rays { background: repeating-conic-gradient(from 0deg, rgba(250,204,21,.16) 0 7deg, transparent 7deg 16deg); animation: bc-rays 46s linear infinite; }
        .bc-btn { position: relative; overflow: hidden; }
        .bc-btn::after { content: ''; position: absolute; top: 0; bottom: 0; width: 45%; left: -80%; background: linear-gradient(100deg, transparent, rgba(255,255,255,.75), transparent); transform: skewX(-22deg); animation: bc-btnshine 2.4s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .bc-letter,.bc-rise,.bc-particle,.bc-rays,.bc-btn::after { animation: none !important; opacity: 1 !important; }
        }
      `}</style>
      <div ref={mountRef} className="absolute inset-0" aria-label="Banana Chase 3D" />
      {/* Vinheta cinematográfica: foco no centro, bordas respirando fundo */}
      <div aria-hidden className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 105% 90% at 50% 42%, transparent 58%, rgba(2,20,12,0.38) 100%)' }} />
      {/* Introdução cinematográfica de abertura: cena 3D viva atrás, logo que despenca */}
      {bootIntro && hud.status === 'idle' && (
        <button onClick={() => setBootIntro(false)} aria-label="Pular introdução"
          className="absolute inset-0 z-50 overflow-hidden bg-gradient-to-b from-emerald-950/55 via-transparent to-emerald-950/75 text-center">
          <div className="bc-rays pointer-events-none absolute left-1/2 top-1/2 h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2 rounded-full" />
          {['🍌', '🍍', '🌿', '🍌', '✨', '🍍', '🍌', '🌿', '✨', '🍌', '🍍', '✨'].map((e, i) => (
            <span key={i} className="bc-particle text-3xl md:text-5xl" style={{ left: `${4 + i * 8}%`, animationDuration: `${3.4 + (i % 5) * 0.7}s`, animationDelay: `${(i % 6) * 0.35}s` }}>{e}</span>
          ))}
          <div className="relative flex h-full flex-col items-center justify-center px-6">
            <div className="bc-rise text-xs font-black uppercase tracking-[0.55em] text-emerald-200" style={{ animationDelay: '.15s' }}>A selva chamou</div>
            <h1 className="mt-3 text-[19vw] font-black italic leading-[0.85] tracking-tighter text-white md:text-[11rem]">
              {'BANANA'.split('').map((c, i) => <span key={i} className="bc-letter" style={{ animationDelay: `${0.25 + i * 0.11}s` }}>{c}</span>)}
              <br />
              <span className="bc-gradient">{'CHASE 3D'.split('').map((c, i) => <span key={i} className="bc-letter" style={{ animationDelay: `${0.95 + i * 0.09}s` }}>{c === ' ' ? ' ' : c}</span>)}</span>
            </h1>
            <p className="bc-rise mt-5 max-w-xl text-base font-black text-white md:text-2xl" style={{ animationDelay: '1.75s' }}>
              🍍 O abacaxi fugiu. 🐊🦁 Monstros híbridos cercaram. 🍍👑 O Gorila Abacaxi Podre espera.
            </p>
            <div className="bc-rise mt-8 rounded-full bg-yellow-300 px-8 py-3 text-sm font-black uppercase tracking-[0.3em] text-emerald-950 shadow-[0_18px_50px_rgba(250,204,21,0.45)]" style={{ animationDelay: '2.15s' }}>
              Toque para entrar na selva
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 overflow-hidden bg-black/45 py-2 backdrop-blur">
            <div className="flex w-max whitespace-nowrap text-sm font-black uppercase tracking-[0.35em] text-emerald-200" style={{ animation: 'bc-marquee 16s linear infinite' }}>
              {[0, 1].map((n) => <span key={n} className="pr-8">10 fases 3D 🍌 capture o abacaxi 🍍 mate os monstros híbridos 🦎🕷️ derrote os chefões 🐊🦁🕸️🍍&nbsp;</span>)}
            </div>
          </div>
        </button>
      )}

      {/* Cartão de introdução da fase + contagem 3-2-1 */}
      {hud.status === 'countdown' && levelCard > 0 && (
        <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden px-6">
          <div key={levelCard} className={`rounded-[2rem] border px-8 py-6 text-center shadow-2xl backdrop-blur-md md:px-14 ${hud.level === 10 ? 'border-red-300/60 bg-red-950/75' : 'border-white/25 bg-emerald-950/70'}`}
            style={{ animation: 'bc-card 2.3s cubic-bezier(.2,1.1,.3,1) forwards' }}>
            <div className={`text-xs font-black uppercase tracking-[0.5em] ${hud.level === 10 ? 'text-red-300' : 'text-emerald-300'}`}>
              {hud.level === 10 ? '⚠️ Batalha final ⚠️' : bossForLevel(hud.level) ? `⚠️ Chefão: ${bossForLevel(hud.level)!.emoji} ${bossForLevel(hud.level)!.name} ⚠️` : `Fase ${hud.level} de 10`}
            </div>
            <div className="mt-2 text-5xl font-black italic leading-none text-white md:text-7xl">{LEVELS[hud.level - 1].name}</div>
            <div className="mt-2 font-bold text-white/75">{LEVELS[hud.level - 1].subtitle} · {hud.level === 10 ? 'Derrote o Gorila Abacaxi Podre 🍍👑' : 'Capture o abacaxi e mate os monstros híbridos 🦎🕷️'}</div>
          </div>
          <div key={`${levelCard}-${hud.countdown}`} className="mt-8 text-9xl font-black italic text-yellow-300 drop-shadow-[0_10px_30px_rgba(0,0,0,0.6)]"
            style={{ animation: 'bc-count .45s ease-out forwards' }}>
            {hud.countdown}
          </div>
        </div>
      )}

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.625rem)] text-white">
        <div className="rounded-xl bg-black/45 px-3 py-1.5">
          <div className="text-[9px] font-black uppercase tracking-[0.18em] text-emerald-300">🍌 Fase {hud.level}/10</div>
          <div className="text-lg font-black leading-tight tabular-nums">{String(hud.score).padStart(6, '0')}</div>
          <div className="mt-1 flex items-center gap-1.5" title="Estilo: jogue sem parar para multiplicar pontos e disparar Eventos do Caos">
            <span className={`text-sm font-black italic ${hud.mult >= 4 ? 'text-fuchsia-300' : hud.mult >= 2 ? 'text-yellow-300' : 'text-white/60'}`}>{hud.rank}</span>
            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-white/20 sm:w-20">
              <div className="h-full rounded-full bg-gradient-to-r from-yellow-300 via-orange-400 to-fuchsia-500 transition-all" style={{ width: `${hud.style}%` }} />
            </div>
            <span className="text-[11px] font-black text-yellow-200">x{hud.mult}</span>
          </div>
          {hud.chaos && <div className="mt-1 animate-pulse text-[11px] font-black text-fuchsia-300">{hud.chaos}</div>}
        </div>
        <div className="rounded-xl bg-black/45 px-3 py-1.5 text-right">
          <div className="text-base leading-tight">{'❤️'.repeat(Math.max(0, hud.hp))}{'🖤'.repeat(Math.max(0, 3 - hud.hp))}</div>
          <div className="text-xs font-bold text-yellow-300">🍌 {hud.bananas}<span className="hidden sm:inline"> · {skinById(skinId).emoji} {skinById(skinId).name}</span></div>
          {hud.bossHp !== undefined && <div className="text-xs font-black text-red-300 sm:text-sm">{hud.bossName} {hud.bossHp}/{hud.bossMax}</div>}
        </div>
      </div>
      {hud.message && hud.status === 'playing' && (
        <div className="pointer-events-none absolute left-1/2 top-28 z-20 w-max max-w-[92vw] -translate-x-1/2 rounded-full bg-black/65 px-4 py-1.5 text-center text-sm font-bold text-white">{hud.message}</div>
      )}
      {hud.mode === 'plataforma' && hud.status === 'playing' && robotStage !== 'moon' && (
        <div className="pointer-events-none absolute inset-x-0 top-[4.4rem] z-20 mx-auto w-[min(26rem,72vw)]">
          <div className="flex items-center gap-2 text-sm"><span>🍌</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full border border-white/25 bg-black/40">
              <div className="h-full rounded-full bg-gradient-to-r from-yellow-300 to-emerald-400 transition-all" style={{ width: `${hud.sidePct}%` }} />
            </div><span>🏁🍍</span>
          </div>
        </div>
      )}
      {hud.robotNear && hud.status === 'playing' && !robotOpen && (
        <button onClick={openRobot} className="absolute left-1/2 top-40 z-30 -translate-x-1/2 animate-bounce rounded-full border border-cyan-300/60 bg-slate-900/85 px-5 py-2.5 font-black text-cyan-200 shadow-[0_0_36px_rgba(34,211,238,0.5)] backdrop-blur">
          🤖 Conversar com o robô (T)
        </button>
      )}
      <button onClick={() => { commandRef.current.pause = true; }} className="absolute right-2.5 top-[4.4rem] z-30 flex h-11 w-11 items-center justify-center rounded-xl bg-black/40 text-sm font-black text-white/90" aria-label="Pausar">
        {hud.status === 'paused' ? '▶' : '⏸'}
      </button>
      <button onClick={toggleMuted} className="absolute right-[3.75rem] top-[4.4rem] z-30 flex h-11 w-11 items-center justify-center rounded-xl bg-black/40 text-sm font-black text-white/90" aria-label={muted ? 'Ligar o som' : 'Silenciar o som'}>
        {muted ? '🔇' : '🔊'}
      </button>

      {/* Controles de toque: acima do HUD (z-30), recipiente sem capturar
          toque (só os botões), afastados das bordas laterais para fora
          da zona do gesto de voltar do Android e com área de toque
          grande (54px; PULAR 74px) — esquerda inclusive. */}
      {hud.status === 'playing' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-1 pt-2"
          style={{
            paddingLeft: 'max(1.25rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(1.25rem, env(safe-area-inset-right, 0px))',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.85rem)',
          }}>
          <div className={`grid gap-1.5 ${hud.mode === 'plataforma' && robotStage !== 'moon' ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {hud.mode === 'plataforma' && robotStage !== 'moon' ? null : <><span /><button type="button" className={btn('up')} aria-label="Para longe" {...press('up')}>▲</button><span /></>}
            <button type="button" className={btn('left')} aria-label="Esquerda" {...press('left')}>◀</button>
            {hud.mode === 'plataforma' && robotStage !== 'moon' ? null : <button type="button" className={btn('down')} aria-label="Para perto" {...press('down')}>▼</button>}
            <button type="button" className={btn('right')} aria-label="Direita" {...press('right')}>▶</button>
          </div>
          <div className="flex items-end gap-2">
            <button type="button" className={btn('fire', 'text-sm', 'border-orange-200/40 bg-orange-500/70 text-white')} aria-label="Atirar" {...press('fire')}>🔥</button>
            <button type="button" className={btn('jump', 'h-[4.6rem] w-[4.6rem] sm:h-20 sm:w-20 text-sm', 'border-emerald-200/50 bg-emerald-400/80 text-emerald-950')} aria-label="Pular" {...press('jump')}>PULAR</button>
          </div>
        </div>
      )}

      {/* Telas */}
      {hud.status !== 'playing' && hud.status !== 'countdown' && !bootIntro && (
        <div className="absolute inset-0 z-40 flex overflow-y-auto bg-gradient-to-b from-emerald-950/45 via-emerald-950/25 to-emerald-950/80 p-6">
          <div className="m-auto w-full max-w-2xl text-center">
            {hud.status === 'stageClear' ? (
              <><div className="text-7xl" style={{ animation: 'bc-pop .6s cubic-bezier(.2,1.6,.35,1) both' }}>🍍🎉🍌</div><h2 className="bc-gradient text-7xl font-black italic" style={{ animation: 'bc-pop .65s cubic-bezier(.2,1.6,.35,1) both' }}>CAPTUROU!</h2><p className="bc-rise mt-3 font-bold text-white" style={{ animationDelay: '.25s' }}>{hud.message}</p></>
            ) : showSkins ? (
              <>
                <h2 className="mb-1 text-4xl font-black italic text-white">SKINS DE COMBATE</h2>
                <p className="mb-5 text-sm font-bold text-white/70">
                  🍌 {hud.progress.totalBananas} bananas no total · fase máxima {hud.progress.bestLevel}/10 · 👑 {hud.progress.wins} vitória(s) — desbloqueie jogando, sem pagar nada.
                </p>
                <div className="mb-6 grid max-h-[52vh] grid-cols-2 gap-3 overflow-y-auto pr-1 md:grid-cols-4">
                  {SKINS.map((skin, i) => {
                    const unlocked = isUnlocked(skin, hud.progress);
                    const selected = skin.id === skinId;
                    return (
                      <button key={skin.id} disabled={!unlocked} onClick={() => chooseSkin(skin.id)}
                        style={{ animationDelay: `${i * 0.06}s`, borderColor: selected ? RARITY_COLOR[skin.rarity] : undefined }}
                        className={`bc-rise rounded-2xl border p-3 text-left backdrop-blur transition ${selected ? 'scale-[1.04] bg-white/20 shadow-[0_0_36px_rgba(250,204,21,0.35)]' : 'border-white/15 bg-black/45'} ${unlocked ? 'hover:scale-105 hover:-rotate-1' : 'cursor-not-allowed opacity-55 grayscale'}`}>
                        <div className="text-4xl">{unlocked ? skin.emoji : '🔒'}</div>
                        <div className="mt-1 font-black leading-tight text-white">{skin.name}</div>
                        <div className="text-[10px] font-black uppercase tracking-widest" style={{ color: RARITY_COLOR[skin.rarity] }}>{skin.rarity}</div>
                        <div className="mt-1 flex gap-1" aria-hidden>
                          {[skin.colors.body, skin.colors.accent, skin.colors.shot, skin.colors.aura].map((col) => (
                            <span key={col} className="h-3.5 w-3.5 rounded-full border border-white/40" style={{ background: col }} />
                          ))}
                        </div>
                        <div className="mt-1.5 text-[11px] font-bold leading-snug text-white/65">{unlocked ? skin.tagline : skin.unlock.label}</div>
                        {selected && <div className="mt-1.5 text-[11px] font-black uppercase tracking-widest text-yellow-300">✔ Equipada</div>}
                      </button>
                    );
                  })}
                </div>
                <button onClick={() => setShowSkins(false)} className="rounded-xl bg-black/40 px-6 py-2 text-xs font-black uppercase tracking-widest text-white/70">Voltar</button>
              </>
            ) : showMonsters ? (
              <>
                <h2 className="mb-1 text-4xl font-black italic text-white">MONSTROS HÍBRIDOS</h2>
                <p className="mb-5 text-sm font-bold text-white/70">Corpo de um animal, cabeça de outro. A banana mata todos: atire (F) ou pise por cima.</p>
                <div className="mb-4 grid max-h-[46vh] grid-cols-2 gap-3 overflow-y-auto pr-1 md:grid-cols-3">
                  {MONSTERS.map((m, i) => (
                    <div key={m.id} style={{ animationDelay: `${i * 0.05}s` }} className="bc-rise rounded-2xl border border-white/15 bg-black/45 p-3 text-left backdrop-blur">
                      <div className="text-3xl">{m.emoji}</div>
                      <div className="mt-1 font-black leading-tight text-white">{m.name}</div>
                      <div className="text-[11px] font-bold text-emerald-300">desde a fase {m.fromLevel} · {m.hp} HP · +{m.score}</div>
                      <div className="mt-1 text-[11px] font-bold leading-snug text-white/60">{m.behavior}</div>
                    </div>
                  ))}
                </div>
                <div className="mb-6 grid gap-3 md:grid-cols-3">
                  {BOSSES.map((b) => (
                    <div key={b.id} className="rounded-2xl border border-red-400/50 bg-red-950/60 p-3 text-left backdrop-blur">
                      <div className="text-3xl">{b.emoji}</div>
                      <div className="mt-1 font-black leading-tight text-white">⚠️ {b.name}</div>
                      <div className="text-[11px] font-bold text-red-300">chefão da fase {b.fromLevel} · {b.hp} HP · +{b.score}</div>
                      <div className="mt-1 text-[11px] font-bold leading-snug text-white/60">{b.behavior}</div>
                    </div>
                  ))}
                </div>
                <button onClick={() => setShowMonsters(false)} className="rounded-xl bg-black/40 px-6 py-2 text-xs font-black uppercase tracking-widest text-white/70">Voltar</button>
              </>
            ) : showStages ? (
              <>
                <h2 className="mb-5 text-4xl font-black italic text-white">ESCOLHA A FASE</h2>
                <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
                  {LEVELS.map((l) => (
                    <button key={l.level} onClick={() => startGame(l.level)} style={{ animationDelay: `${l.level * 0.06}s` }}
                      className={`bc-rise h-28 rounded-2xl border p-3 text-left backdrop-blur transition hover:scale-105 hover:-rotate-1 ${l.level === 10 ? 'border-red-400/60 bg-red-950/70' : 'border-white/15 bg-black/40'}`}>
                      <div className="text-xs font-black uppercase tracking-widest text-emerald-300">Fase {l.level}</div>
                      <div className="font-bold leading-snug text-white">{l.name}</div>
                      <div className="text-[11px] text-white/55">{l.subtitle}</div>
                    </button>
                  ))}
                </div>
                <button onClick={() => setShowStages(false)} className="rounded-xl bg-black/40 px-6 py-2 text-xs font-black uppercase tracking-widest text-white/70">Voltar</button>
              </>
            ) : (
              <>
                <div className="mb-2 flex items-end justify-center gap-3 text-5xl md:text-6xl" aria-hidden>
                  <span style={{ animation: 'bc-float 2.6s ease-in-out infinite' }}>🍌</span>
                  <span className="text-3xl" style={{ animation: 'bc-float 2.2s ease-in-out .3s infinite' }}>💨</span>
                  <span style={{ animation: 'bc-float 2.9s ease-in-out .55s infinite' }}>🍍</span>
                </div>
                <h1 className="text-7xl font-black italic leading-none tracking-tighter text-white md:text-8xl">
                  {'BANANA'.split('').map((c, i) => <span key={i} className="bc-letter" style={{ animationDelay: `${i * 0.07}s` }}>{c}</span>)}
                  <br />
                  <span className="bc-gradient">{'CHASE 3D'.split('').map((c, i) => <span key={i} className="bc-letter" style={{ animationDelay: `${0.45 + i * 0.06}s` }}>{c === ' ' ? ' ' : c}</span>)}</span>
                </h1>
                <p className="bc-rise mx-auto mt-4 max-w-lg font-bold text-white/85" style={{ animationDelay: '.95s' }}>
                  {hud.status === 'gameOver' ? `Fim de jogo na fase ${hud.level}. Pontos: ${hud.score}.`
                    : hud.status === 'win' ? `Vitória! Gorila Abacaxi Podre derrotado. Pontos: ${hud.score}.`
                    : hud.status === 'paused' ? 'Pausado. Respire, a selva espera.'
                    : 'Capture o abacaxi fugitivo em 10 fases 3D, colete bananas, mate os monstros híbridos e derrote os três chefões.'}
                </p>
                <div className="mx-auto mt-6 grid max-w-lg grid-cols-3 gap-3 text-white">
                  {(mode === 'plataforma' ? [['Avançar', 'A ◀ ▶ D'], ['Pular', 'ESPAÇO'], ['Atirar / Robô', 'F / T']] : [['Mover', 'W A S D'], ['Pular', 'ESPAÇO'], ['Atirar / Robô', 'F / T']]).map(([a, b], i) => (
                    <div key={a} className="bc-rise rounded-2xl bg-black/40 p-3 backdrop-blur" style={{ animationDelay: `${1.05 + i * 0.12}s` }}><div className="text-[10px] font-black uppercase text-emerald-300">{a}</div><div className="font-black">{b}</div></div>
                  ))}
                </div>
                <p className="bc-rise mt-3 text-xs font-bold text-white/60" style={{ animationDelay: '1.45s' }}>{mode === 'plataforma' ? 'Plataforma 3D: avance da esquerda para a direita até a bandeira 🏁 · 🤖 robô nas fases 2, 4, 7 e 9 leva você à Lua' : 'Arraste para girar a câmera · Q/E também gira · P pausa · no celular use os botões'}</p>
                <div className="bc-rise mx-auto mt-4 flex max-w-md justify-center gap-2" style={{ animationDelay: '1.5s' }} role="group" aria-label="Modo de jogo">
                  <button onClick={() => chooseMode('plataforma')} className={`flex-1 rounded-2xl px-4 py-3 font-black transition ${mode === 'plataforma' ? 'bg-yellow-300 text-emerald-950 shadow-[0_12px_36px_rgba(250,204,21,0.45)]' : 'border border-white/25 bg-black/40 text-white/70'}`}>➡️ Plataforma 3D</button>
                  <button onClick={() => chooseMode('livre')} className={`flex-1 rounded-2xl px-4 py-3 font-black transition ${mode === 'livre' ? 'bg-yellow-300 text-emerald-950 shadow-[0_12px_36px_rgba(250,204,21,0.45)]' : 'border border-white/25 bg-black/40 text-white/70'}`}>🧭 3D livre</button>
                </div>
                <div className="bc-rise mt-7 flex flex-wrap justify-center gap-4" style={{ animationDelay: '1.55s' }}>
                  <button onClick={() => { if (hud.status === 'paused') commandRef.current.pause = true; else startGame(1); }}
                    className="bc-btn rounded-2xl bg-gradient-to-r from-yellow-300 via-emerald-400 to-emerald-500 px-10 py-5 text-xl font-black uppercase tracking-widest text-emerald-950 shadow-[0_20px_50px_rgba(52,211,153,0.45)] transition hover:scale-110 hover:-rotate-1 active:scale-95">
                    {hud.status === 'paused' ? 'Continuar' : hud.status === 'idle' ? '▶ Jogar fase 1' : 'Jogar de novo'}
                  </button>
                  <button onClick={() => setShowStages(true)} className="bc-btn rounded-2xl border border-emerald-400/40 bg-black/45 px-8 py-5 text-lg font-black uppercase tracking-wider text-emerald-300 backdrop-blur transition hover:scale-110 hover:rotate-1">
                    Fases 1–10
                  </button>
                  <button onClick={() => setShowSkins(true)} className="rounded-2xl border border-yellow-300/50 bg-black/40 px-8 py-5 text-lg font-black uppercase tracking-wider text-yellow-300 transition hover:scale-105">
                    {skinById(skinId).emoji} Skins
                  </button>
                  <button onClick={() => setShowMonsters(true)} className="rounded-2xl border border-red-300/50 bg-black/40 px-8 py-5 text-lg font-black uppercase tracking-wider text-red-300 transition hover:scale-105">
                    🐊🦁 Monstros
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Robô lunar: conversa (cartão), decolagem e Lua jogáveis na cena 3D */}
      {robotOpen && robotStage === 'talk' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-[2px]" role="dialog" aria-label="Conversar com o robô">
          <div className="w-full max-w-lg rounded-[2rem] border border-cyan-300/50 bg-slate-900/95 p-6 text-center shadow-2xl">
            <div className="text-7xl" style={{ animation: 'bc-float 2.4s ease-in-out infinite' }}>🤖</div>
            <h2 className="mt-2 text-2xl font-black italic text-white">{ROBOT_NAME}</h2>
            <p className="mx-auto mt-3 max-w-md rounded-2xl bg-white/10 px-4 py-3 font-bold leading-snug text-cyan-100">{robotSays}</p>
            <div className="mt-5 grid gap-2">
              {ROBOT_DIALOGUE.map((d) => (
                <button key={d.ask} onClick={() => { ultra().robot('curious'); setRobotSays(d.answer); }} className="rounded-xl border border-cyan-300/40 bg-cyan-400/10 px-4 py-2.5 font-black text-cyan-200 transition hover:scale-[1.03]">💬 {d.ask}</button>
              ))}
              <button onClick={goToMoon} className="rounded-xl bg-gradient-to-r from-indigo-400 to-cyan-300 px-4 py-3.5 text-lg font-black uppercase tracking-wide text-slate-950 transition hover:scale-[1.03]">🚀 Vamos para a Lua!</button>
            </div>
            <button onClick={closeRobot} className="mt-5 rounded-xl bg-black/40 px-6 py-2.5 text-sm font-black uppercase tracking-widest text-white/80">Voltar ao jogo</button>
          </div>
        </div>
      )}
      {robotOpen && robotStage === 'launch' && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-50 flex justify-center px-4" aria-live="polite">
          <div className="rounded-full border border-indigo-300/60 bg-indigo-950/85 px-6 py-3 text-center font-black text-cyan-100 shadow-2xl backdrop-blur">
            🚀 {robotSays}
          </div>
        </div>
      )}
      {robotOpen && robotStage === 'moon' && (
        <div className="pointer-events-none absolute inset-x-0 top-[7.5rem] z-40 flex justify-center px-3">
          <div className="pointer-events-auto w-full max-w-md rounded-3xl border border-indigo-300/50 bg-indigo-950/80 p-3 text-center shadow-2xl backdrop-blur-md" role="dialog" aria-label="Na Lua com o robô">
            <div className="flex items-center justify-between gap-2">
              <span className="text-lg font-black italic text-white">🌙 NA LUA!</span>
              <span className="text-sm font-black text-yellow-300">Você {rps.wins} × {rps.losses} Robô</span>
              <button onClick={closeRobot} className="rounded-lg bg-black/50 px-3 py-1.5 text-xs font-black uppercase tracking-wide text-white/85">🌍 Selva</button>
            </div>
            <p className="mt-1.5 rounded-xl bg-white/10 px-3 py-2 text-sm font-bold leading-snug text-cyan-100" aria-live="polite">{robotSays}</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {RPS_CHOICES.map((c) => (
                <button key={c.id} disabled={rpsPhase === 'shake'} onClick={() => playRps(c.id)}
                  className={`rounded-2xl border px-2 py-2 font-black text-white transition hover:scale-105 active:scale-95 disabled:opacity-50 ${rpsPhase === 'shake' ? 'animate-bounce border-yellow-300/70 bg-yellow-400/20' : 'border-white/25 bg-white/10'}`}>
                  <span className="block text-3xl">{c.emoji}</span>{c.label}
                </button>
              ))}
            </div>
            <div className="mt-1.5 text-[11px] font-bold text-white/60">Ande e pule na gravidade lunar · colete 🍌 +100 · vitória no jogo +250</div>
          </div>
        </div>
      )}
    </div>
  );
}
