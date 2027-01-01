import { test } from 'node:test';
import assert from 'node:assert/strict';
import { echoAt, makeEcho, ECHO_HZ } from '../src/game/echo.ts';
import { formatTime, readDaily, shareText, todayKey } from '../src/game/daily.ts';
import { buildCourse, buildDailyCourse } from '../src/game/courses.ts';
import { Sim } from '../src/game/sim.ts';
import { Session } from '../src/game/session.ts';
import { findRoute } from './route.mjs';

const DT = 1 / 120;
const idle = { move: 0, jumpPressed: false, jumpHeld: false, run: false, peelPressed: false };
const store = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
};
const ledge = () => ({
  ...buildCourse(1), solids: [{ x: 0, y: 0, w: 12, h: 3 }], enemies: [], coins: [], crates: [], springs: [], peels: [], tips: [], doors: [],
});
/** Corre para a direita, pula na beirada e cai no vazio. */
const jumpIntoTheVoid = (sim) => {
  sim.player.x = 1;
  const layers = sim.layers;
  for (let i = 0; i < 10 / DT && sim.layers === layers && sim.status === 'playing'; i++) {
    const p = sim.player;
    sim.step(DT, { move: 1, jumpPressed: p.grounded && p.x > 5.4, jumpHeld: p.x > 5.4, run: false, peelPressed: false });
  }
};

test('sem tentativa anterior não há eco', () => {
  assert.equal(new Sim(buildCourse(1)).echo, null);
  assert.equal(makeEcho([], true), null);
});

test('quem cai no buraco ganha um eco parado em cima dele, que serve de trampolim', () => {
  const sim = new Sim(ledge());
  jumpIntoTheVoid(sim);
  assert.equal(sim.layers, 2);
  assert.ok(sim.echo, 'o eco nasce na hora');
  let top = null;
  for (let i = 0; i < 6 / DT; i++) {
    sim.step(DT, idle);
    if (!top || sim.echo.x > top.x) top = { ...sim.echo };
  }
  assert.ok(top.x > 7 && top.y > 1.5, `o eco foi até x ${top.x} y ${top.y}`);
  // Espera o eco chegar ao fim do caminho e cai em cima dele.
  for (let i = 0; i < 20 / DT && !(sim.echo.x === top.x && sim.echo.y === top.y); i++) sim.step(DT, idle);
  Object.assign(sim.player, { x: top.x, y: top.y + 1.8, vx: 0, vy: -4, grounded: false, standingOn: null, coyote: 0 });
  const events = [];
  for (let i = 0; i < 30; i++) events.push(...sim.step(DT, idle));
  assert.ok(events.some((e) => e.type === 'echoBounce'));
  assert.ok(sim.player.vy > 5);
});

test('recomeçar a fase traz o eco da tentativa que acabou, e passar de fase leva embora', () => {
  const session = new Session(store());
  session.main.course.solids.length = 0;
  session.main.course.solids.push({ x: 0, y: 0, w: 12, h: 3 });
  for (let life = 0; life < 4 && session.sim.status === 'playing'; life++) {
    session.sim.player.x = 1;
    const layers = session.sim.layers;
    for (let i = 0; i < 10 / DT && session.sim.layers === layers && session.sim.status === 'playing'; i++) {
      const p = session.sim.player;
      session.step(DT, { move: 1, jumpPressed: p.grounded && p.x > 5.4, jumpHeld: p.x > 5.4, run: false, peelPressed: false });
    }
  }
  assert.equal(session.sim.status, 'over');
  session.restart();
  assert.ok(session.sim.echo, 'eco depois de recomeçar');
  session.start(2);
  assert.equal(session.sim.echo, null);
});

test('o eco repete o caminho e segura no fim', () => {
  const track = Array.from({ length: ECHO_HZ }, (_, i) => ({ x: i, y: 0, facing: 1 }));
  assert.equal(echoAt(track, 0).x, 0);
  assert.equal(echoAt(track, 0.5).x, 15);
  assert.equal(echoAt(track, 1.5).x, ECHO_HZ - 1);
  assert.equal(echoAt(track, 2.2).x, 0);
});

const dates = Array.from({ length: 40 }, (_, i) => todayKey(new Date(2027, 0, 1 + i)));

test('o desafio do dia é o mesmo na mesma data e muda no dia seguinte', () => {
  assert.deepEqual(buildDailyCourse('2027-01-01'), buildDailyCourse('2027-01-01'));
  const shapes = new Set(dates.map((d) => buildDailyCourse(d).solids.map((s) => `${s.w.toFixed(1)},${s.y}`).join(';')));
  assert.equal(shapes.size, dates.length);
});

test('40 dias seguidos têm caminho até a chegada', () => {
  for (const date of dates) {
    const result = findRoute(buildDailyCourse(date));
    assert.ok(result.ok, `${date}: ${JSON.stringify(result)}`);
  }
});

test('o desafio guarda tentativas e melhor tempo sem mexer nas fases', () => {
  const s = store();
  const session = new Session(s);
  session.startDaily('2027-01-01');
  session.restart();
  assert.equal(readDaily(s, '2027-01-01').tries, 2);
  assert.equal(session.daily, '2027-01-01');
  session.main.t = 42.31;
  session.main.step = () => [{ type: 'clear' }];
  session.step(DT, idle);
  const result = readDaily(s, '2027-01-01');
  assert.equal(result.best, 42.31);
  assert.equal(s.getItem('banana-unlocked'), null);
  assert.equal(s.getItem('banana-stars'), null);
  assert.equal(readDaily(s, '2027-01-02').best, null);
  assert.equal(shareText(result, 'Normal', 'https://exemplo'), `🍌 Banana do dia 01/01 (Normal)\n${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)} · 42,3 s · 2 tentativas\nhttps://exemplo`);
  assert.equal(formatTime(7), '7,0 s');
});
