import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import * as THREE from 'three';
import { LEVELS } from '../game3d/levels';
import { Soundtrack } from '../game3d/music';
import {
  boxesForLevel, distance3D, enemyCountForLevel, fleeStep, scoreFor, stepPlayer,
  type Box3D, type PlayerState, type Vec3,
} from '../game3d/logic';
import {
  RARITY_COLOR, SKINS, isUnlocked, loadProgress, loadSkinId, newlyUnlocked,
  saveProgress, saveSkinId, skinById, type CombatSkin, type SkinProgress,
} from '../game3d/skins';

type Status = 'idle' | 'countdown' | 'playing' | 'paused' | 'gameOver' | 'win' | 'stageClear';
interface Hud { score: number; bananas: number; level: number; hp: number; bossHp?: number; status: Status; message: string; countdown: number; introId: number; progress: SkinProgress }

const mat = (color: string, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });
function mesh(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

function makeAccessory(skin: CombatSkin): THREE.Group {
  const g = new THREE.Group();
  const c = skin.colors;
  switch (skin.accessory) {
    case 'bandana': {
      const band = mesh(new THREE.TorusGeometry(0.34, 0.11, 8, 18), c.accent, 0.12, 1.62, 0);
      band.rotation.x = Math.PI / 2.4; g.add(band);
      for (const s of [-1, 1]) {
        const tail = mesh(new THREE.BoxGeometry(0.5, 0.09, 0.16), c.accent, -0.32, 1.5, 0.14 * s);
        tail.rotation.z = 0.5; tail.name = s < 0 ? 'tailL' : 'tailR'; g.add(tail);
      }
      break;
    }
    case 'helmet': {
      const dome = mesh(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), c.accent, 0.08, 1.52, 0);
      g.add(dome);
      g.add(mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.09, 16), c.limb, 0.08, 1.52, 0));
      break;
    }
    case 'pirate': {
      const brim = mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.08, 18), '#111827', 0.05, 1.72, 0);
      brim.scale.set(1, 1, 0.78); g.add(brim);
      const top = mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.34, 14), '#1f2937', 0.05, 1.9, 0);
      g.add(top);
      g.add(mesh(new THREE.SphereGeometry(0.11, 10, 10), '#f8fafc', 0.42, 1.9, 0));
      break;
    }
    case 'visor': {
      const visor = mesh(new THREE.BoxGeometry(0.18, 0.2, 0.62), c.accent, 0.42, 1.4, 0);
      (visor.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(c.accent);
      g.add(visor);
      g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), c.limb, -0.05, 2.1, 0));
      const tip = mesh(new THREE.SphereGeometry(0.08, 10, 10), c.accent, -0.05, 2.38, 0);
      (tip.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(c.accent);
      g.add(tip);
      break;
    }
    case 'mohawk': {
      for (let i = 0; i < 6; i++) {
        const flame = mesh(new THREE.ConeGeometry(0.13 - i * 0.008, 0.62 - Math.abs(i - 2.5) * 0.07, 7),
          i % 2 ? '#facc15' : '#ef4444', 0.34 - i * 0.13, 1.86 + Math.sin(i) * 0.04, 0);
        flame.rotation.z = 0.35 - i * 0.12; flame.name = `flame${i}`; g.add(flame);
      }
      break;
    }
    case 'hood': {
      const hood = mesh(new THREE.ConeGeometry(0.5, 0.95, 14), c.accent, -0.02, 1.78, 0);
      hood.rotation.z = 0.18; g.add(hood);
      const cape = mesh(new THREE.ConeGeometry(0.52, 1.35, 12, 1, true), c.shoe, -0.22, 0.95, 0);
      (cape.material as THREE.MeshStandardMaterial).transparent = true;
      (cape.material as THREE.MeshStandardMaterial).opacity = 0.82;
      cape.name = 'cape'; g.add(cape);
      break;
    }
    case 'crown': {
      g.add(mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.24, 10), '#facc15', 0.02, 1.86, 0));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.add(mesh(new THREE.ConeGeometry(0.09, 0.3, 6), '#fde047', 0.02 + Math.cos(a) * 0.34, 2.1, Math.sin(a) * 0.34));
      }
      g.add(mesh(new THREE.SphereGeometry(0.09, 10, 10), '#dc2626', 0.4, 1.88, 0));
      break;
    }
    default: break;
  }
  return g;
}

