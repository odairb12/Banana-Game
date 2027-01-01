// A trilha, só como dados e regras puras (sem WebAudio): um tema para cada
// cozinha, com frases A e B, baixo, bateria e acompanhamento próprios.
// `notesAt` diz o que soa em cada semicolcheia; quem toca é o `audio.ts`.

export type ThemeName =
  | 'menu' | 'fruteira' | 'feira' | 'pia' | 'geladeira' | 'liquidificador' | 'frigideira'
  | 'varal' | 'lixeira' | 'mercado' | 'fabrica' | 'lua' | 'despensa' | 'chefe';

export type Lead = 'marimba' | 'pluck' | 'square' | 'brass' | 'flute' | 'bell';
export type Voice = Lead | 'pad' | 'bass' | 'kick' | 'snare' | 'hat' | 'shaker' | 'wood';

export interface Note {
  voice: Voice;
  midi?: number;
  /** Duração em semicolcheias. */
  len: number;
  gain: number;
  /** Manda um pouco para o eco. */
  echo?: boolean;
}

type Scale = 'major' | 'lydian' | 'mixo' | 'dorian' | 'minor' | 'harmonic' | 'phrygian';
type Drums = 'pop' | 'samba' | 'light' | 'half' | 'drive' | 'latin' | 'swing' | 'heavy' | 'soft' | 'none';
type Bass = 'bounce' | 'walk' | 'pulse' | 'long' | 'drive' | 'tresillo';
type Comp = 'stab' | 'arp' | 'pad';

export interface Theme {
  bpm: number;
  /** Nota MIDI da tônica. */
  root: number;
  scale: Scale;
  swing: number;
  lead: Lead;
  drums: Drums;
  bass: Bass;
  comp: Comp;
  /** Acorde de cada compasso (grau da escala). */
  chords: { a: number[]; b: number[] };
  /** 4 compassos de 8 colcheias: grau da escala, `.` pausa, `-` segura. */
  melody: { a: string; a2: string; b: string };
}

const SCALES: Record<Scale, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixo: [0, 2, 4, 5, 7, 9, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  phrygian: [0, 1, 4, 5, 7, 8, 10],
};

