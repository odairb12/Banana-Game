// Versão do jogo e aviso de versão nova. O build grava `/version.json`; o jogo
// aberto compara com o que ele mesmo é e oferece "Atualizar".
declare const __APP_VERSION__: string | undefined;
declare const __APP_BUILD__: string | undefined;

export const VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
export const BUILD = typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : 'dev';

export type Update = { status: 'current' } | { status: 'offline' } | { status: 'new'; version: string };

export async function checkUpdate(build: string = BUILD, fetcher: typeof fetch = fetch): Promise<Update> {
  try {
    // O `?t=` fura o cache do celular.
    const response = await fetcher(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) return { status: 'offline' };
    const remote = (await response.json()) as { version?: unknown; build?: unknown };
    if (typeof remote.build !== 'string' || typeof remote.version !== 'string') return { status: 'offline' };
    if (build === 'dev' || remote.build === build) return { status: 'current' };
    return { status: 'new', version: remote.version };
  } catch {
    return { status: 'offline' };
  }
}