function makeBananaHero(skin: CombatSkin): THREE.Group {
  const g = new THREE.Group();
  const c = skin.colors;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(0.34, 0.75, 0),
    new THREE.Vector3(0.3, 1.35, 0), new THREE.Vector3(-0.05, 1.72, 0),
  ]);
  const body = mesh(new THREE.TubeGeometry(curve, 20, 0.3, 10), c.body);
  if (skin.id === 'robo') (body.material as THREE.MeshStandardMaterial).metalness = 0.65;
  if (skin.id === 'fantasma') {
    (body.material as THREE.MeshStandardMaterial).transparent = true;
    (body.material as THREE.MeshStandardMaterial).opacity = 0.88;
    (body.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(c.accent);
    (body.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35;
  }
  g.add(body);
  // Cinto de combate + fivela da cor da skin.
  const belt = mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 18), c.accent, 0.3, 0.82, 0);
  belt.rotation.x = Math.PI / 2.15; g.add(belt);
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.16, 0.2), c.shot, 0.62, 0.82, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.34, 8), skin.accessory === 'none' ? '#65a30d' : c.accent, -0.08, 1.86, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.085, 12, 12), '#111827', 0.34, 1.38, 0.16 * s));
    const arm = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.72, 8), c.limb, 0.05, 0.95, 0.42 * s);
    arm.rotation.x = s * 0.9; arm.name = s < 0 ? 'armL' : 'armR'; g.add(arm);
    // Luva de combate na ponta do braço.
    g.add(mesh(new THREE.SphereGeometry(0.12, 10, 10), c.accent, 0.05, 0.72, 0.68 * s));
    const leg = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8), c.limb, 0.02, 0.18, 0.2 * s);
    leg.name = s < 0 ? 'legL' : 'legR'; g.add(leg);
    g.add(mesh(new THREE.SphereGeometry(0.13, 10, 10), c.shoe, 0.1, 0.02, 0.2 * s));
  }
  const smile = mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 16, Math.PI), '#111827', 0.48, 1.18, 0);
  smile.rotation.set(0, Math.PI / 2, Math.PI); g.add(smile);
  g.add(makeAccessory(skin));
  // Aura giratória no chão, cor da skin (lendárias brilham mais).
  const aura = mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 36), c.aura, 0, 0.06, 0);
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
  const body = mesh(new THREE.SphereGeometry(0.52, 18, 14), '#f59e0b', 0, 0.72, 0);
  body.scale.set(1, 1.35, 1); g.add(body);
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(new THREE.ConeGeometry(0.13, 0.85, 7), '#16a34a', Math.cos(i) * 0.18, 1.75, Math.sin(i) * 0.18);
    leaf.rotation.set(Math.sin(i) * 0.55, 0, Math.cos(i) * 0.55); g.add(leaf);
  }
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.07, 10, 10), '#111827', 0.42, 0.95, 0.2 * s));
  return g;
}

function makeMonkey(boss = false): THREE.Group {
  const g = new THREE.Group();
  const fur = boss ? '#27272a' : '#92400e';
  const body = mesh(new THREE.SphereGeometry(0.55, 16, 12), fur, 0, 0.75, 0); body.scale.set(1, 1.15, 0.9); g.add(body);
  g.add(mesh(new THREE.SphereGeometry(0.42, 16, 12), fur, 0.15, 1.55, 0));
  g.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), '#f5d0a9', 0.42, 1.48, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.16, 10, 10), fur, 0.05, 1.62, 0.45 * s));
    g.add(mesh(new THREE.SphereGeometry(0.06, 8, 8), '#111827', 0.62, 1.58, 0.15 * s));
    const arm = mesh(new THREE.CylinderGeometry(0.11, 0.09, 1.05, 8), fur, -0.05, 0.78, 0.62 * s);
    arm.rotation.x = s * 0.5; arm.name = s < 0 ? 'armL' : 'armR'; g.add(arm);
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.55, 8), fur, 0, 0.25, 0.28 * s));
  }
  if (boss) {
    const crown = mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.28, 8), '#facc15', 0.12, 2.05, 0); g.add(crown);
    g.scale.setScalar(2.15);
  }
  return g;
}

function makeBat(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.34, 14, 10), '#4c1d95', 0, 0, 0));
  for (const s of [-1, 1]) {
    const wing = mesh(new THREE.ConeGeometry(0.42, 1.25, 4), '#6d28d9', 0, 0.08, 0.72 * s);
    wing.rotation.x = s * Math.PI / 2; wing.scale.set(1, 1, 0.18);
    wing.name = s < 0 ? 'wingL' : 'wingR'; g.add(wing);
    g.add(mesh(new THREE.ConeGeometry(0.1, 0.3, 6), '#4c1d95', 0, 0.42, 0.18 * s));
    g.add(mesh(new THREE.SphereGeometry(0.055, 8, 8), '#facc15', 0.3, 0.08, 0.13 * s));
  }
  return g;
}

function makeCollectible(): THREE.Group {
  const g = new THREE.Group();
  const arc = mesh(new THREE.TorusGeometry(0.3, 0.1, 10, 18, Math.PI * 1.25), '#fde047');
  arc.rotation.z = Math.PI * 0.85; g.add(arc);
  return g;
}

interface Enemy3D { group: THREE.Group; pos: Vec3; kind: 'monkey' | 'bat' | 'boss'; hp: number; dir: number; minX: number; maxX: number; baseY: number; phase: number; alive: boolean }
interface Shot { mesh: THREE.Mesh; vel: Vec3; life: number }
interface TrailDot { mesh: THREE.Mesh; life: number }
interface Pickup { group: THREE.Group; pos: Vec3; taken: boolean }

