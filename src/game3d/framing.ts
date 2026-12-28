// Enquadramento estilo plataforma de console (referência do Odair:
// "jogo ainda está gigante e não parece Mario do Switch").
//
// Antes: FOV 55, câmera lateral a 10,6u (paisagem) / ~15,4u (retrato
// 393x851) e herói visual de ~2,2u — 19,5% da altura da tela em
// paisagem e só 7,5u de largura visível no retrato (herói = 29% da
// largura). Personagem gigante, pouco cenário, sem respiro.
//
// Agora: FOV mais fechado (48, achata as camadas do diorama), câmera
// bem mais afastada e personagens visualmente menores em relação às
// plataformas. A física NÃO muda: topos, degraus, colisão lateral,
// pulo e playerHeight (1,5) são os mesmos — o herói visual de
// 2,2u x 0,74 = ~1,63u finalmente bate com a altura física dele, e
// monstros/abacaxi/robô encolhem na mesma proporção (chefão menos,
// para continuar impondo). Centro/raio de acerto dos monstros são
// escalados junto no Game3D, então tiro e pisada seguem coerentes
// com o que se vê.

export const CAMERA_FOV = 48;

/** Escalas visuais relativas ao desenho original (física intacta). */
export const HERO_SCALE = 0.74;
export const MONSTER_SCALE = 0.8;
export const BOSS_SCALE = 0.88;
export const PINEAPPLE_SCALE = 0.82;
export const ROBOT_SCALE = 0.88;

/** Altura visual aproximada do herói já escalado (2,2u x 0,74). */
export const HERO_VISUAL_HEIGHT = 2.2 * HERO_SCALE;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Distância da câmera lateral por proporção da tela. Retrato precisa
 * de muito mais distância para mostrar largura (é onde o jogo parecia
 * gigante); paisagem larga pode chegar um pouco mais perto sem o
 * herói crescer na tela, porque a altura visível manda.
 * Âncoras: 0,45 (celular em pé) -> 24,5u · 1,0 -> 19u · 16:9 -> 16u.
 */
export function cameraDistanceForAspect(aspect: number): number {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  if (a <= 0.45) return 24.5;
  if (a < 1) return lerp(24.5, 19, (a - 0.45) / 0.55);
  if (a < 16 / 9) return lerp(19, 16, (a - 1) / (16 / 9 - 1));
  return clamp(16 - (a - 16 / 9) * 1.6, 14.8, 16);
}

/** Altura visível (unidades do mundo) no plano do jogo (z=0). */
export function visibleHeight(distance: number, fov = CAMERA_FOV): number {
  return 2 * distance * Math.tan((fov * Math.PI) / 360);
}

/** Largura visível no plano do jogo para uma proporção de tela. */
export function visibleWidth(aspect: number, distance = cameraDistanceForAspect(aspect)): number {
  return visibleHeight(distance) * aspect;
}

/** Fração da altura da tela ocupada pelo herói (alvo ~0,08-0,12). */
export function heroScreenFraction(aspect: number): number {
  return HERO_VISUAL_HEIGHT / visibleHeight(cameraDistanceForAspect(aspect));
}

export interface SideCameraFrame {
  /** Posição-alvo da câmera (o Game3D suaviza com lerp). */
  camX: number; camY: number; camZ: number;
  /** Ponto olhado: mesma X da câmera, altura baixa (plataformas baixas). */
  lookX: number; lookY: number;
  distance: number;
}

/**
 * Câmera lateral de plataforma: afastada, baixa e olhando um pouco
 * para a frente do movimento (lookahead pela direção/velocidade, não
 * sempre +X como antes — correndo para a esquerda, o cenário à
 * esquerda é o que importa). O chão fica no terço inferior e sobra
 * céu/camadas do diorama em cima, como na referência.
 */
export function sideCameraFrame(
  player: { x: number; y: number },
  facingX: number,
  velX: number,
  aspect: number,
  countdown = false,
): SideCameraFrame {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const distance = cameraDistanceForAspect(a) + (countdown ? 1.8 : 0);
  const halfW = visibleWidth(a, distance) / 2;
  // Não deixa a câmera fugir do palco (x -10..10), mas em retrato ela
  // precisa acompanhar de verdade; em paisagem o palco quase inteiro
  // cabe na tela e a câmera anda pouco, como num diorama.
  const clampX = clamp(12.6 - halfW, 5, 7.6);
  const lookahead = clamp(facingX * 1.5 + velX * 0.22, -2.6, 2.6);
  const camX = clamp(player.x + lookahead, -clampX, clampX);
  // Base do olhar: retrato olha mais alto (chão mais embaixo no
  // quadro, controles de toque livres); sobe só 38% do pulo para a
  // câmera não quicar junto com cada salto.
  const lookBase = a < 1 ? lerp(2.75, 2.15, (a - 0.45) / 0.55) : 2.15;
  const lookY = clamp(lookBase, 2.15, 2.75) + player.y * 0.38;
  // Ângulo raso (~8,5°): plataformas baixas, profundidade de maquete.
  const camY = lookY + distance * 0.149;
  return { camX, camY, camZ: distance, lookX: camX, lookY, distance };
}
