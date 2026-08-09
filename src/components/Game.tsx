import { useEffect, useRef, useState } from 'react';
import { gameEngine } from '../game/core/GameEngine';
import { GameStatus } from '../game/types';
import { GameHUD } from './game/GameHUD';
import { GameOverlay } from './game/GameOverlay';
import { TouchControls } from './game/TouchControls';
import { GAME_CONFIG } from '../game/config/gameConfig';

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState({
    score: 0,
    level: 1,
    status: 'idle' as GameStatus,
    playerHp: 3,
    bossHp: undefined as number | undefined,
    caught: false,
  });

  useEffect(() => {
    if (canvasRef.current) {
      gameEngine.init(canvasRef.current, (state: any) => {
        setGameState(prev => ({ ...prev, ...state }));
      });
    }

    const handleResize = () => {
      // Trigger renderer resize if needed, but renderer handles it internally if we call it
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const handleStart = () => {
    gameEngine.start();
  };

  return (
    <div className="w-full h-screen bg-emerald-950 flex flex-col items-center justify-center overflow-hidden touch-none">
      <div className="relative w-full h-full flex flex-col items-center justify-center">
        {/* Game Area */}
        <div className="relative w-full h-full max-h-[900px] aspect-video bg-black shadow-2xl overflow-hidden md:rounded-3xl border-4 md:border-8 border-emerald-900/50">
          <canvas
            ref={canvasRef}
            className="w-full h-full object-contain"
          />

          {/* UI Layers */}
          <GameHUD 
            score={gameState.score}
            level={gameState.level}
            hp={gameState.playerHp}
            maxHp={GAME_CONFIG.player.maxHp}
            bossHp={gameState.bossHp}
            bossMaxHp={GAME_CONFIG.enemies.boss.maxHp}
            caught={gameState.caught}
          />

          <GameOverlay 
            status={gameState.status}
            score={gameState.score}
            level={gameState.level}
            onStart={handleStart}
          />

          <TouchControls />
        </div>
      </div>

      {/* Desktop Background Ambience */}
      <div className="fixed inset-0 -z-10 opacity-20 pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,#10b981_0%,transparent_70%)]" />
      </div>
    </div>
  );
}
