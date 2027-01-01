// Desafio do dia: a mesma cozinha para todo mundo na mesma data, e um placar
// curto para mandar para os amigos.

export interface DailyResult { date: string; tries: number; best: number | null; stars: number }

/** Data do aparelho, como AAAA-MM-DD. */
export function todayKey(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function readDaily(store: { getItem(key: string): string | null }, date: string): DailyResult {
  const empty: DailyResult = { date, tries: 0, best: null, stars: 0 };
  try {
    const raw = JSON.parse(store.getItem('banana-daily') ?? 'null');
    if (!raw || raw.date !== date) return empty;
    return {
      date,
      tries: Math.max(0, Number(raw.tries) || 0),
      best: Number.isFinite(raw.best) && raw.best > 0 ? raw.best : null,
      stars: Math.max(0, Math.min(3, Number(raw.stars) || 0)),
    };
  } catch { return empty; }
}

export const formatTime = (seconds: number): string => `${seconds.toFixed(1).replace('.', ',')} s`;

export function shareText(result: DailyResult, difficulty: string, url: string): string {
  const [, month, day] = result.date.split('-');
  const stars = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
  const time = result.best === null ? 'ainda sem chegar' : formatTime(result.best);
  const tries = result.tries === 1 ? '1 tentativa' : `${result.tries} tentativas`;
  return `🍌 Banana do dia ${day}/${month} (${difficulty})\n${stars} · ${time} · ${tries}\n${url}`;
}
