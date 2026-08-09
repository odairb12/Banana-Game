import { useState } from 'react';
import { motion } from 'motion/react';
import { levelManager, LevelInfo } from '../../game/levels/LevelManager';
import { SpriteGalleryModal } from './SpriteGalleryModal';

interface HUDProps {
  score: number;
  itemsCollected?: number;
  level: number;
  hp: number;
  maxHp: number;
  bossHp?: number;
  bossMaxHp?: number;
  caught?: boolean;
  levelInfo?: LevelInfo;
}

export const GameHUD = ({ score, itemsCollected = 0, level, hp, maxHp, bossHp, bossMaxHp, caught, levelInfo }: HUDProps) => {
  const [showGallery, setShowGallery] = useState(false);
  const currentLevelInfo = levelInfo || levelManager.getLevelInfo(level);

  return (
    <div className="absolute inset-x-0 top-0 z-40 p-3 sm:p-6 pointer-events-none select-none h-full pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]">
      {/* Dev Sprite Gallery Modal */}
      <div className="pointer-events-auto">
        <SpriteGalleryModal isOpen={showGallery} onClose={() => setShowGallery(false)} />
      </div>

      {/* Stage Announcement Banner */}
      <motion.div
        key={`stage-${level}`}
        initial={{ opacity: 0, scale: 0.7, y: -10 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.85, 1, 1, 1.1], y: 0 }}
        transition={{ duration: 2.0, times: [0, 0.25, 0.75, 1] }}
        className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center text-center px-4 w-full max-w-md"
      >
        <div className="text-xs sm:text-base font-bold text-emerald-400 uppercase tracking-[0.4em] mb-1">
          Stage {level}
        </div>
        <div className="text-3xl sm:text-5xl font-black text-white italic drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] tracking-tight">
          {currentLevelInfo.name}
        </div>
        <div className="text-xs font-semibold text-emerald-300 uppercase tracking-widest mt-1 bg-black/60 px-3 py-0.5 rounded-full border border-emerald-500/30">
          {currentLevelInfo.subtitle}
        </div>
      </motion.div>

      {/* Gotcha Popup */}
      <motion.div
        initial={false}
        animate={caught ? { scale: [0, 1.1, 1], opacity: [0, 1, 0], y: [10, 0, -10] } : { opacity: 0 }}
        transition={{ duration: 0.5 }}
        className="absolute top-24 left-1/2 -translate-x-1/2 text-3xl sm:text-5xl font-black italic text-yellow-400 drop-shadow-lg"
      >
        GOTCHA!
      </motion.div>

      {/* Top Header Controls Bar */}
      <div className="flex justify-between items-start w-full">
        {/* Left: Score & Items Badge */}
        <div className="flex flex-col gap-1 bg-black/50 backdrop-blur-md px-3 py-2 rounded-2xl border border-yellow-500/20 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-yellow-400 uppercase tracking-widest">SCORE</span>
            <motion.div
              key={score}
              initial={{ scale: 1.25, color: '#facc15' }}
              animate={{ scale: 1, color: '#ffffff' }}
              transition={{ type: 'spring', stiffness: 350, damping: 15 }}
              className="text-xl sm:text-3xl font-black italic tracking-tight font-mono leading-none drop-shadow-[0_2px_8px_rgba(250,204,21,0.4)]"
            >
              {score.toString().padStart(6, '0')}
            </motion.div>
          </div>
          <div className="text-[9px] sm:text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center justify-between gap-2">
            <span>STG {level.toString().padStart(2, '0')}: <span className="text-white/80 max-w-[90px] sm:max-w-none truncate">{currentLevelInfo.name}</span></span>
            <span className="text-yellow-300 font-extrabold flex items-center gap-1 bg-yellow-500/20 px-1.5 py-0.5 rounded-md border border-yellow-500/30">
              🍌 {itemsCollected}
            </span>
          </div>
        </div>

        {/* Right: HP Hearts & Gallery Toggle */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={() => setShowGallery(true)}
            className="hidden sm:flex items-center gap-1.5 bg-black/50 hover:bg-black/70 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-yellow-500/30 text-yellow-300 text-[10px] font-black uppercase tracking-wider shadow-md transition-all active:scale-95"
            title="Inspect SVG Character Sprite Gallery"
          >
            <span>🎨</span>
            <span>DEV SPRITES</span>
          </button>

          <div className="flex flex-col items-end gap-0.5 sm:gap-1 bg-black/40 backdrop-blur-sm px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl sm:rounded-2xl border border-white/10 shadow-md">
            <div className="flex gap-1 sm:gap-1.5 items-center">
              {Array.from({ length: maxHp }).map((_, i) => (
                <motion.div
                  key={i}
                  initial={false}
                  animate={{
                    scale: i < hp ? 1 : 0.75,
                    opacity: i < hp ? 1 : 0.25,
                  }}
                  className="relative w-4 h-4 sm:w-6 sm:h-6"
                >
                  <svg viewBox="0 0 24 24" fill={i < hp ? '#ef4444' : '#ffffff'} className="w-full h-full drop-shadow">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </motion.div>
              ))}
            </div>
            <div className="text-[8px] sm:text-[9px] font-black text-white/50 uppercase tracking-widest">
              VITALITY
            </div>
          </div>
        </div>
      </div>

      {/* Center: Boss HP Bar */}
      {bossHp !== undefined && bossMaxHp !== undefined && (
        <motion.div
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute left-1/2 top-16 sm:top-20 -translate-x-1/2 w-full max-w-xs sm:max-w-md px-4"
        >
          <div className="text-center text-xs font-black text-red-500 mb-1 uppercase tracking-widest drop-shadow">
            Gorilla Boss
          </div>
          <div className="h-3 sm:h-4 bg-black/60 backdrop-blur-md rounded-full border border-white/20 overflow-hidden shadow-lg">
            <motion.div
              className="h-full bg-gradient-to-r from-red-600 to-amber-500"
              initial={{ width: '100%' }}
              animate={{ width: `${Math.max(0, (bossHp / bossMaxHp) * 100)}%` }}
              transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
            />
          </div>
        </motion.div>
      )}
    </div>
  );
};
