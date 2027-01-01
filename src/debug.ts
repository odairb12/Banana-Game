// Diagnóstico do Banana Chase: boot log + captura de erros + overlay ?debug=1.
// Objetivo: nunca tela branca muda — qualquer falha vira mensagem legível e copiável.
type Entry = { t: number; level: string; event: string; data?: unknown };
const w = window as any;
w.__bananaLogs ??= [];
const logs: Entry[] = w.__bananaLogs;
// Cacheado: debugEnabled era relido (URL + localStorage) a cada blog().
let debugCache: boolean | null = null;
export const debugEnabled = () => {
  if (debugCache === null) {
    debugCache = new URLSearchParams(location.search).has('debug')
      || (() => { try { return localStorage.getItem('banana-debug') === '1'; } catch { return false; } })();
  }
  return debugCache;
};

// Persistência estrangulada: gravar localStorage a cada blog() era
// escrita síncrona no caminho quente. Erro grava na hora (é o que
// importa pós-crash); o resto no máximo a cada 2s, com flush final.
let lastPersist = 0;
let persistTimer: number | null = null;
function persistLogs() {
  lastPersist = performance.now();
  try { localStorage.setItem('banana-debug-last', JSON.stringify(logs.slice(-40))); } catch { /* sem storage */ }
}
function schedulePersist(immediate: boolean) {
  const now = performance.now();
  if (immediate || now - lastPersist >= 2000) {
    if (persistTimer !== null) { clearTimeout(persistTimer); persistTimer = null; }
    persistLogs();
    return;
  }
  if (persistTimer === null) {
    persistTimer = window.setTimeout(() => { persistTimer = null; persistLogs(); }, 2000 - (now - lastPersist));
  }
}
export const flushLogs = () => {
  if (persistTimer !== null) { clearTimeout(persistTimer); persistTimer = null; }
  persistLogs();
};

export function blog(level: 'info' | 'warn' | 'error', event: string, data?: unknown) {
  const e: Entry = { t: Math.round(performance.now()), level, event, data };
  logs.push(e); if (logs.length > 120) logs.shift();
  (console as any)[level === 'info' ? 'log' : level](`[banana ${e.t}ms] ${event}`, data ?? '');
  schedulePersist(level === 'error');
  renderDebug();
}
export const bootStep = (step: string, data?: unknown) => {
  w.__bananaBootStep = step;
  const el = document.getElementById('banana-boot-step');
  if (el) el.textContent = `Etapa: ${step}`;
  blog('info', `boot:${step}`, data);
};
export const markBooted = () => { if (!w.__bananaBooted) { w.__bananaBooted = true; bootStep('first-frame'); } };

export function diagText() {
  return [
    `Banana Chase: Sem Casca — diagnóstico`,
    `URL: ${location.href}`,
    `UA: ${navigator.userAgent}`,
    `Viewport: ${innerWidth}x${innerHeight} DPR ${devicePixelRatio}`,
    `Última etapa: ${w.__bananaBootStep ?? '?'} booted=${!!w.__bananaBooted}`,
    `WebGL: ${JSON.stringify(w.__bananaWebGL ?? null)}`,
    ...logs.map((l) => `${l.t}ms [${l.level}] ${l.event} ${l.data !== undefined ? safe(l.data) : ''}`),
  ].join('\n');
}
const safe = (v: unknown) => { try { return typeof v === 'string' ? v : JSON.stringify(v); } catch { return String(v); } };

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function showFatal(title: string, detail: string, kind?: string) {
  // Tipo do fatal para o context-restored saber se pode limpar:
  // chamadas antigas (Game3D) não passam kind, então infere do título.
  w.__bananaFatalKind = kind
    ?? (/context|gráfico 3D foi interrompido/i.test(title) ? 'webgl-context' : 'generic');
  blog('error', `fatal:${title}`, detail);
  let box = document.getElementById('banana-fatal');
  if (!box) {
    box = document.createElement('div'); box.id = 'banana-fatal';
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#022c22;color:#fef9c3;font-family:system-ui,sans-serif;padding:20px';
    document.body.appendChild(box);
  }
  box.innerHTML = `<div style="max-width:560px;width:100%">
    <h1 style="font-size:22px;margin:0 0 8px">🍌 ${escapeHtml(title)}</h1>
    <p style="white-space:pre-wrap;word-break:break-word;font-size:13px;opacity:.9">${escapeHtml(detail)}</p>
    <p style="font-size:12px;opacity:.7">Etapa: ${escapeHtml(String(w.__bananaBootStep ?? '?'))} · ${innerWidth}x${innerHeight}</p>
    <button id="banana-reload" style="padding:12px 18px;border-radius:12px;border:0;background:#facc15;font-weight:800">Recarregar</button>
    <button id="banana-copy" style="padding:12px 18px;border-radius:12px;border:0;background:#14532d;color:#fef9c3;font-weight:800;margin-left:8px">Copiar diagnóstico</button>
    <pre id="banana-diag" style="display:none;white-space:pre-wrap;font-size:11px;max-height:40vh;overflow:auto;background:#0008;padding:10px;border-radius:10px"></pre></div>`;
  document.getElementById('banana-reload')!.onclick = () => location.reload();
  document.getElementById('banana-copy')!.onclick = async () => {
    const pre = document.getElementById('banana-diag')!; pre.style.display = 'block'; pre.textContent = diagText();
    try { await navigator.clipboard.writeText(diagText()); } catch { /* mostra na tela */ }
  };
}

