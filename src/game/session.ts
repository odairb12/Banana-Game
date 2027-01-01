// O que vale entre uma fase e outra: salas secretas, Lua, pedra-papel-tesoura,
// estrelas, desbloqueio e o que o abacaxi aprendeu sobre você.

import { Sim } from './sim.ts';
import type { Carry, SimEvent } from './sim.ts';
import { buildCourse, buildDailyCourse, buildMoonCourse, buildPantryCourse } from './courses.ts';
import { readDaily } from './daily.ts';
import type { EchoSample } from './echo.ts';
import { addToys } from './toys.ts';
import { applyDifficulty, readDifficulty, type Difficulty } from './difficulty.ts';

export const LAST_LEVEL = 20;
export type Hand = 'pedra' | 'papel' | 'tesoura';
export interface Store { getItem(key: string): string | null; setItem(key: string, value: string): void }

const num = (v: string | null, fallback: number): number => {
  const n = Number(v);
  return v !== null && Number.isFinite(n) ? n : fallback;
};

export function readProgress(store: Store) {
  let stars: number[] = [];
  try {
    const raw = JSON.parse(store.getItem('banana-stars') ?? '[]');
    if (Array.isArray(raw)) stars = raw.map((n) => Number(n) || 0);
  } catch { /* progresso antigo ou corrompido: começa sem estrelas */ }
  const unlocked = Math.min(LAST_LEVEL, Math.max(1, num(store.getItem('banana-unlocked'), 1)));
  return {
    // Quem já tinha zerado as dez primeiras entra direto no turno da noite.
    unlocked: unlocked === 10 && (stars[9] ?? 0) > 0 ? 11 : unlocked,
    total: Math.max(0, num(store.getItem('banana-total'), 0)),
    stars: Array.from({ length: LAST_LEVEL }, (_, i) => stars[i] ?? 0),
  };
}

export function readLessons(store: Store, level: number): number[] {
  try {
    const raw = JSON.parse(store.getItem(`banana-learned-${level}`) ?? '[]');
    return Array.isArray(raw) ? raw.filter((n) => Number.isFinite(n)) : [];
  } catch { return []; }
}

export class Session {
  level = 1;
  difficulty: Difficulty = 'normal';
  main!: Sim;
  side: Sim | null = null;
  /** Data do desafio em jogo (null: fases normais). */
  daily: string | null = null;
  private ghost: { key: string; track: EchoSample[] } | null = null;
  robotUsed = { moon: false, rps: false };
  private entry: Carry = {};
  private entryShield = false;
  private store: Store;

  constructor(store: Store, level = 1) {
    this.store = store;
    this.start(level);
  }

  get sim(): Sim { return this.side ?? this.main; }

  /** Nova tentativa de uma fase. */
  start(level: number, carry: Carry = {}, shield = false): void {
    this.learn();
    this.daily = null;
    this.level = Math.min(LAST_LEVEL, Math.max(1, Math.round(level)));
    this.entry = { score: carry.score ?? 0, bananas: carry.bananas ?? 0, layers: carry.layers ?? 3 };
    this.entryShield = shield;
    this.side = null;
    this.robotUsed = { moon: false, rps: false };
    this.difficulty = readDifficulty(this.store);
    this.main = new Sim(addToys(applyDifficulty(buildCourse(this.level), this.difficulty)),
      { ...this.entry, learned: readLessons(this.store, this.level), assist: this.difficulty === 'facil', echo: this.echoFor(`fase-${this.level}`) });
    if (shield) this.main.powers.set('shield', 999);
  }

  /** Vale a partir da próxima vez que a fase for montada. */
  setDifficulty(difficulty: Difficulty): void {
    this.store.setItem('banana-difficulty', difficulty);
    this.difficulty = difficulty;
  }

  /** Recomeça a fase em que você está, mesmo de dentro de uma sala secreta ou da Lua. */
  restart(): void {
    if (this.daily) this.startDaily(this.daily);
    else this.start(this.level, this.entry, this.entryShield);
  }

  /** A cozinha do dia: mesma para todo mundo, sem caixas aprendidas. */
  startDaily(date: string): void {
    this.learn();
    this.daily = date;
    this.level = LAST_LEVEL + 1;
    this.entry = { score: 0, bananas: 0, layers: 3 };
    this.entryShield = false;
    this.side = null;
    this.robotUsed = { moon: false, rps: false };
    this.difficulty = readDifficulty(this.store);
    this.main = new Sim(addToys(applyDifficulty(buildDailyCourse(date), this.difficulty)),
      { ...this.entry, assist: this.difficulty === 'facil', echo: this.echoFor(`dia-${date}`) });
    const saved = readDaily(this.store, date);
    this.store.setItem('banana-daily', JSON.stringify({ ...saved, tries: saved.tries + 1 }));
  }

