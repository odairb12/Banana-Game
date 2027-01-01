// Resolução dinâmica: mede os quadros por segundo e troca nitidez por fluidez
// só o necessário. Desce em degraus quando engasga, tenta subir quando sobra.

const WINDOW = 1.5; // segundos por medida

export class Governor {
  /** Escalas de desenho, da mais nítida para a mais leve. */
  readonly ratios: number[];
  level = 0;
  shadows = true;
  /** Degrau mais nítido ainda permitido: sobe quando uma subida não se sustenta. */
  private ceiling = 0;
  private raised = false;
  private time = 0;
  private frames = 0;
  private slow = 0;
  private fast = 0;
  private warmup = 3;

  constructor(max: number) {
    this.ratios = [max, ...[1.3, 1.15].filter((r) => r < max)];
  }

  get ratio(): number { return this.ratios[this.level]; }

  /** Fase nova ou aba de volta: os primeiros quadros engasgam e não contam. */
  reset(warmup = 3): void {
    this.time = 0;
    this.frames = 0;
    this.warmup = warmup;
  }

  /** Recebe o tempo de cada quadro; devolve true quando a qualidade muda. */
  frame(seconds: number): boolean {
    if (seconds > 0.25) { this.reset(0); return false; } // aba voltando
    if (this.warmup > 0) { this.warmup -= seconds; return false; }
    this.time += seconds;
    this.frames += 1;
    if (this.time < WINDOW) return false;
    const fps = this.frames / this.time;
    this.time = 0;
    this.frames = 0;
    this.slow = fps < 45 ? this.slow + 1 : 0;
    this.fast = fps > 57 ? this.fast + 1 : 0;
    if (this.slow >= 2) {
      this.slow = 0;
      if (this.level < this.ratios.length - 1) {
        if (this.raised) this.ceiling = this.level + 1;
        this.raised = false;
        this.level += 1;
        this.warmup = 1;
        return true;
      }
      // Já no degrau mais leve: sombras só saem se estiver arrastado mesmo.
      if (this.shadows && fps < 24) { this.shadows = false; return true; }
      return false;
    }
    if (this.fast >= 5 && this.level > this.ceiling) {
      this.fast = 0;
      this.level -= 1;
      this.raised = true;
      this.warmup = 1;
      return true;
    }
    return false;
  }
}
