// Diagnóstico do Banana Chase 3D: boot log + captura de erros + overlay ?debug=1.
// Objetivo: nunca tela branca muda — qualquer falha vira mensagem legível e copiável.
type Entry = { t: number; level: string; event: string; data?: unknown };
const w = window as any;
w.__bananaLogs ??= [];
const logs: Entry[] = w.__bananaLogs;
export const debugEnabled = () =>
  new URLSearchParams(location.search).has('debug') || (() => { try { return localStorage.getItem('banana-debug') === '1'; } catch { return false; } })();

export function blog(level: 'info' | 'warn' | 'error', event: string, data?: unknown) {
  const e: Entry = { t: Math.round(performance.now()), level, event, data };
  logs.push(e); if (logs.length > 120) logs.shift();
  (console as any)[level === 'info' ? 'log' : level](`[banana ${e.t}ms] ${event}`, data ?? '');
  try { localStorage.setItem('banana-debug-last', JSON.stringify(logs.slice(-40))); } catch { /* sem storage */ }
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
    `Banana Chase 3D — diagnóstico`,
    `URL: ${location.href}`,
    `UA: ${navigator.userAgent}`,
    `Viewport: ${innerWidth}x${innerHeight} DPR ${devicePixelRatio}`,
    `Última etapa: ${w.__bananaBootStep ?? '?'} booted=${!!w.__bananaBooted}`,
    `WebGL: ${JSON.stringify(w.__bananaWebGL ?? null)}`,
    ...logs.map((l) => `${l.t}ms [${l.level}] ${l.event} ${l.data !== undefined ? safe(l.data) : ''}`),
  ].join('\n');
}
const safe = (v: unknown) => { try { return typeof v === 'string' ? v : JSON.stringify(v); } catch { return String(v); } };

export function showFatal(title: string, detail: string) {
  blog('error', `fatal:${title}`, detail);
  let box = document.getElementById('banana-fatal');
  if (!box) {
    box = document.createElement('div'); box.id = 'banana-fatal';
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#022c22;color:#fef9c3;font-family:system-ui,sans-serif;padding:20px';
    document.body.appendChild(box);
  }
  box.innerHTML = `<div style="max-width:560px;width:100%">
    <h1 style="font-size:22px;margin:0 0 8px">🍌 ${title}</h1>
    <p style="white-space:pre-wrap;word-break:break-word;font-size:13px;opacity:.9">${detail.replace(/</g, '&lt;')}</p>
    <p style="font-size:12px;opacity:.7">Etapa: ${w.__bananaBootStep ?? '?'} · ${innerWidth}x${innerHeight}</p>
    <button id="banana-reload" style="padding:12px 18px;border-radius:12px;border:0;background:#facc15;font-weight:800">Recarregar</button>
    <button id="banana-copy" style="padding:12px 18px;border-radius:12px;border:0;background:#14532d;color:#fef9c3;font-weight:800;margin-left:8px">Copiar diagnóstico</button>
    <pre id="banana-diag" style="display:none;white-space:pre-wrap;font-size:11px;max-height:40vh;overflow:auto;background:#0008;padding:10px;border-radius:10px"></pre></div>`;
  document.getElementById('banana-reload')!.onclick = () => location.reload();
  document.getElementById('banana-copy')!.onclick = async () => {
    const pre = document.getElementById('banana-diag')!; pre.style.display = 'block'; pre.textContent = diagText();
    try { await navigator.clipboard.writeText(diagText()); } catch { /* mostra na tela */ }
  };
}

let installed = false;
export function installDebug() {
  if (installed) return; installed = true;
  bootStep('debug:installed', { href: location.href, ua: navigator.userAgent, viewport: [innerWidth, innerHeight], dpr: devicePixelRatio });
  addEventListener('error', (e: any) => {
    const target = e.target as any;
    if (target && target !== window && (target.src || target.href)) {
      showFatal('Um arquivo do jogo não carregou', `Falha ao carregar: ${target.src || target.href}\nTente recarregar (pode ser cache de versão antiga).`);
    } else if (e.message) {
      blog('error', 'window.onerror', { message: e.message, file: e.filename, line: e.lineno, stack: e.error?.stack?.slice(0, 600) });
      if (!w.__bananaBooted) showFatal('O jogo travou ao abrir', `${e.message}\n${e.error?.stack?.slice(0, 600) ?? ''}`);
    }
  }, true);
  addEventListener('unhandledrejection', (e: any) => {
    blog('error', 'unhandledrejection', String(e.reason?.stack ?? e.reason).slice(0, 600));
    if (!w.__bananaBooted) showFatal('O jogo travou ao abrir', String(e.reason?.message ?? e.reason));
  });
  renderDebug();
}

function renderDebug() {
  if (!debugEnabled()) return;
  let panel = document.getElementById('banana-debug-panel');
  if (!panel) {
    panel = document.createElement('div'); panel.id = 'banana-debug-panel';
    panel.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9998;max-width:min(92vw,460px);max-height:45vh;overflow:auto;background:#000c;color:#a7f3d0;font:11px monospace;padding:10px;border-radius:10px;pointer-events:none;white-space:pre-wrap';
    document.body?.appendChild(panel);
  }
  panel.textContent = diagText();
}

export function checkWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const gl: any = canvas.getContext('webgl2') || canvas.getContext('webgl');
    const ext = gl?.getExtension?.('WEBGL_debug_renderer_info');
    const info = {
      webgl2: !!canvas.getContext('webgl2'), hasGL: !!gl,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter?.(gl.RENDERER),
      maxTexture: gl?.getParameter?.(gl.MAX_TEXTURE_SIZE),
    };
    w.__bananaWebGL = info; blog(info.hasGL ? 'info' : 'error', 'webgl:check', info);
    return info;
  } catch (err) { blog('error', 'webgl:check-failed', String(err)); return { webgl2: false, hasGL: false }; }
}
