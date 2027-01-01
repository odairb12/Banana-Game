import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim, groundAt } from '../src/game/sim.ts';
import { Session, readLessons, readProgress, LAST_LEVEL } from '../src/game/session.ts';
import { buildCourse, buildMoonCourse, buildPantryCourse } from '../src/game/courses.ts';
import { findRoute } from './route.mjs';

const DT = 1 / 120;
const idle = { move: 0, jumpPressed: false, jumpHeld: false, run: false, peelPressed: false };
const store = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
};
const run = (sim, seconds, input = idle) => {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) events.push(...sim.step(DT, input));
  return events;
};
/** Deixa o herói caindo logo acima de um bicho. */
const dropOn = (sim, enemy) => {
  const p = sim.player;
  p.x = enemy.x;
  p.y = enemy.y + enemy.radius * 2 + 0.2;
  p.vx = 0; p.vy = -6; p.grounded = false; p.standingOn = null; p.coyote = 0;
};

for (let level = 1; level <= LAST_LEVEL; level++) {
  test(`fase ${level} tem caminho até a chegada`, () => {
    const result = findRoute(buildCourse(level));
    assert.ok(result.ok, JSON.stringify(result));
  });
}
test('Lua e despensa têm caminho', () => {
  assert.ok(findRoute(buildMoonCourse(2)).ok);
  assert.ok(findRoute(buildPantryCourse(1)).ok);
});

test('pisar em bicho com 2 de vida não machuca, mesmo sem segurar o pulo', () => {
  for (let level = 4; level <= LAST_LEVEL; level++) {
    const base = new Sim(buildCourse(level));
    const index = base.enemies.findIndex((e) => !e.boss && e.hp === 2 && !e.fly && !e.hop);
    if (index < 0) continue;
    const sim = new Sim(buildCourse(level));
    const enemy = sim.enemies[index];
    dropOn(sim, enemy);
    run(sim, 0.6);
    assert.equal(sim.layers, 3, `fase ${level}`);
    assert.equal(enemy.hp, 1, `fase ${level}`);
  }
});

test('chefão cai com pisadas, sem tirar casca, e só então a chegada vale', () => {
  const sim = new Sim(buildCourse(8));
  const boss = sim.boss;
  for (let i = 0; i < 20 && boss.alive; i++) {
    boss.guard = 0;
    dropOn(sim, boss);
    run(sim, 0.25);
    sim.player.y += 4; sim.player.vy = 2;
    run(sim, 0.1);
  }
  assert.equal(boss.alive, false);
  assert.equal(sim.layers, 3);
  const goal = sim.course.goal;
  Object.assign(sim.player, { x: goal.x, y: goal.y, vx: 0, vy: 0, grounded: true });
  run(sim, 0.1);
  assert.equal(sim.status, 'clear');
});

test('soltar casca custa uma camada, dá pulo no ar e sem casca não sai nada', () => {
  const sim = new Sim(buildCourse(1));
  run(sim, 0.5);
  sim.step(DT, { ...idle, jumpPressed: true, jumpHeld: true });
  run(sim, 0.45, { ...idle, jumpHeld: true });
  const vy = sim.player.vy;
  const events = sim.step(DT, { ...idle, peelPressed: true });
  assert.equal(sim.layers, 2);
  assert.ok(sim.player.vy > vy + 4, 'segundo pulo');
  assert.ok(events.some((e) => e.type === 'doubleJump'));
  sim.layers = 0;
  assert.ok(sim.step(DT, { ...idle, peelPressed: true }).some((e) => e.type === 'noPeel'));
});

test('golpe sem casca vira vitamina; amadurecer demais também encerra', () => {
  const sim = new Sim(buildCourse(1));
  sim.layers = 0;
  sim.hit('Um bicho te pegou.');
  assert.equal(sim.status, 'over');
  const late = new Sim(buildCourse(1));
  late.ripe = late.course.ripeSeconds - 0.01;
  run(late, 0.2);
  assert.equal(late.status, 'over');
  assert.equal(late.overReason, 'Passou do ponto.');
});

