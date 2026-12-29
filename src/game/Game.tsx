// Banana Game — rebuild completo (28/12/2026).
// Plataforma 3D lateral estilo console: fases longas, portas para salas
// secretas, superpoderes, robô lunar com pedra-papel-tesoura.
// Celular (toque multitoque, retrato e paisagem) e computador (teclado,
// mouse e controle). Leve: DPR e shadow map adaptativos, PCFSoft com
// snap por texel, instancing no cenário e culling por distância.

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildCourse, buildInteriorCourse, buildMoonCourse, type Course } from './courses';
import {
  newPlayer, stepPlayer, stepSolids, isStomp, touchFromPointers,
  PHYS, type Player, type TouchAction,
} from './physics';
import {
  makeHero, makePineapple, makeMonster, makeRobot, makeCoinBanana,
  makeCrate, makeSpring, makeFlag, makeDoor, MONSTER_LOOKS, type HeroRig, type MonsterRig,
} from './characters';
import { buildWorld, type WorldRig } from './world';
import { GameAudio } from './audio';

type Screen = 'menu' | 'playing' | 'paused' | 'clear' | 'over' | 'robot' | 'rps';
type PowerId = 'star' | 'wings' | 'magnet' | 'triple' | 'shield';
const POWER_INFO: Record<PowerId, { icon: string; name: string; secs: number }> = {
  star: { icon: '⭐', name: 'Casca Dourada invencível', secs: 10 },
  wings: { icon: '🪽', name: 'Asas: pulo duplo', secs: 30 },
  magnet: { icon: '🧲', name: 'Ímã de bananas', secs: 20 },
  triple: { icon: '🔥', name: 'Tiro triplo flamejante', secs: 20 },
  shield: { icon: '🛡️', name: 'Escudo protetor', secs: 999 },
};
const SKINS = [
  { name: 'Clássica', body: '#ffd23f', accent: '#ef4444', need: 0 },
  { name: 'Ninja', body: '#facc15', accent: '#1f2937', need: 60 },
  { name: 'Capitã', body: '#fde047', accent: '#2563eb', need: 160 },
  { name: 'Rei Banana', body: '#fbbf24', accent: '#7c3aed', need: 320 },
];

interface EnemyRt {
  rig: MonsterRig; x: number; y: number; baseY: number; dir: number;
  minX: number; maxX: number; hp: number; alive: boolean; kind: number;
  fly: boolean; hop: boolean; phase: number; boss: boolean; radius: number; flash: number;
  blob: THREE.Mesh;
}
interface Hud {
  hearts: number; bananas: number; score: number; level: number; levelName: string;
  progress: number; bossHp: number; bossMax: number; powers: { id: PowerId; left: number }[];
  nearDoor: boolean; nearRobot: boolean; message: string;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const damp = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt));

// ---------------------------------------------------------------------------
// Polish de luz/sombra/detalhe: os props nascem em characters.ts, mas são
// instanciados aqui — então o acabamento (curvas, cast/receive, contato com
// o chão) é aplicado neste arquivo, sem tocar em gameplay.
// ---------------------------------------------------------------------------

/** Shadow map maior quando o aparelho aguenta; o loop de FPS rebaixa se cair. */
function pickShadowSize(): number {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  if (cores <= 4 || mem <= 3) return 1024;
  if (coarse && cores < 8) return 1536;
  return 2048;
}

let blobTexture: THREE.CanvasTexture | null = null;
const blobGeo = new THREE.PlaneGeometry(1, 1);
/** Sombra de contato macia (gradiente radial) deitada sobre o topo do chão. */
function makeContactShadow(w: number, d: number, opacity = 0.48): THREE.Mesh {
  if (!blobTexture) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(20,16,8,0.85)');
    g.addColorStop(0.55, 'rgba(20,16,8,0.45)');
    g.addColorStop(1, 'rgba(20,16,8,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    blobTexture = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({
    map: blobTexture, transparent: true, opacity, depthWrite: false, fog: false,
  }));
  m.rotation.x = -Math.PI / 2;
  m.scale.set(w, d, 1);
  m.renderOrder = 2;
  m.raycast = () => undefined;
  return m;
}

/** Troca primitivas duras por versões arredondadas / com mais segmentos. */
const roundedCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function roundGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const hit = roundedCache.get(geo);
  if (hit) return hit;
  let next: THREE.BufferGeometry | null = null;
  if (geo instanceof THREE.BoxGeometry) {
    const { width, height, depth } = geo.parameters;
    const r = Math.min(0.1, Math.min(width, height, depth) * 0.34);
    if (r >= 0.015) next = new RoundedBoxGeometry(width, height, depth, 3, r);
  } else if (geo instanceof THREE.SphereGeometry) {
    const q = geo.parameters;
    if (q.widthSegments >= 24 && q.heightSegments >= 18) return geo;
    next = new THREE.SphereGeometry(q.radius, Math.max(24, q.widthSegments),
      Math.max(18, q.heightSegments), q.phiStart, q.phiLength, q.thetaStart, q.thetaLength);
  } else if (geo instanceof THREE.CylinderGeometry) { // inclui ConeGeometry
    const q = geo.parameters;
    if (q.radialSegments >= 28) return geo;
    next = new THREE.CylinderGeometry(q.radiusTop, q.radiusBottom, q.height,
      Math.max(28, q.radialSegments), q.heightSegments, q.openEnded, q.thetaStart, q.thetaLength);
  } else if (geo instanceof THREE.TorusGeometry) {
    const q = geo.parameters;
    if (q.radialSegments >= 14 && q.tubularSegments >= 36) return geo;
    next = new THREE.TorusGeometry(q.radius, q.tube, Math.max(14, q.radialSegments),
      Math.max(36, q.tubularSegments), q.arc);
  } else if (geo instanceof THREE.CapsuleGeometry) {
    const q = geo.parameters;
    if (q.capSegments >= 8 && q.radialSegments >= 20) return geo;
    next = new THREE.CapsuleGeometry(q.radius, q.height,
      Math.max(8, q.capSegments), Math.max(20, q.radialSegments));
  }
  if (!next) return geo;
  roundedCache.set(geo, next);
  return next;
}

/** Curvas + cast/receive em todo o prop (fantasmas translúcidos não projetam). */
function polishProp(root: THREE.Object3D, cast = true, receive = true) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const ghost = mats.some((m) => m.transparent && m.opacity < 0.75);
    o.geometry = roundGeometry(o.geometry);
    o.castShadow = cast && !ghost;
    o.receiveShadow = receive && !ghost;
  });
}

