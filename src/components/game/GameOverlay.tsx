import { motion } from 'motion/react';
import React, { useState } from 'react';
import { GameStatus } from '../../game/types';
import { gameEngine } from '../../game/core/GameEngine';
import { levelManager } from '../../game/levels/LevelManager';

interface OverlayProps {
  status: GameStatus;
  score: number;
  level: number;
  onStart: () => void;
}

export const GameOverlay = ({ status, score, level, onStart }: OverlayProps) => {
  const [showLevelSelect, setShowLevelSelect] = useState(false);

  if (status === 'playing') return null;

  const handleSelectLevel = (lvl: number) => {
    setShowLevelSelect(false);
    gameEngine.startAtLevel(lvl);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-[100] flex items-center justify-center bg-emerald-950/90 backdrop-blur-xl p-6 overflow-y-auto"
    >
      <div className="max-w-3xl w-full text-center py-6">
        {status === 'idle' && !showLevelSelect && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
          >
            <h1 className="text-7xl md:text-8xl font-black tracking-tighter text-white mb-2 italic drop-shadow-2xl">
              BANANA<br />
              <span className="text-emerald-400">CHASE</span>
            </h1>
            <p className="text-white/60 font-bold uppercase tracking-[0.4em] mb-8 text-sm">
              10 Stages of Jungle Hazards • Defeat Enemies • Defeat Gorilla King
            </p>
            
            <div className="grid grid-cols-3 gap-4 mb-8 max-w-md mx-auto">
              <ControlTip label="Move" keys="A / D" />
              <ControlTip label="Jump" keys="W / SP" />
              <ControlTip label="Fire" keys="F" />
            </div>

            <div className="flex flex-wrap justify-center gap-4">
              <PlayButton onClick={onStart}>Start Stage 1</PlayButton>
              <button
                onClick={() => setShowLevelSelect(true)}
                className="px-8 py-5 bg-black/40 hover:bg-black/60 text-emerald-400 font-black rounded-2xl border border-emerald-500/30 transition-all hover:scale-105 active:scale-95 text-lg uppercase tracking-wider"
              >
                Select Stage (1-10)
              </button>
            </div>
          </motion.div>
        )}

        {(status === 'idle' || showLevelSelect) && showLevelSelect && (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full"
          >
            <h2 className="text-4xl font-black text-white italic tracking-tight mb-2">STAGE SELECT</h2>
            <p className="text-xs font-bold text-emerald-400 uppercase tracking-widest mb-6">Choose any stage to play</p>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
              {Array.from({ length: 10 }).map((_, idx) => {
                const stageNum = idx + 1;
                const info = levelManager.getLevelInfo(stageNum);
                const isBoss = stageNum === 10;

                return (
                  <button
                    key={stageNum}
                    onClick={() => handleSelectLevel(stageNum)}
                    className={`p-3 rounded-xl border text-left transition-all hover:scale-105 active:scale-95 flex flex-col justify-between h-28 relative overflow-hidden ${
                      isBoss 
                        ? 'bg-red-950/60 border-red-500/50 hover:bg-red-900/80' 
                        : 'bg-black/40 border-white/10 hover:border-emerald-400/50 hover:bg-emerald-900/30'
                    }`}
                  >
                    <div>
                      <div className={`text-xs font-black uppercase tracking-widest ${isBoss ? 'text-red-400' : 'text-emerald-400'}`}>
                        Stage {stageNum}
                      </div>
                      <div className="text-sm font-bold text-white leading-snug line-clamp-2">
                        {info.name}
                      </div>
                    </div>
                    <div className="text-[10px] text-white/50 truncate">
                      {info.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setShowLevelSelect(false)}
              className="text-xs font-black text-white/60 hover:text-white uppercase tracking-widest px-6 py-2 bg-black/30 rounded-lg border border-white/10"
            >
              Back
            </button>
          </motion.div>
        )}

        {status === 'gameOver' && !showLevelSelect && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            <h2 className="text-7xl font-black text-white mb-4 italic tracking-tight">GAME OVER</h2>
            <div className="flex justify-center gap-12 mb-8">
              <Stat label="Final Score" value={score.toString().padStart(6, '0')} />
              <Stat label="Stage Reached" value={`Stage ${level}`} />
            </div>
            <div className="flex flex-wrap justify-center gap-4">
              <PlayButton onClick={onStart}>Try Again</PlayButton>
              <button
                onClick={() => setShowLevelSelect(true)}
                className="px-8 py-5 bg-black/40 hover:bg-black/60 text-emerald-400 font-black rounded-2xl border border-emerald-500/30 transition-all hover:scale-105 text-lg uppercase tracking-wider"
              >
                Select Stage
              </button>
            </div>
          </motion.div>
        )}

        {status === 'win' && !showLevelSelect && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            <h2 className="text-7xl font-black text-yellow-400 mb-2 italic tracking-tight">VICTORY!</h2>
            <p className="text-white font-bold uppercase tracking-widest mb-8">All 10 Stages Cleared • Gorilla King Defeated!</p>
            <div className="flex justify-center gap-12 mb-8">
              <Stat label="Total Score" value={score.toString().padStart(6, '0')} />
            </div>
            <div className="flex flex-wrap justify-center gap-4">
              <PlayButton onClick={onStart}>Play Again</PlayButton>
              <button
                onClick={() => setShowLevelSelect(true)}
                className="px-8 py-5 bg-black/40 hover:bg-black/60 text-emerald-400 font-black rounded-2xl border border-emerald-500/30 transition-all hover:scale-105 text-lg uppercase tracking-wider"
              >
                Stage Select
              </button>
            </div>
          </motion.div>
        )}

        {status === 'loading' && (
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
            <div className="text-emerald-400 font-black uppercase tracking-widest text-xs">
              Synchronizing Assets...
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

const ControlTip = ({ label, keys }: { label: string; keys: string }) => (
  <div className="bg-black/20 p-4 rounded-2xl border border-white/5">
    <div className="text-[10px] font-black text-emerald-500 uppercase mb-1">{label}</div>
    <div className="text-sm font-black text-white">{keys}</div>
  </div>
);

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="text-center">
    <div className="text-xs font-black text-emerald-500 uppercase tracking-widest mb-1">{label}</div>
    <div className="text-4xl font-black text-white italic">{value}</div>
  </div>
);

const PlayButton = ({ children, onClick }: { children: React.ReactNode; onClick: () => void }) => (
  <button
    onClick={onClick}
    className="group relative px-10 py-5 bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black rounded-2xl transition-all transform hover:scale-105 active:scale-95 shadow-[0_20px_50px_rgba(52,211,153,0.3)] text-xl uppercase tracking-widest overflow-hidden"
  >
    <span className="relative z-10">{children}</span>
    <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
  </button>
);
