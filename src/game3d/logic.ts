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
  gravity: -26,
  moveSpeed: 7.2,
  jumpSpeed: 10.5,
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

export interface PlayerState { pos: Vec3; vel: Vec3; onGround: boolean; coyote: number; jumpBuffer: number }
export interface InputState { x: number; z: number; jumpPressed: boolean; jumpHeld: boolean }

export function stepPlayer(p: PlayerState, input: InputState, boxes: Box3D[], dt: number): PlayerState {
  const clamped = Math.min(dt, 1 / 30);
  const len = Math.hypot(input.x, input.z) || 1;
  const speed = WORLD.moveSpeed;
  p.vel.x = (input.x / len) * speed * Math.min(1, Math.abs(input.x) + Math.abs(input.z));
  p.vel.z = (input.z / len) * speed * Math.min(1, Math.abs(input.x) + Math.abs(input.z));

  p.coyote = p.onGround ? 0.13 : Math.max(0, p.coyote - clamped);
  p.jumpBuffer = input.jumpPressed ? 0.13 : Math.max(0, p.jumpBuffer - clamped);

  if (p.jumpBuffer > 0 && (p.onGround || p.coyote > 0)) {
    p.vel.y = WORLD.jumpSpeed;
    p.onGround = false;
    p.coyote = 0;
    p.jumpBuffer = 0;
  }
  // Pulo variável: soltar cedo corta a subida.
  if (!input.jumpHeld && p.vel.y > 4) p.vel.y = Math.max(4, p.vel.y - 55 * clamped);

  const prevY = p.pos.y;
  p.vel.y += WORLD.gravity * clamped;
  p.pos.x += p.vel.x * clamped;
  p.pos.z += p.vel.z * clamped;
  p.pos.y += p.vel.y * clamped;
  p.pos.x = Math.max(-10.4, Math.min(10.4, p.pos.x));
  p.pos.z = Math.max(-4.4, Math.min(4.4, p.pos.z));

  const ground = p.vel.y <= 0 ? groundHeightAt(p.pos, boxes, prevY) : null;
  if (ground !== null && p.pos.y <= ground) {
    p.pos.y = ground;
    p.vel.y = 0;
    p.onGround = true;
  } else if (p.pos.y > (ground ?? -Infinity) + 0.02) {
    p.onGround = false;
  }
  return p;
}

export function distance3D(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** Abacaxi fugitivo: corre do jogador no plano XZ, sem sair do mundo. */
export function fleeStep(target: Vec3, threat: Vec3, dt: number, speed = 3.4): Vec3 {
  const dx = target.x - threat.x;
  const dz = target.z - threat.z;
  const d = Math.hypot(dx, dz);
  if (d > 4.2 || d === 0) return target;
  const urgency = 1 - d / 4.2;
  target.x += (dx / d) * speed * (0.45 + urgency) * dt;
  target.z += (dz / d) * speed * (0.45 + urgency) * dt;
  target.x = Math.max(-9.6, Math.min(9.6, target.x));
  target.z = Math.max(-3.4, Math.min(3.4, target.z));
  return target;
}

export function enemyCountForLevel(level: number): number {
  if (level >= 10) return 1; // chefe
  return Math.min(12, 2 + Math.floor(level * 0.9));
}

export function scoreFor(event: 'banana' | 'enemy' | 'catch' | 'boss' | 'stage'): number {
  return { banana: 100, enemy: 250, catch: 1000, boss: 5000, stage: 500 }[event];
}
