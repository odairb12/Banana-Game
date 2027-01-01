// Procura um caminho até a chegada usando a física real da fase (pior caso:
// banana verde com as três cascas), fugindo de água, chapa quente e liquidificador.

import { PHYS, newPlayer, stepPlayer, stepSolids } from '../src/game/physics.ts';
import { hotPhase, windAt } from '../src/game/sim.ts';

const DT = 1 / 120;
const ACTIONS = [
  { m: 1, run: true, jump: false }, { m: 1, run: true, jump: true }, { m: 1, run: false, jump: false },
  { m: 1, run: false, jump: true }, { m: 0, run: false, jump: false }, { m: 0, run: false, jump: true },
  { m: -1, run: false, jump: false },
];

class Heap {
  items = [];
  push(k, v) {
    const a = this.items;
    a.push([k, v]);
    for (let i = a.length - 1; i > 0;) {
      const j = (i - 1) >> 1;
      if (a[j][0] <= a[i][0]) break;
      [a[i], a[j]] = [a[j], a[i]]; i = j;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        let m = i; const l = i * 2 + 1, r = l + 1;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]]; i = m;
      }
    }
    return top && top[1];
  }
  get size() { return this.items.length; }
}

export function findRoute(course, limit = 300000) {
  const solids = course.solids.map((s) => ({ ...s, baseX: undefined, baseY: undefined }));
  const start = {
    p: newPlayer(course.start.x, course.start.y), t: 0, held: false, bounce: false,
    water: null, chaser: null,
  };
  const heap = new Heap();
  heap.push(0, start);
  const seen = new Set();
  let best = 0, n = 0;
  while (heap.size && n++ < limit) {
    const node = heap.pop();
    for (const act of ACTIONS) {
      const p = { ...node.p };
      let { t, bounce, water, chaser } = node;
      let dead = false, done = false;
      stepSolids(solids, t);
      for (let i = 0; i < 18 && !dead && !done; i++) {
        t += DT;
        stepSolids(solids, t);
        if (p.vy <= 0) bounce = false;
        stepPlayer(p, { move: act.m, jumpPressed: act.jump && !node.held && i === 0, jumpHeld: act.jump || bounce, run: act.run },
          solids, DT, { gravity: course.gravity, speed: 0.92, jump: 0.97, wind: windAt(course, p.x, t) });
        for (const s of course.springs) {
          if (p.vy <= 0.5 && Math.abs(p.x - s.x) < 0.6 && p.y > s.y - 0.1 && p.y < s.y + 0.55) {
            p.vy = PHYS.springVel; p.grounded = false; p.standingOn = null; bounce = true;
          }
        }
        if (p.y < course.killY) dead = true;
        if (p.grounded && p.standingOn?.hot && hotPhase(p.standingOn, t) === 'on') dead = true;
        const w = course.water;
        if (w) {
          if (water === null && p.x > w.x1 + 0.5 && p.x < w.x2) water = t;
          if (water !== null && p.x > w.x1 && p.x < w.x2 && p.y < Math.min(w.to, w.from + (t - water) * w.speed) - 0.25) dead = true;
        }
        const ch = course.chaser;
        if (ch) {
          if (chaser === null && p.x >= ch.startX) chaser = p.x - 11;
          if (chaser !== null) {
            chaser = Math.min(Math.max(chaser + ch.speed * DT, p.x - 13), course.goal.x - 6);
            if (p.x < chaser + 1.3) dead = true;
          }
        }
        if (Math.abs(p.x - course.goal.x) < 0.95 && Math.abs(p.y - course.goal.y) < 1.8) done = true;
      }
      if (done) return { ok: true, seconds: t, nodes: n };
      if (dead) continue;
      best = Math.max(best, p.x);
      const key = `${Math.round(p.x * 3)},${Math.round(p.y * 3)},${Math.round(p.vx / 2)},${Math.round(p.vy / 3)},${p.grounded ? 1 : 0},${act.jump ? 1 : 0},${Math.floor(t * 2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      heap.push((course.goal.x - p.x) / 5 + t * 0.6, { p, t, held: act.jump, bounce, water, chaser });
    }
  }
  return { ok: false, reached: best, goal: course.goal.x, nodes: n };
}
