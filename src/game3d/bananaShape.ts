// Forma da banana — matemática pura, sem Three.js (testável isolada).
//
// O herói antigo era um TubeGeometry de raio constante: um tubo redondo
// curvado, que lia como minhoca/salsicha amarela. Uma banana de verdade
// tem: (1) silhueta em crescente, (2) pontas afinadas — grossa no meio,
// fina na ponta de baixo e estreita no talo, (3) seção transversal com
// quinas longitudinais (a casca tem 4–5 faces), (4) cor com gradiente
// (verde perto do talo, amarelo vivo no meio, ponta escura) e pintinhas.
//
// t vai de 0 (ponta de baixo) a 1 (talo, no topo).

export interface BananaPoint { x: number; y: number }

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Linha central em crescente: barriga para a frente (+x), topo recuado. */
export function bananaCenter(t: number): BananaPoint {
  const u = clamp01(t);
  // Parábola suave: sai da origem, avança até ~0.40 no meio e volta.
  const x = 1.55 * u * (1 - u) + 0.02 * u;
  const y = 0.1 + u * 1.74;
  return { x, y };
}

/** Raio da seção: fino nas duas pontas, grosso um pouco acima do meio. */
export function bananaRadius(t: number): number {
  const u = clamp01(t);
  const belly = Math.sin(Math.PI * Math.pow(u, 0.82)); // pico ~u=0.55
  return 0.055 + 0.315 * Math.pow(Math.max(0, belly), 0.9);
}

/**
 * Quinas da casca: modula o raio pelo ângulo da seção.
 * 5 faces — nos vales entre quinas o raio cai ~9%, o bastante para a
 * luz desenhar as linhas longitudinais típicas da banana.
 */
export function ridgeFactor(angle: number, ridges = 5): number {
  return 1 - 0.09 * (0.5 - 0.5 * Math.cos(angle * ridges));
}

/** Profundidade do vale (0 na quina, 1 no fundo) — para sombrear a cor. */
export function ridgeValley(angle: number, ridges = 5): number {
  return 0.5 - 0.5 * Math.cos(angle * ridges);
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function mix(a: [number, number, number], b: [number, number, number], k: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/**
 * Cor da casca num ponto (t ao longo do corpo, ângulo da seção).
 * base = cor da skin; a casca ganha: ponta inferior escura, verde
 * perto do talo, barriga frontal mais clara, vales das quinas mais
 * escuros e pintinhas marrons determinísticas (banana madura).
 */
export function bananaColor(base: string, t: number, angle: number): [number, number, number] {
  const u = clamp01(t);
  let rgb = hexToRgb(base);
  // Barriga (frente, ângulo ~0 = +x) mais clara; costas um tom abaixo.
  const front = 0.5 + 0.5 * Math.cos(angle);
  rgb = mix(rgb, [1, 0.98, 0.82], front * 0.08);
  // Vales das quinas sombreados.
  const valley = ridgeValley(angle);
  rgb = mix(rgb, [0.45, 0.32, 0.02], valley * 0.16);
  // Verde perto do talo (banana ainda firmando no topo).
  if (u > 0.82) rgb = mix(rgb, [0.42, 0.62, 0.16], ((u - 0.82) / 0.18) * 0.55);
  // Ponta de baixo escura (o "umbigo" da banana).
  if (u < 0.09) rgb = mix(rgb, [0.23, 0.14, 0.05], (1 - u / 0.09) * 0.8);
  // Pintinhas de madura: hash determinístico por célula (t × ângulo).
  const cellT = Math.floor(u * 64);
  const cellA = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 42);
  const hash = Math.abs(Math.sin(cellT * 127.1 + cellA * 311.7) * 43758.5453) % 1;
  if (hash > 0.965 && u > 0.15 && u < 0.85) rgb = mix(rgb, [0.4, 0.24, 0.08], 0.5);
  return rgb;
}
