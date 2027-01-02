// Roda o desenho (engine.ts, kitchen.ts, characters.ts) com o Three de verdade
// e um WebGL de mentira: pega erro de execução e confere se a banana aparece
// na tela, deitado e em pé. Não substitui olhar o jogo.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// Resolvido antes dos ganchos, para o Three falso saber onde está o de verdade.
let realThree = null;
try { realThree = import.meta.resolve('three'); } catch { /* sem node_modules: pula */ }
const skip = !realThree || !registerHooks;

const FAKE_RENDERER = `
export * from 'three-real';
export class WebGLRenderer {
  constructor() {
    this.shadowMap = {};
    this.domElement = { style: {}, remove() {} };
    globalThis.__renderer = this;
  }
  setPixelRatio() {}
  setSize() {}
  dispose() {}
  render(scene, camera) {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    this.scene = scene;
    this.camera = camera;
  }
}
`;

function browser() {
  const store = new Map();
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
  const el = () => ({ width: 0, height: 0, style: {}, getContext: () => ctx, appendChild() {}, remove() {} });
  const noop = () => {};
  const localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const def = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  def('localStorage', localStorage);
  def('window', { localStorage, devicePixelRatio: 2, innerWidth: 844, innerHeight: 390, addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false }), setTimeout, setInterval });
  def('document', { hidden: false, createElement: el, getElementById: () => null, addEventListener: noop, removeEventListener: noop, body: el() });
  def('location', { search: '', href: 'http://teste/' });
  let frame = null;
  def('requestAnimationFrame', (fn) => { frame = fn; return 1; });
  def('cancelAnimationFrame', noop);
  let now = performance.now();
  return { tick(n = 1) { for (let i = 0; i < n; i++) { now += 1000 / 60; frame(now); } } };
}

