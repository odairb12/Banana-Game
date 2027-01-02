// Desenha a simulação em Three.js, lê teclado/controle/toque e toca os sons.
// As regras ficam em sim.ts e session.ts.

import * as THREE from 'three';
import { markBooted } from '../debug';
import { GameAudio } from './audio';
import { Governor } from './quality';
import type { Difficulty } from './difficulty';
import type { ThemeName } from './music';
import {
  makeHero, makePineapple, makeMonster, makeRobot, makeCoinBanana, makeCrate, makeSpring,
  makeFlag, makeDoor, makeBlender, makeRocket, makePeel, makeTrapCrate,
  type HeroRig, type MonsterRig,
} from './characters';
import { buildKitchen, type Kitchen } from './kitchen';
import { makeMelon, makePan, makePepper, makeVent, makePuffs, waterBox, ripple } from './toys3d';
import { compact } from './optimize';
import { POWERS, STAGE_NAMES, groundAt, hotPhase, type Enemy, type PowerId, type Sim, type SimEvent, ventOn, windAt } from './sim';
import { Session, type Hand } from './session';

export type Screen = 'menu' | 'playing' | 'paused' | 'clear' | 'over' | 'robot' | 'rps';

export const SKINS = [
  { name: 'Clássica', accent: '#ef4444', need: 0 },
  { name: 'Ninja', accent: '#1f2937', need: 60 },
  { name: 'Capitã', accent: '#2563eb', need: 160 },
  { name: 'Rei Banana', accent: '#7c3aed', need: 320 },
];

export interface Hud {
  level: number; name: string; message: string; reason: string;
  layers: number; bananas: number; score: number; stage: string; ripeness: number; progress: number;
  stars: number; bossHp: number; bossMax: number; powers: { id: PowerId; icon: string; left: number }[];
  nearDoor: boolean; nearRobot: boolean; side: boolean;
  /** Data do desafio em jogo, e o tempo quando termina. */
  daily: string | null; time: number;
}

export interface EngineHooks {
  onHud: (hud: Hud) => void;
  onScreen: (screen: Screen) => void;
  getScreen: () => Screen;
  accent: () => string;
}

const STEP = 1 / 120;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const damp = (cur: number, target: number, rate: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const RIPE_COLORS = [new THREE.Color('#b6e23a'), new THREE.Color('#ffd23f'), new THREE.Color('#e8a12a'), new THREE.Color('#a8641f')];

interface View {
  pools: THREE.Mesh[];
  slips: THREE.Object3D[]; melons: THREE.Object3D[]; pans: THREE.Object3D[]; peppers: THREE.Object3D[]; vents: THREE.Object3D[];
  sim: Sim;
  root: THREE.Group;
  kitchen: Kitchen;
  enemies: { rig: MonsterRig; pips: THREE.Mesh[]; scale: number; enemy: Enemy }[];
  coins: { mesh: THREE.InstancedMesh; local: THREE.Matrix4 }[];
  crates: THREE.Group[];
  springs: THREE.Group[];
  pickups: THREE.Group[];
  traps: Map<object, THREE.Group>;
  peels: Map<object, THREE.Group>;
  pine: THREE.Group | null;
  blender: THREE.Group | null;
  robot: THREE.Group | null;
  door: THREE.Group[];
  checkpoint: THREE.Group | null;
  barrier: THREE.Mesh | null;
}

// Modelos iguais (moedas, bichos, caixas) reaproveitam a mesma geometria juntada.
const modelCache = new Map<string, THREE.BufferGeometry>();
const modelPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });
const pipGeometry = new THREE.SphereGeometry(0.11, 8, 6);
/** spark cai; bubble e gust flutuam; steam sobe e incha. */
type SparkKind = 'spark' | 'bubble' | 'gust' | 'steam';
const waterMaterial = new THREE.MeshLambertMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55, depthWrite: false });
const pipMaterial = new THREE.MeshBasicMaterial({ color: '#ef4444' });

/** Liga as sombras e junta as peças paradas do modelo. */
function prepare<T extends THREE.Object3D>(model: T, keep: THREE.Object3D[] = []): T {
  polish(model);
  compact(model, { paint: modelPaint, cache: modelCache, keep: new Set(keep) });
  return model;
}

const prepareMonster = (rig: MonsterRig) => prepare(rig.group, [rig.body, rig.head, ...rig.limbs, ...rig.wings]);

/** Sombra + curvas em todo o prop (os translúcidos não projetam sombra). */
function polish(root: THREE.Object3D, cast = true): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.Material;
    const ghost = m.transparent && m.opacity < 0.75;
    o.castShadow = cast && !ghost;
    o.receiveShadow = !ghost;
  });
}

