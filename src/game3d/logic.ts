// Lógica pura do Banana Chase 3D — sem Three.js, testável isolada.
// Converte as plataformas 2D das 10 fases originais (mundo 1600x900)
// para caixas 3D: x vira eixo X, altura vira Y e cada plataforma ganha
// profundidade (Z) para o jogador andar também para frente/trás.

export interface Platform2D { x: number; y: number; width: number; height: number }
export interface Box3D { cx: number; top: number; cz: number; w: number; d: number; h: number }
export interface Vec3 { x: number; y: number; z: number }

export const WORLD = {
  scale: 1 / 80, // 1600px -> 20 unidades
  depth: 4.6, // profundidade jogável padrão das plataformas
  gravity: -30,
  moveSpeed: 7.2,
  jumpSpeed: 14.6, // altura ~3,55: vence degrau de 3,0 (fase 10)
  playerRadius: 0.42,
  playerHeight: 1.5,
};

export function platformToBox(p: Platform2D, lane = 0): Box3D {
  const s = WORLD.scale;
  return {
    cx: (p.x + p.width / 2 - 800) * s,
    top: (840 - p.y) * s, // chão original (y=840) vira top=0
    cz: lane,
    w: p.width * s,
    d: WORLD.depth,
    h: Math.max(0.5, p.height * s),
  };
}

export function boxesForLevel(platforms: Platform2D[]): Box3D[] {
  // Alterna a faixa Z das plataformas elevadas para criar profundidade real:
  // subir exige também se posicionar em Z, não só pular em linha reta.
  return platforms.map((p, i) => platformToBox(p, i === 0 ? 0 : ((i % 3) - 1) * 1.15));
}

export function insideBox(pos: Vec3, box: Box3D, radius = WORLD.playerRadius): boolean {
  return (
    Math.abs(pos.x - box.cx) <= box.w / 2 + radius * 0.55 &&
    Math.abs(pos.z - box.cz) <= box.d / 2 + radius * 0.55
  );
}

/** Maior topo de plataforma sob o jogador cuja superfície ele já alcançou. */
export function groundHeightAt(pos: Vec3, boxes: Box3D[], prevY: number): number | null {
  let best: number | null = null;
  for (const box of boxes) {
    if (!insideBox(pos, box)) continue;
    // Só pousa se vinha de cima (evita teleporte ao passar por baixo).
    if (prevY >= box.top - 0.35 && (best === null || box.top > best)) best = box.top;
  }
  return best;
}

export interface PlayerState {
  pos: Vec3; vel: Vec3; onGround: boolean; coyote: number; jumpBuffer: number;
  /** Eventos do último passo (animação/som): preenchidos por stepPlayer. */
  skidding?: boolean; justJumped?: boolean; justLanded?: number; bumpedHead?: boolean;
}
export interface InputState { x: number; z: number; jumpPressed: boolean; jumpHeld: boolean }

export type TouchAction = 'left' | 'right' | 'up' | 'down' | 'jump' | 'fire';
export interface TouchInput { x: number; z: number; jump: boolean; fire: boolean }

/**
 * Entrada de toque derivada dos ponteiros ativos, na ordem em que
 * foram pressionados (multitoque de verdade):
 * - andar + pular + atirar ao mesmo tempo somam;
 * - esquerda+direita juntas: vale a última pressionada (trocar de
 *   direção sem soltar o outro dedo funciona — antes o segundo botão
 *   sobrescrevia o eixo e soltar qualquer um zerava os dois);
 * - soltar um ponteiro só remove a ação dele.
 */
export function touchInputFromPointers(activeInPressOrder: Iterable<TouchAction>): TouchInput {
  const input: TouchInput = { x: 0, z: 0, jump: false, fire: false };
  for (const action of activeInPressOrder) {
    if (action === 'left') input.x = -1;
    else if (action === 'right') input.x = 1;
    else if (action === 'up') input.z = -1;
    else if (action === 'down') input.z = 1;
    else if (action === 'jump') input.jump = true;
    else if (action === 'fire') input.fire = true;
  }
  return input;
}