export default function Game3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const touchRef = useRef({ x: 0, z: 0, jump: false, fire: false });
  const commandRef = useRef<{ start?: number; pause?: boolean }>({});
  const [hud, setHud] = useState<Hud>({ score: 0, bananas: 0, level: 1, hp: 3, status: 'idle', message: '', countdown: 0, introId: 0, progress: loadProgress() });
  const [skinId, setSkinId] = useState<string>(() => loadSkinId(loadProgress()));
  const skinRef = useRef(skinId);
  const [showSkins, setShowSkins] = useState(false);
  const chooseSkin = (id: string) => {
    if (!isUnlocked(skinById(id), hud.progress)) return;
    setSkinId(id); skinRef.current = id; saveSkinId(id);
    [659, 880, 1319].forEach((f, i) => beep(f, i * 0.07, 0.14, 'square'));
  };
  const [showStages, setShowStages] = useState(false);
  // Introdução cinematográfica de abertura (pulável) + cartão de fase.
  const [bootIntro, setBootIntro] = useState(true);
  const [levelCard, setLevelCard] = useState(0);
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
  // Jingle sintetizado (sem asset): arpejo rápido ao começar + bip da contagem.
  const audioRef = useRef<AudioContext | null>(null);
  const beep = (freq: number, delay = 0, dur = 0.12, type: OscillatorType = 'triangle') => {
    try {
      audioRef.current ??= new (window.AudioContext || (window as any).webkitAudioContext)();
      const ctx = audioRef.current, osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + delay); osc.stop(ctx.currentTime + delay + dur);
    } catch { /* áudio é enfeite: nunca quebra o jogo */ }
  };
  useEffect(() => {
    if (hud.status === 'countdown' && hud.countdown > 0) beep(hud.countdown === 1 ? 880 : 520, 0, 0.14, 'square');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hud.status, hud.countdown]);
  // Trilha procedural por cenário: encantada nas fases claras, macabra nas
  // sombrias e intensa no chefe. Começa no gesto de jogar (autoplay).
  const soundtrackRef = useRef<Soundtrack | null>(null);
  const [muted, setMuted] = useState(() => { try { return localStorage.getItem('banana-chase-muted') === '1'; } catch { return false; } });
  useEffect(() => {
    soundtrackRef.current ??= new Soundtrack();
    soundtrackRef.current.setMuted(muted);
    if (hud.status === 'countdown' || hud.status === 'playing') soundtrackRef.current.ensureStarted();
    soundtrackRef.current.setScene(hud.level, hud.status);
  }, [hud.level, hud.status, muted]);
  useEffect(() => () => soundtrackRef.current?.dispose(), []);
  const toggleMuted = () => {
    setMuted((m) => { try { localStorage.setItem('banana-chase-muted', m ? '0' : '1'); } catch { /* sem persistência, sem problema */ } return !m; });
  };
  const startGame = (atLevel: number) => {
    setBootIntro(false); setShowStages(false); setShowSkins(false);
    soundtrackRef.current ??= new Soundtrack();
    soundtrackRef.current.setMuted(muted);
    soundtrackRef.current.ensureStarted();
    soundtrackRef.current.setScene(atLevel, 'countdown');
    [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.09, 0.16));
    commandRef.current.start = atLevel;
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
    const hemi = new THREE.HemisphereLight('#ffffff', '#14532d', 1.55); scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff7cc', 2.4);
    sun.position.set(8, 16, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
    scene.add(sun);

    let world = new THREE.Group(); scene.add(world);
    let appliedSkinId = skinRef.current;
    let hero = makeBananaHero(skinById(appliedSkinId)); scene.add(hero);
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
    const pineapple = makePineapple(); scene.add(pineapple);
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
    const particles = new THREE.Points(particleGeo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
    scene.add(particles);

    let status: Status = 'idle';
    let level = 1, score = 0, bananas = 0, hp = 3, invuln = 0, fireCooldown = 0, stageTimer = 0, time = 0;
    let introTimer = 0, introId = 0; // contagem 3-2-1-VAI + cartão de introdução da fase
    let boxes: Box3D[] = [];
    let enemies: Enemy3D[] = [];
    let pickups: Pickup[] = [];
    let shots: Shot[] = [];
    let trail: TrailDot[] = [];
    let facing = new THREE.Vector2(1, 0);
    let yaw = 0;
    const player: PlayerState = { pos: { x: -8.6, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, onGround: true, coyote: 0, jumpBuffer: 0 };
    const targetPos: Vec3 = { x: 8.4, y: 0, z: 0 };
    let lastHud = '';

    const emit = (message = '') => {
      const boss = enemies.find((e) => e.kind === 'boss' && e.alive);
      const next: Hud = { score, bananas, level, hp, bossHp: boss?.hp, status, message, countdown: status === 'countdown' ? Math.max(1, Math.ceil(introTimer / 0.45)) : 0, introId, progress };
      const key = JSON.stringify(next);
      if (key !== lastHud) { lastHud = key; setHud(next); }
    };

    function buildStage(nextLevel: number) {
      level = nextLevel;
      bumpProgress({ bestLevel: nextLevel });
      const info = LEVELS[level - 1];
      scene.background = new THREE.Color(info.sky);
      scene.fog = new THREE.Fog(info.fog, 24, 58);
      scene.remove(world);
      world.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
      world = new THREE.Group(); scene.add(world);
      boxes = boxesForLevel(info.platforms);
      enemies = []; pickups = []; shots = [];

      // Chão distante + plataformas com topo de grama e laterais de terra/pedra.
      const far = mesh(new THREE.CircleGeometry(34, 40), info.ground, 0, -2.4, -8);
      far.rotation.x = -Math.PI / 2; far.castShadow = false; world.add(far);
      for (const b of boxes) {
        const base = mesh(new THREE.BoxGeometry(b.w, b.h + 1.4, b.d), info.platform, b.cx, b.top - (b.h + 1.4) / 2 + 0.18, b.cz);
        world.add(base);
        const top = mesh(new THREE.BoxGeometry(b.w + 0.12, 0.36, b.d + 0.12), level >= 6 ? info.accent : '#22c55e', b.cx, b.top - 0.18, b.cz);
        world.add(top);
      }
      // Árvores, pedras e flores procedurais (determinísticas por fase).
      let seed = level * 9973;
      const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 34; i++) {
        const x = -15 + rand() * 30, z = -9 - rand() * 9, s = 0.8 + rand() * 1.5;
        const tree = new THREE.Group();
        tree.add(mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.6, 7), '#713f12', 0, 0.8, 0));
        tree.add(mesh(new THREE.ConeGeometry(1.05, 2.8, 8), level >= 8 ? '#365314' : '#15803d', 0, 2.7, 0));
        tree.position.set(x, -2.2, z); tree.scale.setScalar(s); world.add(tree);
      }
      for (let i = 0; i < 26; i++) {
        const b = boxes[Math.floor(rand() * boxes.length)];
        const flower = mesh(new THREE.SphereGeometry(0.09, 8, 8), ['#f472b6', '#facc15', '#ffffff'][i % 3],
          b.cx + (rand() - 0.5) * Math.max(1, b.w - 1), b.top + 0.12, b.cz + (rand() - 0.5) * 3.6);
        world.add(flower);
      }
      // Bananas coletáveis sobre as plataformas.
      for (const b of boxes) {
        const n = Math.max(1, Math.floor(b.w / 3));
        for (let i = 0; i < n; i++) {
          const pos = { x: b.cx - b.w / 2 + (i + 1) * (b.w / (n + 1)), y: b.top + 0.75, z: b.cz + ((i % 2) ? 1 : -1) * 0.8 };
          const group = makeCollectible(); group.position.set(pos.x, pos.y, pos.z);
          world.add(group); pickups.push({ group, pos, taken: false });
        }
      }
      // Inimigos.
      const count = enemyCountForLevel(level);
      for (let i = 0; i < count; i++) {
        const boss = level === 10;
        const b = boxes[1 + (i % Math.max(1, boxes.length - 1))] || boxes[0];
        const kind: Enemy3D['kind'] = boss ? 'boss' : (level >= 2 && i % 3 === 2 ? 'bat' : 'monkey');
        const group = kind === 'bat' ? makeBat() : makeMonkey(boss);
        const pos = boss
          ? { x: 5.5, y: 0, z: 0 }
          : { x: Math.max(-8, Math.min(8.5, b.cx + (rand() - 0.5) * Math.max(1, b.w - 2))), y: kind === 'bat' ? b.top + 2.3 : b.top, z: b.cz };
        if (Math.abs(pos.x - player.pos.x) < 3) pos.x += 4;
        group.position.set(pos.x, pos.y, pos.z); world.add(group);
        enemies.push({ group, pos, kind, hp: boss ? 15 : 1, dir: i % 2 ? 1 : -1, minX: boss ? -7 : b.cx - b.w / 2 + 0.7, maxX: boss ? 8.5 : b.cx + b.w / 2 - 0.7, baseY: pos.y, phase: rand() * 6.28, alive: true });
      }
      player.pos = { x: -8.6, y: 0, z: 0 }; player.vel = { x: 0, y: 0, z: 0 }; player.onGround = true;
      targetPos.x = 8.4; targetPos.y = 0; targetPos.z = 0;
      pineapple.visible = level < 10;
      hp = Math.min(3, hp + 1);
      emit(`${info.name} — ${info.subtitle}`);
    }

    function start(atLevel = 1) {
      score = 0; bananas = 0; hp = 3;
      buildStage(atLevel);
      // Introdução da fase: cartão + contagem 3-2-1 com câmera varrendo a cena.
      introId += 1; introTimer = 1.35; status = 'countdown'; yaw = -0.9;
      emit();
    }

    function damage(fromX: number) {
      if (invuln > 0 || status !== 'playing') return;
      hp -= 1; invuln = 1.1;
      player.vel.y = 6; player.pos.x += player.pos.x < fromX ? -0.8 : 0.8;
      if (hp <= 0) { status = 'gameOver'; emit('Os macacos venceram desta vez.'); }
      else emit('Ai! Restam ' + hp + ' corações.');
    }

    const resize = () => {
      const w = mount.clientWidth || window.innerWidth, h = mount.clientHeight || window.innerHeight;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize(); window.addEventListener('resize', resize);
    buildStage(1); status = 'idle'; emit();

    let dragging = false, lastPointerX = 0;
    const onPointerDown = (e: PointerEvent) => { dragging = true; lastPointerX = e.clientX; };
    const onPointerMove = (e: PointerEvent) => { if (dragging) { yaw -= (e.clientX - lastPointerX) * 0.005; lastPointerX = e.clientX; } };
    const onPointerUp = () => { dragging = false; };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const clock = new THREE.Clock();
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      time += dt;
      if (commandRef.current.start) { const l = commandRef.current.start; commandRef.current.start = undefined; start(l); }
      if (commandRef.current.pause) { commandRef.current.pause = false; if (status === 'playing') status = 'paused'; else if (status === 'paused') status = 'playing'; emit(); }

      if (status === 'stageClear') {
        stageTimer -= dt;
        if (stageTimer <= 0) {
          buildStage(level + 1);
          introId += 1; introTimer = 1.35; status = 'countdown'; yaw = -0.9; emit();
        }
      }
      if (status === 'countdown') {
        introTimer -= dt;
        yaw += dt * 0.85; // varredura cinematográfica até alinhar atrás do herói
        emit();
        if (introTimer <= 0) { status = 'playing'; yaw = 0; emit('VAI! Capture o abacaxi!'); }
      }
      // Partículas caem e giram sempre (introdução e jogo).
      particles.rotation.y = time * 0.03;
      particles.position.y = -((time * 0.55) % 3);

      if (status === 'playing') {
        const k = keysRef.current;
        let ix = ((k['d'] || k['arrowright']) ? 1 : 0) - ((k['a'] || k['arrowleft']) ? 1 : 0) + touchRef.current.x;
        let iz = ((k['s'] || k['arrowdown']) ? 1 : 0) - ((k['w'] || k['arrowup']) ? 1 : 0) + touchRef.current.z;
        // Movimento relativo à câmera (yaw por arrastar ou Q/E).
        if (k['q']) yaw += dt * 1.8;
        if (k['e']) yaw -= dt * 1.8;
        const cos = Math.cos(yaw), sin = Math.sin(yaw);
        const rx = ix * cos - iz * sin, rz = ix * sin + iz * cos;
        const jumpHeld = !!(k[' '] || k['space'] || touchRef.current.jump);
        const jumpPressed = jumpHeld && !(animate as any)._jumpWas;
        (animate as any)._jumpWas = jumpHeld;
        stepPlayer(player, { x: rx, z: rz, jumpPressed, jumpHeld }, boxes, dt);
        if (Math.hypot(rx, rz) > 0.1) facing.set(rx, rz).normalize();
        if (player.pos.y < -7) { hp -= 1; invuln = 1; player.pos = { x: -8.6, y: 0.2, z: 0 }; player.vel.y = 0; if (hp <= 0) status = 'gameOver'; emit('Você caiu!'); }

        invuln = Math.max(0, invuln - dt);
        fireCooldown = Math.max(0, fireCooldown - dt);
        if ((k['f'] || k['shift'] || touchRef.current.fire) && fireCooldown === 0) {
          fireCooldown = 0.3;
          const s = makeShot(skinById(appliedSkinId));
          s.position.set(player.pos.x + facing.x * 0.7, player.pos.y + 1.05, player.pos.z + facing.y * 0.7);
          world.add(s);
          shots.push({ mesh: s, vel: { x: facing.x * 15, y: 0.4, z: facing.y * 15 }, life: 1.6 });
        }
        for (const shot of shots) {
          shot.life -= dt;
          shot.mesh.rotation.x += dt * 14; shot.mesh.rotation.y += dt * 11;
          // Rastro luminoso da skin atrás do projétil.
          const dot = mesh(new THREE.SphereGeometry(0.09, 8, 8), skinById(appliedSkinId).colors.trail,
            shot.mesh.position.x, shot.mesh.position.y, shot.mesh.position.z);
          dot.castShadow = false;
          (dot.material as THREE.MeshStandardMaterial).transparent = true;
          (dot.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(skinById(appliedSkinId).colors.trail);
          world.add(dot); trail.push({ mesh: dot, life: 0.32 });
          shot.mesh.position.x += shot.vel.x * dt;
          shot.mesh.position.y += shot.vel.y * dt;
          shot.mesh.position.z += shot.vel.z * dt;
          const sp = { x: shot.mesh.position.x, y: shot.mesh.position.y, z: shot.mesh.position.z };
          for (const e of enemies) {
            if (!e.alive) continue;
            const center = { x: e.pos.x, y: e.pos.y + (e.kind === 'boss' ? 2.4 : e.kind === 'bat' ? 0 : 0.9), z: e.pos.z };
            if (distance3D(sp, center) < (e.kind === 'boss' ? 1.7 : 0.85)) {
              shot.life = 0; e.hp -= 1;
              e.group.position.x += facing.x * 0.25;
              if (e.hp <= 0) {
                e.alive = false; e.group.visible = false;
                score += scoreFor(e.kind === 'boss' ? 'boss' : 'enemy');
                if (e.kind === 'boss') { status = 'win'; const unlockedMsg = bumpProgress({ wins: progress.wins + 1 }); emit(unlockedMsg || 'Gorilla King derrotado!'); }
                else emit('Inimigo derrotado! +250');
              } else emit(`Chefe atingido! HP ${e.hp}/15`);
            }
          }
          if (shot.life <= 0) world.remove(shot.mesh);
        }
        shots = shots.filter((s) => s.life > 0);
        for (const t of trail) {
          t.life -= dt;
          t.mesh.scale.setScalar(Math.max(0.05, t.life / 0.32));
          (t.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, t.life / 0.32) * 0.8;
          if (t.life <= 0) world.remove(t.mesh);
        }
        trail = trail.filter((t) => t.life > 0);

        for (const p of pickups) {
          if (p.taken) continue;
          p.group.rotation.y += dt * 3;
          p.group.position.y = p.pos.y + Math.sin(time * 3 + p.pos.x) * 0.12;
          if (distance3D({ x: player.pos.x, y: player.pos.y + 0.8, z: player.pos.z }, p.pos) < 0.95) {
            p.taken = true; p.group.visible = false; bananas += 1; score += scoreFor('banana');
            const unlockedMsg = bumpProgress({ totalBananas: progress.totalBananas + 1 });
            emit(unlockedMsg);
          }
        }

        for (const e of enemies) {
          if (!e.alive) continue;
          const speed = e.kind === 'boss' ? 1.7 : e.kind === 'bat' ? 2.2 : 1.55 + level * 0.08;
          // Chefe persegue; demais patrulham a plataforma.
          if (e.kind === 'boss') e.dir = player.pos.x > e.pos.x ? 1 : -1;
          e.pos.x += e.dir * speed * dt;
          if (e.pos.x < e.minX || e.pos.x > e.maxX) { e.dir *= -1; e.pos.x = Math.max(e.minX, Math.min(e.maxX, e.pos.x)); }
          if (e.kind === 'bat') e.pos.y = e.baseY + Math.sin(time * 3.2 + e.phase) * 0.45;
          e.group.position.set(e.pos.x, e.pos.y, e.pos.z);
          e.group.rotation.y = e.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          const swing = Math.sin(time * 9 + e.phase) * 0.55;
          const armL = e.group.getObjectByName('armL'), armR = e.group.getObjectByName('armR');
          if (armL) armL.rotation.z = swing;
          if (armR) armR.rotation.z = -swing;
          const wingL = e.group.getObjectByName('wingL'), wingR = e.group.getObjectByName('wingR');
          if (wingL) wingL.rotation.y = Math.sin(time * 18 + e.phase) * 0.5;
          if (wingR) wingR.rotation.y = -Math.sin(time * 18 + e.phase) * 0.5;
          const center = { x: e.pos.x, y: e.pos.y + (e.kind === 'boss' ? 2.2 : e.kind === 'bat' ? 0 : 0.9), z: e.pos.z };
          const d = distance3D({ x: player.pos.x, y: player.pos.y + 0.8, z: player.pos.z }, center);
          if (d < (e.kind === 'boss' ? 1.9 : 0.95)) {
            // Pisada por cima derrota inimigo comum.
            if (e.kind !== 'boss' && player.vel.y < -2 && player.pos.y > e.pos.y + 0.7) {
              e.alive = false; e.group.visible = false; player.vel.y = 8.5; score += scoreFor('enemy'); emit('Pisada certeira! +250');
            } else damage(e.pos.x);
          }
        }

        if (level < 10) {
          fleeStep(targetPos, player.pos, dt, 3.1 + level * 0.12);
          pineapple.position.set(targetPos.x, targetPos.y + Math.abs(Math.sin(time * 7)) * 0.22, targetPos.z);
          pineapple.rotation.y += dt * 2.2;
          if (distance3D({ x: player.pos.x, y: player.pos.y + 0.7, z: player.pos.z }, { x: targetPos.x, y: 0.8, z: targetPos.z }) < 1.05) {
            score += scoreFor('catch') + scoreFor('stage');
            status = 'stageClear'; stageTimer = 1.6;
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
        hero = makeBananaHero(skinById(appliedSkinId));
        hero.position.copy(pos); hero.rotation.y = rot;
        scene.add(hero);
      }
      const aura = hero.getObjectByName('aura');
      if (aura) { aura.rotation.z = time * 2.4; const pulse = 1 + Math.sin(time * 5) * 0.1; aura.scale.set(pulse, pulse, 1); }
      for (let i = 0; i < 6; i++) {
        const flame = hero.getObjectByName(`flame${i}`);
        if (flame) flame.scale.y = 1 + Math.sin(time * 16 + i * 1.7) * 0.28;
      }
      const cape = hero.getObjectByName('cape');
      if (cape) cape.rotation.x = Math.sin(time * 4) * 0.12;

      // Animação do herói: corrida, pulo e piscada ao tomar dano.
      hero.position.set(player.pos.x, player.pos.y, player.pos.z);
      hero.rotation.y = Math.atan2(facing.x, facing.y) - Math.PI / 2;
      const moving = Math.hypot(player.vel.x, player.vel.z) > 0.4 && status === 'playing';
      const swing = moving ? Math.sin(time * 13) * 0.8 : 0;
      const armL = hero.getObjectByName('armL'), armR = hero.getObjectByName('armR');
      const legL = hero.getObjectByName('legL'), legR = hero.getObjectByName('legR');
      if (armL) armL.rotation.z = swing;
      if (armR) armR.rotation.z = -swing;
      if (legL) legL.rotation.z = -swing * 0.8;
      if (legR) legR.rotation.z = swing * 0.8;
      hero.visible = invuln <= 0 || Math.floor(time * 14) % 2 === 0;
      if (status === 'idle') {
        // Encenação da introdução: herói persegue o abacaxi em círculo no palco.
        const a = time * 0.9;
        hero.position.set(Math.cos(a) * 3.4, Math.abs(Math.sin(time * 9)) * 0.28, Math.sin(a) * 2.1);
        hero.rotation.y = -a;
        pineapple.position.set(Math.cos(a + 0.85) * 3.4, Math.abs(Math.sin(time * 11)) * 0.34, Math.sin(a + 0.85) * 2.1);
        pineapple.rotation.y = -(a + 0.85);
        for (const p of pickups) { if (!p.taken) p.group.rotation.y += dt * 3; }
        for (const e of enemies) { if (e.alive) e.group.position.y = e.pos.y + Math.abs(Math.sin(time * 6 + e.phase)) * 0.16; }
      }
      if (status === 'countdown') {
        hero.position.y = player.pos.y + Math.abs(Math.sin(time * 10)) * 0.22; // aquecendo na largada
        hero.rotation.y = Math.PI / 2;
        pineapple.position.set(targetPos.x, Math.abs(Math.sin(time * 12)) * 0.3, targetPos.z);
        pineapple.rotation.y += dt * 6;
      }

      // Câmera: orbital cinematográfica na introdução; terceira pessoa no jogo.
      if (status === 'idle') {
        const a = time * 0.22;
        camera.position.lerp(new THREE.Vector3(Math.sin(a) * 12.5, 5.4 + Math.sin(time * 0.5) * 1.1, Math.cos(a) * 12.5), 0.045);
        camera.lookAt(0, 1.1, 0);
      } else {
        const camTarget = new THREE.Vector3(player.pos.x, player.pos.y + 1.3, player.pos.z);
        const desired = new THREE.Vector3(
          player.pos.x - Math.sin(yaw) * 2.2,
          player.pos.y + 7.6,
          player.pos.z + Math.cos(yaw) * 11.5,
        );
        camera.position.lerp(desired, status === 'countdown' ? 0.12 : 0.07);
        camera.lookAt(camTarget);
      }
      renderer.render(scene, camera);
    };
    animate();

    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keysRef.current[key] = true;
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
      if (key === 'p' || key === 'escape') commandRef.current.pause = true;
      if (key === 'enter' && status !== 'playing' && status !== 'countdown') commandRef.current.start = 1;
    };
    const up = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  const press = (patch: Partial<typeof touchRef.current>) => ({
    onPointerDown: (e: ReactPointerEvent) => { e.preventDefault(); Object.assign(touchRef.current, patch); },
    onPointerUp: () => { touchRef.current = { x: 0, z: 0, jump: false, fire: false }; },
    onPointerCancel: () => { touchRef.current = { x: 0, z: 0, jump: false, fire: false }; },
    onPointerLeave: () => { touchRef.current = { x: 0, z: 0, jump: false, fire: false }; },
  });
  const btn = 'pointer-events-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/25 bg-black/45 text-2xl font-black text-white backdrop-blur active:scale-90 touch-none select-none';

  return (
    <div className="relative h-full w-full overflow-hidden bg-emerald-950 select-none">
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
              🍍 O abacaxi fugiu. 🐒 Os macacos cercaram. 👑 O Gorilla King espera.
            </p>
            <div className="bc-rise mt-8 rounded-full bg-yellow-300 px-8 py-3 text-sm font-black uppercase tracking-[0.3em] text-emerald-950 shadow-[0_18px_50px_rgba(250,204,21,0.45)]" style={{ animationDelay: '2.15s' }}>
              Toque para entrar na selva
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 overflow-hidden bg-black/45 py-2 backdrop-blur">
            <div className="flex w-max whitespace-nowrap text-sm font-black uppercase tracking-[0.35em] text-emerald-200" style={{ animation: 'bc-marquee 16s linear infinite' }}>
              {[0, 1].map((n) => <span key={n} className="pr-8">10 fases 3D 🍌 capture o abacaxi 🍍 pise nos macacos 🐒 fuja dos morcegos 🦇 derrote o Gorilla King 👑&nbsp;</span>)}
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
              {hud.level === 10 ? '⚠️ Batalha final ⚠️' : `Fase ${hud.level} de 10`}
            </div>
            <div className="mt-2 text-5xl font-black italic leading-none text-white md:text-7xl">{LEVELS[hud.level - 1].name}</div>
            <div className="mt-2 font-bold text-white/75">{LEVELS[hud.level - 1].subtitle} · {hud.level === 10 ? 'Derrote o Gorilla King 👑' : 'Capture o abacaxi fugitivo 🍍'}</div>
          </div>
          <div key={`${levelCard}-${hud.countdown}`} className="mt-8 text-9xl font-black italic text-yellow-300 drop-shadow-[0_10px_30px_rgba(0,0,0,0.6)]"
            style={{ animation: 'bc-count .45s ease-out forwards' }}>
            {hud.countdown}
          </div>
        </div>
      )}

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-4 text-white">
        <div className="rounded-2xl bg-black/45 px-4 py-2 backdrop-blur">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-300">Banana Chase 3D · Fase {hud.level}/10</div>
          <div className="text-2xl font-black tabular-nums">{String(hud.score).padStart(6, '0')}</div>
        </div>
        <div className="rounded-2xl bg-black/45 px-4 py-2 text-right backdrop-blur">
          <div className="text-xl">{'❤️'.repeat(Math.max(0, hud.hp))}{'🖤'.repeat(Math.max(0, 3 - hud.hp))}</div>
          <div className="text-sm font-bold text-yellow-300">🍌 {hud.bananas} · {skinById(skinId).emoji} {skinById(skinId).name}</div>
          {hud.bossHp !== undefined && <div className="text-sm font-black text-red-300">Gorilla King HP {hud.bossHp}/15</div>}
        </div>
      </div>
      {hud.message && hud.status === 'playing' && (
        <div className="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2 rounded-full bg-black/55 px-4 py-1.5 text-sm font-bold text-white backdrop-blur">{hud.message}</div>
      )}
      <button onClick={() => { commandRef.current.pause = true; }} className="absolute right-4 top-28 z-30 rounded-xl bg-black/45 px-3 py-2 text-sm font-black text-white backdrop-blur" aria-label="Pausar">
        {hud.status === 'paused' ? '▶' : '⏸'}
      </button>
      <button onClick={toggleMuted} className="absolute right-16 top-28 z-30 rounded-xl bg-black/45 px-3 py-2 text-sm font-black text-white backdrop-blur" aria-label={muted ? 'Ligar a música' : 'Silenciar a música'}>
        {muted ? '🔇' : '🔊'}
      </button>

      {/* Controles de toque */}
      {hud.status === 'playing' && (
        <div className="absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
          <div className="grid grid-cols-3 gap-2">
            <span /><button className={btn} aria-label="Para longe" {...press({ z: -1 })}>▲</button><span />
            <button className={btn} aria-label="Esquerda" {...press({ x: -1 })}>◀</button>
            <button className={btn} aria-label="Para perto" {...press({ z: 1 })}>▼</button>
            <button className={btn} aria-label="Direita" {...press({ x: 1 })}>▶</button>
          </div>
          <div className="flex items-end gap-3">
            <button className={`${btn} bg-orange-500/70 text-sm`} aria-label="Atirar" {...press({ fire: true })}>🔥</button>
            <button className={`${btn} h-24 w-24 bg-emerald-400/80 text-base text-emerald-950`} aria-label="Pular" {...press({ jump: true })}>PULAR</button>
          </div>
        </div>
      )}

      {/* Telas */}
      {hud.status !== 'playing' && hud.status !== 'countdown' && !bootIntro && (
        <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-gradient-to-b from-emerald-950/45 via-emerald-950/25 to-emerald-950/80 p-6">
          <div className="w-full max-w-2xl text-center">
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
                    : hud.status === 'win' ? `Vitória! Gorilla King derrotado. Pontos: ${hud.score}.`
                    : hud.status === 'paused' ? 'Pausado. Respire, a selva espera.'
                    : 'Capture o abacaxi fugitivo em 10 fases 3D, colete bananas, pise nos macacos e derrote o Gorilla King.'}
                </p>
                <div className="mx-auto mt-6 grid max-w-lg grid-cols-3 gap-3 text-white">
                  {[['Mover', 'W A S D'], ['Pular', 'ESPAÇO'], ['Atirar', 'F']].map(([a, b], i) => (
                    <div key={a} className="bc-rise rounded-2xl bg-black/40 p-3 backdrop-blur" style={{ animationDelay: `${1.05 + i * 0.12}s` }}><div className="text-[10px] font-black uppercase text-emerald-300">{a}</div><div className="font-black">{b}</div></div>
                  ))}
                </div>
                <p className="bc-rise mt-3 text-xs font-bold text-white/60" style={{ animationDelay: '1.45s' }}>Arraste para girar a câmera · Q/E também gira · P pausa · no celular use os botões</p>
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
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