export class Engine {
  audio = new GameAudio();
  session = new Session(window.localStorage);
  private mount: HTMLDivElement;
  private hooks: EngineHooks;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  private sun = new THREE.DirectionalLight('#fff0cc', 2.5);
  private hemi = new THREE.HemisphereLight('#eaf7ff', '#a8703c', 1.05);
  private fill = new THREE.DirectionalLight('#ffe2b8', 0.35);
  private view: View | null = null;
  private hero!: HeroRig;
  /** Banana fantasma do Eco. */
  private ghost: THREE.Group | null = null;
  private particles: THREE.InstancedMesh;
  private sparks: { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: SparkKind; color: THREE.Color }[] = [];
  private smoke!: THREE.InstancedMesh;
  private keys = new Set<string>();
  private touch = { move: 0, jump: false, peel: false };
  private jumpQueued = false;
  private peelQueued = false;
  private padPrev = { jump: false, peel: false };
  private pad = { move: 0, jump: false };
  private hudKey = '';
  private heroLayers = -1;
  private heroColor = '';
  private tmpColor = new THREE.Color();
  private tmpMatrix = new THREE.Matrix4();
  private moveHeld = 0;
  private raf = 0;
  private last = performance.now();
  private accumulator = 0;
  private time = 0;
  private message = '';
  private messageUntil = 0;
  private hudTimer = 0;
  private camX = 4;
  private camY = 3;
  private runPhase = 0;
  private squash = 0;
  private squashVel = 0;
  private shake = 0;
  private phone = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  /** 1,5× já é nítido no celular e desenha quase metade dos pontos de 2×. */
  private quality = new Governor(Math.min(window.devicePixelRatio || 1, this.phone ? 1.5 : 1.75));
  private calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  private disposed = false;

  constructor(mount: HTMLDivElement, hooks: EngineHooks) {
    this.mount = mount;
    this.hooks = hooks;
    // Sem antialias as bordas ficam em escadinha; no celular ele custa pouco.
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.quality.ratio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    mount.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color('#8fd8ff');
    this.scene.fog = new THREE.Fog('#8fd8ff', 30, 80);
    const shadowSize = this.phone || (navigator.hardwareConcurrency || 4) <= 4 ? 1024 : 2048;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    const cam = this.sun.shadow.camera;
    cam.left = -15; cam.right = 15; cam.top = 14; cam.bottom = -10; cam.near = 1; cam.far = 52;
    cam.updateProjectionMatrix();
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.fill, this.fill.target);

    this.particles = makePuffs(240, 0.6, 1);
    this.smoke = makePuffs(240, 0, 0.75);
    this.scene.add(this.particles, this.smoke);

