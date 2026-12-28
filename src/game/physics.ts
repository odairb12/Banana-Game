// Física pura do Banana Game (rebuild) — plataforma 3D lateral.
// Sem Three.js: testável isolada. Unidades = metros do mundo.
// Herói: 1,15 de altura. Pulo cheio ~2,55 de altura, ~0,8s de ar,
// alcance ~5,2 correndo — gaps de fase ficam ≤3,6 (confortável).

export interface Solid {
  x: number; // centro
  y: number; // topo
  w: number; // largura
  h: number; // espessura para baixo a partir do topo
  oneWay?: boolean; // plataforma flutuante: sobe atravessando, pousa por cima
  moving?: { axis: 'x' | 'y'; range: number; speed: number; phase: number };
  baseX?: number;
  baseY?: number;
  dx?: number; // deslocamento neste frame (para carregar o jogador)
  dy?: number;
}

export interface Player {
  x: number; y: number; // pés, centro horizontal
  vx: number; vy: number;
  grounded: boolean;
  coyote: number;
  buffer: number;
  facing: 1 | -1;
  standingOn: Solid | null;
  justJumped: boolean;
  justLanded: number; // velocidade de impacto
  bumped: Solid | null;
  skidding: boolean;
}

export interface Input {
  move: number; // -1..1
  jumpPressed: boolean;
  jumpHeld: boolean;
  run: boolean;
}

export const PHYS = {
  radius: 0.34,
  height: 1.15,
  walkSpeed: 5.4,
  runSpeed: 7.4,
  accelGround: 62,
  accelAir: 40,
  friction: 68,
  gravityUp: -34,
  gravityFall: -50,
  gravityApex: -17, // flutua um instante no topo segurando o pulo
  jumpVel: 13.4,
  jumpCut: 5.2, // soltar cedo corta a subida (pulo curto)
  maxFall: -19,
  coyoteTime: 0.12,
  bufferTime: 0.14,
  stompBounce: 9.5,
  stompBounceHeld: 13.4,
  springVel: 19.5,
};

export function newPlayer(x: number, y: number): Player {
  return {
    x, y, vx: 0, vy: 0, grounded: false, coyote: 0, buffer: 0,
    facing: 1, standingOn: null, justJumped: false, justLanded: 0,
    bumped: null, skidding: false,
  };
}

const approach = (cur: number, target: number, maxDelta: number) =>
  cur < target ? Math.min(target, cur + maxDelta) : Math.max(target, cur - maxDelta);

/** Atualiza plataformas móveis e devolve o deslocamento de cada uma. */
export function stepSolids(solids: Solid[], time: number): void {
  for (const s of solids) {
    if (!s.moving) { s.dx = 0; s.dy = 0; continue; }
    if (s.baseX === undefined) { s.baseX = s.x; s.baseY = s.y; }
    const t = Math.sin(time * s.moving.speed + s.moving.phase) * s.moving.range;
    const nx = s.moving.axis === 'x' ? s.baseX + t : s.baseX;
    const ny = s.moving.axis === 'y' ? (s.baseY ?? s.y) + t : (s.baseY ?? s.y);
    s.dx = nx - s.x; s.dy = ny - s.y;
    s.x = nx; s.y = ny;
  }
}

