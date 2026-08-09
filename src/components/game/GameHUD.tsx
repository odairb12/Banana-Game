import { motion } from 'motion/react';
import { GameStatus } from '../../game/types';

interface HUDProps {
  score: number;
  level: number;
  hp: number;
  maxHp: number;
  bossHp?: number;
  bossMaxHp?: number;
}

export const GameHUD = ({ score, level, hp, maxHp, bossHp, bossMaxHp }: HUDProps) => {
  return (
    <div className="absolute inset-x-0 top-0 z-50 p-6 pointer-events-none select-none">
      <div className="flex justify-between items-start">
        {/* Left: Score & Level */}
        <div className="flex flex-col gap-1">
          <motion.div 
            key={score}
            initial={{ scale: 1.2, color: '#facc15' }}
            animate={{ scale: 1, color: '#ffffff' }}
            className="text-4xl font-black italic tracking-tighter"
          >
            {score.toString().padStart(6, '0')}
          </motion.div>
          <div className="text-xs font-bold text-emerald-400 uppercase tracking-[0.3em]">
            Stage {level.toString().padStart(2, '0')}
          </div>
        </div>

        {/* Right: HP */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-1.5">
            {Array.from({ length: maxHp }).map((_, i) => (
              <motion.div
                key={i}
                initial={false}
                animate={{ 
                  scale: i < hp ? 1 : 0.8,
                  opacity: i < hp ? 1 : 0.3,
                  backgroundColor: i < hp ? '#ef4444' : '#ffffff'
                }}
                className="w-8 h-8 rounded-lg shadow-lg border-2 border-black/20"
              />
            ))}
          </div>
          <div className="text-[10px] font-black text-white/40 uppercase tracking-widest">
            Vitality
          </div>
        </div>
      </div>

      {/* Center: Boss HP Bar */}
      {bossHp !== undefined && bossMaxHp !== undefined && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute left-1/2 top-24 -translate-x-1/2 w-full max-w-xl px-12"
        >
          <div className="text-center text-sm font-black text-red-500 mb-2 uppercase tracking-[0.5em]">
            Gorilla Boss
          </div>
          <div className="h-4 bg-black/40 backdrop-blur-md rounded-full border-2 border-white/10 overflow-hidden shadow-2xl">
            <motion.div 
              className="h-full bg-red-500"
              initial={{ width: '100%' }}
              animate={{ width: `${(bossHp / bossMaxHp) * 100}%` }}
              transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
            />
          </div>
        </motion.div>
      )}
    </div>
  );
};
