// Regras do Sem Casca, sem Three.js nem React: dá para testar no Node.
// A casca é a vida, a munição e o segundo pulo; o amadurecimento é o relógio;
// o abacaxi foge, joga caixas e lembra onde você costuma pousar.

import { ECHO_HZ, echoAt, makeEcho, type EchoSample } from './echo.ts';
import { PHYS, isStomp, newPlayer, stepPlayer, stepSolids } from './physics.ts';
import type { Player, Solid, StepEnv } from './physics.ts';
import type { Course, Gift } from './courses.ts';

export type Stage = 0 | 1 | 2; // verde, madura, pintada
export type PowerId = 'star' | 'wings' | 'magnet' | 'endless' | 'shield' | 'turbo';
export const POWERS: Record<PowerId, { icon: string; name: string; secs: number }> = {
  turbo: { icon: '🌶️', name: 'Pimenta: turbo!', secs: 5 },
  star: { icon: '⭐', name: 'Casca Dourada: invencível', secs: 10 },
  wings: { icon: '⏫', name: 'Pulo extra', secs: 30 },
  magnet: { icon: '🧲', name: 'Ímã de bananas', secs: 20 },
  endless: { icon: '♾️', name: 'Casca sem fim', secs: 12 },
  shield: { icon: '🛡️', name: 'Escudo', secs: 999 },
};
export const STAGE_NAMES = ['Verde', 'Madura', 'Pintada'];
const STAGE_SPEED = [0.92, 1, 1.12];
const STAGE_JUMP = [0.97, 1.03, 1];
const COINS_PER_PEEL = 25;

export interface Input {
  move: number; jumpPressed: boolean; jumpHeld: boolean; run: boolean; peelPressed: boolean;
}
export interface Enemy {
  x: number; y: number; baseY: number; dir: number; minX: number; maxX: number;
  hp: number; maxHp: number; alive: boolean; kind: number; fly: boolean; hop: boolean;
  phase: number; boss: boolean; radius: number; flash: number;
  /** Intervalo depois de levar um golpe: não toma outro nem machuca você. */
  guard: number;
  /** Escorregando (bate nos outros) e tonto (não machuca). */
  slide: number;
  stun: number;
}
export interface Peel { x: number; y: number; vx: number; vy: number; life: number; onGround: boolean; dead: boolean }
export interface Trap { x: number; y: number; alive: boolean; taught: boolean; drop: number }
export interface Coin { x: number; y: number; taken: boolean }
export interface CrateState { x: number; y: number; gift: Gift; opened: boolean; bounce: number }
export interface SpringState { x: number; y: number; squash: number }
export interface Pickup { x: number; y: number; taken: boolean }
/** Casca ou pimenta no chão: some ao ser usada e volta depois. */
export interface FloorItem { x: number; y: number; back: number }
export interface Melon { x: number; y: number; vx: number; vy: number; homeX: number; homeY: number; gone: number }
export interface Pan { x: number; y: number; ring: number; cool: number }
export interface Pineapple { x: number; y: number; stun: number; slide: number; partner: boolean; throwIn: number }

export type SimEvent =
  | { type: 'jump' | 'doubleJump' | 'peel' | 'noPeel' | 'spring' | 'checkpoint' | 'clear' | 'pineSlip' | 'bossDown' }
  | { type: 'land'; power: number }
  | { type: 'coin'; x: number; y: number; combo: number }
  | { type: 'crate' | 'stomp' | 'kill' | 'trapBreak' | 'bossHit' | 'pickup' | 'echoBounce' | 'slip' | 'kick' | 'gong' | 'splash' | 'swim'; x: number; y: number }
  | { type: 'hit'; fell: boolean }
  | { type: 'over'; reason: string }
  | { type: 'msg'; text: string; secs: number };

export const TRAP = { w: 0.8, h: 0.7 };
export const PEEL_SPEED = 12;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A chapa: 'off', 'warn' (avisando) ou 'on' (queima). */
export function hotPhase(s: Solid, t: number): 'off' | 'warn' | 'on' {
  if (!s.hot) return 'off';
  const u = (t + s.hot.offset) % s.hot.period;
  if (u >= s.hot.period - s.hot.on) return 'on';
  return u >= s.hot.period - s.hot.on - 0.7 ? 'warn' : 'off';
}

export function ventOn(v: { period: number; on: number; offset: number }, t: number): boolean {
  return (t + v.offset) % v.period < v.on;
}

export function windAt(course: Course, x: number, t: number): number {
  for (const w of course.wind ?? []) {
    if (x < w.x1 || x > w.x2) continue;
    const u = (t % w.period) / w.period;
    return u > 0.45 ? w.force * Math.sin(((u - 0.45) / 0.55) * Math.PI) : 0;
  }
  return 0;
}

/** Topo do chão firme mais alto sob x (ignora plataformas flutuantes). */
export function groundAt(course: Course, x: number): number | null {
  let best: number | null = null;
  for (const s of course.solids) {
    if (s.oneWay || Math.abs(x - s.x) > s.w / 2) continue;
    if (best === null || s.y > best) best = s.y;
  }
  return best;
}

/** Um lugar justo para uma caixa: chão firme, longe de beiradas, bichos e portas. */
export function trapSpot(course: Course, x: number, traps: Trap[]): number | null {
  if (x < 9 || x > course.goal.x - 5) return null;
  const s = course.solids.find((p) => !p.oneWay && !p.moving && !p.hot && !p.ice && !p.belt &&
    Math.abs(x - p.x) <= p.w / 2 - 1.5 && groundAt(course, x) === p.y);
  if (!s) return null;
  if (course.enemies.some((e) => Math.abs(e.x - x) < 2.8 && Math.abs(e.y - s.y) < 1)) return null;
  if (course.springs.some((p) => Math.abs(p.x - x) < 2)) return null;
  if (course.doors.some((p) => Math.abs(p.x - x) < 2)) return null;
  if (course.crates.some((p) => Math.abs(p.x - x) < 1.6)) return null;
  if (traps.some((p) => p.alive && Math.abs(p.x - x) < 5)) return null;
  if (course.boss && x > course.boss.x - 10) return null;
  return s.y;
}