test('o desenho roda em todas as fases e a banana fica na tela', { skip }, async () => {
  registerHooks({
    resolve(specifier, context, next) {
      if (specifier === 'three' && context.parentURL !== 'fake:three') return { url: 'fake:three', shortCircuit: true };
      if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
        const url = new URL(`${specifier}.ts`, context.parentURL);
        if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
      }
      return next(specifier, context);
    },
    load(url, context, next) {
      if (url === 'fake:three') {
        return { format: 'module', shortCircuit: true, source: FAKE_RENDERER.replace('three-real', realThree) };
      }
      return next(url, context);
    },
  });
  const page = browser();
  const THREE = await import('three');
  const { Engine } = await import('../src/game/engine.ts');

  let screen = 'menu';
  let hud = null;
  const size = { clientWidth: 844, clientHeight: 390, appendChild() {} };
  const engine = new Engine(size, {
    onHud: (h) => { hud = h; },
    onScreen: (s) => { screen = s; },
    getScreen: () => screen,
    accent: () => '#ef4444',
  });
  // Sombra velha num herói que anda faz a cor dele piscar.
  assert.notEqual(globalThis.__renderer.shadowMap.autoUpdate, false, 'a sombra tem que ser redesenhada em todo quadro');

  const onScreen = (label) => {
    const p = engine.session.sim.player;
    const { camera, scene } = globalThis.__renderer;
    for (const dy of [0, 1.4]) {
      const v = new THREE.Vector3(p.x, p.y + dy, 0).project(camera);
      assert.ok(Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98, `${label}: banana fora da tela (${v.x.toFixed(2)}, ${v.y.toFixed(2)}) em x=${p.x.toFixed(1)}`);
    }
    scene.traverse((o) => {
      assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${label}: posição inválida em ${o.type}`);
    });
  };

  /** Quanto a placa de vídeo desenha num quadro: chamadas e triângulos, cor e sombra. */
  const cost = () => {
    const { camera, scene } = globalThis.__renderer;
    const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let sun = null;
    scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = o; });
    sun?.shadow.updateMatrices(sun);
    const light = sun?.shadow.getFrustum();
    const out = { draws: 0, tris: 0, shadowDraws: 0, shadowTris: 0 };
    scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      const g = o.geometry;
      const n = ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
      if (!n) return;
      if (!o.frustumCulled || view.intersectsObject(o)) { out.draws += 1; out.tris += n; }
      if (light && o.castShadow && (!o.frustumCulled || light.intersectsObject(o))) { out.shadowDraws += 1; out.shadowTris += n; }
    });
    return out;
  };

  page.tick(30);
  assert.equal(screen, 'menu');
  for (const level of [1, 5, 8, 10, 13, 15, 19, 20]) {
    engine.play(level);
    page.tick(60);
    const sim = engine.session.sim;
    const x = sim.course.goal.x / 2;
    const ground = sim.course.solids.find((s) => !s.oneWay && Math.abs(x - s.x) <= s.w / 2 + 3);
    const start = cost();
    Object.assign(sim.player, { x: ground.x, y: ground.y + 0.05, vx: 0, vy: 0 });
    sim.powers.set('star', 999);
    page.tick(90);
    const middle = cost();
    console.log(`PERF fase ${level} largada ${JSON.stringify(start)} meio ${JSON.stringify(middle)}`);
    // Orçamento para celular: a primeira versão passava de 1 milhão de triângulos e travava.
    for (const c of [start, middle]) {
      assert.ok(c.tris < 150_000, `fase ${level}: ${c.tris} triângulos`);
      assert.ok(c.draws < 130, `fase ${level}: ${c.draws} chamadas de desenho`);
    }
  }
  engine.toMenu();
  page.tick(5);

  for (const [w, h] of [[844, 390], [390, 844]]) {
    size.clientWidth = w;
    size.clientHeight = h;
    engine.resize();
    for (let level = 1; level <= 20; level++) {
      engine.play(level);
      const course = engine.session.sim.course;
      engine.setTouch({ move: 1, jump: true, peel: true });
      page.tick(90);
      onScreen(`fase ${level} ${w}x${h} largada`);
      engine.setTouch({ move: 0, jump: false, peel: false });
      for (let x = 6; x < course.goal.x - 6; x += 9) {
        const sim = engine.session.sim;
        const ground = course.solids.find((s) => !s.oneWay && Math.abs(x - s.x) <= s.w / 2);
        if (!ground) continue;
        Object.assign(sim.player, { x, y: ground.y + 0.05, vx: 0, vy: 0 });
        sim.layers = 3;
        sim.waterStart = null;
        sim.powers.set('star', 999);
        sim.powers.set('shield', 999);
        sim.ripe = 1;
        sim.traps.push({ x: x + 3, y: ground.y, alive: true, taught: false, drop: 1 });
        screen = 'playing';
        page.tick(100);
        // No meio de uma queda (ou recém-voltada ao checkpoint) a câmera ainda não
        // acompanha: espera a banana voltar antes de conferir.
        const now = engine.session.sim.player;
        if (now.y < ground.y - 1 || Math.abs(now.x - x) > 12) page.tick(240);
        onScreen(`fase ${level} ${w}x${h}`);
      }
      assert.ok(hud, 'o placar chegou');
    }
  }

  // desafio do dia e o eco: o fantasma aparece depois de uma queda
  engine.playDaily('2027-01-01');
  page.tick(60);
  onScreen('desafio do dia');
  assert.equal(hud.daily, '2027-01-01');
  const fall = engine.session.sim;
  engine.setTouch({ move: 1, jump: false, peel: false });
  page.tick(90);
  engine.setTouch({ move: 0, jump: false, peel: false });
  fall.hit('Caiu!', { fell: true });
  page.tick(30);
  assert.ok(fall.echo, 'o eco nasce depois da queda');
  let ghost = 0;
  globalThis.__renderer.scene.traverseVisible((o) => { if (o.isMesh && o.material.color?.getHexString() === '8fe3ff') ghost += 1; });
  assert.ok(ghost > 0 && ghost < 20, `fantasma com ${ghost} chamadas de desenho`);

  // despensa, robô, Lua, pausa, fim, vitória e menu
  engine.play(2);
  const door = engine.session.sim.course.doors[0];
  Object.assign(engine.session.sim.player, { x: door.x, y: door.y });
  engine.interact();
  assert.ok(engine.session.side);
  page.tick(60);
  onScreen('despensa');
  const exit = engine.session.sim.course.doors[0];
  Object.assign(engine.session.sim.player, { x: exit.x, y: exit.y });
  engine.interact();
  assert.equal(engine.session.side, null);
  page.tick(30);
  engine.goMoon();
  page.tick(60);
  onScreen('lua');
  const moonGoal = engine.session.sim.course.goal;
  Object.assign(engine.session.sim.player, { x: moonGoal.x, y: moonGoal.y, vx: 0, vy: 0, grounded: true });
  page.tick(30);
  assert.equal(engine.session.side, null);
  engine.rps('pedra');
  engine.refreshSkin();
  screen = 'paused';
  page.tick(5);
  engine.restart();
  engine.session.sim.ripe = 1e6;
  page.tick(5);
  assert.equal(screen, 'over');
  engine.resumeCheckpoint();
  page.tick(10);
  assert.equal(screen, 'playing');
  const sim = engine.session.sim;
  sim.pine.x = sim.course.goal.x;
  Object.assign(sim.player, { x: sim.course.goal.x, y: sim.course.goal.y, vx: 0, vy: 0, grounded: true });
  page.tick(30);
  assert.equal(screen, 'clear');
  engine.next();
  page.tick(10);
  engine.toMenu();
  page.tick(10);
  engine.dispose();
});
