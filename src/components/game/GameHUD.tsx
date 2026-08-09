import { motion } from 'motion/react';
import { levelManager, LevelInfo } from '../../game/levels/LevelManager';

interface HUDProps {
  score: number;
  level: number;
  hp: number;
  maxHp: number;
  bossHp?: number;
  bossMaxHp?: number;
  caught?: boolean;
  levelInfo?: LevelInfo;
}

export const GameHUD = ({ score, level, hp, maxHp, bossHp, bossMaxHp, caught, levelInfo }: HUDProps) => {
  const currentLevelInfo = levelInfo || levelManager.getLevelInfo(level);

  return (
    <div className="absolute inset-x-0 top-0 z-50 p-6 pointer-events-none select-none h-full">
      {/* Stage Announcement */}
      <motion.div
        key={`stage-${level}`}
        initial={{ opacity: 0, scale: 0.5, y: -20 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.8, 1, 1, 1.2], y: 0 }}
        transition={{ duration: 2.2, times: [0, 0.2, 0.8, 1] }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center text-center"
      >
        <div className="text-xl font-bold text-emerald-400 uppercase tracking-[0.5em] mb-1">Stage {level}</div>
        <div className="text-6xl font-black text-white italic drop-shadow-[0_10px_30px_rgba(0,0,0,0.8)] tracking-tight">
          {currentLevelInfo.name}
        </div>
        <div className="text-sm font-semibold text-emerald-300 uppercase tracking-widest mt-2 bg-black/40 px-4 py-1 rounded-full border border-emerald-500/30">
          {currentLevelInfo.subtitle}
        </div>
      </motion.div>

      {/* Gotcha Popup */}
      <motion.div
        initial={false}
        animate={caught ? { scale: [0, 1.2, 1], opacity: [0, 1, 0], y: [20, 0, -20] } : { opacity: 0 }}
        transition={{ duration: 0.5 }}
        className="absolute top-32 left-1/2 -translate-x-1/2 text-6xl font-black italic text-yellow-400 drop-shadow-2xl"
      >
        GOTCHA!
      </motion.div>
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
          <div className="text-xs font-bold text-emerald-400 uppercase tracking-[0.2em] flex items-center gap-2">
            <span>Stage {level.toString().padStart(2, '0')}:</span>
            <span className="text-white/80">{currentLevelInfo.name}</span>
          </div>
        </div>

        {/* Right: HP */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-2">
            {Array.from({ length: maxHp }).map((_, i) => (
              <motion.div
                key={i}
                initial={false}
                animate={{ 
                  scale: i < hp ? 1 : 0.8,
                  opacity: i < hp ? 1 : 0.2,
                }}
                className="relative w-8 h-8"
              >
                <svg viewBox="0 0 24 24" fill={i < hp ? "#ef4444" : "#ffffff"} className="w-full h-full drop-shadow-lg">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
              </motion.div>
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
