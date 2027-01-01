import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDifficulty, readDifficulty } from '../src/game/difficulty.ts';
import { buildCourse } from '../src/game/courses.ts';
import { Sim, groundAt } from '../src/game/sim.ts';
import { Session, LAST_LEVEL } from '../src/game/session.ts';

const DT = 1 / 120;
const levels = Array.from({ length: LAST_LEVEL }, (_, i) => i + 1);
const store = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
};

test('fácil tem poucos monstros, normal fica igual e difícil tem mais', () => {
  for (const level of levels) {
    const course = buildCourse(level);
    const easy = applyDifficulty(course, 'facil').enemies.length;
    const hard = applyDifficulty(course, 'dificil').enemies.length;
    assert.equal(applyDifficulty(course, 'normal'), course);
    assert.ok(easy <= Math.ceil(course.enemies.length / 3), `fase ${level}: fácil com ${easy}`);
    assert.ok(hard >= course.enemies.length * 1.3, `fase ${level}: difícil com ${hard} de ${course.enemies.length}`);
  }
});

test('monstros a mais nascem em chão firme, longe do começo, do checkpoint e da chegada', () => {
  for (const level of levels) {
    const course = buildCourse(level);
    for (const e of applyDifficulty(course, 'dificil').enemies.slice(course.enemies.length)) {
      assert.equal(groundAt(course, e.x), e.y, `fase ${level}: x ${e.x}`);
      assert.ok(e.x >= 11 && e.x <= course.goal.x - 7 && Math.abs(e.x - course.checkpoint.x) >= 5, `fase ${level}: x ${e.x}`);
    }
  }
});

/** Corre para a direita num chão que acaba, pulando de novo a cada queda; devolve até onde chegou. */
const reach = (assist) => {
  const course = { ...buildCourse(1), solids: [{ x: 0, y: 0, w: 12, h: 3 }], enemies: [], coins: [], crates: [], springs: [], peels: [], tips: [], doors: [] };
  const sim = new Sim(course, { assist });
  sim.player.x = 4;
  let jumped = false;
  for (let i = 0; i < 8 / DT; i++) {
    const p = sim.player;
    const press = p.grounded ? p.x > 5 : jumped && p.vy < 0;
    if (press) jumped = true;
    sim.step(DT, { move: 1, jumpPressed: press, jumpHeld: jumped, run: false, peelPressed: false });
    if (sim.player.y < -0.5 && sim.player.vy < 0) return sim.player.x - 6;
  }
  return sim.player.x - 6;
};

test('no fácil o botão de pular atravessa buracos bem maiores', () => {
  const normal = reach(false);
  const easy = reach(true);
  assert.ok(normal < 6, `normal foi ${normal}`);
  assert.ok(easy > normal * 2, `fácil ${easy}, normal ${normal}`);
  assert.ok(easy > 8, `fácil foi só ${easy}`);
});

test('a escolha fica guardada e vale na próxima fase', () => {
  const s = store();
  assert.equal(readDifficulty(s), 'normal');
  const session = new Session(s);
  const normal = session.sim.enemies.length;
  session.setDifficulty('facil');
  session.start(1);
  assert.ok(session.sim.assist && session.sim.enemies.length < normal);
  session.setDifficulty('dificil');
  session.start(1);
  assert.ok(!session.sim.assist && session.sim.enemies.length > normal);
  assert.equal(readDifficulty(s), 'dificil');
});
