import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Governor } from '../src/game/quality.ts';

const play = (g, fps, seconds) => { for (let i = 0; i < fps * seconds; i++) g.frame(1 / fps); };

test('aparelho folgado fica na nitidez máxima', () => {
  const g = new Governor(1.5);
  play(g, 60, 30);
  assert.equal(g.ratio, 1.5);
  assert.equal(g.shadows, true);
});

test('quando engasga desce em degraus, sem voltar a borrar nem tirar sombra à toa', () => {
  const g = new Governor(1.5);
  play(g, 38, 40);
  assert.equal(g.ratio, 1.15);
  assert.equal(g.shadows, true);
  play(g, 18, 20);
  assert.equal(g.shadows, false);
});

test('tenta subir quando sobra, e desiste do degrau que não aguenta', () => {
  const g = new Governor(1.5);
  play(g, 38, 8);
  const low = g.ratio;
  assert.ok(low < 1.5);
  play(g, 60, 60);
  assert.equal(g.ratio, 1.5);
  play(g, 38, 8);
  play(g, 60, 60);
  assert.ok(g.ratio < 1.5, 'não volta ao degrau que engasgou');
});

test('tela de densidade 1 não tem para onde descer a resolução', () => {
  const g = new Governor(1);
  play(g, 38, 20);
  assert.equal(g.ratio, 1);
});