test('continuar volta do checkpoint com três cascas', () => {
  const sim = new Sim(buildCourse(2));
  const cp = sim.course.checkpoint;
  Object.assign(sim.player, { x: cp.x + 0.5, y: cp.y, grounded: true });
  run(sim, 0.1);
  assert.equal(sim.checkpointTaken, true);
  sim.layers = 0;
  sim.hit('x');
  sim.invuln = 0;
  sim.hit('x');
  assert.equal(sim.status, 'over');
  sim.continueFromCheckpoint();
  assert.equal(sim.status, 'playing');
  assert.equal(sim.layers, 3);
  assert.ok(Math.abs(sim.player.x - cp.x) < 0.01);
});

test('o abacaxi foge quando você chega perto', () => {
  const sim = new Sim(buildCourse(1));
  const before = sim.pine.x;
  sim.player.x = before - 4;
  run(sim, 0.5);
  assert.ok(sim.pine.x > before + 1);
});

test('recomeçar na despensa volta para a mesma fase e a porta só abre uma vez', () => {
  const session = new Session(store(), 2);
  const door = session.sim.course.doors[0];
  const enter = () => Object.assign(session.sim.player, { x: door.x, y: door.y });
  enter();
  assert.equal(session.door(), 'entered');
  assert.ok(session.sim.course.level < 0);
  session.sim.bananas += 7;
  const exit = session.sim.course.doors[0];
  Object.assign(session.sim.player, { x: exit.x, y: exit.y });
  assert.equal(session.door(), 'left');
  assert.equal(session.sim.bananas, 7);
  enter();
  assert.equal(session.door(), null);
  const again = new Session(store(), 3);
  const other = again.sim.course.doors[0];
  Object.assign(again.sim.player, { x: other.x, y: other.y });
  again.door();
  again.restart();
  assert.equal(again.sim.course.level, 3);
});

test('Lua uma vez por fase; prêmio do pedra-papel-tesoura uma vez; próxima fase guarda os pontos', () => {
  const session = new Session(store(), 2);
  assert.equal(session.goMoon(), true);
  session.restart();
  assert.equal(session.sim.course.level, 2);
  session.goMoon();
  session.leaveSide();
  assert.equal(session.goMoon(), false);
  const win = () => session.rps('pedra', () => 0.99);
  assert.equal(win().points, 250);
  assert.equal(win().points, 0);
  session.main.bananas = 12;
  const score = session.main.score;
  session.next();
  assert.equal(session.level, 3);
  assert.equal(session.sim.score, score);
  assert.equal(session.sim.bananas, 12);
});

test('o abacaxi aprende onde você pousa e deixa caixas na tentativa seguinte', () => {
  const memory = store();
  const session = new Session(memory, 2);
  const s = session.sim.course.solids.find((p) => !p.oneWay && !p.moving && p.w > 8 && p.x > 12);
  const spots = [];
  for (let x = s.x - s.w / 2 + 1.5; x < s.x + s.w / 2 - 1.5; x += 0.5) spots.push(x);
  session.sim.landings.push(...spots);
  const lessons = session.sim.lessons();
  assert.ok(lessons.length > 0);
  session.restart();
  assert.ok(readLessons(memory, 2).length > 0);
  assert.ok(session.sim.traps.length > 0);
});

test('terminar a fase grava estrelas, bananas e desbloqueio', () => {
  const memory = store();
  const session = new Session(memory, 1);
  const goal = session.sim.course.goal;
  session.main.bananas = 4;
  session.main.pine.x = goal.x;
  Object.assign(session.main.player, { x: goal.x, y: goal.y, grounded: true });
  for (let i = 0; i < 30; i++) session.step(DT, idle);
  assert.equal(session.sim.status, 'clear');
  const progress = readProgress(memory);
  assert.equal(progress.unlocked, 2);
  assert.equal(progress.total, 4);
  assert.equal(progress.stars[0], 3);
  assert.ok(groundAt(session.sim.course, goal.x) !== null);
});