// Fundo sólido da plataforma: o visual desce ~2,2 abaixo do topo (terra),
// então a parede lateral bloqueia até aí — nada de atravessar.
export function boxBottom(box: Box3D): number { return box.top - Math.max(box.h, 2.2); }

function overlaps(pos: Vec3, box: Box3D): boolean {
  const r = WORLD.playerRadius;
  return Math.abs(pos.x - box.cx) < box.w / 2 + r &&
    Math.abs(pos.z - box.cz) < box.d / 2 + r &&
    pos.y < box.top - 0.32 && // pés quase no topo: sobe o degrau, não bloqueia
    pos.y + WORLD.playerHeight > boxBottom(box);
}

/** Timestep único do jogo: jogador e inimigos usam o mesmo teto. */
export const MAX_DT = 1 / 30;
export function clampDt(dt: number): number {
  return Number.isFinite(dt) ? Math.max(0, Math.min(dt, MAX_DT)) : 0;
}

/**
 * X livre no chão perto do preferido: nenhum pilar/plataforma elevada
 * sobrepondo o raio em XZ. Resolve spawn de chefão/abacaxi/robô
 * nascendo dentro de pilar (fases 2,5,7,8,9,10).
 */
export function findClearGroundX(boxes: Box3D[], preferredX: number, z = 0, radius = 0.9): number {
  const blocked = (x: number) => boxes.some((b) => b.top > 0.35 && boxBottom(b) < 1.6 &&
    Math.abs(x - b.cx) < b.w / 2 + radius && Math.abs(z - b.cz) < b.d / 2 + radius);
  if (!blocked(preferredX)) return preferredX;
  for (let step = 0.25; step <= 9; step += 0.25) {
    for (const cand of [preferredX + step, preferredX - step]) {
      if (cand >= -9.4 && cand <= 9.4 && !blocked(cand)) return cand;
    }
  }
  return preferredX;
}

export interface PhysicsOptions { gravity?: number; jumpSpeed?: number; moveSpeed?: number; boundsX?: number; boundsZ?: number }