  private echoFor(key: string): EchoSample[] | null {
    return this.ghost?.key === key ? this.ghost.track : null;
  }

  /** Próxima fase mantendo pontos, bananas e escudo. */
  next(): void {
    const { score, bananas } = this.main;
    const shield = this.main.powers.has('shield');
    this.start(this.level + 1, { score, bananas }, shield);
  }

  /** Continua do checkpoint de onde estiver. */
  resume(): void { this.sim.continueFromCheckpoint(); }

  /** Guarda onde você pousou, para as caixas da próxima tentativa. */
  learn(): void {
    if (!this.main || this.daily) return;
    const lessons = this.main.lessons();
    if (lessons.length) this.store.setItem(`banana-learned-${this.level}`, JSON.stringify(lessons));
  }

  private copy(from: Sim, to: Sim): void {
    to.layers = from.layers;
    to.bananas = from.bananas;
    to.score = from.score;
  }

  /** Porta: entra na despensa (uma vez por fase) ou volta para a fase. */
  door(): 'entered' | 'left' | null {
    if (!this.sim.nearDoor()) return null;
    if (this.side) {
      if (this.side.course.level === 0) return null;
      this.leaveSide();
      return 'left';
    }
    this.main.usedDoor = true;
    this.side = new Sim(buildPantryCourse(this.level), { layers: this.main.layers, bananas: this.main.bananas, score: this.main.score, assist: this.main.assist });
    return 'entered';
  }

  goMoon(): boolean {
    if (this.side || this.robotUsed.moon) return false;
    this.robotUsed.moon = true;
    this.side = new Sim(buildMoonCourse(this.level), { layers: this.main.layers, bananas: this.main.bananas, score: this.main.score, assist: this.main.assist });
    return true;
  }

  leaveSide(): void {
    if (!this.side) return;
    this.copy(this.side, this.main);
    this.side = null;
    this.main.player.vx = 0;
    this.main.player.vy = 0;
  }

  /** Pedra-papel-tesoura: o prêmio sai uma vez por fase. */
  rps(mine: Hand, random = Math.random): { robot: Hand; outcome: 'win' | 'lose' | 'draw'; points: number } {
    const hands: Hand[] = ['pedra', 'papel', 'tesoura'];
    const robot = hands[Math.min(2, Math.floor(random() * 3))];
    const beats: Record<Hand, Hand> = { pedra: 'tesoura', papel: 'pedra', tesoura: 'papel' };
    const outcome = mine === robot ? 'draw' : beats[mine] === robot ? 'win' : 'lose';
    let points = 0;
    if (outcome === 'win' && !this.robotUsed.rps) {
      this.robotUsed.rps = true;
      points = 250;
      this.main.score += points;
    }
    return { robot, outcome, points };
  }

  /** Avança o jogo e grava o progresso quando a fase termina. */
  step(dt: number, input: Parameters<Sim['step']>[1]): SimEvent[] {
    const sim = this.sim;
    const events = sim.step(dt, input);
    for (const e of events) {
      if (e.type === 'over') {
        this.learn();
        const track = sim === this.main ? sim.takeEcho() : null;
        if (track) this.ghost = { key: this.daily ? `dia-${this.daily}` : `fase-${this.level}`, track };
      }
      if (e.type !== 'clear') continue;
      if (sim === this.main) this.record();
    }
    return events;
  }

  private record(): void {
    this.ghost = null;
    if (this.daily) {
      const saved = readDaily(this.store, this.daily);
      const best = saved.best === null ? this.main.t : Math.min(saved.best, this.main.t);
      this.store.setItem('banana-daily', JSON.stringify({ ...saved, best, stars: Math.max(saved.stars, this.main.stars()) }));
      return;
    }
    const progress = readProgress(this.store);
    const stars = progress.stars;
    stars[this.level - 1] = Math.max(stars[this.level - 1], this.main.stars());
    this.store.setItem('banana-stars', JSON.stringify(stars));
    this.store.setItem('banana-unlocked', String(Math.max(progress.unlocked, Math.min(LAST_LEVEL, this.level + 1))));
    this.store.setItem('banana-total', String(progress.total + Math.max(0, this.main.bananas - (this.entry.bananas ?? 0))));
    this.learn();
  }
}
