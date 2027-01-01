import { useCallback, useEffect, useState } from 'react';
import { BUILD, VERSION, checkUpdate, type Update } from './version.ts';

/** Versão em uso e botão de atualizar. Confere ao abrir e ao voltar para a aba. */
export default function UpdateBox({ note }: { note?: string }) {
  const [state, setState] = useState<Update['status'] | 'checking'>('checking');
  const [next, setNext] = useState('');
  const check = useCallback(async () => {
    setState('checking');
    const result = await checkUpdate();
    if (result.status === 'new') setNext(result.version);
    setState(result.status);
  }, []);

  useEffect(() => {
    void check();
    const onShow = () => { if (!document.hidden) void check(); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [check]);

  return (
    <div className="flex flex-col items-center gap-1">
      {state === 'new' && (
        <button onClick={() => location.reload()}
          className="rounded-full border-b-4 border-sky-700 bg-sky-300 px-5 py-2 text-sm font-black text-sky-950 active:translate-y-0.5">
          ⬆ Atualizar para {next === VERSION ? 'a versão nova' : `a versão ${next}`}{note ? ` (${note})` : ''}
        </button>
      )}
      <button onClick={() => void check()} aria-live="polite"
        className="rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white">
        Versão {VERSION} · {BUILD} ·{' '}
        {state === 'checking' ? 'conferindo…' : state === 'current' ? 'atualizado ✓' : state === 'new' ? 'há versão nova' : 'verificar atualização'}
      </button>
    </div>
  );
}