export interface Carry { layers?: number; bananas?: number; score?: number }
export interface SimOptions extends Carry {
  learned?: number[];
  /** Fácil: dois pulos a mais no ar e queda planando. */
  assist?: boolean;
  /** Gravação da tentativa anterior. */
  echo?: EchoSample[] | null;
}

export class Sim {
  course: Course;
  player: Player;
  status: 'playing' | 'over' | 'clear' = 'playing';
  overReason = '';
  t = 0;
  ripe = 0;
  layers: number;
  bananas: number;
  score: number;
  invuln = 0;
  powers = new Map<PowerId, number>();
  enemies: Enemy[] = [];
  boss: Enemy | null = null;
  coins: Coin[];
  crates: CrateState[];
  springs: SpringState[];
  pickups: Pickup[];
  traps: Trap[] = [];
  peels: Peel[] = [];
  pine: Pineapple | null = null;
  /** Até onde o abacaxi foge. Quem desenha ajusta para a beira da tela. */
  chaseGap = 8;
  chaserX: number | null = null;
  waterY: number | null = null;
  checkpointTaken = false;
  usedDoor = false;
  playedRps = false;
  landings: number[] = [];
  /** Último estágio visto, para anunciar a mudança de cor. */
  stageSeen: Stage = 0;
  private events: SimEvent[] = [];
  private combo = 0;
  private comboTimer = 0;
  private airUsed = false;
  private wingUsed = false;
  readonly assist: boolean;
  private airJumps = 0;
  slips: FloorItem[] = [];
  peppers: FloorItem[] = [];
  melons: Melon[] = [];
  pans: Pan[] = [];
  /** Escorregão da banana em andamento. */
  slipping = 0;
  private slipDir = 1;
  private wet = false;
  private tipsToy = new Set<string>();
  /** Onde o eco está agora (null: sem eco). */
  echo: EchoSample | null = null;
  private echoTrack: EchoSample[] | null = null;
  private echoClock = 0;
  private echoCooldown = 0;
  private echoSaid = false;
  /** Gravação desde o último renascimento. */
  private track: EchoSample[] = [];
  private trackClock = 0;
  private fellLast = false;
  /** Quique (pisada, trampolim, casca no ar): sobe tudo mesmo sem segurar o pulo. */
  private bounce = false;
  private barrierSaid = 0;
  private jumped = false;
  private waterStart: number | null = null;
  private respawn: { x: number; y: number };
  private snapshotRipe = 0;
  private tipsSeen = new Set<number>();

  constructor(course: Course, opts: SimOptions = {}) {
    this.course = course;
    this.player = newPlayer(course.start.x, course.start.y);
    this.respawn = { ...course.start };
    this.assist = !!opts.assist;
    this.layers = opts.layers ?? 3;
    this.bananas = opts.bananas ?? 0;
    this.score = opts.score ?? 0;
    this.coins = course.coins.map((c) => ({ ...c, taken: false }));
    this.crates = course.crates.map((c) => ({ ...c, opened: false, bounce: 0 }));
    this.springs = course.springs.map((s) => ({ ...s, squash: 0 }));
    this.pickups = course.peels.map((p) => ({ ...p, taken: false }));
    this.spawnEnemies();
    this.slips = (course.slips ?? []).map((p) => ({ ...p, back: 0 }));
    this.peppers = (course.peppers ?? []).map((p) => ({ ...p, back: 0 }));
    this.melons = (course.melons ?? []).map((p) => ({ ...p, vx: 0, vy: 0, homeX: p.x, homeY: p.y, gone: 0 }));
    this.pans = (course.pans ?? []).map((p) => ({ ...p, ring: 0, cool: 0 }));
    for (const x of opts.learned ?? []) {
      if (this.traps.length >= 3) break;
      const y = trapSpot(course, x, this.traps);
      if (y !== null) this.traps.push({ x, y, alive: true, taught: true, drop: 0 });
    }
    this.resetPineapple();
    this.playEcho(opts.echo ?? null);
    // Plataformas móveis partem sempre do mesmo lugar.
    for (const s of course.solids) if (s.moving && s.baseX !== undefined) { s.x = s.baseX; s.y = s.baseY ?? s.y; }
  }

  get stage(): Stage {
    const u = this.ripe / this.course.ripeSeconds;
    return u < 0.34 ? 0 : u < 0.67 ? 1 : 2;
  }
  get ripeness(): number { return clamp(this.ripe / this.course.ripeSeconds, 0, 1); }
  stars(): number { return 3 - this.stage; }

  /** A tentativa em curso, pronta para virar eco. */
  takeEcho(): EchoSample[] | null { return makeEcho(this.track, this.fellLast); }

  private playEcho(track: EchoSample[] | null): void {
    this.echoTrack = track;
    this.echoClock = 0;
    this.echo = track ? track[0] : null;
  }

  private stepEcho(dt: number): void {
    const p = this.player;
    this.trackClock += dt;
    if (this.trackClock >= 1 / ECHO_HZ) {
      this.trackClock -= 1 / ECHO_HZ;
      this.track.push({ x: p.x, y: p.y, facing: p.facing });
      if (this.track.length > ECHO_HZ * 90) this.track.splice(0, ECHO_HZ * 30);
    }
    this.echoCooldown = Math.max(0, this.echoCooldown - dt);
    if (!this.echoTrack) return;
    this.echoClock += dt;
    const e = (this.echo = echoAt(this.echoTrack, this.echoClock));
    if (!this.echoSaid && Math.abs(p.x - e.x) < 7) { this.echoSaid = true; this.say('👻 Seu eco voltou: caia na cabeça dele', 3); }
    // Só quica quem vem caindo de cima.
    if (this.echoCooldown > 0 || p.grounded || p.vy > -2) return;
    if (Math.abs(p.x - e.x) > 0.8 || p.y < e.y + 0.55 || p.y > e.y + 1.75) return;
    p.vy = PHYS.jumpVel * 1.12;
    this.bounce = true;
    this.airUsed = false;
    this.wingUsed = false;
    this.airJumps = 0;
    this.echoCooldown = 0.4;
    this.emit({ type: 'echoBounce', x: e.x, y: e.y + 1 });
  }

