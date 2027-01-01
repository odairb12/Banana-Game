// Brinquedos e física de cada fase: casca no chão, melancia rolante, panela,
// pimenta, poças para nadar, jatos de vapor e rajadas. Posições determinísticas.
import type { Course, Point, Pool, Vent } from './courses.ts';

interface Spot { x: number; y: number; right: number }

/** Chão firme e livre, longe do começo, do checkpoint, da chegada e do resto. */
/** `crowded`: aceita ficar perto de bicho (casca pode: é até melhor). */
function spots(course: Course, crowded = false): Spot[] {
  const out: Spot[] = [];
  for (const s of course.solids) {
    if (s.oneWay || s.moving || s.hot || s.w < (crowded ? 3 : 4)) continue;
    const left = s.x - s.w / 2, right = s.x + s.w / 2;
    for (let x = left + 0.9; x <= right - 0.9; x += 0.7) {
      if (x < 12 || x > course.goal.x - 8 || Math.abs(x - course.checkpoint.x) < 4) continue;
      if (course.boss && x > course.boss.x - 11) continue;
      const busy =
        [...course.springs, ...course.doors].some((p) => Math.abs(p.x - x) < (crowded ? 1.1 : 2) && Math.abs(p.y - s.y) < 2) ||
        (!crowded && course.enemies.some((e) => Math.abs(e.x - x) < 1.4 && Math.abs(e.y - s.y) < 1.5)) ||
        (course.robot !== undefined && Math.abs(course.robot.x - x) < 2.5);
      if (!busy) out.push({ x, y: s.y, right: right - x });
    }
  }
  return out;
}

/** Vãos simples entre dois chãos na mesma altura viram poças. */
function pools(course: Course, limit: number): Pool[] {
  if (course.chaser) return [];
  const floors = course.solids.filter((s) => !s.oneWay && !s.moving).sort((a, b) => a.x - a.w / 2 - (b.x - b.w / 2));
  const out: Pool[] = [];
  let skip = false;
  for (let i = 0; i + 1 < floors.length && out.length < limit; i++) {
    const a = floors[i], b = floors[i + 1];
    const x1 = a.x + a.w / 2, x2 = b.x - b.w / 2;
    if (x2 - x1 < 2.2 || x2 - x1 > 3.7 || Math.abs(a.y - b.y) > 0.05 || x1 < 12) continue;
    if (course.water && x2 > course.water.x1 && x1 < course.water.x2) continue;
    skip = !skip;
    if (skip) out.push({ x1, x2, y: a.y - 0.35 });
  }
  return out;
}

export function addToys(course: Course): Course {
  if (course.level <= 0) return course; // Lua e despensa ficam como são
  const free = spots(course);
  const used: number[] = [];
  /** Pega um lugar perto da fração `at` da fase, sem encostar nos outros brinquedos. */
  const take = (at: number, room = 0, apart = 2.6, list = free): Point | null => {
    const want = course.goal.x * at;
    const best = list
      .filter((s) => s.right >= room && used.every((x) => Math.abs(x - s.x) > apart))
      .sort((a, b) => Math.abs(a.x - want) - Math.abs(b.x - want))[0];
    if (!best) return null;
    used.push(best.x);
    return { x: best.x, y: best.y };
  };
  const some = (list: (Point | null)[]) => list.filter((p): p is Point => p !== null);

  const vents: Vent[] = some([take(0.46)]).map((p) => ({ ...p, height: 4.6, period: 3.2, on: 1.6, offset: 0 }));
  // Bananas no alto: só o vapor leva até lá.
  const coins = [...course.coins, ...vents.flatMap((v) => [0, 1, 2].map((i) => ({ x: v.x, y: v.y + 3.4 + i * 0.75 })))];
  // Quem precisa de mais espaço escolhe primeiro; a casca cabe em quase qualquer canto.
  const melons = some([take(0.25, 1.5), take(0.68, 1.5)]);
  const peppers = some([take(0.53)]);
  const pans = some([take(0.33), take(0.78)]);
  const crowded = spots(course, true);
  const slips = some([0.16, 0.4, 0.6, 0.86, 0.5, 0.72, 0.28, 0.9].map((at) => take(at, 0, 1.6, crowded))).slice(0, 4);

  let wind = course.wind;
  if (!wind && (course.level === 4 || course.level === 9)) {
    const x = course.goal.x * 0.62;
    wind = [{ x1: x, x2: x + 14, force: course.level === 4 ? -1.6 : 1.8, period: 4.5 }];
  }
  return { ...course, coins, slips, melons, pans, peppers, vents, pools: [...(course.pools ?? []), ...pools(course, 3)], wind };
}
