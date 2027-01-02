import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addToys } from '../src/game/toys.ts';
import { buildCourse, buildDailyCourse, buildMoonCourse, LEVELS } from '../src/game/courses.ts';
import { Sim } from '../src/game/sim.ts';
import { Session, LAST_LEVEL, readProgress } from '../src/game/session.ts';
import { findRoute } from './route.mjs';

const DT = 1 / 120;
const idle = { move: 0, jumpPressed: false, jumpHeld: false, run: false, peelPressed: false };
const flat = (extra = {}) => ({
  ...buildCourse(1), solids: [{ x: 10, y: 0, w: 40, h: 3 }], enemies: [], coins: [], crates: [], springs: [],
  peels: [], tips: [], doors: [], ...extra,
});
const bug = (x) => ({ x, y: 0, kind: 1, patrol: 0, hp: 1 });
const run = (sim, seconds, input = idle) => {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) events.push(...sim.step(DT, typeof input === 'function' ? input(sim) : input));
  return events;
};
const types = (events) => new Set(events.map((e) => e.type));

test('são 20 fases, cada uma com casca no chão, melancia, panela, pimenta e vapor', () => {
  assert.equal(LAST_LEVEL, 20);
  assert.equal(LEVELS.length, 20);
  assert.equal(new Set(LEVELS.map((l) => l.name)).size, 20);
  for (let level = 1; level <= 20; level++) {
    const c = addToys(buildCourse(level));
    for (const key of ['slips', 'melons', 'pans', 'peppers', 'vents']) assert.ok(c[key].length >= 1, `fase ${level} sem ${key}`);
    assert.ok(c.slips.length >= 3, `fase ${level}: ${c.slips.length} cascas`);
  }
  assert.ok(Array.from({ length: 20 }, (_, i) => addToys(buildCourse(i + 1)).pools.length).filter(Boolean).length >= 10);
  assert.equal(addToys(buildMoonCourse(1)).slips, undefined);
});

test('com vento, água e vapor todas as fases continuam tendo caminho', () => {
  for (let level = 1; level <= 20; level++) {
    const result = findRoute(addToys(buildCourse(level)));
    assert.ok(result.ok, `fase ${level}: ${JSON.stringify(result)}`);
  }
  assert.ok(findRoute(addToys(buildDailyCourse('2027-01-01'))).ok);
});

test('a banana que pisa na casca escorrega', () => {
  const sim = new Sim(flat({ slips: [{ x: 3, y: 0 }] }));
  const events = run(sim, 0.8, (s) => ({ ...idle, move: s.slipping > 0 ? 0 : 1 }));
  assert.ok(types(events).has('slip'));
  const from = sim.player.x;
  run(sim, 0.15);
  assert.ok(sim.player.x > from, 'continua deslizando sem apertar nada');
});

test('bicho que pisa na casca sai escorregando e derruba o outro', () => {
  const sim = new Sim(flat({ enemies: [bug(8), bug(11)], slips: [{ x: 8, y: 0 }] }));
  run(sim, 2);
  assert.equal(sim.enemies.filter((e) => e.alive).length, 0);
});

test('a casca jogada fica no chão e faz o bicho escorregar', () => {
  const sim = new Sim(flat({ enemies: [bug(14)] }));
  sim.enemies[0].minX = 2; sim.enemies[0].dir = -1;
  run(sim, 0.05, { ...idle, peelPressed: true });
  const events = run(sim, 6);
  assert.equal(sim.enemies[0].alive, false, [...types(events)].join());
});

test('melancia chutada rola e atropela', () => {
  const sim = new Sim(flat({ melons: [{ x: 2, y: 0 }], enemies: [bug(8)] }));
  const events = run(sim, 1.5, (s) => ({ ...idle, move: s.melons[0].x < 2.5 ? 1 : 0 }));
  assert.ok(types(events).has('kick'));
  assert.equal(sim.enemies[0].alive, false);
});

test('cair na panela faz BONG, deixa os bichos tontos e encostar chuta', () => {
  const sim = new Sim(flat({ pans: [{ x: 2, y: 0 }], enemies: [bug(8)] }));
  Object.assign(sim.player, { x: 2, y: 1.2, vy: -5, grounded: false, coyote: 0 });
  const events = run(sim, 0.2);
  assert.ok(types(events).has('gong'));
  const enemy = sim.enemies[0];
  assert.ok(enemy.stun > 3);
  const layers = sim.layers;
  Object.assign(sim.player, { x: enemy.x - 0.5, y: 0, vx: 0, vy: 0, grounded: true });
  assert.ok(types(run(sim, 0.1)).has('kick'));
  assert.equal(sim.layers, layers, 'bicho tonto não machuca');
});

test('pimenta dá turbo e atropela sem perder casca', () => {
  const sim = new Sim(flat({ peppers: [{ x: 1, y: 0 }], enemies: [bug(7)] }));
  run(sim, 1.6, { ...idle, move: 1 });
  assert.ok(sim.powers.has('turbo'));
  assert.equal(sim.enemies[0].alive, false);
  assert.equal(sim.layers, 3);
});