  private tell(key: string, text: string): void {
    if (this.tipsToy.has(key)) return;
    this.tipsToy.add(key);
    this.say(text, 2.6);
  }

  private floorAt(x: number, y: number): boolean {
    return this.course.solids.some((s) => Math.abs(x - s.x) <= s.w / 2 && Math.abs(s.y - y) < 0.25);
  }

  private slipPlayer(x: number, y: number): void {
    const p = this.player;
    this.slipping = 0.55;
    this.slipDir = p.vx < -0.5 ? -1 : p.vx > 0.5 ? 1 : p.facing;
    this.combo = 0;
    this.emit({ type: 'slip', x, y });
    this.tell('slip', 'Escorregou! Bata nos bichos ou pule para ir longe');
  }

  private slide(e: Enemy, dir: number): void {
    e.stun = 0;
    e.slide = 0.9;
    e.dir = dir || e.dir || 1;
  }

  /** Casca no chão: qualquer um que pisa escorrega. Devolve true se alguém pisou. */
  private stepOnPeel(x: number, y: number, thrown = false): boolean {
    const p = this.player;
    const protectedNow = this.powers.has('star') || this.powers.has('turbo');
    if (!protectedNow && this.slipping <= 0 && p.grounded && Math.abs(p.x - x) < 0.45 && Math.abs(p.y - y) < 0.3) {
      this.slipPlayer(x, y);
      return true;
    }
    for (const e of this.enemies) {
      if (!e.alive || e.fly || e.slide > 0 || e.guard > 0 || Math.abs(e.x - x) > e.radius + 0.1 || Math.abs(e.y - y) > 0.4) continue;
      if (e.boss) this.damage(e);
      else this.slide(e, e.dir);
      this.emit({ type: 'slip', x, y });
      return true;
    }
    const pine = this.pine;
    if (pine && !pine.partner && pine.stun <= 0 && pine.slide <= 0 && Math.abs(pine.x - x) < 0.5 && Math.abs(pine.y - y) < 0.5 && pine.x < this.course.goal.x - 0.5) {
      // Casca do cenário só o faz deslizar para a frente; quem o derruba é a sua.
      if (!thrown) {
        pine.slide = 0.6;
        this.emit({ type: 'slip', x, y });
        return true;
      }
      pine.stun = 2.4;
      this.gain(300);
      this.emit({ type: 'pineSlip' });
      this.say('O abacaxi escorregou! Pegue agora', 2);
      return true;
    }
    return false;
  }

  private gong(pan: Pan): void {
    pan.cool = 1.5;
    pan.ring = 1;
    for (const e of this.enemies) {
      if (e.alive && Math.abs(e.x - pan.x) < 9) e.stun = e.boss ? 1.5 : 4;
    }
    this.emit({ type: 'gong', x: pan.x, y: pan.y + 0.5 });
    this.tell('gong', 'BONG! Bichos tontos: encoste para chutar');
  }

  private stepToys(dt: number): void {
    const c = this.course;
    const p = this.player;
    for (const s of this.slips) {
      if (s.back > 0) s.back -= dt;
      else if (this.stepOnPeel(s.x, s.y)) s.back = 7;
    }
    for (const pe of this.peels) {
      if (!pe.onGround || pe.dead) continue;
      // A casca que você joga também fica no chão esperando alguém pisar.
      if (pe.life < 10.5 && this.stepOnPeel(pe.x, pe.y, true)) pe.dead = true;
    }
    for (const s of this.peppers) {
      if (s.back > 0) { s.back -= dt; continue; }
      if (Math.abs(p.x - s.x) < 0.75 && Math.abs(p.y - s.y) < 1) {
        s.back = 15;
        this.powers.set('turbo', POWERS.turbo.secs);
        this.emit({ type: 'pickup', x: s.x, y: s.y + 0.4 });
        this.say('🌶️ Turbo! Atropele os bichos', 2.4);
      }
    }
    for (const pan of this.pans) {
      pan.cool = Math.max(0, pan.cool - dt);
      pan.ring = Math.max(0, pan.ring - dt * 1.5);
      if (pan.cool > 0) continue;
      if (p.vy < -1 && Math.abs(p.x - pan.x) < 0.75 && p.y > pan.y - 0.1 && p.y < pan.y + 0.65) {
        p.vy = PHYS.stompBounce * 1.15;
        this.bounce = true;
        this.gong(pan);
        continue;
      }
      const hit = (x: number, y: number) => Math.abs(x - pan.x) < 0.75 && Math.abs(y - pan.y) < 0.9;
      if (this.peels.some((pe) => !pe.dead && !pe.onGround && hit(pe.x, pe.y)) ||
          this.melons.some((m) => m.gone <= 0 && Math.abs(m.vx) > 3 && hit(m.x, m.y))) this.gong(pan);
    }
    for (const m of this.melons) this.stepMelon(m, dt);
  }

