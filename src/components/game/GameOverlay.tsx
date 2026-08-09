import { motion } from 'motion/react';
import React from 'react';
import { GameStatus, InputAction } from '../../game/types';
import { gameEngine } from '../../game/core/GameEngine';

interface OverlayProps {
  status: GameStatus;
  score: number;
  level: number;
  onStart: () => void;
}

export const GameOverlay = ({ status, score, level, onStart }: OverlayProps) => {
  if (status === 'playing') return null;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-[100] flex items-center justify-center bg-emerald-950/90 backdrop-blur-xl p-6"
    >
      <div className="max-w-2xl w-full text-center">
        {status === 'idle' && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
          >
            <h1 className="text-8xl font-black tracking-tighter text-white mb-2 italic">
              BANANA<br />CHASE
            </h1>
            <p className="text-emerald-400 font-bold uppercase tracking-[0.3em] mb-12 text-sm">
              Professional Jungle Engine
            </p>
            
            <div className="grid grid-cols-3 gap-4 mb-12 max-w-md mx-auto">
              <ControlTip label="Move" keys="A / D" />
              <ControlTip label="Jump" keys="W / SP" />
              <ControlTip label="Fire" keys="F" />
            </div>

            <PlayButton onClick={onStart}>Enter Jungle</PlayButton>
          </motion.div>
        )}

        {status === 'gameOver' && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            <h2 className="text-7xl font-black text-white mb-4 italic tracking-tight">GAME OVER</h2>
            <div className="flex justify-center gap-12 mb-12">
              <Stat label="Final Score" value={score.toString().padStart(6, '0')} />
              <Stat label="Stage reached" value={level.toString()} />
            </div>
            <PlayButton onClick={onStart}>Try Again</PlayButton>
          </motion.div>
        )}

        {status === 'win' && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            <h2 className="text-7xl font-black text-yellow-400 mb-4 italic tracking-tight">VICTORY!</h2>
            <p className="text-white font-bold uppercase tracking-widest mb-12">The Gorilla King has fallen</p>
            <div className="flex justify-center gap-12 mb-12">
              <Stat label="Total Score" value={score.toString().padStart(6, '0')} />
            </div>
            <PlayButton onClick={onStart}>Play Again</PlayButton>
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
    className="group relative px-12 py-5 bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black rounded-2xl transition-all transform hover:scale-105 active:scale-95 shadow-[0_20px_50px_rgba(52,211,153,0.3)] text-xl uppercase tracking-widest overflow-hidden"
  >
    <span className="relative z-10">{children}</span>
    <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
  </button>
);