    this.refreshSkin();
    this.makeGhost();
    this.load();
    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onHidden);
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose(): void {
    this.disposed = true;
    this.session.learn();
    cancelAnimationFrame(this.raf);
    this.audio.stopMusic();
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onHidden);
    this.clearView();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ------------------------------------------------------------ comandos da tela
  play(level: number): void {
    this.audio.ensure();
    this.session.start(level);
    this.begin();
  }
  restart(): void { this.session.restart(); this.begin(); }
  next(): void { this.session.next(); this.begin(); }
  resumeCheckpoint(): void { this.session.resume(); this.begin(false); }
  toMenu(): void {
    this.session.learn();
    this.audio.startMusic('menu');
    this.session.start(1);
    this.load();
    this.hooks.onScreen('menu');
  }
  playDaily(date: string): void {
    this.audio.ensure();
    this.session.startDaily(date);
    this.begin();
  }
  private begin(reload = true): void {
    this.clearInput();
    if (reload) this.load();
    this.audio.startMusic(this.theme());
    const course = this.session.sim.course;
    this.say(this.session.sim.assist ? `${course.name} · No ar, toque PULAR de novo` : `${course.name} · ${course.subtitle}`, 2.6);
    this.hooks.onScreen('playing');
    this.pushHud();
  }

  /** Escolhida no menu: remonta a fase de fundo já com os monstros certos. */
  setDifficulty(difficulty: Difficulty): void {
    this.session.setDifficulty(difficulty);
    this.session.start(1);
    this.load();
  }

  interact(): void {
    if (this.hooks.getScreen() !== 'playing') return;
    const sim = this.session.sim;
    const moved = this.session.door();
    if (moved) {
      this.audio.sfx('checkpoint');
      this.load();
      this.say(moved === 'entered' ? 'Despensa secreta! Pegue tudo e saia pela porta' : 'De volta à fase', 2.6);
      this.pushHud();
    } else if (sim.nearRobot()) {
      this.audio.sfx('click');
      this.clearInput();
      this.hooks.onScreen('robot');
    }
  }

  goMoon(): void {
    if (this.session.goMoon()) {
      this.load();
      this.say('Gravidade lunar! Pegue as bananas e chegue ao foguete', 3);
    }
    this.hooks.onScreen('playing');
    this.pushHud();
  }

  rps(mine: Hand) {
    const result = this.session.rps(mine);
    this.audio.sfx(result.outcome === 'win' ? 'rpsWin' : result.outcome === 'lose' ? 'rpsLose' : 'click');
    this.pushHud();
    return result;
  }

  robotState() { return this.session.robotUsed; }

  refreshSkin(): void {
    if (this.hero) this.scene.remove(this.hero.group);
    const hero = makeHero(this.hooks.accent());
    this.hero = hero;
    prepare(hero.group, [hero.body, hero.armL, hero.armR, hero.legL, hero.legR, hero.eyes]);
    this.heroLayers = -1;
    this.heroColor = '';
    this.scene.add(hero.group);
  }

  private makeGhost(): void {
    const rig = makeHero(this.hooks.accent());
    prepare(rig.group, [rig.body, rig.armL, rig.armR, rig.legL, rig.legR, rig.eyes]);
    const ghost = new THREE.MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0.42, depthWrite: false });
    rig.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = ghost;
      o.castShadow = false;
      o.receiveShadow = false;
    });
    rig.group.visible = false;
    this.ghost = rig.group;
    this.scene.add(rig.group);
  }

  setTouch(t: { move: number; jump: boolean; peel: boolean }): void {
    if (t.jump && !this.touch.jump) this.jumpQueued = true;
    if (t.peel && !this.touch.peel) this.peelQueued = true;
    this.touch = t;
  }

  /** Cada cozinha tem seu tema; perto do chefe a música vira. */
  private theme(): ThemeName {
    const { course, boss, player } = this.session.sim;
    return boss?.alive && course.boss && player.x > course.boss.x - 20 ? 'chefe' : course.kind;
  }

  // ------------------------------------------------------------------ entrada
  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    const screen = this.hooks.getScreen();
    if (k === 'p' || k === 'escape') {
      if (e.repeat) return;
      if (screen === 'playing') this.pause();
      else if (screen === 'paused') { this.clearInput(); this.hooks.onScreen('playing'); }
      return;
    }
    if (screen !== 'playing') return; // nas telas, o teclado é dos botões
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(k);
    if (k === ' ' || k === 'arrowup' || k === 'w') this.jumpQueued = true;
    if (k === 'f' || k === 'x' || k === 'j') this.peelQueued = true;
    if (k === 'e' || k === 'enter') { e.preventDefault(); this.interact(); }
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());
  private onBlur = () => this.clearInput();
  private onHidden = () => { if (document.hidden && this.hooks.getScreen() === 'playing') this.pause(); };
  private pause(): void { this.clearInput(); this.pushHud(); this.hooks.onScreen('paused'); }
  private clearInput(): void {
    this.keys.clear();
    this.touch = { move: 0, jump: false, peel: false };
    this.jumpQueued = false;
    this.peelQueued = false;
  }

  private input() {
    let move = this.touch.move;
    if (this.keys.has('a') || this.keys.has('arrowleft')) move = -1;
    if (this.keys.has('d') || this.keys.has('arrowright')) move = 1;
    if (this.pad.move) move = this.pad.move;
    this.moveHeld = move !== 0 ? this.moveHeld + STEP : 0;
    const input = {
      move,
      jumpPressed: this.jumpQueued,
      jumpHeld: this.touch.jump || this.keys.has(' ') || this.keys.has('arrowup') || this.keys.has('w') || this.pad.jump,
      run: this.keys.has('shift') || this.moveHeld > 0.35,
      peelPressed: this.peelQueued,
    };
    this.jumpQueued = false;
    this.peelQueued = false;
    return input;
  }

  private readPad(): void {
    const pad = navigator.getGamepads?.()[0];
    if (!pad) { this.pad = { move: 0, jump: false }; return; }
    const ax = pad.axes[0] ?? 0;
    let move = Math.abs(ax) > 0.35 ? Math.sign(ax) : 0;
    if (pad.buttons[14]?.pressed) move = -1;
    if (pad.buttons[15]?.pressed) move = 1;
    const jump = !!pad.buttons[0]?.pressed;
    const peel = !!pad.buttons[2]?.pressed || !!pad.buttons[7]?.pressed;
    if (jump && !this.padPrev.jump) this.jumpQueued = true;
    if (peel && !this.padPrev.peel) this.peelQueued = true;
    this.padPrev = { jump, peel };
    this.pad = { move, jump };
  }

  // ------------------------------------------------------------------- cena
  private clearView(): void {
    const v = this.view;
    if (!v) return;
    this.scene.remove(v.root);
    v.kitchen.dispose();
    for (const part of v.coins) part.mesh.dispose();
    for (const pool of v.pools) pool.geometry.dispose();
    if (v.barrier) {
      v.barrier.geometry.dispose();
      (v.barrier.material as THREE.Material).dispose();
    }
    this.view = null;
  }

  private load(): void {
    this.quality.reset();
    this.clearView();
    const sim = this.session.sim;
    const course = sim.course;
    const root = new THREE.Group();
    const kitchen = buildKitchen(course);
    root.add(kitchen.group);
    const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z = 0): T => {
      prepare(o);
      o.position.set(x, y, z);
      root.add(o);
      return o;
    };
    const enemies = sim.enemies.map((enemy) => {
      const scale = enemy.boss ? course.boss!.scale : 0.92;
      const rig = makeMonster(enemy.boss ? enemy.kind : enemy.kind % 12, scale);
      prepareMonster(rig);
      rig.group.position.set(enemy.x, enemy.y, 0);
      root.add(rig.group);
      const pips: THREE.Mesh[] = [];
      if (enemy.maxHp > 1) {
        for (let i = 0; i < enemy.maxHp; i++) {
          const pip = new THREE.Mesh(pipGeometry, pipMaterial);
          root.add(pip);
          pips.push(pip);
        }
      }
      return { rig, pips, scale, enemy };
    });
    // Todas as bananas da fase numa chamada de desenho por parte.
    const model = prepare(makeCoinBanana());
    model.updateMatrixWorld(true);
    const coins: View['coins'] = [];
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !sim.coins.length) return;
      const mesh = new THREE.InstancedMesh(o.geometry, o.material, sim.coins.length);
      mesh.frustumCulled = false;
      mesh.count = 0;
      root.add(mesh);
      coins.push({ mesh, local: o.matrixWorld.clone() });
    });
    const crates = sim.crates.map((c) => {
      const m = put(makeCrate(c.gift), c.x, c.y);
      m.visible = !c.opened;
      return m;
    });
    const springs = sim.springs.map((s) => put(makeSpring(), s.x, s.y));
    const pickups = sim.pickups.map((p) => put(makePeel(), p.x, p.y));
    const pine = sim.pine ? put(makePineapple(), sim.pine.x, sim.pine.y) : null;
    const blender = course.chaser ? put(makeBlender(), -99, 0, -0.5) : null;
    const robot = course.robot ? put(makeRobot(), course.robot.x, course.robot.y + 0.25) : null;
    const door = course.doors.map((d) => put(makeDoor(kitchen.palette.accent), d.x, d.y));
    if (course.level === 0) put(makeRocket(), course.goal.x + 0.6, course.goal.y, -0.6);
    else if (course.level > 0) put(makeFlag(kitchen.palette.accent), course.goal.x + 1.1, course.goal.y, -0.9);
    const checkpoint = course.level > 0 ? put(makeFlag('#94a3b8'), course.checkpoint.x, course.checkpoint.y, -0.9) : null;
    let barrier: THREE.Mesh | null = null;
    if (sim.boss) {
      barrier = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 6, 3.2),
        new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0.6, transparent: true, opacity: 0.32 }),
      );
      barrier.position.set(course.goal.x - 2, course.goal.y + 3, 0);
      root.add(barrier);
    }
    // brinquedos, vapor e poças
    const slips = sim.slips.map((s) => { const m = put(makePeel(), s.x, s.y + 0.09, 0.15); m.scale.setScalar(1.35); return m; });
    const melons = sim.melons.map((m) => put(makeMelon(), m.x, m.y + 0.45, 0.1));
    const pans = sim.pans.map((p) => put(makePan(), p.x, p.y, -0.1));
    const peppers = sim.peppers.map((p) => put(makePepper(), p.x, p.y + 0.6));
    const vents = (course.vents ?? []).map((v) => put(makeVent(), v.x, v.y));
    const pools: THREE.Mesh[] = [];
    for (const pool of course.pools ?? []) {
      const water = new THREE.Mesh(waterBox(pool.x2 - pool.x1, 3, 3.3), waterMaterial);
      pools.push(water);
      water.position.set((pool.x1 + pool.x2) / 2, pool.y - 1.5, 0);
      root.add(water);
    }
    this.scene.add(root);
    this.view = { pools, slips, melons, pans, peppers, vents, sim, root, kitchen, enemies, coins, crates, springs, pickups, traps: new Map(), peels: new Map(), pine, blender, robot, door, checkpoint, barrier };

    const pal = kitchen.palette;
    this.sun.color.set(pal.sun);
    this.sun.intensity = pal.sunI;
    this.hemi.color.set(pal.hemi);
    this.hemi.groundColor.set(pal.bounce);
    this.hemi.intensity = pal.hemiI;
    this.camX = sim.player.x + 3;
    this.camY = sim.player.y + 3;
    this.sparks = [];
  }

  private say(text: string, secs = 2.2): void {
    this.message = text;
    this.messageUntil = this.time + secs;
  }

  /** Uma partícula com rumo certo (vento, vapor, bolha). */
  private drift(x: number, y: number, vx: number, vy: number, color: string, life: number, kind: SparkKind = 'bubble'): void {
    if (this.sparks.length >= 240) return;
    this.sparks.push({ x, y, vx, vy, life, max: life, kind, color: new THREE.Color(color) });
  }

  private burst(x: number, y: number, color: string, n = 10, speed = 3.5): void {
    const c = new THREE.Color(color);
    const count = this.calm ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count && this.sparks.length < 240; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      const life = 0.5 + Math.random() * 0.4;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v + 2, life, max: life, kind: 'spark', color: c });
    }
  }

  private jolt(amount: number): void { if (!this.calm) this.shake = Math.max(this.shake, amount); }

  private react(events: SimEvent[]): void {
    const p = this.session.sim.player;
    for (const e of events) {
      switch (e.type) {
        case 'msg': this.say(e.text, e.secs); break;
        case 'jump': this.audio.sfx('jump'); this.squashVel = 5; this.burst(p.x, p.y + 0.1, '#ffffff', 5, 2); break;
        case 'doubleJump': this.audio.sfx('jump'); this.burst(p.x, p.y + 0.2, '#7dd3fc', 10, 3); break;
        case 'land': this.squashVel = -e.power * 0.55; this.burst(p.x, p.y + 0.08, '#e7e5e4', 7, 2.2); break;
        case 'coin': this.audio.sfx('coin', e.combo); this.burst(e.x, e.y, '#ffd23f', 6, 2.4); break;
        case 'peel': this.audio.sfx('fire'); break;
        case 'noPeel': this.audio.sfx('click'); break;
        case 'spring': this.audio.sfx('spring'); this.squashVel = 7; break;
        case 'slip': this.audio.sfx('slip'); this.burst(e.x, e.y + 0.2, '#ffd23f', 10, 3); break;
        case 'kick': this.audio.sfx('stomp'); this.burst(e.x, e.y, '#ffffff', 8, 3); break;
        case 'gong': this.audio.sfx('gong'); this.jolt(0.3); this.burst(e.x, e.y, '#fde047', 28, 6); break;
        case 'splash': this.audio.sfx('splash'); this.burst(e.x, e.y, '#7dd3fc', 16, 4); break;
        case 'swim': this.audio.sfx('splash'); this.burst(e.x, e.y + 0.4, '#e0f2fe', 6, 2); break;
        case 'echoBounce': this.audio.sfx('spring'); this.squashVel = 7; this.burst(e.x, e.y, '#8fe3ff', 16, 4); break;
        case 'crate': this.audio.sfx('crate'); this.burst(e.x, e.y + 0.4, '#fbbf24', 18, 4.5); break;
        case 'pickup': this.audio.sfx('checkpoint'); this.burst(e.x, e.y + 0.4, '#ffd23f', 12, 3); break;
        case 'stomp': this.audio.sfx('stomp'); this.burst(e.x, e.y + 0.3, '#fda4af', 10, 3.4); break;
        case 'bossHit': this.audio.sfx('bossHit'); this.burst(e.x, e.y + 0.4, '#fda4af', 14, 4); this.jolt(0.18); break;
        case 'kill': this.audio.sfx('stomp'); this.burst(e.x, e.y + 0.3, '#a3e635', 18, 4.5); break;
        case 'bossDown': this.audio.sfx('clear'); this.jolt(0.4); break;
        case 'trapBreak': this.audio.sfx('crate'); this.burst(e.x, e.y, '#a4480f', 14, 4); break;
        case 'pineSlip': this.audio.sfx('rpsWin'); break;
        case 'hit': this.audio.sfx('hurt'); this.jolt(0.3); this.burst(p.x, p.y + 0.8, '#ffd23f', 14, 4.5); break;
        case 'checkpoint': this.audio.sfx('checkpoint'); this.paintCheckpoint(); break;
        case 'over':
          this.audio.sfx('over');
          this.audio.stopMusic();
          this.clearInput();
          this.pushHud();
          this.hooks.onScreen('over');
          break;
        case 'clear':
          this.audio.sfx('clear');
          this.burst(p.x, p.y + 1.4, '#ffd23f', 40, 6);
          this.clearInput();
          if (this.session.side) {
            this.session.leaveSide();
            this.load();
            this.say('De volta da Lua!', 2.4);
          } else {
            this.audio.stopMusic();
            this.pushHud();
            this.hooks.onScreen('clear');
          }
          break;
      }
    }
  }

  private paintCheckpoint(): void {
    this.view?.checkpoint?.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === 'flag') (o.material as THREE.MeshStandardMaterial).color.set('#22c55e');
    });
  }

  // ------------------------------------------------------------------- laço
  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    // Tela de 120 Hz ou mais: desenha um sim, um não, para o aparelho não esquentar.
    if (now - this.last < 10) return;
    const raw = (now - this.last) / 1000;
    const dt = Math.min(raw, 0.05);
    this.last = now;
    this.adapt(raw);
    const screen = this.hooks.getScreen();
    this.audio.setDuck(screen === 'paused' || screen === 'robot' || screen === 'rps');
    if (screen === 'playing') {
      const { stage, ripeness } = this.session.sim;
      this.audio.follow(this.theme(), stage + (ripeness > 0.85 ? 1 : 0));
      this.readPad();
      this.time += dt;
      this.accumulator += dt;
      let guard = 0;
      while (this.accumulator >= STEP && guard++ < 8 && this.hooks.getScreen() === 'playing') {
        const sim = this.session.sim;
        sim.chaseGap = this.camera.aspect < 1 ? 7 : 10; // em pé cabe menos pista à frente
        this.react(this.session.step(STEP, this.input()));
        this.accumulator -= STEP;
        if (this.session.sim !== sim) break;
      }
      if (guard >= 8) this.accumulator = 0;
      this.hudTimer -= dt;
      if (this.hudTimer <= 0) { this.hudTimer = 0.1; this.pushHud(); }
    } else {
      this.accumulator = 0;
      if (screen === 'menu') this.time += dt;
    }
    // Com o jogo parado (pausa, fim) a cena fica congelada.
    this.animate(screen === 'playing' || screen === 'menu' ? dt : 0);
    this.render(dt);
    markBooted();
  };

  /** Ajusta resolução e sombras ao ritmo do aparelho (regras em `quality.ts`). */
  private adapt(raw: number): void {
    if (document.hidden || this.hooks.getScreen() !== 'playing') { this.quality.reset(0.5); return; }
    if (!this.quality.frame(raw)) return;
    this.sun.castShadow = this.quality.shadows;
    this.renderer.setPixelRatio(this.quality.ratio);
    this.resize();
  }

  private animate(dt: number): void {
    const v = this.view;
    if (!v) return;
    const sim = v.sim;
    const p = sim.player;
    const t = sim.t + (this.hooks.getScreen() === 'menu' ? this.time : 0);
    const hero = this.hero;

    // herói
    const speed = Math.abs(p.vx);
    if (p.grounded && speed > 0.4) this.runPhase += dt * speed * 1.55;
    const swing = Math.sin(this.runPhase) * clamp(speed / 6, 0, 1) * 0.9;
    const air = !p.grounded;
    hero.group.position.set(p.x, p.y, 0.1);
    hero.group.scale.x = p.facing;
    hero.group.rotation.y = 0.22 * p.facing;
    hero.legL.rotation.z = air ? 0.6 : swing;
    hero.legR.rotation.z = air ? -0.4 : -swing;
    hero.armL.rotation.z = air ? -2.3 : -swing * 0.5 - 0.75; // aberto, para não riscar o rosto
    hero.armR.rotation.z = air ? 2.4 : swing * 0.5 + 0.75;
    this.squashVel += (-this.squash * 180 - this.squashVel * 13) * dt;
    this.squash += this.squashVel * dt;
    const sy = 1 + (this.calm ? 0 : this.squash * 0.15 + clamp(p.vy * 0.01, -0.1, 0.15));
    hero.body.scale.set(1 / Math.sqrt(sy), sy, 1);
    hero.body.position.y = 0.78 + Math.abs(Math.sin(this.runPhase)) * 0.06 * clamp(speed / 6, 0, 1);
    hero.body.rotation.z = clamp(-speed * 0.025, -0.2, 0);
    hero.eyes.scale.y = t % 3.4 > 3.28 ? 0.12 : 1;
    hero.group.visible = sim.invuln <= 0 || Math.floor(t * 14) % 2 === 0;
    if (sim.layers !== this.heroLayers) {
      this.heroLayers = sim.layers;
      hero.setPeel(sim.layers);
      this.heroColor = '';
    }
    const u = sim.ripeness * 3;
    const i = Math.min(2, Math.floor(u));
    const color = this.tmpColor.copy(RIPE_COLORS[i]).lerp(RIPE_COLORS[i + 1], u - i);
    if (sim.powers.has('star')) color.set('#fff3a0');
    const paint = `#${color.getHexString()}`;
    if (paint !== this.heroColor) {
      this.heroColor = paint;
      hero.setRipe(paint, sim.stage === 2);
    }
    if (sim.powers.has('star') && dt > 0 && Math.random() < 0.5) this.burst(p.x, p.y + 0.8, '#fde047', 1, 1.5);

    const echo = sim.echo;
    if (this.ghost) {
      this.ghost.visible = !!echo && this.hooks.getScreen() !== 'menu';
      if (echo) {
        this.ghost.position.set(echo.x, echo.y, -0.15);
        this.ghost.scale.x = echo.facing;
        this.ghost.rotation.y = 0.22 * echo.facing;
      }
    }

    // bichos
    for (const item of v.enemies) {
      const e = item.enemy;
      const visible = e.alive && Math.abs(e.x - p.x) < 28;
      item.rig.group.visible = visible;
      item.pips.forEach((pip, n) => {
        pip.visible = visible && n < e.hp;
        pip.position.set(e.x + (n - (e.hp - 1) / 2) * 0.3, e.y + e.radius * 2 + 0.55, 0.3);
      });
      if (!visible) continue;
      item.rig.group.position.set(e.x, e.y, 0);
      item.rig.group.rotation.y = e.dir > 0 ? 0.25 : Math.PI - 0.25;
      item.rig.group.scale.setScalar(item.scale * (1 + e.flash * 0.12));
      item.rig.group.rotation.z = e.slide > 0 ? -e.dir * t * 13 : e.stun > 0 ? Math.sin(t * 9) * 0.25 : 0;
      if (e.stun > 0 && dt > 0 && Math.random() < 0.12) this.drift(e.x + (Math.random() - 0.5) * 0.8, e.y + e.radius * 2 + 0.3, 0, 2.6, '#fde047', 0.35);
      const phase = t * (e.boss ? 5 : 8) + e.phase;
      item.rig.limbs.forEach((limb, n) => { limb.rotation.z = Math.sin(phase + (n % 2) * Math.PI) * 0.5; });
      item.rig.wings.forEach((wing, n) => { wing.rotation.x = e.fly ? Math.sin(t * 26 + e.phase) * 0.75 * (n === 0 ? 1 : -1) : 0; });
    }

    // coisas do cenário
    let shown = 0;
    for (const c of sim.coins) {
      if (c.taken || Math.abs(c.x - p.x) > 20) continue;
      const place = this.tmpMatrix.makeRotationY(t * 3.2 + c.x);
      place.setPosition(c.x, c.y + Math.sin(t * 2.6 + c.x) * 0.09, 0);
      for (const part of v.coins) part.mesh.setMatrixAt(shown, place.clone().multiply(part.local));
      shown += 1;
    }
    for (const part of v.coins) {
      part.mesh.count = shown;
      part.mesh.instanceMatrix.needsUpdate = true;
    }
    sim.crates.forEach((c, n) => {
      const m = v.crates[n];
      m.visible = !c.opened;
      m.position.y = c.y + Math.sin(c.bounce * Math.PI) * 0.22;
    });
    sim.springs.forEach((s, n) => {
      const pad = v.springs[n].getObjectByName('pad');
      if (pad) pad.position.y = 0.34 - Math.sin(s.squash * Math.PI) * 0.16;
    });
    sim.pickups.forEach((pk, n) => {
      const m = v.pickups[n];
      m.visible = !pk.taken;
      m.position.y = pk.y + Math.sin(t * 3 + pk.x) * 0.1;
      m.rotation.y = t * 1.8;
    });
    const near = (x: number) => Math.abs(x - p.x) < 24;
    sim.slips.forEach((s, n) => { v.slips[n].visible = s.back <= 0 && near(s.x); });
    sim.melons.forEach((melon, n) => {
      const m = v.melons[n];
      m.visible = melon.gone <= 0 && near(melon.x);
      m.position.set(melon.x, melon.y + 0.45, 0.1);
      const ball = m.getObjectByName('ball');
      if (ball) ball.rotation.z = -(melon.x - melon.homeX) / 0.45;
    });
    sim.pans.forEach((pan, n) => {
      const m = v.pans[n];
      m.visible = near(pan.x);
      const pulse = Math.sin(pan.ring * 24) * pan.ring * 0.22;
      m.scale.set(1 + pulse, 1 - pulse, 1 + pulse);
    });
    sim.peppers.forEach((pepper, n) => {
      const m = v.peppers[n];
      m.visible = pepper.back <= 0 && near(pepper.x);
      m.position.y = pepper.y + 0.6 + Math.sin(t * 4 + pepper.x) * 0.1;
      m.rotation.y = t * 2.4;
    });
    const course = sim.course;
    (course.vents ?? []).forEach((vent, n) => {
      v.vents[n].visible = near(vent.x);
      if (!near(vent.x) || dt <= 0 || !ventOn(vent, sim.t) || Math.random() > 0.6) return;
      this.drift(vent.x + (Math.random() - 0.5) * 0.5, vent.y + 0.3, (Math.random() - 0.5) * 1.4, 8 + Math.random() * 3, '#f8fafc', 0.75, 'steam');
    });
    const wind = windAt(course, p.x, sim.t);
    if (Math.abs(wind) > 0.4 && dt > 0 && !this.calm) {
      // Rajada: folhas e riscos correndo no sentido do vento.
      for (let i = 0; i < 2; i++) {
        const leaf = Math.random() > 0.7;
        this.drift(p.x - Math.sign(wind) * 4 + (Math.random() - 0.5) * 14, p.y + Math.random() * 6, wind * 4.5, (Math.random() - 0.5) * 0.8,
          leaf ? '#a3e635' : '#ffffff', 0.45, leaf ? 'bubble' : 'gust');
      }
    }
    for (const pool of course.pools ?? []) {
      if (dt <= 0 || !near((pool.x1 + pool.x2) / 2) || Math.random() > 0.08) continue;
      this.drift(pool.x1 + Math.random() * (pool.x2 - pool.x1), pool.y - 0.1, 0, 1.6, '#e0f2fe', 0.4);
    }
    if (sim.powers.has('turbo') && dt > 0 && Math.random() < 0.6) this.drift(p.x - p.facing * 0.5, p.y + 0.3 + Math.random() * 0.8, -p.facing * 4, 2, '#fb7185', 0.35);
    hero.body.rotation.z = sim.slipping > 0 ? 0.65 : hero.body.rotation.z; // tombada no escorregão

    const live = new Set<object>();
    for (const trap of sim.traps) {
      if (!trap.alive) continue;
      live.add(trap);
      let m = v.traps.get(trap);
      if (!m) {
        m = prepare(makeTrapCrate());
        v.root.add(m);
        v.traps.set(trap, m);
      }
      m.position.set(trap.x, trap.y + trap.drop * trap.drop * 6, 0);
    }
    for (const [key, m] of v.traps) if (!live.has(key)) { v.root.remove(m); v.traps.delete(key); }
    const flying = new Set<object>();
    for (const peel of sim.peels) {
      flying.add(peel);
      let m = v.peels.get(peel);
      if (!m) {
        m = prepare(makePeel());
        v.root.add(m);
        v.peels.set(peel, m);
      }
      m.position.set(peel.x, peel.y + 0.12, 0.2);
      if (!peel.onGround) m.rotation.z -= dt * 12 * Math.sign(peel.vx);
      else m.rotation.set(0, m.rotation.y, 0);
    }
    for (const [key, m] of v.peels) if (!flying.has(key)) { v.root.remove(m); v.peels.delete(key); }

    // abacaxi, liquidificador, robô, chefão
    if (v.pine && sim.pine) {
      const running = !sim.pine.partner && sim.pine.stun <= 0 && sim.pine.x < sim.course.goal.x && sim.pine.x - p.x < 14;
      v.pine.position.set(sim.pine.x, sim.pine.y + (sim.pine.stun > 0 ? 0.25 : Math.abs(Math.sin(t * (running ? 11 : 3.4))) * 0.16), -0.15);
      v.pine.rotation.z = sim.pine.stun > 0 ? Math.PI / 2.4 : sim.pine.slide > 0 ? 0.55 : running ? -0.18 : 0;
      v.pine.rotation.y = Math.sin(t * 1.8) * 0.3;
      const arm = v.pine.getObjectByName('armR');
      if (arm) arm.rotation.z = -0.9 + Math.sin(t * 7) * 0.55;
    }
    if (v.blender) {
      v.blender.visible = sim.chaserX !== null;
      if (sim.chaserX !== null) {
        v.blender.position.set(sim.chaserX, Math.max(0, groundAt(sim.course, sim.chaserX) ?? 0) + Math.abs(Math.sin(t * 13)) * 0.12, -0.5);
        v.blender.rotation.z = Math.sin(t * 21) * 0.035 - 0.08;
        const blades = v.blender.getObjectByName('blades');
        if (blades) blades.rotation.y += dt * 30;
      }
    }
    if (v.robot && sim.course.robot) v.robot.position.y = sim.course.robot.y + 0.25 + Math.sin(t * 2) * 0.14;
    if (v.barrier) {
      v.barrier.visible = !!sim.boss?.alive;
      (v.barrier.material as THREE.MeshStandardMaterial).opacity = 0.28 + Math.sin(t * 5) * 0.1;
    }

    // plataformas, água, chapa, esteira, nuvens
    const k = v.kitchen;
    for (const [solid, mesh] of k.platforms) if (solid.moving) mesh.position.set(solid.x, solid.y, 0);
    for (const [solid, material] of k.hot) {
      const phase = hotPhase(solid, sim.t);
      material.emissiveIntensity = phase === 'on' ? 1.5 : phase === 'warn' ? 0.35 + Math.sin(t * 18) * 0.25 : 0;
      if (phase === 'on' && dt > 0 && Math.abs(solid.x - p.x) < 20 && Math.random() < 0.25) {
        this.burst(solid.x + (Math.random() - 0.5) * solid.w, solid.y + 0.1, '#fb923c', 1, 0.6);
      }
    }
    for (const belt of k.belts) belt.tex.offset.x -= belt.speed * dt;
    for (const o of k.spinners) {
      if (o.userData.spin) o.rotation.z += dt * o.userData.spin;
      else o.rotation.z = Math.sin(t * 2 + o.userData.sway) * 0.07;
    }
    k.clouds.forEach((cloud, n) => { cloud.position.x += Math.sin(t * 0.2 + n) * dt * 0.12; });
    if (k.water && sim.course.water) {
      k.water.position.y = (sim.waterY ?? sim.course.water.from) - 7 + Math.sin(t * 2.4) * 0.05;
      ripple(k.water, t);
    }
    for (const pool of v.pools) ripple(pool, t);

    // faíscas, fumaça e vento
    const m4 = this.tmpMatrix;
    let dots = 0;
    let clouds = 0;
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const s of this.sparks) {
      s.life -= dt;
      if (s.kind === 'spark') s.vy -= 9 * dt;
      else if (s.kind === 'steam') { const drag = Math.max(0, 1 - 1.4 * dt); s.vx *= drag; s.vy *= drag; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const fade = Math.min(1, Math.max(0, s.life) * 4); // encolhe para sumir
      const size = (s.kind === 'steam' ? 0.55 + (s.max - s.life) * 1.5 : 0.18) * fade;
      if (s.kind === 'gust') m4.makeScale(1.4 * fade, 0.11, 1);
      else m4.makeScale(size, size, 1);
      m4.setPosition(s.x, s.y, 0.6);
      const batch = s.kind === 'steam' ? this.smoke : this.particles;
      const n = s.kind === 'steam' ? clouds++ : dots++;
      batch.setMatrixAt(n, m4);
      batch.setColorAt(n, s.color);
    }
    this.particles.count = dots;
    this.smoke.count = clouds;
    for (const batch of [this.particles, this.smoke]) {
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
  }

  private resize = () => {
    const w = this.mount.clientWidth || window.innerWidth;
    const h = this.mount.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private render(dt: number): void {
    const v = this.view;
    if (!v) return;
    const sim = v.sim;
    const p = sim.player;
    const menu = this.hooks.getScreen() === 'menu';
    const aspect = this.camera.aspect || 1.7;
    const portrait = aspect < 1;
    // Retrato mostra pelo menos 8,6 unidades de largura, para dar tempo de reagir.
    const visibleH = portrait ? Math.max(13, 8.6 / aspect) : 10.5;
    const lift = portrait ? visibleH * 0.2 : 2.6;
    const dist = visibleH / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    if (menu) {
      this.camX = damp(this.camX, 8 + Math.sin(this.time * 0.11) * 4, 1.6, dt);
      this.camY = damp(this.camY, portrait ? lift : 3.2, 1.6, dt);
    } else {
      const ahead = p.facing * (portrait ? 2.4 : 2.6) + clamp(p.vx * 0.14, -1, 1);
      this.camX = damp(this.camX, p.x + ahead, 4, dt);
      this.camY = damp(this.camY, clamp(p.y + lift, lift - 3, 13), p.grounded ? 4.2 : 2.6, dt);
    }
    const halfW = (visibleH * aspect) / 2;
    const cx = clamp(this.camX, halfW - 6.5, Math.max(halfW - 6.5, sim.course.length - halfW + 2));
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const sx = (Math.random() - 0.5) * this.shake * 0.5;
    const sy = (Math.random() - 0.5) * this.shake * 0.4;
    this.camera.position.set(cx + sx, this.camY + 1.6 + sy, dist);
    this.camera.lookAt(cx + sx, this.camY + sy, 0);

    // o céu vai virando fim de tarde conforme a banana amadurece
    const pal = v.kitchen.palette;
    const sky = this.scene.background as THREE.Color;
    sky.set(pal.sky).lerp(this.tmpColor.set(pal.dusk), menu ? 0 : Math.max(0, sim.ripeness - 0.35) / 0.65);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(sky);
    fog.near = dist + 10;
    fog.far = dist + 48;

    const focusX = menu ? cx : p.x + p.facing * 2;
    const focusY = menu ? 3 : p.y + 1;
    this.sun.position.set(focusX + 7, focusY + 12, 10);
    this.sun.target.position.set(focusX, focusY, -1);
    this.fill.position.set(focusX - 6, focusY + 3, 11);
    this.fill.target.position.set(focusX, focusY, 0);
    this.renderer.render(this.scene, this.camera);
  }

  private pushHud(): void {
    const sim = this.session.sim;
    const p = sim.player;
    const course = sim.course;
    const boss = sim.boss?.alive && Math.abs(p.x - sim.boss.x) < 16 ? sim.boss : null;
    const hud: Hud = {
      level: this.session.level,
      name: course.name,
      message: this.time < this.messageUntil ? this.message : '',
      reason: sim.overReason,
      layers: sim.layers,
      bananas: sim.bananas,
      score: sim.score,
      stage: STAGE_NAMES[sim.stage],
      ripeness: Math.round(sim.ripeness * 100) / 100,
      progress: Math.round(clamp(p.x / Math.max(1, course.goal.x), 0, 1) * 100) / 100,
      stars: sim.stars(),
      bossHp: boss?.hp ?? 0,
      bossMax: boss?.maxHp ?? 0,
      powers: [...sim.powers].map(([id, left]) => ({ id, icon: POWERS[id].icon, left: Math.ceil(left) })),
      nearDoor: sim.nearDoor() && !(this.session.side && course.level === 0),
      nearRobot: sim.nearRobot() && !this.session.side,
      side: !!this.session.side,
      daily: this.session.daily,
      time: sim.status === 'clear' ? sim.t : 0,
    };
    // Redesenhar a tela do React sem mudança só gasta quadro.
    const key = JSON.stringify(hud);
    if (key === this.hudKey) return;
    this.hudKey = key;
    this.hooks.onHud(hud);
  }
}