  private stepMelon(m: Melon, dt: number): void {
    const c = this.course;
    const p = this.player;
    const reset = () => { m.gone = 0; m.x = m.homeX; m.y = m.homeY; m.vx = 0; m.vy = 0; };
    const vanish = () => { m.gone = 5; m.vx = 0; m.vy = 0; };
    if (m.gone > 0) {
      m.gone -= dt;
      if (m.gone <= 0) reset();
      return;
    }
    const prevY = m.y;
    m.vy -= 22 * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    for (const s of c.solids) {
      if (Math.abs(m.x - s.x) > s.w / 2) continue;
      if (m.vy <= 0 && prevY >= s.y - 0.05 && m.y <= s.y) {
        m.y = s.y;
        m.vy = 0;
        m.vx *= Math.max(0, 1 - 0.7 * dt);
        if (Math.abs(m.vx) < 0.6) m.vx = 0;
      } else if (!s.oneWay && m.y < s.y - 0.4 && m.y > s.y - s.h) {
        m.x = m.vx > 0 ? s.x - s.w / 2 - 0.02 : s.x + s.w / 2 + 0.02; // bate e volta
        m.vx = -m.vx * 0.55;
      }
    }
    if (m.y < c.killY) { vanish(); return; }
    if (Math.abs(m.vx) < 0.6 && m.vy === 0 && Math.abs(m.x - m.homeX) > 10) { vanish(); return; }
    if (Math.abs(p.x - m.x) < 0.85 && p.y < m.y + 1 && p.y + PHYS.height > m.y && Math.abs(m.vx) < 2) {
      if (p.vy < -2 && p.y > m.y + 0.45) {
        p.vy = PHYS.jumpVel;
        this.bounce = true;
        this.emit({ type: 'spring' });
      } else {
        const dir = p.x < m.x ? 1 : -1;
        m.vx = dir * 11;
        this.emit({ type: 'kick', x: m.x, y: m.y + 0.4 });
        this.tell('melon', 'Melancia rolando: ela derruba os bichos');
      }
    }
    if (Math.abs(m.vx) <= 3) return;
    for (const e of this.enemies) {
      if (!e.alive || e.guard > 0) continue;
      if (Math.abs(e.x - m.x) > e.radius + 0.5 || Math.abs(e.y + e.radius - (m.y + 0.45)) > e.radius + 0.6) continue;
      this.damage(e);
      if (e.boss) vanish();
    }
    for (const tr of this.traps) {
      if (!tr.alive || Math.abs(tr.x - m.x) > 0.9 || Math.abs(tr.y - m.y) > 0.8) continue;
      tr.alive = false;
      this.emit({ type: 'trapBreak', x: tr.x, y: tr.y + 0.4 });
    }
  }

  private spawnEnemies(): void {
    const c = this.course;
    this.enemies = c.enemies.map((s, i) => ({
      x: s.x, y: s.y, baseY: s.y, dir: i % 2 ? 1 : -1,
      minX: s.x - s.patrol, maxX: s.x + s.patrol, hp: s.hp, maxHp: s.hp, alive: true,
      kind: s.kind, fly: !!s.fly, hop: !!s.hop, phase: i * 1.7, boss: false, radius: 0.55, flash: 0, guard: 0, slide: 0, stun: 0,
    }));
    this.boss = null;
    if (c.boss) {
      this.boss = {
        x: c.boss.x, y: c.boss.y, baseY: c.boss.y, dir: -1, minX: c.boss.x - 6, maxX: c.goal.x - 3,
        hp: c.boss.hp, maxHp: c.boss.hp, alive: true, kind: c.boss.kind, fly: false, hop: false,
        phase: 0, boss: true, radius: 0.55 * c.boss.scale, flash: 0, guard: 0, slide: 0, stun: 0,
      };
      this.enemies.push(this.boss);
    }
  }

  private resetPineapple(): void {
    const c = this.course;
    if (!c.hasPineapple) { this.pine = null; return; }
    const x = c.boss ? c.goal.x : Math.min(c.goal.x, this.player.x + 10);
    this.pine = { x, y: groundAt(c, x) ?? c.goal.y, stun: 0, slide: 0, partner: false, throwIn: 5 };
  }

  private say(text: string, secs = 2.2): void { this.events.push({ type: 'msg', text, secs }); }
  private emit(e: SimEvent): void { this.events.push(e); }
  private gain(points: number): void { this.score += points * (this.stage === 2 ? 3 : 1); }

  private over(reason: string): void {
    this.status = 'over';
    this.overReason = reason;
    this.emit({ type: 'over', reason });
  }

  /** Golpe: arranca uma casca; sem casca, vira vitamina. */
  hit(reason: string, opts: { fell?: boolean; dir?: number } = {}): void {
    if (this.status !== 'playing') return;
    const fell = !!opts.fell;
    if (!fell && (this.invuln > 0 || this.powers.has('star'))) return;
    if (!fell && this.powers.has('shield')) {
      this.powers.delete('shield');
      this.invuln = 1.4;
      this.say('🛡️ O escudo te salvou!', 1.8);
      this.emit({ type: 'hit', fell: false });
      return;
    }
    this.fellLast = fell;
    if (this.layers <= 0) { this.over(reason); return; }
    this.layers -= 1;
    this.combo = 0;
    this.invuln = 1.4;
    this.emit({ type: 'hit', fell });
    this.say(this.layers ? `${reason} Perdeu uma casca` : 'Pelada! Mais um golpe e vira vitamina', 1.8);
    const p = this.player;
    if (fell) {
      // A queda já vira eco: quem caiu no buraco ganha um degrau em cima dele.
      this.playEcho(this.takeEcho() ?? this.echoTrack);
      this.track = [];
      this.slipping = 0;
      p.x = this.respawn.x; p.y = this.respawn.y + 0.2; p.vx = 0; p.vy = 0; p.standingOn = null; p.grounded = false;
      this.waterStart = null; this.waterY = null;
      if (this.chaserX !== null) this.chaserX = p.x - 10;
    } else {
      p.vx = -(opts.dir ?? 1) * 5;
      p.vy = 7.5;
      p.grounded = false;
      p.standingOn = null;
    }
  }