const detailMats = new Map<string, THREE.MeshStandardMaterial>();
function detailMat(color: string, rough = 0.55, emissive = 0): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}|${emissive}`;
  let m = detailMats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, roughness: rough, metalness: 0.05,
      emissive: color, emissiveIntensity: emissive,
    });
    detailMats.set(key, m);
  }
  return m;
}
function detailMesh(geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number,
  rough = 0.55, emissive = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, detailMat(color, rough, emissive));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Detalhes arredondados extras nos props instanciados aqui. */
function decorateDoor(g: THREE.Group, accent: string) {
  const step = detailMesh(new RoundedBoxGeometry(1.78, 0.16, 0.9, 3, 0.07), '#a8a29e', 0, 0.08, -0.14, 0.85);
  g.add(step);
  for (const side of [-1, 1]) { // lanterninhas acesas dos dois lados do arco
    g.add(detailMesh(new THREE.CapsuleGeometry(0.035, 0.42, 6, 14), '#57534e', side * 0.88, 1.92, -0.32, 0.6));
    const orb = detailMesh(new THREE.SphereGeometry(0.1, 20, 16), accent, side * 0.88, 2.24, -0.32, 0.35, 0.85);
    orb.castShadow = false;
    g.add(orb);
  }
  const blob = makeContactShadow(2.5, 1.25, 0.42);
  blob.position.set(0, 0.035, 0.02);
  g.add(blob);
}
function decorateSpring(g: THREE.Group) {
  const blob = makeContactShadow(1.3, 1.0, 0.45);
  blob.position.set(0, 0.035, 0.06);
  g.add(blob);
}
function decorateFlag(g: THREE.Group) {
  const blob = makeContactShadow(1.05, 0.85, 0.4);
  blob.position.set(0, 0.035, 0.04);
  g.add(blob);
}

export default function Game() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [screen, setScreenState] = useState<Screen>('menu');
  const screenRef = useRef<Screen>('menu');
  const [hud, setHud] = useState<Hud>({
    hearts: 3, bananas: 0, score: 0, level: 1, levelName: '', progress: 0,
    bossHp: 0, bossMax: 0, powers: [], nearDoor: false, nearRobot: false, message: '',
  });
  const [unlocked, setUnlocked] = useState(() => Number(localStorage.getItem('banana-unlocked') ?? 1));
  const [skinIdx, setSkinIdx] = useState(() => Number(localStorage.getItem('banana-skin') ?? 0));
  const [totalBananas] = useState(() => Number(localStorage.getItem('banana-total') ?? 0));
  const [muted, setMuted] = useState(false);
  const [touchUI, setTouchUI] = useState(false);
  const [activeBtns, setActiveBtns] = useState<Set<TouchAction>>(new Set());
  const [rps, setRps] = useState<{ mine: string; robot: string; result: string } | null>(null);
  const [portrait, setPortrait] = useState(false);
  const engineRef = useRef<Engine | null>(null);

  const setScreen = useCallback((s: Screen) => { screenRef.current = s; setScreenState(s); }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new Engine(mountRef.current, {
      onHud: setHud,
      onScreen: setScreen,
      getScreen: () => screenRef.current,
      onUnlock: (lv) => {
        setUnlocked((u) => {
          const next = Math.max(u, lv);
          localStorage.setItem('banana-unlocked', String(next));
          return next;
        });
      },
      skin: () => SKINS[Number(localStorage.getItem('banana-skin') ?? 0)] ?? SKINS[0],
    });
    engineRef.current = engine;
    setMuted(engine.audio.muted);
    const params = new URLSearchParams(location.search);
    const startLevel = clamp(Number(params.get('level') ?? 1), 1, 10);
    engine.loadLevel(startLevel, params.get('play') === '1');
    if (params.get('play') === '1') {
      setScreen('playing');
      const x = Number(params.get('x') ?? 0);
      if (x) engine.teleport(x);
    }
    const onResize = () => setPortrait(window.innerHeight > window.innerWidth);
    onResize();
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); engine.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const play = (level: number) => {
    engineRef.current?.audio.ensure();
    engineRef.current?.loadLevel(level, true);
    setScreen('playing');
  };

  // --- Controles de toque/mouse: mapa de ponteiros, deslizar troca a ação,
  // soltar/cancelar/blur limpa só o próprio dedo (nada fica travado). ---
  const pointersRef = useRef(new Map<number, TouchAction>());
  const syncTouch = () => {
    const actions = [...pointersRef.current.values()];
    engineRef.current?.setTouch(touchFromPointers(actions));
    setActiveBtns(new Set(actions));
  };
  const actionAt = (x: number, y: number): TouchAction | null => {
    const el = document.elementFromPoint(x, y)?.closest('[data-action]');
    return (el?.getAttribute('data-action') as TouchAction) ?? null;
  };
  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType === 'touch') setTouchUI(true);
    const a = actionAt(e.clientX, e.clientY);
    if (a) { pointersRef.current.set(e.pointerId, a); syncTouch(); }
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const a = actionAt(e.clientX, e.clientY);
    if (a && a !== pointersRef.current.get(e.pointerId)) {
      pointersRef.current.set(e.pointerId, a);
      syncTouch();
    }
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    if (pointersRef.current.delete(e.pointerId)) syncTouch();
  };
  useEffect(() => {
    const clear = () => { pointersRef.current.clear(); syncTouch(); };
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => { window.removeEventListener('blur', clear); document.removeEventListener('visibilitychange', clear); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMute = () => {
    const e = engineRef.current; if (!e) return;
    e.audio.ensure();
    e.audio.setMuted(!e.audio.muted);
    setMuted(e.audio.muted);
  };
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  const btn = (action: TouchAction, label: string, cls: string) => (
    <button
      data-action={action}
      aria-label={label}
      className={`pointer-events-auto flex items-center justify-center rounded-full border-2 font-black text-white select-none ${cls} ${
        activeBtns.has(action) ? 'bg-yellow-400/90 border-yellow-200 text-yellow-950 scale-95' : 'bg-black/35 border-white/50'
      }`}
      style={{ touchAction: 'none', WebkitTapHighlightColor: 'transparent' }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );

  return (
    <div
      className="relative w-full h-dvh min-h-dvh overflow-hidden bg-sky-400 font-sans"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ touchAction: 'none' }}
    >
      <div ref={mountRef} className="absolute inset-0" />

      {/* HUD mínimo */}
      {screen !== 'menu' && (
        <div className="absolute inset-x-0 top-0 pointer-events-none" style={{ paddingTop: 'max(10px, env(safe-area-inset-top))' }}>
          <div className="flex items-start justify-between px-3 sm:px-5">
            <div className="rounded-2xl bg-black/30 px-3 py-1.5 text-white backdrop-blur-[2px]">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                {hud.level > 0 ? `Fase ${hud.level}/10` : hud.levelName}
              </div>
              <div className="text-lg font-black leading-none">{String(hud.score).padStart(6, '0')}</div>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="rounded-full bg-black/30 px-3 py-1 text-white font-black backdrop-blur-[2px]">
                🍌 {hud.bananas}
              </div>
              {hud.powers.length > 0 && (
                <div className="flex gap-1">
                  {hud.powers.map((p) => (
                    <span key={p.id} className="rounded-full bg-yellow-400/90 px-2 py-0.5 text-xs font-black text-yellow-950">
                      {POWER_INFO[p.id].icon}{p.left < 900 ? ` ${Math.ceil(p.left)}s` : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded-2xl bg-black/30 px-3 py-1.5 text-lg backdrop-blur-[2px]">
                {'❤️'.repeat(Math.max(0, hud.hearts))}{'🖤'.repeat(Math.max(0, 3 - hud.hearts))}
              </div>
              <button aria-label="Pausar" onClick={() => setScreen('paused')}
                className="pointer-events-auto h-11 w-11 rounded-full bg-black/35 border-2 border-white/50 text-white font-black">II</button>
            </div>
          </div>
          <div className="relative mx-auto mt-2 h-2.5 w-[min(520px,72vw)]">
            <div className="absolute inset-0 rounded-full bg-white/40 border border-white/70 shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)] overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-yellow-300 to-amber-500 transition-[width] duration-200"
                style={{ width: `${Math.round(hud.progress * 100)}%`, minWidth: 10 }} />
            </div>
            <div className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-yellow-300 border-2 border-white shadow transition-[left] duration-200"
              style={{ left: `${Math.round(hud.progress * 100)}%` }} />
          </div>
          {hud.bossMax > 0 && (
            <div className="mx-auto mt-2 w-[min(420px,70vw)]">
              <div className="text-center text-xs font-black uppercase tracking-widest text-white drop-shadow">Chefão</div>
              <div className="h-3 rounded-full bg-black/40 overflow-hidden border border-white/40">
                <div className="h-full bg-gradient-to-r from-red-500 to-orange-400 transition-[width] duration-200"
                  style={{ width: `${(hud.bossHp / hud.bossMax) * 100}%` }} />
              </div>
            </div>
          )}
          {hud.message && (
            <div className="mx-auto mt-3 w-fit max-w-[92vw] rounded-2xl bg-black/55 px-4 py-2 text-center font-bold text-white">
              {hud.message}
            </div>
          )}
        </div>
      )}

      {/* Botões de ação contextuais */}
      {screen === 'playing' && (hud.nearDoor || hud.nearRobot) && (
        <button
          onClick={() => engineRef.current?.interact()}
          className="absolute left-1/2 -translate-x-1/2 rounded-full bg-yellow-400 px-5 py-3 font-black text-yellow-950 shadow-xl border-b-4 border-amber-600 active:translate-y-0.5"
          style={{ bottom: 'max(150px, calc(env(safe-area-inset-bottom) + 140px))' }}
        >
          {hud.nearDoor ? '🚪 Entrar na porta' : '🤖 Falar com o B.O.L.A.'}
        </button>
      )}

      {/* Controles de toque (e mouse): longe das bordas anti-gesto */}
      {screen === 'playing' && (
        <div className="absolute inset-x-0 bottom-0 pointer-events-none flex items-end justify-between"
          style={{
            paddingLeft: portrait ? 'max(24px, env(safe-area-inset-left))' : 'max(28px, env(safe-area-inset-left))',
            paddingRight: portrait ? 'max(24px, env(safe-area-inset-right))' : 'max(28px, env(safe-area-inset-right))',
            paddingBottom: portrait ? 'max(28px, calc(env(safe-area-inset-bottom) + 20px))' : 'max(22px, env(safe-area-inset-bottom))',
          }}>
          <div className={`flex ${portrait ? 'gap-2' : 'gap-3'}`}>
            {btn('left', '◀', portrait ? 'h-[64px] w-[64px] text-2xl' : 'h-[72px] w-[72px] text-3xl')}
            {btn('right', '▶', portrait ? 'h-[64px] w-[64px] text-2xl' : 'h-[72px] w-[72px] text-3xl')}
          </div>
          <div className={`flex items-end ${portrait ? 'gap-2' : 'gap-3'}`}>
            {btn('fire', '🔥', portrait ? 'h-[56px] w-[56px] text-xl mb-1' : 'h-[60px] w-[60px] text-2xl mb-1')}
            {btn('jump', 'PULAR', portrait ? 'h-[76px] w-[76px] text-sm' : 'h-[84px] w-[84px] text-base')}
          </div>
        </div>
      )}

      {screen === 'playing' && portrait && !touchUI && (
        <div className="absolute inset-x-0 px-4 text-center text-white/90 font-bold text-sm drop-shadow pointer-events-none"
          style={{ bottom: 'max(116px, calc(env(safe-area-inset-bottom) + 108px))' }}>
          📱 Girar o celular deixa a fase mais larga — mas dá para jogar assim também
        </div>
      )}

      {/* Menu limpo sobre a cena viva */}
      {screen === 'menu' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-4 bg-gradient-to-b from-sky-900/25 via-transparent to-emerald-950/45">
          <div className="text-center drop-shadow-[0_4px_0_rgba(0,0,0,0.25)]">
            <div className="text-6xl sm:text-7xl">🍌</div>
            <h1 className="text-5xl sm:text-7xl font-black italic tracking-tight text-white leading-none">
              BANANA<span className="text-yellow-300"> CHASE</span>
            </h1>
            <p className="mt-2 font-bold text-white/95">10 fases enormes · portas secretas · superpoderes · robô lunar</p>
          </div>
          <button onClick={() => play(Math.min(unlocked, 10))}
            className="mt-6 rounded-full bg-yellow-400 px-10 py-4 text-2xl font-black text-yellow-950 shadow-2xl border-b-[6px] border-amber-600 active:translate-y-1 active:border-b-2">
            ▶ JOGAR
          </button>
          <div className="mt-5 flex flex-wrap justify-center gap-2 max-w-[560px]">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((lv) => (
              <button key={lv} disabled={lv > unlocked} onClick={() => play(lv)}
                className={`h-11 w-11 rounded-full font-black border-2 ${
                  lv <= unlocked ? 'bg-white/90 text-emerald-900 border-white' : 'bg-black/30 text-white/50 border-white/20'
                }`}>
                {lv <= unlocked ? lv : '🔒'}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2">
            {SKINS.map((s, i) => {
              const ok = totalBananas >= s.need;
              return (
                <button key={s.name} disabled={!ok}
                  onClick={() => { setSkinIdx(i); localStorage.setItem('banana-skin', String(i)); engineRef.current?.refreshSkin(); }}
                  className={`rounded-full px-3 py-1.5 text-sm font-black border-2 ${
                    skinIdx === i ? 'bg-yellow-400 text-yellow-950 border-yellow-200' : 'bg-black/35 text-white border-white/40'
                  } ${ok ? '' : 'opacity-50'}`}>
                  {ok ? s.name : `🔒 ${s.need}🍌`}
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-center text-sm font-semibold text-white/90">
            Celular: ◀ ▶ andar (segurar = correr) · PULAR · 🔥 atirar<br className="sm:hidden" />
            <span className="hidden sm:inline"> · </span>Computador: A/D ou setas · Espaço pula · F atira · E interage · P pausa
          </p>
          <div className="absolute right-4 top-4 flex gap-2" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
            <button aria-label="Som" onClick={toggleMute} className="h-11 w-11 rounded-full bg-black/35 border-2 border-white/50 text-white">{muted ? '🔇' : '🔊'}</button>
            <button aria-label="Tela cheia" onClick={fullscreen} className="h-11 w-11 rounded-full bg-black/35 border-2 border-white/50 text-white">⛶</button>
          </div>
        </div>
      )}

      {screen === 'paused' && (
        <Overlay title="Pausa">
          <MenuBtn onClick={() => setScreen('playing')}>▶ Continuar</MenuBtn>
          <MenuBtn onClick={() => play(hud.level > 0 ? hud.level : 1)}>↻ Recomeçar a fase</MenuBtn>
          <MenuBtn onClick={toggleMute}>{muted ? '🔇 Som desligado' : '🔊 Som ligado'}</MenuBtn>
          <MenuBtn onClick={fullscreen}>⛶ Tela cheia</MenuBtn>
          <MenuBtn onClick={() => { engineRef.current?.toMenu(); setScreen('menu'); }}>🏠 Menu</MenuBtn>
        </Overlay>
      )}
      {screen === 'clear' && (
        <Overlay title="Fase completa! 🎉">
          <p className="font-bold text-white">🍌 {hud.bananas} bananas · {hud.score} pontos</p>
          {hud.level < 10
            ? <MenuBtn onClick={() => play(hud.level + 1)}>▶ Próxima fase</MenuBtn>
            : <p className="font-black text-yellow-300">Você zerou o Banana Chase! 👑</p>}
          <MenuBtn onClick={() => play(hud.level)}>↻ Jogar de novo</MenuBtn>
          <MenuBtn onClick={() => { engineRef.current?.toMenu(); setScreen('menu'); }}>🏠 Menu</MenuBtn>
        </Overlay>
      )}
      {screen === 'over' && (
        <Overlay title="A banana caiu!">
          <p className="font-bold text-white">{hud.score} pontos · 🍌 {hud.bananas}</p>
          <MenuBtn onClick={() => play(hud.level > 0 ? hud.level : 1)}>↻ Tentar de novo</MenuBtn>
          <MenuBtn onClick={() => { engineRef.current?.toMenu(); setScreen('menu'); }}>🏠 Menu</MenuBtn>
        </Overlay>
      )}
      {screen === 'robot' && (
        <Overlay title="🤖 B.O.L.A.">
          <p className="max-w-sm text-center font-bold text-white">
            Oi, banana! Sou o Banana Orbital Lunar Amigável. Quer passear na Lua
            coletando bananas lunares, ou brincar de pedra-papel-tesoura?
          </p>
          <MenuBtn onClick={() => { engineRef.current?.goMoon(); setScreen('playing'); }}>🌙 Vamos para a Lua!</MenuBtn>
          <MenuBtn onClick={() => { setRps(null); setScreen('rps'); }}>✊ Pedra-papel-tesoura</MenuBtn>
          <MenuBtn onClick={() => setScreen('playing')}>👋 Tchau</MenuBtn>
        </Overlay>
      )}
      {screen === 'rps' && (
        <Overlay title="Pedra, papel, tesoura!">
          {rps
            ? <p className="text-center font-black text-white text-xl">Você {rps.mine} × {rps.robot} B.O.L.A.<br />{rps.result}</p>
            : <p className="font-bold text-white">Escolha sua jogada:</p>}
          <div className="flex gap-3">
            {([['✊', 'pedra'], ['✋', 'papel'], ['✌️', 'tesoura']] as const).map(([icon, name]) => (
              <button key={name} aria-label={name}
                onClick={() => setRps(engineRef.current?.playRps(name) ?? null)}
                className="h-20 w-20 rounded-3xl bg-white/90 text-4xl shadow-xl border-b-[6px] border-slate-300 active:translate-y-1">
                {icon}
              </button>
            ))}
          </div>
          <MenuBtn onClick={() => setScreen('playing')}>Voltar ao jogo</MenuBtn>
        </Overlay>
      )}
    </div>
  );
}

function Overlay({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-emerald-950/55 px-4 backdrop-blur-[2px]">
      <h2 className="text-4xl font-black italic text-white drop-shadow">{title}</h2>
      {children}
    </div>
  );
}
function MenuBtn({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="w-[min(320px,86vw)] rounded-full bg-yellow-400 px-6 py-3.5 text-lg font-black text-yellow-950 shadow-xl border-b-[5px] border-amber-600 active:translate-y-1 active:border-b-2">
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
interface EngineHooks {
  onHud: (h: Hud) => void;
  onScreen: (s: Screen) => void;
  getScreen: () => Screen;
  onUnlock: (level: number) => void;
  skin: () => { body: string; accent: string };
}

class Engine {
  audio = new GameAudio();
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private raf = 0;
  private last = performance.now();
  private accumulator = 0;
  private time = 0;
  private course: Course | null = null;
  private world: WorldRig | null = null;
  private hero: HeroRig;
  private player: Player = newPlayer(0, 0);
  private enemies: EnemyRt[] = [];
  private coins: { mesh: THREE.Group; x: number; y: number; taken: boolean }[] = [];
  private crates: { mesh: THREE.Group; x: number; y: number; gift: string; opened: boolean; bounce: number }[] = [];
  private springs: { mesh: THREE.Group; x: number; y: number; squash: number }[] = [];
  private doors: { mesh: THREE.Group; x: number; y: number }[] = [];
  private pineapple: THREE.Group | null = null;
  private robotMesh: THREE.Group | null = null;
  private checkpointFlag: THREE.Group | null = null;
  private barrier: THREE.Mesh | null = null;
  private projectiles: { mesh: THREE.Group; vx: number; vy: number; life: number }[] = [];
  private particles: { points: THREE.Points; vel: Float32Array; life: Float32Array } | null = null;
  private keys = new Set<string>();
  private touch = { move: 0, jump: false, fire: false };
  private jumpQueued = false;
  private fireQueued = false;
  private moveHeldTime = 0;
  private hearts = 3;
  private bananas = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private iframes = 0;
  private fireCooldown = 0;
  private hitstop = 0;
  private shake = 0;
  private powers = new Map<PowerId, number>();
  private doubleJumpUsed = false;
  private respawn = { x: 0, y: 0 };
  private checkpointTaken = false;
  private camX = 4;
  private camY = 3;
  private runPhase = 0;
  private squash = 0;
  private squashVel = 0;
  private message = '';
  private messageUntil = 0;
  private hudTimer = 0;
  private fpsAcc = 0;
  private fpsFrames = 0;
  private pixelRatio: number;
  private returnTo: { level: number; x: number; y: number } | null = null;
  private boss: EnemyRt | null = null;
  private disposed = false;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private shadowSize: number;
  private sunFocus = { x: 4, y: 3 };
  private heroBlob: THREE.Mesh;

  constructor(private mount: HTMLDivElement, private hooks: EngineHooks) {
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    mount.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.scene.fog = new THREE.Fog(0xbfeaff, 42, 130);

    // Céu azulado por cima, rebote quente do chão por baixo.
    this.hemiLight = new THREE.HemisphereLight(0xd8f3ff, 0x8a6a42, 0.82);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight(0xffe9bd, 2.65);
    this.sunLight.castShadow = true;
    this.shadowSize = pickShadowSize();
    this.sunLight.shadow.mapSize.set(this.shadowSize, this.shadowSize);
    // Frustum justo em volta do jogador = texel menor = sombra mais nítida.
    const sc = this.sunLight.shadow.camera;
    sc.left = -13; sc.right = 13; sc.top = 12; sc.bottom = -7;
    sc.near = 1; sc.far = 46;
    sc.updateProjectionMatrix();
    this.sunLight.shadow.bias = -0.00018;
    this.sunLight.shadow.normalBias = 0.035; // mata acne nas curvas sem peter-panning
    this.sunLight.shadow.radius = 2;
    this.scene.add(this.sunLight, this.sunLight.target);
    // Rim atrás (separa o personagem do fundo) + fill quente da frente.
    this.rimLight = new THREE.DirectionalLight(0xbfe6ff, 0.55);
    this.fillLight = new THREE.DirectionalLight(0xffe2b8, 0.3);
    this.scene.add(this.rimLight, this.rimLight.target, this.fillLight, this.fillLight.target);

    const skin = hooks.skin();
    this.hero = makeHero(skin.body, skin.accent);
    polishProp(this.hero.group);
    this.scene.add(this.hero.group);
    this.heroBlob = makeContactShadow(1.18, 0.88, 0.5);
    this.scene.add(this.heroBlob);
    this.makeParticles();
    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.raf = requestAnimationFrame(this.loop);
  }

  private resize = () => {
    const w = this.mount.clientWidth || window.innerWidth;
    const h = this.mount.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(k);
    if (k === ' ' || k === 'arrowup' || k === 'w') this.jumpQueued = true;
    if (k === 'f' || k === 'x' || k === 'j') this.fireQueued = true;
    if (k === 'e' || k === 't' || k === 'enter') this.interact();
    if (k === 'p' || k === 'escape') {
      const s = this.hooks.getScreen();
      if (s === 'playing') this.hooks.onScreen('paused');
      else if (s === 'paused') this.hooks.onScreen('playing');
    }
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());

  setTouch(t: { move: number; jump: boolean; fire: boolean }) {
    if (t.jump && !this.touch.jump) this.jumpQueued = true;
    if (t.fire && !this.touch.fire) this.fireQueued = true;
    this.touch = t;
  }

  refreshSkin() {
    const skin = this.hooks.skin();
    const old = this.hero.group;
    this.scene.remove(old);
    this.hero = makeHero(skin.body, skin.accent);
    polishProp(this.hero.group);
    this.hero.group.position.copy(old.position);
    this.scene.add(this.hero.group);
  }

  teleport(x: number) {
    this.player.x = x;
    this.player.y = 3;
    this.respawn = { x, y: 3 };
    this.camX = x + 2;
  }

  toMenu() {
    this.audio.stopMusic();
    this.loadLevel(1, false);
  }

  loadLevel(level: number, resetRun: boolean) {
    this.returnTo = null;
    this.loadCourse(buildCourse(level), resetRun);
  }

  private loadCourse(course: Course, resetRun: boolean, spawn?: { x: number; y: number }) {
    // Limpa cena anterior (geometrias; materiais em cache sobrevivem)
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const m = o.material as THREE.MeshStandardMaterial;
          if (m.map) m.map.dispose();
        }
      });
    }
    for (const e of this.enemies) { this.scene.remove(e.rig.group); this.scene.remove(e.blob); }
    for (const c of this.coins) this.scene.remove(c.mesh);
    for (const c of this.crates) this.scene.remove(c.mesh);
    for (const s of this.springs) this.scene.remove(s.mesh);
    for (const d of this.doors) this.scene.remove(d.mesh);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    if (this.pineapple) this.scene.remove(this.pineapple);
    if (this.robotMesh) this.scene.remove(this.robotMesh);
    if (this.checkpointFlag) this.scene.remove(this.checkpointFlag);
    if (this.barrier) this.scene.remove(this.barrier);

    this.course = course;
    this.world = buildWorld(course);
    this.scene.add(this.world.group);
    (this.scene.fog as THREE.Fog).color.set(course.theme.skyBottom);
    this.applyMoodLighting(course);

    this.enemies = course.enemies.map((s, i) => {
      const kind = s.kind % 12;
      const rig = makeMonster(kind, 0.92);
      polishProp(rig.group);
      rig.group.position.set(s.x, s.y, 0);
      this.scene.add(rig.group);
      const blob = makeContactShadow(1.3, 0.95, 0.42);
      this.scene.add(blob);
      return {
        rig, x: s.x, y: s.y, baseY: s.y, dir: i % 2 ? 1 : -1,
        minX: s.x - s.patrol, maxX: s.x + s.patrol,
        hp: kind >= 9 ? 3 : kind >= 5 ? 2 : 1, alive: true, kind,
        fly: !!s.fly, hop: !!s.hop, phase: i * 1.7, boss: false, radius: 0.55, flash: 0, blob,
      };
    });
    this.boss = null;
    if (course.boss) {
      const rig = makeMonster(course.boss.kind, course.boss.scale);
      polishProp(rig.group);
      rig.group.position.set(course.boss.x, course.boss.y, 0);
      this.scene.add(rig.group);
      const blob = makeContactShadow(1.3 * course.boss.scale, 0.95 * course.boss.scale, 0.46);
      this.scene.add(blob);
      this.boss = {
        rig, x: course.boss.x, y: course.boss.y, baseY: course.boss.y, dir: -1,
        minX: course.boss.x - 7, maxX: course.goal.x - 1.6,
        hp: course.boss.hp, alive: true, kind: course.boss.kind,
        fly: course.boss.kind === 7, hop: false, phase: 0, boss: true,
        radius: 0.62 * course.boss.scale, flash: 0, blob,
      };
      this.enemies.push(this.boss);
      // Barreira do chefão protegendo o abacaxi
      this.barrier = new THREE.Mesh(
        new RoundedBoxGeometry(0.35, 5.5, 3.4, 3, 0.12),
        new THREE.MeshStandardMaterial({ color: '#ef4444', transparent: true, opacity: 0.35, emissive: '#ef4444', emissiveIntensity: 0.5 }),
      );
      this.barrier.position.set(course.goal.x - 1.7, course.goal.y + 2.4, 0);
      this.scene.add(this.barrier);
    } else this.barrier = null;

    this.coins = course.coins.map((c) => {
      const mesh = makeCoinBanana();
      polishProp(mesh, false, false); // flutuante e pequeno: sem sombra própria
      mesh.position.set(c.x, c.y, 0);
      this.scene.add(mesh);
      return { mesh, x: c.x, y: c.y, taken: false };
    });
    this.crates = course.crates.map((c) => {
      const mesh = makeCrate(c.gift);
      polishProp(mesh);
      mesh.position.set(c.x, c.y, 0);
      this.scene.add(mesh);
      return { mesh, x: c.x, y: c.y, gift: c.gift, opened: false, bounce: 0 };
    });
    this.springs = course.springs.map((s) => {
      const mesh = makeSpring();
      polishProp(mesh);
      decorateSpring(mesh);
      mesh.position.set(s.x, s.y, 0);
      this.scene.add(mesh);
      return { mesh, x: s.x, y: s.y, squash: 0 };
    });
    this.doors = course.doors.map((d) => {
      const mesh = makeDoor(course.theme.accent);
      polishProp(mesh);
      decorateDoor(mesh, course.theme.accent);
      mesh.position.set(d.x, d.y, 0);
      this.scene.add(mesh);
      return { mesh, x: d.x, y: d.y };
    });
    this.pineapple = makePineapple();
    polishProp(this.pineapple);
    this.pineapple.position.set(course.goal.x, course.goal.y, 0);
    this.scene.add(this.pineapple);
    const goalFlag = makeFlag(course.theme.accent);
    polishProp(goalFlag);
    decorateFlag(goalFlag);
    goalFlag.position.set(course.goal.x + 1.1, course.goal.y, -0.9);
    this.pineapple.add(new THREE.Group()); // mantém grupo
    this.scene.add(goalFlag);
    this.doors.push({ mesh: goalFlag, x: -9999, y: -9999 }); // limpa junto
    this.checkpointFlag = makeFlag('#94a3b8');
    polishProp(this.checkpointFlag);
    decorateFlag(this.checkpointFlag);
    this.checkpointFlag.position.set(course.checkpoint.x, course.checkpoint.y, -0.9);
    this.scene.add(this.checkpointFlag);
    this.robotMesh = null;
    if (course.robot) {
      this.robotMesh = makeRobot();
      polishProp(this.robotMesh);
      this.robotMesh.position.set(course.robot.x, course.robot.y + 0.25, 0);
      this.scene.add(this.robotMesh);
    }
    this.projectiles = [];

    if (resetRun) {
      this.hearts = 3; this.bananas = 0; this.score = 0;
      this.powers.clear(); this.combo = 0;
    }
    const start = spawn ?? course.start;
    this.player = newPlayer(start.x, start.y);
    this.respawn = { ...start };
    this.checkpointTaken = false;
    this.iframes = 0;
    this.camX = start.x + 3;
    this.camY = start.y + 3;
    this.sunFocus = { x: start.x, y: start.y + 1 };
    this.say(`${course.name} — ${course.subtitle}`, 2.6);
    this.audio.setMood(course.mood);
    if (resetRun) this.audio.startMusic(course.mood);
    this.pushHud();
  }

  private say(text: string, secs = 2.2) {
    this.message = text;
    this.messageUntil = this.time + secs;
  }

  interact() {
    if (this.hooks.getScreen() !== 'playing' || !this.course) return;
    const p = this.player;
    for (const d of this.doors) {
      if (Math.abs(p.x - d.x) < 1.1 && Math.abs(p.y - d.y) < 1.6) {
        this.audio.sfx('checkpoint');
        if (this.course.level < 0) {
          // Saindo da sala secreta: volta para a porta da fase
          const back = this.returnTo;
          this.returnTo = null;
          if (back) {
            const keep = { hearts: this.hearts, bananas: this.bananas, score: this.score };
            this.loadCourse(buildCourse(back.level), false, { x: back.x, y: back.y });
            Object.assign(this, keep);
            this.say('De volta à fase!', 1.8);
          }
        } else if (this.course.level > 0) {
          this.returnTo = { level: this.course.level, x: d.x, y: d.y };
          const keep = { hearts: this.hearts, bananas: this.bananas, score: this.score };
          this.loadCourse(buildInteriorCourse(this.course.level), false);
          Object.assign(this, keep);
          this.say('Sala secreta! Pegue tudo e saia pela porta 🚪', 2.6);
        }
        return;
      }
    }
    if (this.course.robot && Math.abs(p.x - this.course.robot.x) < 1.6) {
      this.audio.sfx('click');
      this.hooks.onScreen('robot');
    }
  }

  goMoon() {
    if (!this.course) return;
    this.returnTo = { level: Math.max(1, this.course.level), x: this.course.robot?.x ?? 0, y: this.course.robot?.y ?? 0 };
    const keep = { hearts: this.hearts, bananas: this.bananas, score: this.score };
    this.loadCourse(buildMoonCourse(), false);
    Object.assign(this, keep);
    this.say('🌙 Gravidade lunar! Colete as bananas e chegue ao foguete', 3);
    this.audio.startMusic('noite');
  }

  playRps(mine: 'pedra' | 'papel' | 'tesoura'): { mine: string; robot: string; result: string } {
    const options = ['pedra', 'papel', 'tesoura'] as const;
    const robot = options[Math.floor(Math.random() * 3)];
    const icons = { pedra: '✊', papel: '✋', tesoura: '✌️' };
    let result: string;
    if (mine === robot) { result = 'Empate! Jogue de novo.'; this.audio.sfx('click'); }
    else if ((mine === 'pedra' && robot === 'tesoura') || (mine === 'papel' && robot === 'pedra') || (mine === 'tesoura' && robot === 'papel')) {
      result = 'Você venceu! +250 pontos 🎉';
      this.score += 250;
      this.audio.sfx('rpsWin');
    } else { result = 'B.O.L.A. venceu! Tente de novo.'; this.audio.sfx('rpsLose'); }
    this.pushHud();
    return { mine: icons[mine], robot: icons[robot], result };
  }

  private makeParticles() {
    const N = 320;
    const pos = new Float32Array(N * 3).fill(-999);
    const col = new Float32Array(N * 3).fill(1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.16, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false,
    }));
    points.frustumCulled = false;
    this.scene.add(points);
    this.particles = { points, vel: new Float32Array(N * 3), life: new Float32Array(N) };
  }

  private burst(x: number, y: number, color: string, n = 14, speed = 4) {
    if (!this.particles) return;
    const pos = this.particles.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = this.particles.points.geometry.getAttribute('color') as THREE.BufferAttribute;
    const c = new THREE.Color(color);
    let placed = 0;
    for (let i = 0; i < this.particles.life.length && placed < n; i++) {
      if (this.particles.life[i] > 0) continue;
      this.particles.life[i] = 0.55 + Math.random() * 0.4;
      pos.setXYZ(i, x, y, 0.4);
      col.setXYZ(i, c.r, c.g, c.b);
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.particles.vel[i * 3] = Math.cos(a) * v;
      this.particles.vel[i * 3 + 1] = Math.abs(Math.sin(a)) * v + 2;
      this.particles.vel[i * 3 + 2] = 0;
      placed++;
    }
    pos.needsUpdate = true; col.needsUpdate = true;
  }

  private input() {
    let move = this.touch.move;
    if (this.keys.has('a') || this.keys.has('arrowleft')) move = -1;
    if (this.keys.has('d') || this.keys.has('arrowright')) move = 1;
    // Controle (gamepad)
    const pad = navigator.getGamepads?.()[0];
    let padJump = false, padFire = false;
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      if (Math.abs(ax) > 0.35) move = Math.sign(ax);
      if (pad.buttons[14]?.pressed) move = -1;
      if (pad.buttons[15]?.pressed) move = 1;
      padJump = !!pad.buttons[0]?.pressed;
      padFire = !!pad.buttons[2]?.pressed || !!pad.buttons[7]?.pressed;
      if (padJump && !this.padJumpPrev) this.jumpQueued = true;
      if (padFire && !this.padFirePrev) this.fireQueued = true;
      this.padJumpPrev = padJump; this.padFirePrev = padFire;
    }
    this.moveHeldTime = move !== 0 ? this.moveHeldTime + 1 / 120 : 0;
    const run = this.keys.has('shift') || this.moveHeldTime > 0.35 || this.powers.has('star');
    return {
      move,
      jumpPressed: this.jumpQueued,
      jumpHeld: this.touch.jump || this.keys.has(' ') || this.keys.has('arrowup') || this.keys.has('w') || padJump,
      run,
      fire: this.fireQueued || this.touch.fire || padFire,
    };
  }
  private padJumpPrev = false;
  private padFirePrev = false;

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    let frameDt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    // DPR adaptativo: celular leve
    this.fpsAcc += frameDt; this.fpsFrames++;
    if (this.fpsAcc >= 2) {
      const fps = this.fpsFrames / this.fpsAcc;
      if (fps < 45 && this.shadowSize > 1024) {
        this.setShadowSize(this.shadowSize > 1536 ? 1536 : 1024);
      } else if (fps < 45 && this.pixelRatio > 1) {
        this.pixelRatio = Math.max(1, this.pixelRatio - 0.35);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.resize();
      }
      this.fpsAcc = 0; this.fpsFrames = 0;
    }
    const screen = this.hooks.getScreen();
    if (this.hitstop > 0) { this.hitstop -= frameDt; frameDt *= 0.12; }
    if (screen === 'playing') {
      this.accumulator += frameDt;
      const step = 1 / 120;
      let guard = 0;
      while (this.accumulator >= step && guard++ < 8) {
        this.simulate(step);
        this.accumulator -= step;
      }
      if (guard >= 8) this.accumulator = 0;
    } else {
      this.time += frameDt;
      this.animate(frameDt, screen === 'menu');
    }
    this.render(frameDt);
  };

  private simulate(dt: number) {
    if (!this.course) return;
    this.time += dt;
    const course = this.course;
    const input = this.input();
    const gravityScale = course.level === 0 ? 0.42 : 1;

    // Pulo duplo (asas)
    if (input.jumpPressed && !this.player.grounded && this.player.coyote <= 0 &&
        this.powers.has('wings') && !this.doubleJumpUsed) {
      this.player.vy = PHYS.jumpVel * 0.92;
      this.doubleJumpUsed = true;
      this.jumpQueued = false;
      input.jumpPressed = false;
      this.audio.sfx('jump');
      this.burst(this.player.x, this.player.y + 0.2, '#7dd3fc', 12, 3);
    }
    stepSolids(course.solids, this.time);
    stepPlayer(this.player, input, course.solids, dt, gravityScale);
    this.jumpQueued = false;
    if (this.player.grounded) this.doubleJumpUsed = false;
    if (this.player.justJumped) {
      this.audio.sfx('jump');
      this.squashVel = 5;
      this.burst(this.player.x, this.player.y + 0.1, '#ffffff', 6, 2.2);
    }
    if (this.player.justLanded > 0) {
      this.squashVel = -this.player.justLanded * 0.55;
      this.burst(this.player.x, this.player.y + 0.08, '#e7e5e4', 8, 2.4);
    }
    // Barreira do chefão
    if (this.barrier && this.boss?.alive) {
      const bx = course.goal.x - 1.7;
      if (this.player.x > bx - 0.4 && this.player.y < course.goal.y + 5) {
        this.player.x = bx - 0.4;
        if (this.player.vx > 0) this.player.vx = 0;
      }
    }
    this.player.x = clamp(this.player.x, -5.4, course.length - 1);

    // Poderes temporizados
    for (const [id, left] of this.powers) {
      if (left < 900) {
        const next = left - dt;
        if (next <= 0) { this.powers.delete(id); this.say(`${POWER_INFO[id].icon} poder acabou`, 1.4); }
        else this.powers.set(id, next);
      }
    }
    this.iframes = Math.max(0, this.iframes - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;

    // Atirar
    if (input.fire && this.fireCooldown <= 0) {
      this.fireCooldown = 0.3;
      const triple = this.powers.has('triple');
      const angles = triple ? [-0.32, 0, 0.32] : [0];
      for (const a of angles) {
        const mesh = makeCoinBanana();
        polishProp(mesh, false, false);
        mesh.scale.setScalar(1.5);
        mesh.position.set(this.player.x + this.player.facing * 0.55, this.player.y + 0.85, 0.2);
        this.scene.add(mesh);
        this.projectiles.push({
          mesh, vx: Math.cos(a) * 13 * this.player.facing,
          vy: Math.sin(a) * 13 + 1.2, life: 1.1,
        });
      }
      this.audio.sfx('fire');
    }
    this.fireQueued = false;

    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);

    // Queda
    if (this.player.y < course.killY) this.hurt(true);
    // Checkpoint
    if (!this.checkpointTaken && course.level > 0 && this.player.x > course.checkpoint.x) {
      this.checkpointTaken = true;
      this.respawn = { ...course.checkpoint };
      this.audio.sfx('checkpoint');
      this.say('🚩 Checkpoint!', 1.6);
      this.burst(course.checkpoint.x, course.checkpoint.y + 2.4, '#4ade80', 18, 4);
      if (this.checkpointFlag) {
        this.checkpointFlag.traverse((o) => {
          if (o instanceof THREE.Mesh && o.name === 'flag') {
            (o.material as THREE.MeshStandardMaterial).color.set('#22c55e');
          }
        });
      }
    }
    // Chegada
    if (Math.abs(this.player.x - course.goal.x) < 0.95 && Math.abs(this.player.y - course.goal.y) < 1.8) {
      if (course.level === 0) {
        // Voltando da Lua
        const back = this.returnTo;
        this.returnTo = null;
        this.score += 500;
        this.audio.sfx('clear');
        if (back) {
          const keep = { hearts: this.hearts, bananas: this.bananas, score: this.score };
          this.loadCourse(buildCourse(back.level), false, { x: back.x, y: back.y });
          Object.assign(this, keep);
          this.say('🌙 De volta da Lua! +500 pontos', 2.4);
        }
      } else if (course.level > 0 && (!this.boss || !this.boss.alive)) {
        this.score += 1000;
        this.audio.sfx('clear');
        this.burst(course.goal.x, course.goal.y + 1.4, '#ffd23f', 42, 6);
        const total = Number(localStorage.getItem('banana-total') ?? 0) + this.bananas;
        localStorage.setItem('banana-total', String(total));
        this.hooks.onUnlock(Math.min(10, course.level + 1));
        this.hooks.onScreen('clear');
      }
    }

    this.animate(dt, false);
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) { this.hudTimer = 0.12; this.pushHud(); }
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.flash = Math.max(0, e.flash - dt * 6);
      if (Math.abs(e.x - p.x) > 26) { e.rig.group.visible = false; continue; }
      e.rig.group.visible = true;
      const speed = e.boss ? 2.1 : 1.55;
      if (e.boss) {
        const dx = p.x - e.x;
        if (Math.abs(dx) < 11 && Math.abs(dx) > 0.4) e.dir = Math.sign(dx);
        e.x = clamp(e.x + e.dir * speed * dt, e.minX, e.maxX);
        if (e.fly) e.y = e.baseY + 2.4 + Math.sin(this.time * 1.8 + e.phase) * 0.7;
        else e.y = e.baseY + Math.abs(Math.sin(this.time * 3.2)) * 0.22;
      } else if (e.fly) {
        e.x += e.dir * speed * dt;
        if (e.x < e.minX || e.x > e.maxX) e.dir *= -1;
        e.y = e.baseY + 2.1 + Math.sin(this.time * 2.6 + e.phase) * 0.55;
      } else if (e.hop) {
        const hopPhase = (this.time * 1.4 + e.phase) % 1;
        e.x += e.dir * speed * dt * (hopPhase < 0.55 ? 1.4 : 0);
        if (e.x < e.minX || e.x > e.maxX) e.dir *= -1;
        e.y = e.baseY + Math.sin(Math.min(1, hopPhase / 0.55) * Math.PI) * 0.85;
      } else {
        e.x += e.dir * speed * dt;
        if (e.x < e.minX || e.x > e.maxX) e.dir *= -1;
        e.y = e.baseY;
      }
      e.rig.group.position.set(e.x, e.y, 0);
      e.rig.group.rotation.y = e.dir > 0 ? 0.25 : Math.PI - 0.25;
      // Contato com o jogador
      const dx = p.x - e.x;
      const dy = (p.y + 0.55) - (e.y + e.radius);
      if (Math.abs(dx) < e.radius + 0.36 && Math.abs(dy) < e.radius + 0.55) {
        if (this.powers.has('star')) {
          this.killEnemy(e, true);
        } else if (isStomp(p, e.y, e.radius)) {
          this.damageEnemy(e, true);
          p.vy = this.input().jumpHeld ? PHYS.stompBounceHeld : PHYS.stompBounce;
          p.grounded = false;
          this.hitstop = Math.max(this.hitstop, 0.045);
        } else if (this.iframes <= 0) {
          this.hurt(false, Math.sign(dx) || 1);
        }
      }
    }
  }

  private damageEnemy(e: EnemyRt, stomped: boolean) {
    e.hp--;
    e.flash = 1;
    this.combo++;
    this.comboTimer = 2.2;
    if (e.hp <= 0) this.killEnemy(e, stomped);
    else {
      this.audio.sfx(e.boss ? 'bossHit' : 'stomp');
      this.burst(e.x, e.y + e.radius + 0.4, '#fda4af', 12, 3.6);
      this.score += e.boss ? 200 : 100;
      if (e.boss) this.shake = Math.max(this.shake, 0.18);
    }
    this.pushHud();
  }

  private killEnemy(e: EnemyRt, stomped: boolean) {
    e.alive = false;
    e.rig.group.visible = false;
    const pts = (e.boss ? 2500 : 250) * Math.min(4, Math.max(1, this.combo));
    this.score += pts;
    this.audio.sfx(e.boss ? 'clear' : 'stomp');
    this.burst(e.x, e.y + e.radius + 0.3, e.boss ? '#ffd23f' : '#a3e635', e.boss ? 46 : 20, e.boss ? 6.5 : 4.5);
    if (e.boss) {
      this.shake = 0.4;
      this.say('Chefão derrotado! O caminho abriu 🎉', 2.6);
      if (this.barrier) { this.scene.remove(this.barrier); this.barrier = null; }
    } else if (stomped) {
      this.say(`${MONSTER_LOOKS[e.kind].name} derrotado! +${pts}`, 1.3);
    }
    this.pushHud();
  }

  private updateProjectiles(dt: number) {
    for (const pr of this.projectiles) {
      pr.life -= dt;
      pr.vy -= 9 * dt;
      pr.mesh.position.x += pr.vx * dt;
      pr.mesh.position.y += pr.vy * dt;
      pr.mesh.rotation.z -= dt * 14 * Math.sign(pr.vx);
      if (this.powers.has('triple')) {
        this.burst(pr.mesh.position.x, pr.mesh.position.y, '#fb923c', 1, 0.6);
      }
      for (const e of this.enemies) {
        if (!e.alive || pr.life <= 0) continue;
        if (Math.abs(pr.mesh.position.x - e.x) < e.radius + 0.3 &&
            Math.abs(pr.mesh.position.y - (e.y + e.radius)) < e.radius + 0.45) {
          pr.life = 0;
          this.damageEnemy(e, false);
        }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => {
      if (pr.life > 0) return true;
      this.scene.remove(pr.mesh);
      return false;
    });
  }

  private updatePickups(dt: number) {
    const p = this.player;
    const magnet = this.powers.has('magnet');
    for (const c of this.coins) {
      if (c.taken) continue;
      const dx = p.x - c.x, dy = (p.y + 0.7) - c.y;
      const dist = Math.hypot(dx, dy);
      c.mesh.visible = Math.abs(c.x - p.x) < 26;
      if (magnet && dist < 4.2 && dist > 0.01) {
        c.x += (dx / dist) * dt * 9;
        c.y += (dy / dist) * dt * 9;
        c.mesh.position.set(c.x, c.y, 0);
      }
      if (dist < 0.78) {
        c.taken = true;
        c.mesh.visible = false;
        this.bananas++;
        this.combo++;
        this.comboTimer = 2.2;
        this.score += 100;
        this.audio.sfx('coin', this.combo);
        this.burst(c.x, c.y, '#ffd23f', 8, 2.6);
        if (this.bananas % 30 === 0 && this.hearts < 3) {
          this.hearts++;
          this.say('❤️ Vida extra pelas bananas!', 2);
        }
        this.pushHud();
      }
    }
    for (const c of this.crates) {
      if (c.opened) continue;
      c.bounce = Math.max(0, c.bounce - dt * 4);
      c.mesh.position.y = c.y + Math.sin(c.bounce * Math.PI) * 0.22;
      const headY = p.y + PHYS.height;
      const bumped = p.vy > 1 && Math.abs(p.x - c.x) < 0.62 && headY > c.y - 0.5 && headY < c.y + 0.25;
      const stomped = p.vy < -1 && Math.abs(p.x - c.x) < 0.62 && p.y > c.y + 0.2 && p.y < c.y + 0.85;
      if (bumped || stomped) {
        c.opened = true;
        c.bounce = 1;
        c.mesh.visible = false;
        if (stomped) p.vy = PHYS.stompBounce;
        this.openCrate(c.gift, c.x, c.y);
      }
    }
    for (const s of this.springs) {
      s.squash = Math.max(0, s.squash - dt * 5);
      const pad = s.mesh.getObjectByName('pad');
      if (pad) pad.position.y = 0.34 - Math.sin(s.squash * Math.PI) * 0.16;
      if (p.vy <= 0.5 && Math.abs(p.x - s.x) < 0.55 && p.y > s.y - 0.1 && p.y < s.y + 0.55) {
        p.vy = PHYS.springVel;
        p.grounded = false;
        s.squash = 1;
        this.audio.sfx('spring');
        this.squashVel = 7;
        this.burst(s.x, s.y + 0.4, '#fca5a5', 10, 3);
      }
    }
  }

  private openCrate(gift: string, x: number, y: number) {
    this.audio.sfx('crate');
    this.burst(x, y + 0.4, '#fbbf24', 20, 4.5);
    if (gift === 'bananas') {
      this.bananas += 5; this.score += 500;
      this.say('🍌 +5 bananas!', 1.8);
    } else if (gift === 'heart') {
      this.hearts = Math.min(3, this.hearts + 1);
      this.say('❤️ Vida recuperada!', 1.8);
    } else if (gift in POWER_INFO) {
      const id = gift as PowerId;
      this.powers.set(id, POWER_INFO[id].secs);
      this.score += 300;
      this.say(`${POWER_INFO[id].icon} SUPERPODER: ${POWER_INFO[id].name}!`, 2.6);
      this.burst(x, y + 0.6, '#fde047', 30, 5.5);
    }
    this.pushHud();
  }

  private hurt(fell: boolean, knockDir = 1) {
    if (this.iframes > 0 && !fell) return;
    if (!fell && this.powers.has('shield')) {
      this.powers.delete('shield');
      this.iframes = 1.4;
      this.audio.sfx('checkpoint');
      this.say('🛡️ O escudo te salvou!', 1.8);
      this.burst(this.player.x, this.player.y + 0.8, '#34d399', 20, 4);
      this.pushHud();
      return;
    }
    this.hearts--;
    this.combo = 0;
    this.audio.sfx('hurt');
    this.shake = Math.max(this.shake, 0.3);
    this.hitstop = Math.max(this.hitstop, 0.07);
    if (this.hearts <= 0) {
      this.audio.sfx('over');
      this.audio.stopMusic();
      this.hooks.onScreen('over');
      this.pushHud();
      return;
    }
    if (fell) {
      this.player.x = this.respawn.x;
      this.player.y = this.respawn.y + 0.2;
      this.player.vx = 0; this.player.vy = 0;
      this.say('Ops! De volta ao checkpoint', 1.8);
    } else {
      this.player.vx = knockDir * 6;
      this.player.vy = 7.5;
      this.player.grounded = false;
    }
    this.iframes = 1.4;
    this.pushHud();
  }

  private setShadowSize(size: number) {
    this.shadowSize = size;
    this.sunLight.shadow.mapSize.set(size, size);
    if (this.sunLight.shadow.map) { // força realocar o alvo na nova resolução
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  /** Luz por clima da fase, tingida pelo tema (noite legível, tarde quente). */
  private applyMoodLighting(course: Course) {
    const presets = {
      dia:   { sun: '#fff1cf', sunI: 2.65, sky: '#d8f3ff', ground: '#8a6a42', hemiI: 0.82, rim: '#bfe6ff', rimI: 0.55, fillI: 0.3,  exposure: 1.1,  fog: [42, 130] },
      tarde: { sun: '#ffd9a8', sunI: 2.55, sky: '#ffe3c2', ground: '#6b4a2f', hemiI: 0.74, rim: '#ffb37a', rimI: 0.8,  fillI: 0.32, exposure: 1.08, fog: [40, 122] },
      noite: { sun: '#cdd9ff', sunI: 1.7,  sky: '#93a7e8', ground: '#2e2a4a', hemiI: 0.64, rim: '#8fd8ff', rimI: 1.05, fillI: 0.26, exposure: 1.06, fog: [36, 112] },
      chefe: { sun: '#ffb59a', sunI: 2.25, sky: '#f2b8a0', ground: '#4a2c22', hemiI: 0.68, rim: '#ff8a66', rimI: 0.95, fillI: 0.3,  exposure: 1.08, fog: [38, 116] },
    } as const;
    const q = presets[course.mood];
    this.sunLight.color.set(q.sun).lerp(new THREE.Color(course.theme.sun), 0.35);
    this.sunLight.intensity = q.sunI;
    this.hemiLight.color.set(q.sky).lerp(new THREE.Color(course.theme.skyBottom), 0.22);
    this.hemiLight.groundColor.set(q.ground);
    this.hemiLight.intensity = q.hemiI;
    this.rimLight.color.set(q.rim);
    this.rimLight.intensity = q.rimI;
    this.fillLight.intensity = q.fillI;
    this.renderer.toneMappingExposure = q.exposure;
    const fog = this.scene.fog as THREE.Fog;
    fog.near = q.fog[0]; fog.far = q.fog[1];
  }

  /** Topo do chão mais alto sob (x, y) — âncora da sombra de contato. */
  private groundBelow(x: number, y: number): number | null {
    if (!this.course) return null;
    let best: number | null = null;
    for (const s of this.course.solids) {
      if (Math.abs(x - s.x) <= s.w / 2 && s.y <= y + 0.12 && (best === null || s.y > best)) best = s.y;
    }
    return best;
  }

  private placeBlob(blob: THREE.Mesh, x: number, y: number, w: number, d: number, opacity: number) {
    const ground = this.groundBelow(x, y);
    const height = ground === null ? 99 : y - ground;
    blob.visible = ground !== null && height < 7;
    if (!blob.visible || ground === null) return;
    const spread = clamp(1 + height * 0.13, 1, 1.9); // sobe = espalha e clareia
    blob.scale.set(w * spread, d * spread, 1);
    (blob.material as THREE.MeshBasicMaterial).opacity =
      opacity * clamp(1 - height / 7.5, 0.18, 1);
    // Sol vem de +x: a sombra de contato escorrega para -x conforme sobe.
    blob.position.set(x - height * 0.14, ground + 0.04, 0.32);
  }

  private animate(dt: number, menu: boolean) {
    const p = this.player;
    const t = this.time;
    // Herói
    this.hero.group.position.set(p.x, p.y, 0);
    const speed = Math.abs(p.vx);
    if (p.grounded && speed > 0.4) this.runPhase += dt * speed * 1.55;
    const swing = Math.sin(this.runPhase) * clamp(speed / 6, 0, 1) * 0.95;
    const airPose = !p.grounded;
    this.hero.legL.rotation.z = airPose ? 0.55 : swing;
    this.hero.legR.rotation.z = airPose ? -0.4 : -swing;
    this.hero.armL.rotation.z = airPose ? 2.5 : -swing * 0.85 - 0.2;
    this.hero.armR.rotation.z = airPose ? 2.9 : swing * 0.85 + 0.2;
    // Squash & stretch com mola
    this.squashVel += (-this.squash * 180 - this.squashVel * 13) * dt;
    this.squash += this.squashVel * dt;
    const stretch = clamp(p.vy * 0.012, -0.14, 0.2);
    const sy = 1 + this.squash * 0.16 + stretch;
    this.hero.body.scale.set(2 - sy > 1.18 ? 1.18 : 1 / Math.sqrt(sy), sy, 1);
    this.hero.body.position.y = 0.78 + (p.grounded && speed < 0.4 ? Math.sin(t * 2.4) * 0.03 : Math.abs(Math.sin(this.runPhase)) * 0.07 * clamp(speed / 6, 0, 1));
    this.hero.body.rotation.z = clamp(-p.vx * 0.028, -0.22, 0.22) + (p.skidding ? p.facing * 0.18 : 0);
    this.hero.group.rotation.y = damp(this.hero.group.rotation.y, p.facing > 0 ? 0.32 : Math.PI - 0.32, 14, dt);
    this.hero.peel.rotation.z = Math.sin(t * 3 + this.runPhase * 0.6) * 0.14 - clamp(p.vy * 0.02, -0.3, 0.3);
    this.hero.eyes.scale.y = (t % 3.4) > 3.28 ? 0.12 : 1; // piscada
    this.hero.group.visible = this.iframes <= 0 || Math.floor(t * 14) % 2 === 0;
    if (this.powers.has('star') && !menu) {
      this.burst(p.x, p.y + 0.7, '#fde047', 2, 1.6);
    }
    if (p.grounded && speed > 5.5 && Math.random() < 0.35) {
      this.burst(p.x - p.facing * 0.4, p.y + 0.1, '#ffffff', 1, 1.2);
    }

    // Sombras de contato: leitura de pouso mesmo com a sombra real macia
    this.placeBlob(this.heroBlob, p.x, p.y, 1.18, 0.88, 0.5);
    for (const e of this.enemies) {
      if (!e.alive || !e.rig.group.visible) { e.blob.visible = false; continue; }
      const w = e.radius * 2.35;
      this.placeBlob(e.blob, e.x, e.y, w, w * 0.72, e.boss ? 0.46 : 0.42);
    }
    // Inimigos: membros, asas, cabeça
    for (const e of this.enemies) {
      if (!e.alive || !e.rig.group.visible) continue;
      const ph = t * (e.boss ? 5 : 8) + e.phase;
      e.rig.limbs.forEach((limb, i) => { limb.rotation.z = Math.sin(ph + (i % 2) * Math.PI) * 0.55; });
      e.rig.wings.forEach((wing, i) => { wing.rotation.x = Math.sin(t * 26 + e.phase) * 0.75 * (i === 0 ? 1 : -1); });
      e.rig.head.rotation.z = Math.sin(t * 2.2 + e.phase) * 0.1;
      e.rig.body.position.y = 0.52 + Math.abs(Math.sin(ph * 0.5)) * 0.06;
      const flashScale = 1 + e.flash * 0.12;
      e.rig.group.scale.setScalar((e.boss ? (this.course?.boss?.scale ?? 1) : 0.92) * flashScale);
    }
    // Moedas girando
    for (const c of this.coins) {
      if (c.taken || !c.mesh.visible) continue;
      c.mesh.rotation.y = t * 3.2 + c.x;
      c.mesh.position.y = c.y + Math.sin(t * 2.6 + c.x * 1.3) * 0.09;
    }
    // Abacaxi acenando, robô flutuando, bandeiras, portas brilhando
    if (this.pineapple) {
      this.pineapple.position.y = (this.course?.goal.y ?? 0) + Math.abs(Math.sin(t * 3.4)) * 0.16;
      this.pineapple.rotation.y = Math.sin(t * 1.8) * 0.3;
      const armR = this.pineapple.getObjectByName('armR');
      if (armR) armR.rotation.z = -0.9 + Math.sin(t * 7) * 0.55;
    }
    if (this.robotMesh && this.course?.robot) {
      this.robotMesh.position.y = this.course.robot.y + 0.25 + Math.sin(t * 2) * 0.14;
      const armR = this.robotMesh.getObjectByName('armR');
      if (armR) armR.rotation.z = 2.6 + Math.sin(t * 6) * 0.5;
      const ball = this.robotMesh.getObjectByName('antennaBall');
      if (ball) ball.scale.setScalar(1 + Math.sin(t * 5) * 0.25);
    }
    for (const d of this.doors) {
      const panel = d.mesh.getObjectByName('panel');
      if (panel) panel.rotation.y = Math.sin(t * 1.6 + d.x) * 0.06;
    }
    if (this.barrier) {
      (this.barrier.material as THREE.MeshStandardMaterial).opacity = 0.28 + Math.sin(t * 5) * 0.12;
    }
    // Plataformas móveis acompanham a física
    if (this.world && this.course) {
      for (const s of this.course.solids) {
        if (!s.moving) continue;
        const mesh = this.world.platformMeshes.get(s);
        if (mesh) mesh.position.set(s.x, s.y, 0);
      }
      this.world.clouds.children.forEach((c, i) => {
        c.position.x += dt * (0.22 + (i % 3) * 0.08);
        if (c.position.x > (this.course?.length ?? 100) + 24) c.position.x = -24;
      });
    }
    // Partículas
    if (this.particles) {
      const pos = this.particles.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.particles.life.length; i++) {
        if (this.particles.life[i] <= 0) continue;
        this.particles.life[i] -= dt;
        this.particles.vel[i * 3 + 1] -= 9 * dt;
        pos.setXYZ(i,
          pos.getX(i) + this.particles.vel[i * 3] * dt,
          pos.getY(i) + this.particles.vel[i * 3 + 1] * dt,
          pos.getZ(i));
        if (this.particles.life[i] <= 0) pos.setY(i, -999);
      }
      pos.needsUpdate = true;
    }
    void menu;
  }

  private render(dt: number) {
    const screen = this.hooks.getScreen();
    const aspect = this.camera.aspect || 1.7;
    const portrait = aspect < 1;
    // Altura visível: paisagem ~11u (herói ~14% da tela). Retrato 13–14u
    // conforme o aspecto (tela mais estreita vê um pouco mais de altura para
    // não perder largura jogável): herói maior/legível, sem céu vazio enorme.
    const visibleH = portrait ? clamp(15.5 - aspect * 3.5, 13, 14) : 11;
    // Offset vertical da câmera sobre o jogador: no retrato ~3,4u põe a linha
    // do chão a ~25% da base (0,5 − offset/visibleH), com os controles
    // majoritariamente abaixo dela; paisagem mantém os 2,9u de sempre.
    const camYOffset = portrait ? visibleH * 0.25 : 2.9;
    const dist = visibleH / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    let targetX: number, targetY: number;
    if (screen === 'menu') {
      targetX = 9 + Math.sin(this.time * 0.11) * 5;
      targetY = 3.4;
      this.camX = damp(this.camX, targetX, 1.6, dt);
      this.camY = damp(this.camY, targetY, 1.6, dt);
    } else {
      const lookahead = this.player.facing * (portrait ? 1.3 : 2.1) + clamp(this.player.vx * 0.14, -1, 1);
      targetX = this.player.x + lookahead;
      targetY = clamp(this.player.y + camYOffset, camYOffset, 11);
      const dead = 1.1;
      if (Math.abs(targetX - this.camX) > dead) {
        this.camX = damp(this.camX, targetX + Math.sign(targetX - this.camX) * -0, 5.2, dt);
      } else {
        this.camX = damp(this.camX, targetX, 1.8, dt);
      }
      this.camY = damp(this.camY, targetY, this.player.grounded ? 4.2 : 2.6, dt);
    }
    const halfW = (visibleH * aspect) / 2;
    const courseLen = this.course?.length ?? 60;
    const cx = clamp(this.camX, halfW - 6.5, Math.max(halfW - 6.5, courseLen - halfW + 2));
    const sc = this.sunLight.shadow.camera;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const shX = (Math.random() - 0.5) * this.shake * 0.5;
    const shY = (Math.random() - 0.5) * this.shake * 0.4;
    this.camera.position.set(cx + shX, this.camY + 1.15 + shY, dist);
    this.camera.lookAt(cx + shX, this.camY + shY, 0);
    // Parallax + céu acompanham a câmera; sombra segue o jogador
    if (this.world) {
      this.world.background.position.x = cx * 0.55;
      const sky = this.world.group.getObjectByName('sky');
      if (sky) sky.position.x = cx;
      const fg = this.world.group.getObjectByName('foreground');
      if (fg) fg.position.x = cx * -0.12;
    }
    // Sombra segue o jogador amortecida e com snap por texel no espaço da
    // luz: o mapa desliza em passos de 1 texel, sem tremular (shimmer).
    const focusX = screen === 'menu' ? cx : this.player.x + this.player.facing * 1.1;
    const focusY = screen === 'menu' ? 2.4 : this.player.y + 1;
    const rate = screen === 'menu' ? 2.2 : 7;
    this.sunFocus.x = damp(this.sunFocus.x, focusX, rate, dt);
    this.sunFocus.y = damp(this.sunFocus.y, focusY, rate, dt);
    const offset = new THREE.Vector3(7.5, 13, 9);
    const zAxis = offset.clone().normalize();
    const xAxis = new THREE.Vector3(0, 1, 0).cross(zAxis).normalize();
    const yAxis = zAxis.clone().cross(xAxis);
    const center = new THREE.Vector3(this.sunFocus.x, this.sunFocus.y, 0);
    const texel = (sc.right - sc.left) / this.shadowSize;
    const snapped = xAxis.multiplyScalar(Math.round(center.dot(xAxis) / texel) * texel)
      .add(yAxis.multiplyScalar(Math.round(center.dot(yAxis) / texel) * texel))
      .add(zAxis.multiplyScalar(center.dot(zAxis)));
    this.sunLight.position.copy(snapped).add(offset);
    this.sunLight.target.position.copy(snapped);
    this.sunLight.target.updateMatrixWorld();
    this.rimLight.position.copy(snapped).add(new THREE.Vector3(-9, 6.5, -7));
    this.rimLight.target.position.copy(snapped).y += 0.8;
    this.rimLight.target.updateMatrixWorld();
    this.fillLight.position.copy(snapped).add(new THREE.Vector3(-5, 3.5, 11));
    this.fillLight.target.position.copy(snapped);
    this.fillLight.target.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
  }

  private pushHud() {
    const course = this.course;
    const p = this.player;
    this.hooks.onHud({
      hearts: this.hearts,
      bananas: this.bananas,
      score: this.score,
      level: course?.level ?? 1,
      levelName: course?.name ?? '',
      progress: course ? clamp(p.x / Math.max(1, course.goal.x), 0, 1) : 0,
      bossHp: this.boss?.alive && Math.abs(p.x - this.boss.x) < 16 ? this.boss.hp : 0,
      bossMax: this.boss?.alive && Math.abs(p.x - this.boss.x) < 16 ? (course?.boss?.hp ?? 0) : 0,
      powers: [...this.powers.entries()].map(([id, left]) => ({ id, left })),
      nearDoor: !!course && this.doors.some((d) => Math.abs(p.x - d.x) < 1.1 && Math.abs(p.y - d.y) < 1.6),
      nearRobot: !!course?.robot && Math.abs(p.x - course.robot.x) < 1.6,
      message: this.time < this.messageUntil ? this.message : '',
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.audio.stopMusic();
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.dispose();
    this.mount.removeChild(this.renderer.domElement);
  }
}