export function stepPlayer(p: Player, input: Input, solids: Solid[], dt: number, gravityScale = 1): Player {
  dt = Math.min(dt, 1 / 30);
  p.justJumped = false; p.justLanded = 0; p.bumped = null;

  // Plataforma móvel carrega quem está em cima.
  if (p.grounded && p.standingOn) {
    p.x += p.standingOn.dx ?? 0;
    p.y += p.standingOn.dy ?? 0;
  }

  const maxSpeed = input.run ? PHYS.runSpeed : PHYS.walkSpeed;
  const target = input.move * maxSpeed;
  p.skidding = p.grounded && input.move !== 0 && Math.sign(input.move) !== Math.sign(p.vx) && Math.abs(p.vx) > 3;
  const rate = input.move !== 0
    ? (p.grounded ? PHYS.accelGround : PHYS.accelAir)
    : (p.grounded ? PHYS.friction : 7);
  p.vx = approach(p.vx, target, rate * dt);
  if (input.move !== 0) p.facing = input.move > 0 ? 1 : -1;

  p.coyote = p.grounded ? PHYS.coyoteTime : Math.max(0, p.coyote - dt);
  p.buffer = input.jumpPressed ? PHYS.bufferTime : Math.max(0, p.buffer - dt);

  if (p.buffer > 0 && (p.grounded || p.coyote > 0)) {
    p.vy = PHYS.jumpVel * Math.sqrt(gravityScale);
    p.grounded = false; p.coyote = 0; p.buffer = 0;
    p.justJumped = true; p.standingOn = null;
  }
  if (!input.jumpHeld && p.vy > PHYS.jumpCut) p.vy = PHYS.jumpCut;

  const g = (p.vy > 2.4 ? PHYS.gravityUp : p.vy < -1.2 ? PHYS.gravityFall : PHYS.gravityApex) * gravityScale;
  p.vy = Math.max(PHYS.maxFall, p.vy + g * dt);

  const r = PHYS.radius;
  // Eixo X — parede sólida bloqueia (one-way não).
  p.x += p.vx * dt;
  for (const s of solids) {
    if (s.oneWay) continue;
    const top = s.y, bottom = s.y - s.h;
    if (Math.abs(p.x - s.x) < s.w / 2 + r && p.y < top - 0.28 && p.y + PHYS.height > bottom + 0.05) {
      p.x = p.vx > 0 ? s.x - s.w / 2 - r : s.x + s.w / 2 + r;
      p.vx = 0;
    }
  }

  // Eixo Y — pouso por cima; cabeça bate em sólido por baixo.
  const prevY = p.y;
  const wasGrounded = p.grounded;
  const fallSpeed = p.vy;
  p.y += p.vy * dt;
  p.grounded = false;
  p.standingOn = null;
  for (const s of solids) {
    if (Math.abs(p.x - s.x) > s.w / 2 + r * 0.72) continue;
    if (p.vy <= 0 && prevY >= s.y - 0.32 && p.y <= s.y) {
      if (!wasGrounded && fallSpeed < -4) p.justLanded = -fallSpeed;
      p.y = s.y; p.vy = 0; p.grounded = true; p.standingOn = s;
    } else if (!s.oneWay && p.vy > 0) {
      const bottom = s.y - s.h;
      if (prevY + PHYS.height <= bottom + 0.06 && p.y + PHYS.height > bottom) {
        p.y = bottom - PHYS.height; p.vy = 0; p.bumped = s;
      }
    }
  }
  return p;
}

/** Pisada: caindo e pés acima do centro do inimigo. */
export function isStomp(p: Player, enemyY: number, enemyRadius: number): boolean {
  return p.vy < 1.5 && p.y > enemyY + enemyRadius * 0.25;
}

export type TouchAction = 'left' | 'right' | 'jump' | 'fire';

/**
 * Entrada de toque a partir dos ponteiros ativos (ordem de pressão):
 * multitoque soma; esquerda+direita juntas vale a última pressionada;
 * soltar um dedo só remove a ação dele. Deslizar entre botões troca a
 * ação do ponteiro (quem chama atualiza o mapa a cada pointermove).
 */
export function touchFromPointers(activeInPressOrder: Iterable<TouchAction>): { move: number; jump: boolean; fire: boolean } {
  let move = 0, jump = false, fire = false;
  for (const a of activeInPressOrder) {
    if (a === 'left') move = -1;
    else if (a === 'right') move = 1;
    else if (a === 'jump') jump = true;
    else if (a === 'fire') fire = true;
  }
  return { move, jump, fire };
}

/** Altura máxima do pulo cheio (para validar design de fase). */
export function jumpHeight(): number {
  return (PHYS.jumpVel * PHYS.jumpVel) / (2 * -PHYS.gravityUp);
}