  /** Continua do checkpoint (ou do começo), com as três cascas. */
  continueFromCheckpoint(): void {
    this.status = 'playing';
    this.overReason = '';
    this.slipping = 0;
    this.playEcho(this.takeEcho() ?? this.echoTrack);
    this.track = [];
    this.layers = 3;
    this.invuln = 2;
    this.powers.clear();
    this.player = newPlayer(this.respawn.x, this.respawn.y + 0.1);
    this.ripe = Math.min(this.snapshotRipe, this.course.ripeSeconds * 0.5);
    this.stageSeen = this.stage;
    this.peels = [];
    this.traps = this.traps.filter((tr) => tr.taught);
    for (const tr of this.traps) tr.alive = true;
    this.waterStart = null;
    this.waterY = null;
    this.chaserX = this.course.chaser && this.respawn.x >= this.course.chaser.startX ? this.respawn.x - 11 : null;
    if (this.boss?.alive && this.course.boss) this.boss.x = this.course.boss.x;
    const partner = !!this.pine?.partner;
    this.resetPineapple();
    if (this.pine && partner) { this.pine.partner = true; this.pine.x = this.player.x + 1.4; }
  }

  /** Onde caixas devem aparecer na próxima tentativa. */
  lessons(): number[] {
    const out: number[] = [];
    for (const landing of this.landings) {
      if (out.length >= 3) break;
      const x = Math.round(landing * 10) / 10;
      if (out.every((o) => Math.abs(o - x) >= 8) && trapSpot(this.course, x, []) !== null) out.push(x);
    }
    return out;
  }

  nearDoor(): boolean {
    return !this.usedDoor && this.course.doors.some((d) => Math.abs(this.player.x - d.x) < 1.1 && Math.abs(this.player.y - d.y) < 1.6);
  }
  nearRobot(): boolean {
    const r = this.course.robot;
    return !!r && Math.abs(this.player.x - r.x) < 1.6 && Math.abs(this.player.y - r.y) < 2;
  }

  step(dt: number, input: Input): SimEvent[] {
    this.events = [];
    if (this.status !== 'playing') return this.events;
    const c = this.course;
    const p = this.player;
    this.t += dt;
    this.ripe += dt * c.ripeRate;
    if (this.ripe >= c.ripeSeconds) { this.over('Passou do ponto.'); return this.events; }
    if (this.stage !== this.stageSeen) {
      this.stageSeen = this.stage;
      this.say(this.stage === 1 ? 'Madurou: pulo mais alto' : 'Pintada: rápida, atrai bicho, pontos x3', 2.4);
    }
    this.invuln = Math.max(0, this.invuln - dt);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;
    for (const [id, left] of this.powers) {
      if (left >= 900) continue;
      if (left - dt <= 0) { this.powers.delete(id); this.say(`${POWERS[id].icon} acabou`, 1.2); }
      else this.powers.set(id, left - dt);
    }
    for (const tip of c.tips) {
      if (!this.tipsSeen.has(tip.x) && p.x >= tip.x) { this.tipsSeen.add(tip.x); this.say(tip.text, 3.4); }
    }

    stepSolids(c.solids, this.t);
    const env: StepEnv = {
      gravity: c.gravity,
      speed: STAGE_SPEED[this.stage] * (1 + (3 - this.layers) * 0.06) * (this.powers.has('star') ? 1.1 : 1),
      jump: STAGE_JUMP[this.stage],
      wind: windAt(c, p.x, this.t),
    };

    // Segundo pulo: com casca solta no ar, ou com o poder.
    let jumpPressed = input.jumpPressed;
    const airborne = !p.grounded && p.coyote <= 0;
    if (input.peelPressed) {
      const endless = this.powers.has('endless');
      if (this.layers <= 0 && !endless) { this.emit({ type: 'noPeel' }); this.say('Sem casca para soltar', 1.2); }
      else {
        if (!endless) this.layers -= 1;
        this.peels.push({ x: p.x + p.facing * 0.5, y: p.y + 0.7, vx: p.facing * PEEL_SPEED, vy: 3, life: 5, onGround: false, dead: false });
        this.emit({ type: 'peel' });
        if (airborne && !this.airUsed) { p.vy = PHYS.jumpVel * 0.95; this.airUsed = true; this.bounce = true; this.emit({ type: 'doubleJump' }); }
      }
    }
    if (jumpPressed && airborne && this.powers.has('wings') && !this.wingUsed) {
      p.vy = PHYS.jumpVel * 0.92;
      this.wingUsed = true;
      this.bounce = true;
      jumpPressed = false;
      this.emit({ type: 'doubleJump' });
    }
    if (this.assist && airborne) {
      if (jumpPressed && this.airJumps < 2) {
        p.vy = PHYS.jumpVel * 0.85;
        this.airJumps += 1;
        this.bounce = true;
        jumpPressed = false;
        this.emit({ type: 'doubleJump' });
      }
      if (input.jumpHeld && p.vy < -3.5) p.vy = -3.5; // planando
    }

    let move = input.move;
    if (this.slipping > 0) {
      this.slipping -= dt;
      move = this.slipDir;
      env.speed = (env.speed ?? 1) * 1.75;
    }
    if (this.powers.has('turbo')) env.speed = (env.speed ?? 1) * 1.45;
    const pool = c.pools?.find((w) => p.x > w.x1 && p.x < w.x2 && p.y < w.y);
    if (!!pool !== this.wet) {
      this.wet = !!pool;
      if (Math.abs(p.vy) > 2) this.emit({ type: 'splash', x: p.x, y: pool?.y ?? p.y });
    }
    if (pool) {
      env.gravity = (env.gravity ?? 1) * 0.35;
      env.speed = (env.speed ?? 1) * 0.72;
      if (input.jumpPressed) { // braçada: dá para repetir
        p.vy = PHYS.jumpVel * 0.85;
        this.bounce = true;
        jumpPressed = false;
        this.emit({ type: 'swim', x: p.x, y: p.y });
        this.tell('swim', 'Nadando! Toque PULAR para sair da água');
      }
    }
    for (const v of c.vents ?? []) {
      if (!ventOn(v, this.t) || Math.abs(p.x - v.x) > 0.85 || p.y < v.y - 0.1 || p.y > v.y + v.height) continue;
      p.vy = Math.min(p.vy + 75 * dt, 10);
      p.grounded = false;
      p.standingOn = null;
      this.bounce = true;
      this.tell('vent', 'Jato de vapor: suba!');
    }

    if (p.vy <= 0) this.bounce = false;
    stepPlayer(p, { move, jumpPressed, jumpHeld: input.jumpHeld || this.bounce, run: input.run }, c.solids, dt, env);
    if (pool && p.y < pool.y - 0.75) p.vy = Math.max(-3, Math.min(p.vy + 40 * dt, 3.5)); // boia
    if (this.slipping > 0 && p.grounded) {
      // Escorrega, mas não cai da beirada por causa do escorregão.
      if (this.floorAt(p.x + this.slipDir * 0.7, p.y)) p.vx = this.slipDir * 9.5;
      else { this.slipping = 0; p.vx = 0; }
    }
    if (p.grounded) { this.airUsed = false; this.wingUsed = false; this.airJumps = 0; }
    if (p.justJumped) { this.jumped = true; this.emit({ type: 'jump' }); }
    if (p.justLanded > 0) {
      this.emit({ type: 'land', power: p.justLanded });
      if (this.jumped) { this.landings.push(p.x); this.jumped = false; }
    }

    if (this.boss?.alive && p.x > c.goal.x - 2.6) {
      p.x = c.goal.x - 2.6;
      if (p.vx > 0) p.vx = 0;
      if (this.t >= this.barrierSaid) { this.barrierSaid = this.t + 4; this.say('A barreira só abre quando o rei podre cair: pise ou jogue casca', 3); }
    }
    p.x = clamp(p.x, -5.4, c.length - 1);
    this.stepEcho(dt);

    this.stepEnemies(dt);
    this.stepPeels(dt);
    this.stepThings(dt);
    this.stepToys(dt);
    this.stepHazards(dt);
    if (this.status !== 'playing') return this.events;

    if (p.y < c.killY) this.hit('Caiu!', { fell: true });

    if (!this.checkpointTaken && c.level > 0 && p.x > c.checkpoint.x && p.y >= c.checkpoint.y - 0.5) {
      this.checkpointTaken = true;
      this.respawn = { ...c.checkpoint };
      this.snapshotRipe = this.ripe;
      this.emit({ type: 'checkpoint' });
      this.say('🚩 Checkpoint!', 1.6);
      if (c.partner && this.pine) {
        this.pine.partner = true;
        this.say('O liquidificador ligou! Agora vocês fogem juntos', 3.4);
      }
    }

    this.stepPineapple(dt);
    return this.events;
  }

