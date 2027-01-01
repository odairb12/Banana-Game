// Banana Chase: Sem Casca. Telas, botões e avisos; o jogo está em engine.ts.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { checkWebGL } from '../debug';
import { Engine, SKINS, type Hud, type Screen } from './engine';
import UpdateBox from './UpdateBox';
import { formatTime, readDaily, shareText, todayKey } from './daily';
import { DIFFICULTIES, readDifficulty, type Difficulty } from './difficulty';
import { LEVELS } from './courses';
import { LAST_LEVEL, readProgress, type Hand } from './session';
import { touchFromPointers, type TouchAction } from './physics';

const EMPTY_HUD: Hud = {
  level: 1, name: '', message: '', reason: '', layers: 3, bananas: 0, score: 0, stage: 'Verde', ripeness: 0,
  progress: 0, stars: 3, bossHp: 0, bossMax: 0, powers: [], nearDoor: false, nearRobot: false, side: false,
  daily: null, time: 0,
};
const HAND_ICON: Record<Hand, string> = { pedra: '✊', papel: '✋', tesoura: '✌️' };
const read = (key: string, fallback: string) => {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
};
const write = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { /* sem armazenamento */ }
};

export default function Game() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [screen, setScreenState] = useState<Screen>('menu');
  const screenRef = useRef<Screen>('menu');
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [board, setBoard] = useState(() => read('banana-hud', '0') === '1');
  const [skin, setSkin] = useState(() => Number(read('banana-skin', '0')) || 0);
  const [shared, setShared] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>(() => readDifficulty({ getItem: (key) => read(key, '') || null }));
  const [active, setActive] = useState<Set<TouchAction>>(new Set());
  const [rps, setRps] = useState<{ mine: Hand; robot: Hand; outcome: 'win' | 'lose' | 'draw'; points: number } | null>(null);

  const setScreen = (s: Screen) => { screenRef.current = s; setScreenState(s); };

  useEffect(() => {
    if (!mountRef.current) return;
    if (!checkWebGL().hasGL) { setFailed(true); return; }
    let engine: Engine;
    try {
      engine = new Engine(mountRef.current, {
        onHud: setHud,
        onScreen: setScreen,
        getScreen: () => screenRef.current,
        accent: () => (SKINS[Number(read('banana-skin', '0'))] ?? SKINS[0]).accent,
      });
    } catch (error) {
      console.error(error);
      setFailed(true);
      return;
    }
    engineRef.current = engine;
    setMuted(engine.audio.muted);
    const params = new URLSearchParams(location.search);
    if (params.get('play') === '1') {
      engine.play(Math.min(LAST_LEVEL, Math.max(1, Number(params.get('level')) || 1)));
    }
    return () => { engineRef.current = null; engine.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cada dedo é um ponteiro: deslizar troca de botão, soltar limpa só o dele.
  const pointers = useRef(new Map<number, TouchAction>());
  const sync = () => {
    const actions = [...pointers.current.values()];
    engineRef.current?.setTouch(touchFromPointers(actions));
    setActive(new Set(actions));
  };
  const actionAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y)?.closest('[data-action]')?.getAttribute('data-action') ?? null) as TouchAction | null;
  const onPointerDown = (e: ReactPointerEvent) => {
    const a = actionAt(e.clientX, e.clientY);
    if (a) { pointers.current.set(e.pointerId, a); sync(); }
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    const a = actionAt(e.clientX, e.clientY);
    if (a && a !== pointers.current.get(e.pointerId)) { pointers.current.set(e.pointerId, a); sync(); }
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    if (pointers.current.delete(e.pointerId)) sync();
  };
  useEffect(() => {
    if (screen !== 'playing') { pointers.current.clear(); setActive(new Set()); }
  }, [screen]);
  useEffect(() => {
    const clear = () => { pointers.current.clear(); sync(); };
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => { window.removeEventListener('blur', clear); document.removeEventListener('visibilitychange', clear); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const engine = () => engineRef.current;
  const toggleMute = () => {
    const e = engine(); if (!e) return;
    e.audio.ensure();
    e.audio.setMuted(!e.audio.muted);
    setMuted(e.audio.muted);
  };
  const toggleBoard = () => { write('banana-hud', board ? '0' : '1'); setBoard(!board); };
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };
  const chooseDifficulty = (id: Difficulty) => { setDifficulty(id); engine()?.setDifficulty(id); };
  const playDaily = () => { setRps(null); setShared(''); engine()?.playDaily(todayKey()); };
  const share = async (date: string) => {
    const name = DIFFICULTIES.find((d) => d.id === difficulty)?.name ?? 'Normal';
    const text = shareText(readDaily(window.localStorage, date), name, location.origin);
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setShared('Copiado! Cole onde quiser.'); }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setShared(text);
    }
  };
  const play = (level: number) => { setRps(null); engine()?.play(level); };

  if (failed) {
    return (
      <div className="grid h-dvh w-full place-items-center bg-emerald-950 px-6 text-center text-amber-100">
        <div className="max-w-md">
          <div className="text-6xl">🍌</div>
          <h1 className="mt-2 text-2xl font-black">Não deu para abrir o 3D neste aparelho</h1>
          <p className="mt-2 font-semibold">Feche outras abas e recarregue. Se continuar, atualize o navegador ou abra em outro celular ou computador.</p>
          <button onClick={() => location.reload()} className="mt-5 rounded-full bg-yellow-400 px-8 py-3 font-black text-yellow-950">Recarregar</button>
        </div>
      </div>
    );
  }

  // Ler o progresso só no menu: durante o jogo a tela se redesenha várias vezes por segundo.
  const progress = screen === 'menu' ? readProgress(window.localStorage) : null;
  const robot = engine()?.robotState();

  const pad = (action: TouchAction, label: string, name: string, cls: string) => (
    <button
      data-action={action}
      aria-label={name}
      className={`pointer-events-auto flex select-none items-center justify-center rounded-full border-2 font-black ${cls} ${
        active.has(action) ? 'scale-95 border-yellow-100 bg-yellow-400 text-yellow-950' : 'border-white/70 bg-black/55 text-white'
      }`}
      style={{ touchAction: 'none', WebkitTapHighlightColor: 'transparent' }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );

  return (
    <div
      className="relative h-dvh min-h-dvh w-full overflow-hidden bg-sky-300 font-sans"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ touchAction: 'none' }}
    >
      <div ref={mountRef} className="absolute inset-0" />

      {screen !== 'menu' && (
        <div className="pointer-events-none absolute inset-x-0 top-0 px-3" style={{ paddingTop: 'max(10px, env(safe-area-inset-top))' }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {board && (
                <div className="rounded-2xl bg-black/60 px-3 py-2 text-white">
                  <div className="text-xs font-bold uppercase tracking-wider">{hud.side || hud.daily ? hud.name : `Fase ${hud.level}/${LAST_LEVEL}`}</div>
                  <div className="text-lg font-black leading-tight">{hud.score} pts · 🍌 {hud.bananas}</div>
                  <div className="text-sm font-bold">Cascas {'●'.repeat(hud.layers)}{'○'.repeat(Math.max(0, 3 - hud.layers))} · {hud.stage}</div>
                  <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-white/30">
                    <div className="h-full bg-gradient-to-r from-lime-400 via-yellow-300 to-amber-700" style={{ width: `${Math.round(hud.ripeness * 100)}%` }} />
                  </div>
                  <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-white/30">
                    <div className="h-full bg-sky-300" style={{ width: `${Math.round(hud.progress * 100)}%` }} />
                  </div>
                </div>
              )}
              {hud.powers.length > 0 && (
                <div className="mt-1 flex gap-1">
                  {hud.powers.map((p) => (
                    <span key={p.id} className="rounded-full bg-yellow-400 px-2 py-0.5 text-sm font-black text-yellow-950">
                      {p.icon}{p.left < 900 ? ` ${Math.ceil(p.left)}s` : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button aria-label="Pausar" onClick={() => setScreen('paused')}
              className="pointer-events-auto h-11 w-11 shrink-0 rounded-full border-2 border-white/70 bg-black/55 font-black text-white">II</button>
          </div>
          {hud.bossMax > 0 && (
            <div className="mx-auto mt-1 w-[min(380px,70vw)] rounded-xl bg-black/60 px-3 py-1.5">
              <div className="text-center text-xs font-black uppercase tracking-widest text-white">Rei podre {hud.bossHp}/{hud.bossMax}</div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/25">
                <div className="h-full bg-gradient-to-r from-red-500 to-orange-400" style={{ width: `${(hud.bossHp / hud.bossMax) * 100}%` }} />
              </div>
            </div>
          )}
          {screen === 'playing' && hud.message && (
            <div role="status" className="mx-auto mt-2 w-fit max-w-[min(92vw,560px)] rounded-2xl bg-black/65 px-4 py-2 text-center font-bold text-white">
              {hud.message}
            </div>
          )}
        </div>
      )}

      {screen === 'playing' && (hud.nearDoor || hud.nearRobot) && (
        <button
          onClick={() => engine()?.interact()}
          className="absolute left-1/2 -translate-x-1/2 rounded-full border-b-4 border-amber-600 bg-yellow-400 px-5 py-3 font-black text-yellow-950 shadow-xl"
          style={{ bottom: 'max(120px, calc(env(safe-area-inset-bottom) + 110px))' }}
        >
          {hud.nearDoor ? (hud.side ? '🚪 Voltar para a fase' : '🚪 Abrir a despensa') : '🤖 Falar com o B.O.L.A.'}
        </button>
      )}

      {screen === 'playing' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between"
          style={{
            paddingLeft: 'max(16px, env(safe-area-inset-left))',
            paddingRight: 'max(16px, env(safe-area-inset-right))',
            paddingBottom: 'max(20px, env(safe-area-inset-bottom))',
          }}>
          <div className="flex gap-2 landscape:gap-3">
            {pad('left', '◀', 'Andar para a esquerda', 'h-16 w-16 text-2xl landscape:h-[72px] landscape:w-[72px]')}
            {pad('right', '▶', 'Andar para a direita', 'h-16 w-16 text-2xl landscape:h-[72px] landscape:w-[72px]')}
          </div>
          <div className="flex items-end gap-2 landscape:gap-3">
            {pad('peel', 'CASCA', 'Soltar casca', 'mb-1 h-16 w-16 text-xs')}
            {pad('jump', 'PULAR', 'Pular', 'h-[76px] w-[76px] text-sm landscape:h-[84px] landscape:w-[84px]')}
          </div>
        </div>
      )}

      {progress && (
        <div className="absolute inset-0 overflow-y-auto bg-emerald-950/45" style={{ touchAction: 'pan-y' }}>
          <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center gap-4 px-4 py-14 landscape:grid landscape:grid-cols-2 landscape:content-center landscape:gap-6 landscape:py-3">
            <div className="flex flex-col items-center text-center">
              <h1 className="text-5xl font-black italic leading-none tracking-tight text-white drop-shadow-[0_4px_0_rgba(0,0,0,0.45)] landscape:text-4xl">
                BANANA <span className="text-yellow-300">CHASE</span>
              </h1>
              <div className="mt-2 rounded-full bg-black/60 px-4 py-1 text-lg font-black text-yellow-300">Sem Casca</div>
              <button onClick={() => play(progress.unlocked)}
                className="mt-3 rounded-full border-b-[6px] border-amber-600 bg-yellow-400 px-10 py-3 text-2xl font-black text-yellow-950 shadow-2xl active:translate-y-1">
                ▶ JOGAR
              </button>
              <div role="group" aria-label="Dificuldade" className="mt-3 flex gap-1 rounded-full bg-black/65 p-1">
                {DIFFICULTIES.map((d) => (
                  <button key={d.id} aria-pressed={difficulty === d.id} onClick={() => chooseDifficulty(d.id)}
                    className={`rounded-full px-4 py-2 text-sm font-black ${difficulty === d.id ? 'bg-yellow-400 text-yellow-950' : 'text-white'}`}>
                    {d.name}
                  </button>
                ))}
              </div>
              <p className="mt-1 max-w-xs rounded-xl bg-black/65 px-3 py-1 text-xs font-semibold text-white">
                {DIFFICULTIES.find((d) => d.id === difficulty)?.hint}
              </p>
              <ul className="mt-3 max-w-sm rounded-2xl bg-black/65 px-4 py-2 text-left text-sm font-semibold leading-snug text-white">
                <li>A casca é sua vida. Sem casca, um golpe e você vira vitamina.</li>
                <li>CASCA derruba bicho, faz o abacaxi escorregar e dá um pulo no ar.</li>
                <li>Verde quebra caixa, madura pula mais, pintada corre e pontua x3.</li>
                <li>Casca no chão derruba qualquer um. Chute a melancia, bata na panela.</li>
              </ul>
            </div>
            <div className="flex flex-col items-center gap-3">
              <button onClick={playDaily}
                className="rounded-2xl border-b-4 border-fuchsia-900 bg-fuchsia-600 px-6 py-2 text-center font-black text-white shadow-xl active:translate-y-0.5">
                📅 Desafio do dia
                <span className="block text-xs font-bold">
                  {(() => {
                    const today = readDaily(window.localStorage, todayKey());
                    return today.best === null ? 'Uma cozinha nova por dia' : `Seu melhor hoje: ${formatTime(today.best)} ${'★'.repeat(today.stars)}`;
                  })()}
                </span>
              </button>
              <div className="grid grid-cols-5 gap-2">
                {LEVELS.slice(0, LAST_LEVEL).map((level, i) => {
                  const n = i + 1;
                  const open = n <= progress.unlocked;
                  return (
                    <button key={n} disabled={!open} onClick={() => play(n)} aria-label={`Fase ${n}: ${level.name}`} title={level.name}
                      className={`h-12 w-12 rounded-2xl border-2 font-black ${open ? (n > 10 ? 'border-indigo-200 bg-indigo-900 text-white' : 'border-white bg-white text-emerald-900') : 'border-white/30 bg-black/65 text-white/80'}`}>
                      <div className="text-lg leading-none">{open ? n : '🔒'}</div>
                      <div className="text-[11px] leading-tight text-amber-700">{'★'.repeat(progress.stars[i])}</div>
                    </button>
                  );
                })}
              </div>
              <div className="flex max-w-sm flex-wrap justify-center gap-2">
                {SKINS.map((s, i) => {
                  const ok = progress.total >= s.need;
                  return (
                    <button key={s.name} disabled={!ok}
                      onClick={() => { setSkin(i); write('banana-skin', String(i)); engine()?.refreshSkin(); }}
                      className={`rounded-full border-2 px-3 py-1.5 text-sm font-black ${
                        skin === i ? 'border-yellow-100 bg-yellow-400 text-yellow-950' : 'border-white/50 bg-black/65 text-white'
                      }`}>
                      {ok ? s.name : `🔒 ${s.need} 🍌`}
                    </button>
                  );
                })}
              </div>
              <p className="rounded-xl bg-black/65 px-3 py-1 text-center text-xs font-semibold text-white">
                Teclado: setas ou A/D · Espaço pula · X solta casca · E abre · P pausa
              </p>
              <UpdateBox />
            </div>
          </div>
          <div className="absolute right-3 top-3 flex gap-2" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
            <button aria-label="Som" onClick={toggleMute} className="h-11 w-11 rounded-full border-2 border-white/60 bg-black/55 text-white">{muted ? '🔇' : '🔊'}</button>
            <button aria-label="Tela cheia" onClick={fullscreen} className="h-11 w-11 rounded-full border-2 border-white/60 bg-black/55 text-white">⛶</button>
          </div>
        </div>
      )}

      {screen === 'paused' && (
        <Overlay title="Pausa">
          <MenuBtn onClick={() => setScreen('playing')}>▶ Continuar</MenuBtn>
          <MenuBtn onClick={() => engine()?.restart()}>↻ Recomeçar a fase</MenuBtn>
          <MenuBtn onClick={toggleBoard}>{board ? '📊 Placar ligado' : '📊 Placar desligado'}</MenuBtn>
          <MenuBtn onClick={toggleMute}>{muted ? '🔇 Som desligado' : '🔊 Som ligado'}</MenuBtn>
          <MenuBtn onClick={() => engine()?.toMenu()}>🏠 Menu</MenuBtn>
          <UpdateBox note="a fase recomeça" />
        </Overlay>
      )}
      {screen === 'clear' && hud.daily && (
        <Overlay title="Desafio feito!">
          <p className="text-4xl text-yellow-300" aria-label={`${hud.stars} estrelas`}>{'★'.repeat(hud.stars)}{'☆'.repeat(3 - hud.stars)}</p>
          <p className="text-2xl font-black text-white">{formatTime(hud.time)}</p>
          <MenuBtn onClick={() => void share(hud.daily!)}>📤 Mandar meu placar</MenuBtn>
          {shared && <p role="status" className="max-w-xs whitespace-pre-line text-center text-sm font-bold text-yellow-200">{shared}</p>}
          <MenuBtn onClick={() => { setShared(''); engine()?.restart(); }}>↻ Bater meu tempo</MenuBtn>
          <MenuBtn onClick={() => engine()?.toMenu()}>🏠 Menu</MenuBtn>
        </Overlay>
      )}
      {screen === 'clear' && !hud.daily && (
        <Overlay title={hud.level < LAST_LEVEL ? 'Pegou!' : 'Ninguém quer virar vitamina'}>
          {hud.level >= LAST_LEVEL && (
            <p className="max-w-sm text-center font-bold text-white">
              O abacaxi não fugia de você: fugia do liquidificador. Os dois saíram inteiros da fábrica. Fim.
            </p>
          )}
          <p className="text-4xl text-yellow-300" aria-label={`${hud.stars} estrelas`}>{'★'.repeat(hud.stars)}{'☆'.repeat(3 - hud.stars)}</p>
          <p className="font-bold text-white">Terminou {hud.stage.toLowerCase()} · {hud.score} pts · 🍌 {hud.bananas}</p>
          {hud.level < LAST_LEVEL && <MenuBtn onClick={() => engine()?.next()}>▶ Próxima fase</MenuBtn>}
          <MenuBtn onClick={() => engine()?.restart()}>↻ Jogar de novo</MenuBtn>
          <MenuBtn onClick={() => engine()?.toMenu()}>🏠 Menu</MenuBtn>
        </Overlay>
      )}
      {screen === 'over' && (
        <Overlay title={hud.reason === 'Passou do ponto.' ? 'Passou do ponto' : 'Virou vitamina'}>
          <p className="max-w-sm text-center font-bold text-white">{hud.reason} {hud.score} pts · 🍌 {hud.bananas}</p>
          <MenuBtn onClick={() => engine()?.resumeCheckpoint()}>▶ Voltar do checkpoint</MenuBtn>
          <MenuBtn onClick={() => engine()?.restart()}>↻ Recomeçar a fase</MenuBtn>
          <MenuBtn onClick={() => engine()?.toMenu()}>🏠 Menu</MenuBtn>
        </Overlay>
      )}
      {screen === 'robot' && (
        <Overlay title="🤖 B.O.L.A.">
          <p className="max-w-sm text-center font-bold text-white">
            Oi, banana! Quer um passeio na Lua ou uma partida de pedra, papel e tesoura?
          </p>
          {robot?.moon
            ? <p className="font-bold text-yellow-200">O foguete já voou nesta fase.</p>
            : <MenuBtn onClick={() => engine()?.goMoon()}>🌙 Ir para a Lua</MenuBtn>}
          <MenuBtn onClick={() => { setRps(null); setScreen('rps'); }}>✊ Pedra, papel, tesoura</MenuBtn>
          <MenuBtn onClick={() => setScreen('playing')}>👋 Tchau</MenuBtn>
        </Overlay>
      )}
      {screen === 'rps' && (
        <Overlay title="Pedra, papel, tesoura">
          {rps ? (
            <p className="text-center text-xl font-black text-white">
              Você {HAND_ICON[rps.mine]} × {HAND_ICON[rps.robot]} B.O.L.A.<br />
              {rps.outcome === 'draw' ? 'Empate. De novo?' : rps.outcome === 'lose' ? 'B.O.L.A. venceu.' : rps.points ? `Você venceu! +${rps.points} pts` : 'Você venceu! O prêmio desta fase já saiu.'}
            </p>
          ) : <p className="font-bold text-white">Escolha sua jogada. O prêmio sai uma vez por fase.</p>}
          <div className="flex gap-3">
            {(Object.keys(HAND_ICON) as Hand[]).map((hand) => (
              <button key={hand} aria-label={hand}
                onClick={() => { const r = engine()?.rps(hand); if (r) setRps({ mine: hand, ...r }); }}
                className="h-20 w-20 rounded-3xl border-b-[6px] border-slate-300 bg-white text-4xl shadow-xl active:translate-y-1">
                {HAND_ICON[hand]}
              </button>
            ))}
          </div>
          <MenuBtn onClick={() => setScreen('playing')}>Voltar ao jogo</MenuBtn>
        </Overlay>
      )}
    </div>
  );
}

function Overlay({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-y-auto bg-emerald-950/75" style={{ touchAction: 'pan-y' }}>
      <div className="flex min-h-full flex-col items-center justify-center gap-3 px-4 py-4 landscape:gap-2">
        <h2 className="text-center text-3xl font-black italic text-white drop-shadow">{title}</h2>
        {children}
      </div>
    </div>
  );
}
function MenuBtn({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="w-[min(320px,86vw)] rounded-full border-b-[5px] border-amber-600 bg-yellow-400 px-6 py-3 text-lg font-black text-yellow-950 shadow-xl active:translate-y-1 active:border-b-2 landscape:py-2">
      {children}
    </button>
  );
}