test('na poça a banana boia e sai nadando, em vez de cair', () => {
  const sim = new Sim({ ...flat(), solids: [{ x: 0, y: 0, w: 12, h: 3 }, { x: 14, y: 0, w: 8, h: 3 }], pools: [{ x1: 6, x2: 10, y: -0.35 }] });
  Object.assign(sim.player, { x: 8, y: 1, grounded: false, coyote: 0 });
  run(sim, 3);
  assert.ok(sim.player.y > -2 && sim.player.y < 0, `boiando em y ${sim.player.y}`);
  assert.equal(sim.layers, 3);
  let next = 0;
  run(sim, 2, (s) => {
    const press = s.t >= next && s.player.y < -0.3;
    if (press) next = s.t + 0.5;
    return { ...idle, move: 1, jumpPressed: press, jumpHeld: true };
  });
  assert.ok(sim.player.x > 10 && sim.player.y >= 0, `saiu em x ${sim.player.x} y ${sim.player.y}`);
});

test('o jato de vapor levanta a banana', () => {
  const sim = new Sim(flat({ vents: [{ x: 0, y: 0, height: 4.6, period: 3.2, on: 1.6, offset: 0 }] }));
  let top = 0;
  run(sim, 1.5, (s) => { top = Math.max(top, s.player.y); return idle; });
  assert.ok(top > 4, `subiu ${top}`);
});

test('quem zerou as dez primeiras entra na fase 11', () => {
  const map = new Map([['banana-unlocked', '10'], ['banana-stars', JSON.stringify(Array(10).fill(2))]]);
  const store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  assert.equal(readProgress(store).unlocked, 11);
  const session = new Session(store);
  session.start(11);
  assert.equal(session.level, 11);
  assert.ok(session.sim.slips.length);
});

test('o abacaxi em fuga não fica preso em casca do chão, em nenhuma fase', () => {
  for (let level = 1; level <= 20; level++) {
    const sim = new Sim(addToys(buildCourse(level)));
    const pine = sim.pine;
    if (!pine || sim.course.boss) continue;
    let still = 0;
    for (let i = 0; i < 200 / DT && pine.x < sim.course.goal.x; i++) {
      // a banana vem 8 atrás, no ar: só o abacaxi pisa no chão
      Object.assign(sim.player, { x: pine.x - 8, y: -50, grounded: false });
      const x = pine.x;
      sim.stepToys(DT);
      sim.stepPineapple(DT);
      still = pine.x - x < 1e-6 ? still + DT : 0;
      assert.ok(still < 0.4, `fase ${level}: parado em x=${pine.x.toFixed(1)}`);
    }
    assert.equal(pine.x, sim.course.goal.x, `fase ${level}: não chegou ao fim`);
  }
});

test('o abacaxi parado numa casca do chão não cai de novo sem parar', () => {
  const sim = new Sim(flat({ slips: [{ x: 10, y: 0 }] }));
  sim.player.x = -8;
  Object.assign(sim.pine, { x: 10, y: 0 });
  const events = run(sim, 20);
  assert.equal(events.filter((e) => e.type === 'slip').length, 1);
  assert.ok(sim.pine.x > 11 && sim.pine.stun === 0);
});

test('a casca que você joga continua derrubando o abacaxi', () => {
  const sim = new Sim(flat());
  Object.assign(sim.pine, { x: 5, y: 0 });
  sim.peels.push({ x: 5, y: 0, vx: 0, vy: 0, life: 8, onGround: true, dead: false });
  run(sim, 0.1);
  assert.ok(sim.pine.stun > 2);
});

/** A banana vai no ritmo dado e só o abacaxi se mexe: devolve a distância entre os dois. */
const chase = (speed, seconds, chaseGap = 8) => {
  const sim = new Sim(buildCourse(1));
  sim.chaseGap = chaseGap;
  let x = sim.player.x;
  for (let i = 0; i < seconds / DT && sim.status === 'playing'; i++) {
    x += speed * DT;
    Object.assign(sim.player, { x, y: -50, grounded: false });
    sim.stepPineapple(DT);
  }
  return { sim, gap: sim.pine.x - x };
};

test('o abacaxi foge na frente: andando ou correndo, a banana não cola nele', () => {
  for (const speed of [5.4, 7.4]) {
    const { gap } = chase(speed, 9);
    assert.ok(gap > 7.5 && gap < 9, `a ${speed}: ficou a ${gap.toFixed(1)}`);
  }
});

test('com o turbo da pimenta a banana alcança o abacaxi', () => {
  assert.ok(chase(7.4 * 1.45, 8).gap < 1);
});

test('a distância de fuga acompanha a tela, e o turbo alcança nas duas', () => {
  for (const chaseGap of [7, 10]) {
    const { gap } = chase(7.4, 9, chaseGap);
    assert.ok(Math.abs(gap - chaseGap) < 0.5, `ficou a ${gap.toFixed(1)}, esperava ${chaseGap}`);
    assert.ok(chase(7.4 * 1.45, 5, chaseGap).gap < 1, `turbo não alcança a ${chaseGap}`);
  }
});
