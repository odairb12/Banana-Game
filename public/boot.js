// Diagnóstico pré-bundle do Banana Chase 3D: registra etapa, erros e
// watchdog. Nunca tela branca muda.
//
// Arquivo externo (antes era <script> inline no index.html) para a CSP
// poder ser script-src 'self' sem 'unsafe-inline' nem hash frágil.
// Carregado de forma síncrona no <head>, antes do bundle do jogo, para
// capturar também a falha de carregamento do próprio bundle.
window.__bananaLogs = window.__bananaLogs || [];
window.__bananaBootStep = 'html:boot.js';
window.__bananaLog = function (level, event, data) {
  window.__bananaLogs.push({ t: Math.round(performance.now()), level: level, event: event, data: data });
  console[level === 'error' ? 'error' : 'log']('[banana] ' + event, data || '');
};
window.__bananaLog('info', 'boot:html:boot.js', { href: location.href, ua: navigator.userAgent, viewport: [innerWidth, innerHeight] });
addEventListener('error', function (e) {
  var t = e.target;
  if (t && t !== window && (t.src || t.href)) window.__bananaLog('error', 'resource:failed', t.src || t.href);
  else if (e.message) window.__bananaLog('error', 'window.onerror:pre-bundle', e.message + ' @ ' + (e.filename || '') + ':' + (e.lineno || ''));
}, true);
setTimeout(function () {
  if (window.__bananaBooted) return;
  var el = document.getElementById('banana-loading');
  if (!el) return;
  el.innerHTML = '🍌 O jogo demorou para abrir.<br><small>Última etapa: ' + (window.__bananaBootStep || '?') + '</small><br><br>' +
    '<button id="banana-reload-boot" style="padding:12px 18px;border-radius:12px;border:0;background:#facc15;font-weight:800">Recarregar</button> ' +
    '<a href="?debug=1" style="color:#fef08a;font-weight:800">Abrir com diagnóstico</a>' +
    '<pre style="text-align:left;white-space:pre-wrap;font-size:11px;max-height:35vh;overflow:auto;background:#0008;padding:10px;border-radius:10px">' +
    window.__bananaLogs.map(function (l) { return l.t + 'ms [' + l.level + '] ' + l.event + ' ' + (l.data ? JSON.stringify(l.data) : ''); }).join('\n').replace(/</g, '&lt;') + '</pre>';
  // Sem onclick inline (CSP script-src 'self' bloquearia): liga aqui.
  var btn = document.getElementById('banana-reload-boot');
  if (btn) btn.addEventListener('click', function () { location.reload(); });
}, 10000);