export const THEMES: Record<ThemeName, Theme> = {
  menu: {
    bpm: 96, root: 60, scale: 'major', swing: 0.12, lead: 'marimba', drums: 'soft', bass: 'walk', comp: 'pad',
    chords: { a: [0, 5, 3, 4], b: [3, 2, 1, 4] },
    melody: {
      a: '4 - 2 4 7 - 4 . | 5 - 4 2 0 - . . | 3 - 5 7 9 - 7 . | 8 - 6 - 4 - . .',
      a2: '4 - 2 4 7 - 9 . | 9 7 5 - 4 - . . | 7 - 5 3 5 - 7 . | 8 6 4 - 7 - - .',
      b: '7 - 8 7 5 - 3 . | 6 - 4 - 2 - . . | 5 - 3 1 3 - 5 . | 4 6 8 - 11 - . .',
    },
  },
  fruteira: {
    bpm: 116, root: 60, scale: 'major', swing: 0.14, lead: 'marimba', drums: 'pop', bass: 'bounce', comp: 'stab',
    chords: { a: [0, 3, 4, 0], b: [5, 3, 1, 4] },
    melody: {
      a: '0 2 4 . 7 . 4 . | 5 . 7 5 3 . . . | 4 6 8 . 6 4 1 . | 2 4 2 . 0 - . .',
      a2: '0 2 4 . 7 . 9 . | 10 . 9 7 5 - . . | 8 6 4 6 8 . 11 . | 7 - - . 4 2 0 .',
      b: '9 . 9 7 9 - 12 . | 10 - 7 - 5 . 3 . | 8 . 8 5 3 . 5 . | 6 - 4 6 8 - . .',
    },
  },
  feira: {
    bpm: 104, root: 55, scale: 'mixo', swing: 0.08, lead: 'flute', drums: 'samba', bass: 'tresillo', comp: 'stab',
    chords: { a: [0, 6, 3, 0], b: [3, 0, 6, 4] },
    melody: {
      a: '7 9 7 4 - 7 9 11 | 10 8 6 - 8 6 3 . | 10 10 9 7 - 5 3 5 | 4 - 2 4 7 - . .',
      a2: '7 9 7 4 - 11 12 11 | 13 12 10 - 8 10 8 . | 7 9 10 - 9 7 5 7 | 7 - - 4 7 - . .',
      b: '12 - 10 12 14 12 10 . | 11 - 9 7 4 - . . | 10 - 8 10 13 10 8 . | 11 9 8 6 4 - . .',
    },
  },
  pia: {
    bpm: 100, root: 65, scale: 'lydian', swing: 0.1, lead: 'bell', drums: 'light', bass: 'walk', comp: 'arp',
    chords: { a: [0, 1, 0, 1], b: [5, 1, 2, 1] },
    melody: {
      a: '4 . 2 . 7 - - . | 5 . 3 . 8 - - . | 4 . 6 . 9 7 4 . | 3 - 5 - 8 - . .',
      a2: '4 . 7 . 11 - - . | 10 . 8 . 5 - - . | 9 7 6 4 2 4 6 7 | 8 - 5 - 7 - . .',
      b: '9 - - 7 5 - . . | 8 - - 5 3 - . . | 6 - 9 - 11 - 9 . | 10 - 8 - 5 - . .',
    },
  },
  geladeira: {
    bpm: 92, root: 62, scale: 'major', swing: 0, lead: 'bell', drums: 'half', bass: 'long', comp: 'pad',
    chords: { a: [0, 2, 3, 4], b: [5, 2, 3, 4] },
    melody: {
      a: '7 - - - 4 - - . | 6 - - - 9 - - . | 7 - 5 - 3 - 5 . | 4 - - - - - . .',
      a2: '9 - - - 7 - 4 . | 11 - 9 - 6 - - . | 10 - 7 - 5 - 7 . | 8 - - - 4 - . .',
      b: '12 - - 11 9 - - . | 11 - - 9 6 - - . | 7 - - 9 10 - 12 . | 11 - - - 8 - . .',
    },
  },
  liquidificador: {
    bpm: 142, root: 52, scale: 'dorian', swing: 0, lead: 'square', drums: 'drive', bass: 'drive', comp: 'stab',
    chords: { a: [0, 3, 0, 6], b: [2, 3, 4, 6] },
    melody: {
      a: '7 . 7 9 11 . 9 7 | 10 . 8 . 7 5 3 . | 7 . 7 9 11 . 14 . | 13 . 10 . 8 6 . .',
      a2: '14 . 11 9 7 . 9 11 | 12 . 10 . 7 10 12 . | 14 13 11 9 11 9 7 4 | 6 - 8 10 13 - . .',
      b: '9 9 . 11 13 - 11 . | 10 10 . 12 14 - 12 . | 11 11 . 13 15 - 13 . | 13 12 10 8 6 8 10 13',
    },
  },
  frigideira: {
    bpm: 122, root: 57, scale: 'phrygian', swing: 0, lead: 'brass', drums: 'latin', bass: 'tresillo', comp: 'stab',
    chords: { a: [0, 1, 0, 1], b: [3, 2, 1, 0] },
    melody: {
      a: '0 - . 1 2 - 4 . | 3 2 1 - - . . . | 4 - . 5 7 - 4 . | 5 4 3 1 - - . .',
      a2: '7 - . 8 9 - 11 . | 10 9 8 - 5 - . . | 9 7 4 7 9 7 4 2 | 3 - 2 1 0 - - .',
      b: '10 - 10 9 7 - . . | 9 - 9 8 6 - . . | 8 - 8 7 5 - 3 . | 4 2 1 2 0 - . .',
    },
  },
  varal: {
    bpm: 100, root: 58, scale: 'major', swing: 0.22, lead: 'flute', drums: 'light', bass: 'walk', comp: 'arp',
    chords: { a: [0, 5, 1, 4], b: [3, 4, 2, 5] },
    melody: {
      a: '2 - 4 7 - - 9 7 | 5 - - - 4 - 2 . | 3 - 5 8 - - 10 8 | 6 - - - 4 - . .',
      a2: '2 - 4 7 - - 11 9 | 12 - 9 - 7 - 5 . | 8 - 10 12 - 10 8 5 | 6 - 8 - 7 - - .',
      b: '10 - - 9 7 - 5 . | 11 - - 8 6 - 4 . | 9 - - 6 4 - 6 . | 12 - 9 - 7 - . .',
    },
  },
  lixeira: {
    bpm: 90, root: 60, scale: 'minor', swing: 0.28, lead: 'pluck', drums: 'swing', bass: 'walk', comp: 'stab',
    chords: { a: [0, 3, 0, 4], b: [5, 6, 3, 4] },
    melody: {
      a: '0 . 2 . 3 . 4 . | 3 - . . 0 . . . | 0 . 2 . 4 . 7 . | 6 5 4 - . . . .',
      a2: '7 . 6 . 4 . 2 . | 3 . 5 . 7 - . . | 9 . 7 . 4 . 2 . | 4 - 1 - 0 - . .',
      b: '5 - 7 - 9 - . . | 8 - 6 - . . . . | 3 . 5 . 7 . 8 7 | 6 - 4 - 1 - . .',
    },
  },
  mercado: {
    bpm: 126, root: 62, scale: 'mixo', swing: 0.06, lead: 'pluck', drums: 'pop', bass: 'pulse', comp: 'stab',
    chords: { a: [0, 0, 6, 3], b: [4, 3, 6, 0] },
    melody: {
      a: '4 4 . 7 . 4 2 . | 0 2 4 . 7 . . . | 6 6 . 8 . 10 8 . | 7 5 3 . 5 . . .',
      a2: '4 4 . 7 . 9 11 . | 9 7 4 . 7 . . . | 13 . 10 8 6 8 10 . | 12 10 7 5 3 - . .',
      b: '11 . 11 . 8 11 13 . | 12 . 12 . 10 7 5 . | 10 . 8 6 8 . 10 13 | 11 - 9 - 7 - . .',
    },
  },
  fabrica: {
    bpm: 150, root: 52, scale: 'minor', swing: 0, lead: 'square', drums: 'drive', bass: 'drive', comp: 'arp',
    chords: { a: [0, 5, 6, 0], b: [3, 0, 5, 4] },
    melody: {
      a: '7 7 9 7 11 . 7 . | 12 12 11 9 12 . 9 . | 13 13 11 10 13 . 15 . | 14 - 11 - 7 . . .',
      a2: '14 . 14 11 9 7 9 11 | 12 . 12 9 7 5 7 9 | 10 . 10 13 15 13 10 8 | 7 - 9 11 14 - . .',
      b: '10 - 12 - 14 - 12 . | 11 - 9 - 7 - 4 . | 9 - 12 - 14 - 16 . | 15 13 11 13 15 - . .',
    },
  },
  lua: {
    bpm: 72, root: 57, scale: 'lydian', swing: 0, lead: 'bell', drums: 'none', bass: 'long', comp: 'arp',
    chords: { a: [0, 1, 0, 1], b: [2, 1, 5, 1] },
    melody: {
      a: '7 - - - - - 9 - | 10 - - - 8 - - - | 11 - - - - - 9 - | 8 - - - - - . .',
      a2: '14 - - - 11 - - - | 12 - - - 10 - - - | 9 - 11 - 14 - 16 - | 15 - - - - - . .',
      b: '9 - - - 6 - - - | 8 - - - 5 - - - | 7 - - - 9 - 12 - | 10 - - - - - . .',
    },
  },
  despensa: {
    bpm: 108, root: 65, scale: 'major', swing: 0.2, lead: 'bell', drums: 'light', bass: 'bounce', comp: 'stab',
    chords: { a: [0, 4, 5, 3], b: [1, 4, 2, 5] },
    melody: {
      a: '7 9 11 . 9 . 7 . | 8 . 6 . 4 . . . | 9 12 14 . 12 . 9 . | 10 - 7 - 5 - . .',
      a2: '7 9 11 . 14 . 11 . | 13 . 11 . 8 . . . | 12 9 7 9 12 . 14 . | 10 12 14 - 7 - . .',
      b: '8 . 10 . 12 - 10 . | 11 . 8 . 6 - 4 . | 9 . 11 . 13 - 11 . | 12 - 9 - 7 - . .',
    },
  },
  chefe: {
    bpm: 148, root: 50, scale: 'harmonic', swing: 0, lead: 'brass', drums: 'heavy', bass: 'drive', comp: 'stab',
    chords: { a: [0, 0, 5, 4], b: [3, 0, 5, 4] },
    melody: {
      a: '0 . 0 . 7 - 6 . | 7 4 2 . 0 . . . | 5 . 5 . 12 - 9 . | 11 - 8 - 6 - 4 .',
      a2: '7 7 . 9 11 - 9 . | 7 . 4 . 2 4 7 . | 9 9 . 12 14 - 12 . | 13 11 8 6 4 6 8 11',
      b: '10 - - - 12 10 7 . | 9 - - - 11 9 7 . | 12 - - - 14 12 9 . | 11 10 8 6 4 - . .',
    },
  },
};