export function stepPlayer(p: PlayerState, input: InputState, boxes: Box3D[], dt: number, physics: PhysicsOptions = {}): PlayerState {
  const clamped = clampDt(dt);
  const len = Math.hypot(input.x, input.z) || 1;
  const speed = physics.moveSpeed ?? WORLD.moveSpeed;
  const jumpSpeed = physics.jumpSpeed ?? WORLD.jumpSpeed;
  // Jeito de jogar de plataforma clássico: aceleração e atrito em vez de
  // velocidade instantânea — arranca, freia derrapando ao inverter e
  // desliza um pouco ao soltar (controle no ar mais suave que no chão).
  const mag = Math.min(1, Math.abs(input.x) + Math.abs(input.z));
  const targetX = (input.x / len) * speed * mag;
  const targetZ = (input.z / len) * speed * mag;
  const dot = p.vel.x * targetX + p.vel.z * targetZ;
  p.skidding = p.onGround && mag > 0.1 && dot < -2 && Math.hypot(p.vel.x, p.vel.z) > speed * 0.45;
  const rate = p.skidding ? 95 : mag > 0.1 ? (p.onGround ? 58 : 34) : (p.onGround ? 64 : 6);
  const approach = (cur: number, tgt: number) =>
    cur < tgt ? Math.min(tgt, cur + rate * clamped) : Math.max(tgt, cur - rate * clamped);
  p.vel.x = approach(p.vel.x, targetX);
  p.vel.z = approach(p.vel.z, targetZ);
  p.justJumped = false; p.justLanded = 0; p.bumpedHead = false;

  p.coyote = p.onGround ? 0.13 : Math.max(0, p.coyote - clamped);
  p.jumpBuffer = input.jumpPressed ? 0.13 : Math.max(0, p.jumpBuffer - clamped);

  if (p.jumpBuffer > 0 && (p.onGround || p.coyote > 0)) {
    p.vel.y = jumpSpeed;
    p.onGround = false;
    p.coyote = 0;
    p.jumpBuffer = 0;
    p.justJumped = true;
  }
  const cut = jumpSpeed * 0.34;
  if (!input.jumpHeld && p.vel.y > cut) p.vel.y = Math.max(cut, p.vel.y - 65 * clamped);
  // Gravidade de plataforma: flutua um instante no ápice (segurando o
  // pulo) e cai mais rápido do que sobe — pulo legível e responsivo.
  const baseGravity = physics.gravity ?? WORLD.gravity;
  const gravityScale = p.vel.y < 0 ? 1.45 : (input.jumpHeld && Math.abs(p.vel.y) < 3.2 ? 0.5 : 1);
  p.vel.y = Math.max(-24, p.vel.y + baseGravity * gravityScale * clamped);

  const r = WORLD.playerRadius;
  // Eixo X com colisão lateral (parede bloqueia)
  const prevX = p.pos.x;
  p.pos.x += p.vel.x * clamped;
  for (const box of boxes) if (overlaps(p.pos, box)) {
    p.pos.x = prevX <= box.cx ? box.cx - box.w / 2 - r : box.cx + box.w / 2 + r;
    p.vel.x = 0;
  }
  // Eixo Z idem
  const prevZ = p.pos.z;
  p.pos.z += p.vel.z * clamped;
  for (const box of boxes) if (overlaps(p.pos, box)) {
    p.pos.z = prevZ <= box.cz ? box.cz - box.d / 2 - r : box.cz + box.d / 2 + r;
    p.vel.z = 0;
  }
  const bx = physics.boundsX ?? 10.4, bz = physics.boundsZ ?? 4.4;
  p.pos.x = Math.max(-bx, Math.min(bx, p.pos.x));
  p.pos.z = Math.max(-bz, Math.min(bz, p.pos.z));

  // Eixo Y: pouso por cima e batida de cabeça por baixo
  const prevY = p.pos.y;
  const wasGround = p.onGround;
  p.pos.y += p.vel.y * clamped;
  p.onGround = false;
  for (const box of boxes) {
    if (!insideBox(p.pos, box)) continue;
    if (p.vel.y <= 0 && prevY >= box.top - 0.35 && p.pos.y <= box.top) {
      if (!wasGround && p.vel.y < -3) p.justLanded = -p.vel.y;
      p.pos.y = box.top; p.vel.y = 0; p.onGround = true;
    } else if (p.vel.y > 0 && prevY + WORLD.playerHeight <= boxBottom(box) + 0.05 &&
               p.pos.y + WORLD.playerHeight > boxBottom(box)) {
      p.pos.y = boxBottom(box) - WORLD.playerHeight; p.vel.y = 0; p.bumpedHead = true;
    }
  }
  return p;
}

export function distance3D(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** Abacaxi fugitivo: corre do jogador no plano XZ, sem sair do mundo. */
export function fleeStep(target: Vec3, threat: Vec3, dt: number, speed = 3.4, boxes: Box3D[] = []): Vec3 {
  const dx = target.x - threat.x;
  const dz = target.z - threat.z;
  const d = Math.hypot(dx, dz);
  if (d > 4.2 || d === 0) return target;
  const urgency = 1 - d / 4.2;
  const step = speed * (0.45 + urgency) * clampDt(dt);
  // Por eixo, sem entrar em pilar: desliza pela parede em vez de sumir nela.
  const blockedAt = (x: number, z: number) => boxes.some((b) => b.top > 0.35 && boxBottom(b) < 1.6 &&
    Math.abs(x - b.cx) < b.w / 2 + 0.45 && Math.abs(z - b.cz) < b.d / 2 + 0.45);
  const nx = Math.max(-9.6, Math.min(9.6, target.x + (dx / d) * step));
  if (!blockedAt(nx, target.z)) target.x = nx;
  const nz = Math.max(-3.4, Math.min(3.4, target.z + (dz / d) * step));
  if (!blockedAt(target.x, nz)) target.z = nz;
  return target;
}

export function enemyCountForLevel(level: number): number {
  if (level >= 10) return 1; // chefe
  return Math.min(12, 2 + Math.floor(level * 0.9));
}

export function scoreFor(event: 'banana' | 'enemy' | 'catch' | 'boss' | 'stage'): number {
  return { banana: 100, enemy: 250, catch: 1000, boss: 5000, stage: 500 }[event];
}
