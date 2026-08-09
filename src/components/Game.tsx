import { useEffect, useRef, useState } from 'react';
import { gameEngine } from '../game/core/GameEngine';
import { renderer } from '../game/rendering/Renderer';
import { GameStatus } from '../game/types';
import { GameHUD } from './game/GameHUD';
import { GameOverlay } from './game/GameOverlay';
import { TouchControls } from './game/TouchControls';
import { GAME_CONFIG } from '../game/config/gameConfig';

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [gameState, setGameState] = useState({
    score: 0,
    itemsCollected: 0,
    level: 1,
    status: 'idle' as GameStatus,
    playerHp: 3,
    bossHp: undefined as number | undefined,
    caught: false,
  });

  useEffect(() => {
    if (canvasRef.current) {
      gameEngine.init(canvasRef.current, (state: any) => {
        setGameState((prev) => ({ ...prev, ...state }));
      });
    }

    const handleResize = () => {
      renderer.resize();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const handleStart = () => {
    gameEngine.start();
  };

  return (
    <div className="w-full h-screen bg-stone-950 flex flex-col items-center justify-center overflow-hidden touch-none select-none">
      {/* Container area */}
      <div
        ref={containerRef}
        className="relative w-full h-full flex items-center justify-center bg-emerald-950 overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full block object-contain"
        />

        {/* UI Layers */}
        <GameHUD
          score={gameState.score}
          itemsCollected={gameState.itemsCollected}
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

      {/* Desktop Background Ambient Glow */}
      <div className="fixed inset-0 -z-10 opacity-20 pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,#10b981_0%,transparent_70%)]" />
      </div>
    </div>
  );
}
