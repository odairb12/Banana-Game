import React, { useState, useEffect } from 'react';
import { InputAction } from '../../game/types';
import { gameEngine } from '../../game/core/GameEngine';

type ControlSize = 'normal' | 'large' | 'xlarge';

export const TouchControls = () => {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [forceShowControls, setForceShowControls] = useState<boolean>(() => {
    return localStorage.getItem('banana_force_controls') === 'true';
  });
  const [btnSize, setBtnSize] = useState<ControlSize>(() => {
    return (localStorage.getItem('banana_btn_size') as ControlSize) || 'large';
  });
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      const touchCapable =
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth <= 1024;
      setIsTouchDevice(touchCapable);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const toggleForceShow = () => {
    const next = !forceShowControls;
    setForceShowControls(next);
    localStorage.setItem('banana_force_controls', String(next));
  };

  const changeSize = (size: ControlSize) => {
    setBtnSize(size);
    localStorage.setItem('banana_btn_size', size);
  };

  const shouldRender = isTouchDevice || forceShowControls;

  const handleAction = (action: InputAction, state: boolean) => {
    gameEngine.setAction(action, state);
  };

  // Dimensions configuration by preset size
  const sizeMap = {
    normal: {
      dpad: 'w-12 h-12 sm:w-14 sm:h-14 text-lg',
      fire: 'w-12 h-12 sm:w-14 sm:h-14 text-xs',
      jump: 'w-16 h-16 sm:w-20 sm:h-20 text-base',
      container: 'p-1.5 sm:p-2 gap-2',
      jumpText: 'text-xs sm:text-sm font-black',
      subText: 'text-[9px] font-bold opacity-80',
    },
    large: {
      dpad: 'w-14 h-14 sm:w-16 sm:h-16 text-xl',
      fire: 'w-14 h-14 sm:w-16 sm:h-16 text-sm',
      jump: 'w-20 h-20 sm:w-24 sm:h-24 text-lg',
      container: 'p-2 sm:p-3 gap-2.5 sm:gap-3',
      jumpText: 'text-sm sm:text-base font-black tracking-wider',
      subText: 'text-[10px] font-extrabold opacity-85',
    },
    xlarge: {
      dpad: 'w-16 h-16 sm:w-20 sm:h-20 text-2xl',
      fire: 'w-16 h-16 sm:w-18 sm:h-18 text-base',
      jump: 'w-24 h-24 sm:w-28 sm:h-28 text-xl',
      container: 'p-2.5 sm:p-4 gap-3 sm:gap-4',
      jumpText: 'text-base sm:text-lg font-black tracking-wider',
      subText: 'text-[11px] font-extrabold opacity-90',
    },
  }[btnSize];

  return (
    <>
      {/* Control Adjustment Toggle Bar (Top Right) */}
      <div className="absolute top-16 right-4 z-50 pointer-events-auto flex items-center gap-2">
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="flex items-center gap-1.5 bg-black/60 hover:bg-black/80 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-yellow-500/40 text-yellow-300 text-[11px] font-bold shadow-lg transition-all active:scale-95"
          title="Ajustar Tamanho e Posição do Botão de Pular"
        >
          <span>🎮</span>
          <span>AJUSTAR BOTÕES</span>
        </button>
      </div>

      {/* Control Settings Drawer */}
      {showSettings && (
        <div className="absolute top-28 right-4 z-50 pointer-events-auto bg-slate-900/95 border border-yellow-500/40 backdrop-blur-xl p-4 rounded-2xl shadow-2xl w-72 text-white space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h3 className="text-xs font-black text-yellow-400 uppercase tracking-wider flex items-center gap-1.5">
              <span>🦘</span>
              <span>Ajustar Botão de Pular & Controles</span>
            </h3>
            <button
              onClick={() => setShowSettings(false)}
              className="text-slate-400 hover:text-white text-xs px-1"
            >
              ✕
            </button>
          </div>

          {/* Size Selector */}
          <div>
            <label className="text-[11px] font-bold text-slate-300 block mb-1.5">
              Tamanho do Botão de PULAR:
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['normal', 'large', 'xlarge'] as ControlSize[]).map((size) => (
                <button
                  key={size}
                  onClick={() => changeSize(size)}
                  className={`py-1.5 text-[10px] font-bold rounded-lg border transition-all ${
                    btnSize === size
                      ? 'bg-yellow-500 border-yellow-400 text-black font-black shadow-md'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {size === 'normal' ? 'Médio' : size === 'large' ? 'Grande' : 'Gigante'}
                </button>
              ))}
            </div>
          </div>

          {/* Force Show Toggle */}
          <div className="flex items-center justify-between pt-1 border-t border-white/10">
            <span className="text-[11px] font-semibold text-slate-300">
              Exibir Botões na Tela (PC/Mouse):
            </span>
            <button
              onClick={toggleForceShow}
              className={`px-3 py-1 text-[10px] font-black rounded-lg transition-all ${
                forceShowControls
                  ? 'bg-emerald-500 text-black'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}
            >
              {forceShowControls ? 'ATIVADO' : 'DESATIVADO'}
            </button>
          </div>
        </div>
      )}

      {/* Main Touch / On-Screen Controls Layout */}
      {shouldRender && (
        <div className="absolute inset-x-0 bottom-0 z-40 p-3 sm:p-5 flex justify-between items-end pointer-events-none select-none pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)]">
          {/* Left Side: Movement D-Pad */}
          <div className={`flex pointer-events-auto bg-black/40 backdrop-blur-xl ${sizeMap.container} rounded-3xl border border-white/20 shadow-2xl`}>
            <ControlButton
              onState={(s) => handleAction(InputAction.MOVE_LEFT, s)}
              label="◀"
              size={sizeMap.dpad}
              color="bg-white/15 active:bg-white/35"
              textColor="text-white"
            />
            <ControlButton
              onState={(s) => handleAction(InputAction.MOVE_RIGHT, s)}
              label="▶"
              size={sizeMap.dpad}
              color="bg-white/15 active:bg-white/35"
              textColor="text-white"
            />
          </div>

          {/* Right Side: Action Cluster (FIRE + PROMINENT JUMP BUTTON) */}
          <div className={`flex items-end pointer-events-auto bg-black/40 backdrop-blur-xl ${sizeMap.container} rounded-3xl border border-white/20 shadow-2xl`}>
            {/* Fire Button */}
            <div className="flex flex-col items-center">
              <span className="text-[9px] font-extrabold text-amber-300/80 mb-0.5 tracking-wider uppercase">
                [SHIFT / F]
              </span>
              <ControlButton
                onState={(s) => handleAction(InputAction.FIRE, s)}
                label="🔥 ATIRAR"
                size={sizeMap.fire}
                color="bg-gradient-to-b from-amber-400 to-orange-600 active:from-amber-300 active:to-orange-500 border-amber-300/50 shadow-amber-500/30"
                textColor="text-amber-950 font-black"
              />
            </div>

            {/* HIGH-VISIBILITY PROMINENT JUMP BUTTON */}
            <div className="flex flex-col items-center -mt-4 sm:-mt-6">
              <span className="text-[10px] font-extrabold text-emerald-300 mb-0.5 tracking-widest uppercase flex items-center gap-1">
                <span>[ESPAÇO / W]</span>
              </span>
              <ControlButton
                onState={(s) => handleAction(InputAction.JUMP, s)}
                size={sizeMap.jump}
                color="bg-gradient-to-b from-emerald-300 via-emerald-400 to-teal-600 active:from-emerald-200 active:to-teal-500 border-emerald-200 shadow-emerald-400/60 ring-2 ring-emerald-400/40"
                textColor="text-emerald-950"
              >
                <div className="flex flex-col items-center justify-center leading-none drop-shadow">
                  <span className="text-xl sm:text-2xl font-black mb-0.5 transform transition-transform group-active:-translate-y-1">
                    ▲
                  </span>
                  <span className={sizeMap.jumpText}>PULAR</span>
                  <span className={sizeMap.subText}>JUMP</span>
                </div>
              </ControlButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface ControlButtonProps {
  onState: (state: boolean) => void;
  label?: string;
  children?: React.ReactNode;
  color?: string;
  textColor?: string;
  size?: string;
}

const ControlButton = ({
  onState,
  label,
  children,
  color = 'bg-white/15 active:bg-white/35',
  textColor = 'text-white',
  size = 'w-14 h-14 text-base'
}: ControlButtonProps) => {
  const [pressed, setPressed] = useState(false);

  const startPress = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if setPointerCapture fails on certain browsers
    }
    if (navigator.vibrate) {
      navigator.vibrate(10);
    }
    setPressed(true);
    onState(true);
  };

  const endPress = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore fallback
    }
    setPressed(false);
    onState(false);
  };

  return (
    <button
      onPointerDown={startPress}
      onPointerUp={endPress}
      onPointerCancel={endPress}
      onPointerLeave={endPress}
      className={`group relative ${size} ${color} ${textColor} backdrop-blur-md border rounded-2xl sm:rounded-3xl flex items-center justify-center font-bold tracking-wider select-none shadow-xl transition-all duration-75 active:scale-90 ${
        pressed ? 'scale-90 brightness-125 ring-4 ring-yellow-300' : 'scale-100 opacity-95 hover:opacity-100'
      } touch-none`}
    >
      {children || label}
    </button>
  );
};