/**
 * Remove a tela fatal (ex.: WebGL context restored — o jogo voltou,
 * o aviso não pode ficar). Com onlyKind, só limpa se o fatal atual
 * for daquele tipo, para não esconder um erro real não relacionado.
 */
export function clearFatal(onlyKind?: string): boolean {
  const box = document.getElementById('banana-fatal');
  if (!box) return false;
  if (onlyKind && w.__bananaFatalKind !== onlyKind) return false;
  box.remove();
  w.__bananaFatalKind = null;
  blog('info', 'fatal:cleared', { kind: onlyKind ?? 'any' });
  return true;
}

let installed = false;
export function installDebug() {
  if (installed) return; installed = true;
  bootStep('debug:installed', { href: location.href, ua: navigator.userAgent, viewport: [innerWidth, innerHeight], dpr: devicePixelRatio });
  addEventListener('error', (e: any) => {
    const target = e.target as any;
    if (target && target !== window && (target.src || target.href)) {
      const url = target.src || target.href;
      const tag = String(target.tagName ?? '').toUpperCase();
      // Recurso que falhou NÃO mata jogo já rodando: imagem/fonte/
      // favicon quebrado depois do boot é só registro. Antes do boot,
      // só script/estilo (o próprio jogo) é fatal.
      if (w.__bananaBooted || (tag !== 'SCRIPT' && tag !== 'LINK')) {
        blog('warn', 'resource:error-nonfatal', { tag, url, booted: !!w.__bananaBooted });
      } else {
        showFatal('Um arquivo do jogo não carregou', `Falha ao carregar: ${url}\nTente recarregar (pode ser cache de versão antiga).`);
      }
    } else if (e.message) {
      blog('error', 'window.onerror', { message: e.message, file: e.filename, line: e.lineno, stack: e.error?.stack?.slice(0, 600) });
      if (!w.__bananaBooted) showFatal('O jogo travou ao abrir', `${e.message}\n${e.error?.stack?.slice(0, 600) ?? ''}`);
    }
  }, true);
  addEventListener('unhandledrejection', (e: any) => {
    blog('error', 'unhandledrejection', String(e.reason?.stack ?? e.reason).slice(0, 600));
    if (!w.__bananaBooted) showFatal('O jogo travou ao abrir', String(e.reason?.message ?? e.reason));
  });
  // Contexto restaurado limpa o fatal de context-lost mesmo sem o
  // Game3D chamar: captura no document pega o evento do canvas.
  document.addEventListener('webglcontextrestored', () => {
    blog('info', 'webgl:context-restored-debug');
    clearFatal('webgl-context');
  }, true);
  document.addEventListener('webglcontextlost', () => {
    blog('error', 'webgl:context-lost-debug');
  }, true);
  // Flush do log estrangulado ao sair/esconder (pós-crash interessa).
  addEventListener('pagehide', flushLogs);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushLogs(); });
  renderDebug();
}

function renderDebug() {
  if (!debugEnabled() || !document.body) return;
  let panel = document.getElementById('banana-debug-panel');
  if (!panel) {
    panel = document.createElement('div'); panel.id = 'banana-debug-panel';
    panel.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9998;max-width:min(92vw,460px);max-height:45vh;overflow:auto;background:#000c;color:#a7f3d0;font:11px monospace;padding:10px;border-radius:10px;pointer-events:none;white-space:pre-wrap';
    document.body.appendChild(panel);
  }
  panel.textContent = diagText();
}

export function checkWebGL() {
  let gl: any = null;
  try {
    const canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2');
    const webgl2 = !!gl;
    if (!gl) gl = canvas.getContext('webgl');
    const ext = gl?.getExtension?.('WEBGL_debug_renderer_info');
    const info = {
      webgl2, hasGL: !!gl,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter?.(gl.RENDERER),
      maxTexture: gl?.getParameter?.(gl.MAX_TEXTURE_SIZE),
    };
    w.__bananaWebGL = info; blog(info.hasGL ? 'info' : 'error', 'webgl:check', info);
    return info;
  } catch (err) { blog('error', 'webgl:check-failed', String(err)); return { webgl2: false, hasGL: false }; }
  finally {
    // Contexto de teste não pode ficar vivo contando contra o limite
    // de contextos WebGL do navegador (o do jogo é outro canvas).
    try { gl?.getExtension?.('WEBGL_lose_context')?.loseContext(); } catch { /* já era */ }
  }
}
