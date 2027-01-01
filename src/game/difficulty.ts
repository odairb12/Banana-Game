// Fácil, normal e difícil. O normal é a fase como foi desenhada; o fácil tem
// poucos monstros e pulo extra no ar; o difícil põe mais monstros.
import type { Course, EnemySpawn } from './courses.ts';

export type Difficulty = 'facil' | 'normal' | 'dificil';

export const DIFFICULTIES: { id: Difficulty; name: string; hint: string }[] = [
  { id: 'facil', name: 'Fácil', hint: 'Poucos monstros. No ar, toque PULAR de novo (até 2x) e segure para planar.' },
  { id: 'normal', name: 'Normal', hint: 'A fase como ela é.' },
  { id: 'dificil', name: 'Difícil', hint: 'Bem mais monstros.' },
];

export function readDifficulty(store: { getItem(key: string): string | null }): Difficulty {
  const value = store.getItem('banana-difficulty');
  return value === 'facil' || value === 'dificil' ? value : 'normal';
}

/** Pontos justos para monstros a mais: chão firme, longe do começo, do checkpoint e da chegada. */
function extraEnemies(course: Course, limit: number): EnemySpawn[] {
  const kinds = [...new Set(course.enemies.map((e) => e.kind))];
  const out: EnemySpawn[] = [];
  if (!kinds.length) return out;
  const taken = (x: number, y: number) =>
    [...course.enemies, ...out].some((e) => Math.abs(e.x - x) < 2.4 && Math.abs(e.y - y) < 1.5) ||
    [...course.springs, ...course.doors, ...course.crates].some((p) => Math.abs(p.x - x) < 1.6) ||
    (course.robot !== undefined && Math.abs(course.robot.x - x) < 2.5);
  const spots: { x: number; y: number; room: number }[] = [];
  for (const s of course.solids) {
    if (s.oneWay || s.moving || s.hot || s.w < 4) continue;
    for (let x = s.x - s.w / 2 + 1.4; x <= s.x + s.w / 2 - 1.4; x += 1.3) {
      if (x < 11 || x > course.goal.x - 7 || Math.abs(x - course.checkpoint.x) < 5) continue;
      if (course.boss && x > course.boss.x - 12) continue;
      spots.push({ x, y: s.y, room: Math.min(x - (s.x - s.w / 2), s.x + s.w / 2 - x) });
    }
  }
  // Espalha pela fase inteira em vez de amontoar no começo.
  const stride = Math.max(1, Math.floor(spots.length / limit));
  for (let offset = 0; offset < stride && out.length < limit; offset++) {
    for (let i = offset; i < spots.length && out.length < limit; i += stride) {
      const { x, y, room } = spots[i];
      if (taken(x, y)) continue;
      out.push({ x, y, kind: kinds[out.length % kinds.length], patrol: Math.max(0.4, Math.min(1.4, room - 0.7)), hp: 1 });
    }
  }
  return out;
}

export function applyDifficulty(course: Course, difficulty: Difficulty): Course {
  if (difficulty === 'facil') {
    return {
      ...course,
      enemies: course.enemies.filter((_, i) => i % 3 === 0),
      boss: course.boss && { ...course.boss, hp: Math.ceil(course.boss.hp / 2) },
    };
  }
  if (difficulty === 'dificil') {
    return { ...course, enemies: [...course.enemies, ...extraEnemies(course, Math.ceil(course.enemies.length * 0.7))] };
  }
  return course;
}