const DRUMS: Record<Drums, { kick: string; snare: string; hat: string; wood?: string }> = {
  pop: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.' },
  samba: { kick: 'x..x....x..x....', snare: '..x..x....x..x..', hat: 'x.xxx.xxx.xxx.xx', wood: '......x.......x.' },
  light: { kick: 'x.......x.......', snare: '............x...', hat: '..x...x...x...x.' },
  half: { kick: 'x...............', snare: '........x.......', hat: '....x.......x...' },
  drive: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
  latin: { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', wood: '..x..x....x.x...' },
  swing: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x...x.x.x...x.x.' },
  heavy: { kick: 'x..x..x.x..x..x.', snare: '....x.......x.xx', hat: 'x.x.x.x.x.x.x.x.' },
  soft: { kick: 'x.......x.......', snare: '................', hat: '....x.......x...' },
  none: { kick: '................', snare: '................', hat: '................' },
};

const BASS: Record<Bass, Array<[step: number, tone: number, len: number]>> = {
  // [semicolcheia, nota do acorde (0 fundamental, 2 terça, 4 quinta, 7 oitava), duração]
  bounce: [[0, 0, 3], [4, 7, 2], [8, 4, 3], [12, 7, 2]],
  walk: [[0, 0, 4], [4, 2, 4], [8, 4, 4], [12, 5, 4]],
  pulse: [[0, 0, 2], [2, 0, 2], [4, 7, 2], [8, 0, 2], [10, 0, 2], [12, 4, 2], [14, 7, 2]],
  long: [[0, 0, 12], [12, 4, 4]],
  drive: [[0, 0, 2], [2, 0, 2], [4, 0, 2], [6, 7, 2], [8, 0, 2], [10, 0, 2], [12, 4, 2], [14, 7, 2]],
  tresillo: [[0, 0, 3], [3, 4, 3], [6, 7, 2], [8, 0, 3], [11, 4, 3], [14, 7, 2]],
};

/** Grau da escala (pode passar da oitava ou ser negativo) para nota MIDI. */
export function degreeMidi(theme: Theme, degree: number): number {
  const scale = SCALES[theme.scale];
  const octave = Math.floor(degree / 7);
  return theme.root + octave * 12 + scale[degree - octave * 7];
}

interface MelodyNote { step: number; degree: number; len: number }

/** Lê uma frase escrita: uma nota por colcheia. */
export function parsePhrase(text: string): MelodyNote[] {
  const out: MelodyNote[] = [];
  let open: MelodyNote | null = null;
  text.split(/[\s|]+/).filter(Boolean).forEach((token, i) => {
    if (token === '-') { if (open) open.len += 2; return; }
    open = null;
    if (token === '.') return;
    open = { step: i * 2, degree: Number(token), len: 2 };
    out.push(open);
  });
  return out;
}

/** Forma da música: A, A', B, A' (16 compassos). */
export const FORM = ['a', 'a2', 'b', 'a2'] as const;
export const LOOP_STEPS = FORM.length * 4 * 16;

const parsed = new Map<string, MelodyNote[]>();
const phrase = (text: string): MelodyNote[] => {
  let notes = parsed.get(text);
  if (!notes) parsed.set(text, (notes = parsePhrase(text)));
  return notes;
};

/** Quanto o andamento acelera conforme a banana amadurece (0 a 3). */
export const TEMPO_BOOST = [1, 1.03, 1.08, 1.14];

/** Tudo o que começa a soar na semicolcheia `step` (conta desde o início do tema). */
export function notesAt(theme: Theme, step: number, urgency = 0): Note[] {
  const out: Note[] = [];
  const lap = Math.floor(step / LOOP_STEPS); // volta do tema
  const inLoop = step % LOOP_STEPS;
  const section = Math.floor(inLoop / 64);
  const part = FORM[section];
  const inPart = inLoop % 64;
  const bar = Math.floor(inPart / 16);
  const s = inPart % 16;
  const chord = theme.chords[part === 'b' ? 'b' : 'a'][bar];
  const fill = bar === 3 && part !== 'a' && s >= 12 && theme.drums !== 'none' && theme.drums !== 'soft';

  // Melodia. Nas voltas pares ganha um brilho uma oitava acima na parte B.
  for (const n of phrase(theme.melody[part])) {
    if (n.step !== inPart) continue;
    const midi = degreeMidi(theme, n.degree);
    out.push({ voice: theme.lead, midi, len: n.len, gain: 1, echo: true });
    if ((lap % 2 === 1 && part === 'b') || urgency >= 2) {
      out.push({ voice: 'bell', midi: midi + 12, len: Math.min(n.len, 4), gain: 0.22 });
    }
  }

  // Acompanhamento.
  const tones = [chord, chord + 2, chord + 4].map((d) => degreeMidi(theme, d));
  if (theme.comp === 'pad') {
    if (s === 0) for (const midi of tones) out.push({ voice: 'pad', midi, len: 16, gain: 0.55 });
  } else if (theme.comp === 'stab') {
    if (s === 0) for (const midi of tones) out.push({ voice: 'pad', midi, len: 14, gain: 0.25 });
    if (s === 4 || s === 10) for (const midi of tones) out.push({ voice: 'pluck', midi, len: 2, gain: 0.2 });
  } else {
    if (s === 0) for (const midi of tones) out.push({ voice: 'pad', midi, len: 16, gain: 0.3 });
    if (s % 2 === 0) {
      const arp = [0, 1, 2, 1];
      out.push({ voice: 'marimba', midi: tones[arp[(s / 2) % 4]] + 12, len: 2, gain: 0.2, echo: s % 4 === 2 });
    }
  }

  // Baixo.
  for (const [at, tone, len] of BASS[theme.bass]) {
    if (at === s) out.push({ voice: 'bass', midi: degreeMidi(theme, chord + tone) - 12, len, gain: 1 });
  }

  // Bateria, com virada no fim de cada parte.
  const d = DRUMS[theme.drums];
  if (fill) {
    out.push({ voice: 'snare', len: 1, gain: 0.35 + (s - 12) * 0.18 });
  } else {
    if (d.kick[s] === 'x') out.push({ voice: 'kick', len: 2, gain: 1 });
    if (d.snare[s] === 'x') out.push({ voice: 'snare', len: 2, gain: 0.8 });
  }
  if (d.hat[s] === 'x') out.push({ voice: 'hat', len: 1, gain: s % 4 === 2 ? 1 : 0.55 });
  if (d.wood?.[s] === 'x') out.push({ voice: 'wood', len: 1, gain: 0.7 });

  // Pressa: a banana está passando do ponto.
  if (urgency >= 1 && s % 2 === 1) out.push({ voice: 'shaker', len: 1, gain: 0.5 });
  if (urgency >= 2 && s % 2 === 0 && d.hat[s] !== 'x') out.push({ voice: 'hat', len: 1, gain: 0.4 });
  if (urgency >= 3 && s % 4 === 0) out.push({ voice: 'wood', len: 1, gain: 1 });

  return out;
}
