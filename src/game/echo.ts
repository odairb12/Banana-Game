// O Eco: a sua tentativa anterior volta como uma banana fantasma. Pule na
// cabeça dela para um salto alto. O erro vira degrau.

export interface EchoSample { x: number; y: number; facing: number }
export const ECHO_HZ = 30;
/** Quanto o eco fica parado no fim do caminho antes de recomeçar. */
export const ECHO_HOLD = 1.2;

/**
 * Prepara a gravação para virar eco. Numa queda, corta a descida final: o eco
 * para no ponto mais alto, em cima do buraco, onde é útil.
 */
export function makeEcho(track: EchoSample[], fell: boolean): EchoSample[] | null {
  let end = track.length;
  if (fell) while (end > 1 && track[end - 1].y < track[end - 2].y - 0.01) end -= 1;
  const out = track.slice(0, end);
  // Curto demais ou sem sair do lugar não ajuda em nada.
  if (out.length < ECHO_HZ / 2) return null;
  if (!out.some((s) => Math.abs(s.x - out[0].x) > 1.5)) return null;
  return out;
}

export function echoAt(track: EchoSample[], seconds: number): EchoSample {
  const loop = track.length / ECHO_HZ + ECHO_HOLD;
  return track[Math.min(track.length - 1, Math.floor((seconds % loop) * ECHO_HZ))];
}