  private damage(e: Enemy): void {
    e.hp -= 1;
    e.flash = 1;
    e.guard = 0.7;
    this.combo += 1;
    this.comboTimer = 2.2;
    if (e.hp > 0) {
      this.gain(e.boss ? 200 : 100);
      this.emit({ type: e.boss ? 'bossHit' : 'stomp', x: e.x, y: e.y + e.radius });
      return;
    }
    e.alive = false;
    this.gain((e.boss ? 2500 : 250) * Math.min(4, Math.max(1, this.combo)));
    this.emit({ type: 'kill', x: e.x, y: e.y + e.radius });
    if (e.boss) { this.emit({ type: 'bossDown' }); this.say('O rei podre caiu! O caminho abriu 🎉', 2.8); }
  }

  private stepEnemies(dt: number): void {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.flash = Math.max(0, e.flash - dt * 4);
      e.guard = Math.max(0, e.guard - dt);
      if (Math.abs(e.x - p.x) > 26) continue;
      if (e.slide > 0) {
        // Escorregando: vira bola de boliche e pode cair no buraco.
        e.slide -= dt;
        e.x += e.dir * 8 * dt;
        const floor = groundAt(this.course, e.x);
        if (floor === null || floor < e.baseY - 0.4) { e.hp = 1; this.damage(e); continue; }
        for (const other of this.enemies) {
          if (other === e || !other.alive || other.guard > 0) continue;
          if (Math.abs(other.x - e.x) < e.radius + other.radius && Math.abs(other.y - e.y) < 1) this.damage(other);
        }
        if (e.slide <= 0) { e.minX = e.x - 1.5; e.maxX = e.x + 1.5; this.damage(e); }
        continue;
      }
      if (e.stun > 0) {
        e.stun -= dt;
        if (e.guard > 0 || Math.abs(p.x - e.x) >= e.radius + 0.36 || Math.abs(p.y + 0.55 - (e.y + e.radius)) >= e.radius + 0.55) continue;
        if (isStomp(p, e.y, e.radius)) {
          this.damage(e);
          p.vy = PHYS.stompBounce;
          p.grounded = false;
          this.bounce = true;
        } else if (!e.boss && !e.fly) {
          this.slide(e, Math.sign(e.x - p.x) || p.facing);
          this.emit({ type: 'kick', x: e.x, y: e.y + e.radius });
        }
        continue;
      }
      const attracted = this.stage === 2 && !e.boss && Math.abs(p.x - e.x) < 6;
      const speed = e.boss ? 2.1 : 1.5;
      if (e.boss) {
        const dx = p.x - e.x;
        if (Math.abs(dx) < 11 && Math.abs(dx) > 0.4) e.dir = Math.sign(dx);
        if (e.guard <= 0) e.x = clamp(e.x + e.dir * speed * dt, e.minX, e.maxX);
        e.y = e.baseY + Math.abs(Math.sin(this.t * 3.2)) * 0.22;
      } else {
        if (attracted) e.dir = Math.sign(p.x - e.x) || e.dir;
        const hopPhase = (this.t * 1.4 + e.phase) % 1;
        const moveK = e.hop ? (hopPhase < 0.55 ? 1.4 : 0) : 1;
        e.x += e.dir * speed * dt * moveK * (attracted ? 1.3 : 1);
        if (e.x < e.minX) { e.x = e.minX; e.dir = 1; }
        if (e.x > e.maxX) { e.x = e.maxX; e.dir = -1; }
        e.y = e.fly ? e.baseY + 2.1 + Math.sin(this.t * 2.6 + e.phase) * 0.55
          : e.hop ? e.baseY + Math.sin(Math.min(1, hopPhase / 0.55) * Math.PI) * 0.85
            : e.baseY;
      }
      if (e.guard > 0) continue;
      const dx = p.x - e.x;
      const dy = p.y + 0.55 - (e.y + e.radius);
      if (Math.abs(dx) >= e.radius + 0.36 || Math.abs(dy) >= e.radius + 0.55) continue;
      if (this.powers.has('turbo') && !e.boss) { e.hp = 1; this.damage(e); }
      else if (this.powers.has('star')) { e.hp = 1; this.damage(e); }
      else if (this.slipping > 0) this.damage(e); // carrinho: o escorregão derruba
      else if (isStomp(p, e.y, e.radius)) {
        this.damage(e);
        p.vy = PHYS.stompBounce;
        p.grounded = false;
        this.bounce = true;
      } else if (this.invuln <= 0) {
        this.hit(`${e.boss ? 'O rei podre' : 'Um bicho'} te pegou.`, { dir: Math.sign(e.x - p.x) || 1 });
      }
    }
  }

  private stepPeels(dt: number): void {
    const c = this.course;
    const pine = this.pine;
    for (const pe of this.peels) {
      pe.life -= dt;
      if (!pe.onGround) {
        pe.vy -= 20 * dt;
        const prevY = pe.y;
        pe.x += pe.vx * dt;
        pe.y += pe.vy * dt;
        for (const s of c.solids) {
          if (Math.abs(pe.x - s.x) <= s.w / 2 && pe.vy < 0 && prevY >= s.y && pe.y <= s.y) {
            pe.y = s.y; pe.onGround = true; pe.vx = 0; pe.vy = 0; pe.life = 11; break;
          }
        }
        if (pe.y < c.killY) pe.dead = true;
      }
      for (const e of this.enemies) {
        if (pe.dead || !e.alive || e.guard > 0) continue;
        if (Math.abs(pe.x - e.x) < e.radius + 0.35 && Math.abs(pe.y - (e.y + e.radius)) < e.radius + 0.6) {
          pe.dead = true;
          if (pe.onGround && !e.boss && !e.fly) this.slide(e, e.dir);
          else this.damage(e);
        }
      }
      for (const tr of this.traps) {
        if (pe.dead || !tr.alive) continue;
        if (Math.abs(pe.x - tr.x) < TRAP.w / 2 + 0.3 && pe.y < tr.y + TRAP.h + 0.3 && pe.y > tr.y - 0.3) {
          tr.alive = false; pe.dead = true; this.gain(100);
          this.emit({ type: 'trapBreak', x: tr.x, y: tr.y + 0.4 });
        }
      }
      for (const cr of this.crates) {
        if (pe.dead || cr.opened) continue;
        if (Math.abs(pe.x - cr.x) < 0.65 && Math.abs(pe.y - cr.y) < 0.75) { pe.dead = true; this.open(cr); }
      }
      if (!pe.dead && pine && !pine.partner && pine.stun <= 0 && !pe.onGround &&
          Math.abs(pe.x - pine.x) < 0.8 && pe.y > pine.y - 0.3 && pe.y < pine.y + 1.9 && pine.x < c.goal.x - 0.5) {
        pe.dead = true;
        pine.stun = 2.4;
        this.gain(300);
        this.emit({ type: 'pineSlip' });
        this.say('O abacaxi escorregou! Pegue agora', 2);
      }
    }
    this.peels = this.peels.filter((pe) => !pe.dead && pe.life > 0);
  }

  private open(cr: CrateState): void {
    cr.opened = true;
    cr.bounce = 1;
    this.emit({ type: 'crate', x: cr.x, y: cr.y });
    if (cr.gift === 'bananas') { this.addBananas(5); this.gain(500); this.say('🍌 +5 bananas', 1.6); }
    else if (cr.gift === 'casca') { this.layers = Math.min(3, this.layers + 1); this.say('Casca nova!', 1.6); }
    else {
      this.powers.set(cr.gift, POWERS[cr.gift].secs);
      this.gain(300);
      this.say(`${POWERS[cr.gift].icon} ${POWERS[cr.gift].name}`, 2.4);
    }
  }

  private addBananas(n: number): void {
    const before = Math.floor(this.bananas / COINS_PER_PEEL);
    this.bananas += n;
    if (Math.floor(this.bananas / COINS_PER_PEEL) > before && this.layers < 3) {
      this.layers += 1;
      this.say(`${COINS_PER_PEEL} bananas: casca nova!`, 1.8);
    }
  }

  private stepThings(dt: number): void {
    const p = this.player;
    const magnet = this.powers.has('magnet');
    for (const co of this.coins) {
      if (co.taken) continue;
      const dx = p.x - co.x, dy = p.y + 0.7 - co.y;
      const dist = Math.hypot(dx, dy);
      if (magnet && dist < 4.2 && dist > 0.01) { co.x += (dx / dist) * dt * 9; co.y += (dy / dist) * dt * 9; }
      if (dist < 0.78) {
        co.taken = true;
        this.combo += 1;
        this.comboTimer = 2.2;
        this.gain(100);
        this.addBananas(1);
        this.emit({ type: 'coin', x: co.x, y: co.y, combo: this.combo });
      }
    }
    for (const pk of this.pickups) {
      if (pk.taken || this.layers >= 3) continue;
      if (Math.hypot(p.x - pk.x, p.y + 0.6 - pk.y) < 0.9) {
        pk.taken = true;
        this.layers += 1;
        this.emit({ type: 'pickup', x: pk.x, y: pk.y });
        this.say('Casca nova!', 1.4);
      }
    }
    for (const cr of this.crates) {
      cr.bounce = Math.max(0, cr.bounce - dt * 4);
      if (cr.opened) continue;
      const head = p.y + PHYS.height;
      const bumped = p.vy > 1 && Math.abs(p.x - cr.x) < 0.62 && head > cr.y - 0.5 && head < cr.y + 0.25;
      const stomped = p.vy < -1 && Math.abs(p.x - cr.x) < 0.62 && p.y > cr.y + 0.2 && p.y < cr.y + 0.85;
      if (bumped || stomped) {
        if (stomped) { p.vy = PHYS.stompBounce; this.bounce = true; }
        this.open(cr);
      }
    }
    for (const s of this.springs) {
      s.squash = Math.max(0, s.squash - dt * 5);
      if (p.vy <= 0.5 && Math.abs(p.x - s.x) < 0.6 && p.y > s.y - 0.1 && p.y < s.y + 0.55) {
        p.vy = PHYS.springVel;
        p.grounded = false;
        p.standingOn = null;
        this.airUsed = false;
        this.bounce = true;
        s.squash = 1;
        this.emit({ type: 'spring' });
      }
    }
    for (const tr of this.traps) {
      tr.drop = Math.max(0, tr.drop - dt * 2.4);
      if (!tr.alive || tr.drop > 0.25) continue;
      if (Math.abs(p.x - tr.x) >= TRAP.w / 2 + PHYS.radius * 0.8 || p.y >= tr.y + TRAP.h || p.y + PHYS.height <= tr.y) continue;
      const fromAbove = p.vy < -1 && p.y > tr.y + TRAP.h * 0.45;
      tr.alive = false;
      this.emit({ type: 'trapBreak', x: tr.x, y: tr.y + 0.4 });
      if (fromAbove) { p.vy = PHYS.stompBounce; this.bounce = true; this.gain(100); }
      else if (this.stage === 0) this.say('Verde é dura: quebrou a caixa', 1.4);
      else this.hit('Bateu na caixa.', { dir: Math.sign(tr.x - p.x) || 1 });
    }
  }

  private stepHazards(dt: number): void {
    const c = this.course;
    const p = this.player;
    if (p.grounded && p.standingOn?.hot && hotPhase(p.standingOn, this.t) === 'on' && this.invuln <= 0) {
      this.hit('Queimou!', { dir: 0 });
      p.vy = 10;
    }
    const w = c.water;
    if (w) {
      if (this.waterStart === null && p.x > w.x1 + 0.5 && p.x < w.x2) { this.waterStart = this.t; this.say('A água está subindo!', 2); }
      if (this.waterStart !== null) {
        this.waterY = Math.min(w.to, w.from + (this.t - this.waterStart) * w.speed);
        if (p.x > w.x1 && p.x < w.x2 && p.y < this.waterY - 0.25) this.hit('A água te pegou.', { fell: true });
      }
    }
    const ch = c.chaser;
    if (ch && this.status === 'playing') {
      if (this.chaserX === null && p.x >= ch.startX) this.chaserX = p.x - 11;
      if (this.chaserX !== null) {
        this.chaserX = Math.max(this.chaserX + ch.speed * dt, p.x - 13);
        this.chaserX = Math.min(this.chaserX, c.goal.x - 6);
        if (p.x < this.chaserX + 1.3) {
          if (this.invuln <= 0) this.hit('O liquidificador te alcançou.', { dir: -1 });
          p.vx = 9; p.vy = Math.max(p.vy, 9); p.grounded = false;
          this.chaserX -= 3.5;
        }
      }
    }
  }

  private clear(): void {
    this.status = 'clear';
    this.score += 1000 + this.stars() * 500;
    this.emit({ type: 'clear' });
  }

  private stepPineapple(dt: number): void {
    const c = this.course;
    const p = this.player;
    const atGoal = Math.abs(p.x - c.goal.x) < 0.95 && Math.abs(p.y - c.goal.y) < 1.8;
    const pine = this.pine;
    if (!pine) {
      // Lua: foguete na chegada. A despensa sai pela porta.
      if (atGoal && c.level === 0) this.clear();
      return;
    }
    pine.stun = Math.max(0, pine.stun - dt);
    const d = pine.x - p.x;
    if (pine.partner) {
      pine.x += (p.x + 1.5 - pine.x) * Math.min(1, dt * 6);
    } else if (pine.slide > 0) {
      pine.slide -= dt;
      pine.x = Math.min(c.goal.x, pine.x + 9 * dt);
    } else if (!c.boss && pine.stun <= 0 && pine.x < c.goal.x) {
      // Mais rápido que a banana correndo até a distância de fuga; o turbo alcança.
      const gap = this.chaseGap;
      const speed = d < gap ? 8.6 : d < gap + 3 ? 5.2 : d < gap + 6 ? 2.2 : 0;
      pine.x = Math.min(c.goal.x, pine.x + speed * dt);
    }
    let ground = groundAt(c, pine.x);
    if (ground === null) {
      const a = groundAt(c, pine.x - 3) ?? groundAt(c, pine.x - 1.6);
      const b = groundAt(c, pine.x + 3) ?? groundAt(c, pine.x + 1.6);
      ground = Math.max(a ?? b ?? pine.y, b ?? a ?? pine.y) + 1.3; // saltando o vão
    }
    pine.y += (ground - pine.y) * Math.min(1, dt * 9);

    if (c.throws && !pine.partner && pine.stun <= 0 && pine.x < c.goal.x && d > this.chaseGap + 1 && d < this.chaseGap + 5) { // só quando a banana fica para trás
      pine.throwIn -= dt;
      if (pine.throwIn <= 0) {
        const x = pine.x - 1.2;
        const y = x - p.x > 4.5 ? trapSpot(c, x, this.traps) : null;
        if (y !== null) {
          this.traps.push({ x, y, alive: true, taught: false, drop: 1 });
          pine.throwIn = 6;
        }
      }
    }

    if (pine.partner || c.boss) {
      if (atGoal && (!this.boss || !this.boss.alive)) this.clear();
    } else if (Math.abs(p.x - pine.x) < 0.95 && Math.abs(p.y - pine.y) < 1.8) {
      if (pine.x < c.goal.x - 1) { this.gain(1500); this.say('Pegou no meio da fuga!', 2); }
      this.clear();
    }
  }
}
