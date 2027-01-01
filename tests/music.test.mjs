import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, LOOP_STEPS, notesAt, parsePhrase } from '../src/game/music.ts';
import { LEVELS, buildMoonCourse, buildPantryCourse } from '../src/game/courses.ts';

test('cada cozinha tem o seu tema', () => {
  const kinds = [...LEVELS.map((l) => l.kind), buildMoonCourse().kind, buildPantryCourse(1).kind, 'chefe', 'menu'];
  for (const kind of kinds) assert.ok(THEMES[kind], `sem tema: ${kind}`);
  const melodies = new Set(Object.values(THEMES).map((t) => t.melody.a));
  assert.equal(melodies.size, Object.keys(THEMES).length);
});

test('as frases têm 4 compassos de 8 colcheias', () => {
  for (const [name, theme] of Object.entries(THEMES)) {
    for (const [part, text] of Object.entries(theme.melody)) {
      const bars = text.split('|');
      assert.equal(bars.length, 4, `${name} ${part}`);
      for (const bar of bars) assert.equal(bar.trim().split(/\s+/).length, 8, `${name} ${part}: ${bar}`);
      for (const n of parsePhrase(text)) assert.ok(Number.isInteger(n.degree), `${name} ${part}`);
    }
    assert.equal(theme.chords.a.length, 4);
    assert.equal(theme.chords.b.length, 4);
  }
});

test('todas as notas são tocáveis, em duas voltas e com pressa', () => {
  for (const [name, theme] of Object.entries(THEMES)) {
    for (const urgency of [0, 3]) {
      for (let step = 0; step < LOOP_STEPS * 2; step++) {
        const notes = notesAt(theme, step, urgency);
        assert.ok(notes.length <= 16, `${name}: muita coisa ao mesmo tempo (${notes.length})`);
        for (const n of notes) {
          assert.ok(n.gain > 0 && n.len > 0, `${name} passo ${step}`);
          if (n.midi !== undefined) assert.ok(n.midi >= 30 && n.midi <= 110, `${name}: nota ${n.midi}`);
        }
      }
    }
  }
});

test('o tocador roda todos os temas e efeitos sem erro', async () => {
  let now = 0;
  let tick = null;
  let made = 0;
  const param = () => {
    const p = { value: 0 };
    const check = (v, t) => assert.ok(Number.isFinite(v) && Number.isFinite(t) && t >= 0, `valor ${v} em ${t}`);
    p.setValueAtTime = p.linearRampToValueAtTime = check;
    p.setTargetAtTime = (v, t) => check(v, t);
    p.exponentialRampToValueAtTime = (v, t) => { check(v, t); assert.ok(v > 0, 'rampa exponencial até zero'); };
    return p;
  };
  const node = () => {
    made++;
    return { gain: param(), frequency: param(), delayTime: param(), threshold: param(), ratio: param(), connect() {}, disconnect() {}, start() {}, stop() {} };
  };
  class FakeAudio {
    sampleRate = 8000;
    state = 'running';
    destination = {};
    get currentTime() { return now; }
    createOscillator = node;
    createGain = node;
    createBiquadFilter = node;
    createDelay = node;
    createBufferSource = node;
    createDynamicsCompressor = node;
    createBuffer = (c, len) => ({ getChannelData: () => new Float32Array(len) });
  }
  const before = { window: globalThis.window, document: globalThis.document };
  globalThis.window = { AudioContext: FakeAudio, setInterval: (fn) => { tick = fn; return 1; }, setTimeout: (fn) => fn() };
  globalThis.document = { hidden: false };
  const realClear = globalThis.clearInterval;
  globalThis.clearInterval = () => { tick = null; };
  try {
    const { GameAudio } = await import('../src/game/audio.ts');
    const audio = new GameAudio();
    audio.ensure();
    for (const name of Object.keys(THEMES)) {
      audio.startMusic(name);
      for (const urgency of [0, 3]) {
        audio.follow(name, urgency);
        for (let i = 0; i < 100; i++) { now += 0.08; tick(); }
      }
    }
    for (const sfx of ['jump', 'coin', 'stomp', 'hurt', 'fire', 'spring', 'crate', 'checkpoint', 'clear', 'over', 'click', 'bossHit', 'rpsWin', 'rpsLose', 'slip', 'gong', 'splash']) audio.sfx(sfx, 3);
    audio.setDuck(true);
    audio.setDuck(false);
    audio.stopMusic();
    assert.equal(tick, null);
    assert.ok(made > 1000, `pouco som: ${made}`);
  } finally {
    Object.assign(globalThis, before);
    globalThis.clearInterval = realClear;
  }
});
