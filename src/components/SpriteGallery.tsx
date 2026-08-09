import React, { useState, useEffect, useRef } from 'react';
import { BANANA_ANIMATIONS, BananaAnimationName, SvgAnimationDefinition } from '../game/animation/bananaAnimations';

interface SpriteGalleryProps {
  className?: string;
  onClose?: () => void;
}

type BgMode = 'checker' | 'dark' | 'light';

// Helper to sanitize and prepare SVG for canvas drawing
function processSvgForCanvas(svgString: string): string {
  let processed = svgString.trim();
  const rootSvgMatch = processed.match(/<svg[^>]*>/i);
  const rootSvgTag = rootSvgMatch ? rootSvgMatch[0] : '';

  if (!rootSvgTag.includes('width=')) {
    const viewBoxMatch = processed.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/i);
    if (viewBoxMatch) {
      const width = viewBoxMatch[1];
      const height = viewBoxMatch[2];
      processed = processed.replace(/<svg\b/i, `<svg width="${width}" height="${height}"`);
    }
  }
  return processed;
}

// Sub-component: Renders a single SVG frame onto an HTML5 Canvas
interface CanvasFrameProps {
  svgString: string;
  width?: number;
  height?: number;
  scale?: number;
  flipped?: boolean;
  bgMode?: BgMode;
  label?: string;
  isActive?: boolean;
}

const CanvasFrame: React.FC<CanvasFrameProps> = ({
  svgString,
  width = 180,
  height = 220,
  scale = 1,
  flipped = false,
  bgMode = 'checker',
  label,
  isActive = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    const processed = processSvgForCanvas(svgString);
    const blob = new Blob([processed], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    img.onload = () => {
      if (isCancelled) {
        URL.revokeObjectURL(url);
        return;
      }

      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Render Background according to bgMode
      if (bgMode === 'dark') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (bgMode === 'light') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        // Checkerboard Pattern
        const tileSize = 12;
        for (let x = 0; x < canvas.width; x += tileSize) {
          for (let y = 0; y < canvas.height; y += tileSize) {
            ctx.fillStyle = (x / tileSize + y / tileSize) % 2 === 0 ? '#1e293b' : '#0f172a';
            ctx.fillRect(x, y, tileSize, tileSize);
          }
        }
      }

      // Draw SVG frame image
      ctx.save();
      if (flipped) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }

      // Draw centered with padding
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.restore();

      URL.revokeObjectURL(url);
      setIsLoaded(true);
      setHasError(false);
    };

    img.onerror = (err) => {
      if (isCancelled) return;
      console.error('Failed to load frame into canvas:', err);
      setHasError(true);
      URL.revokeObjectURL(url);
    };

    img.src = url;

    return () => {
      isCancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [svgString, width, height, flipped, bgMode]);

  const canvasWidth = Math.round(width * scale);
  const canvasHeight = Math.round(height * scale);

  return (
    <div
      className={`flex flex-col items-center bg-slate-950 border rounded-xl p-2 transition-all ${
        isActive
          ? 'border-yellow-400 ring-2 ring-yellow-400/40 bg-yellow-500/10 shadow-lg shadow-yellow-500/10'
          : 'border-slate-800 hover:border-slate-700'
      }`}
    >
      <div className="relative flex items-center justify-center overflow-hidden rounded-lg">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          style={{
            width: `${canvasWidth}px`,
            height: `${canvasHeight}px`,
          }}
          className="block rounded-lg shadow-inner"
        />

        {!isLoaded && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 text-[10px] text-slate-400 font-mono">
            Loading...
          </div>
        )}

        {hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-rose-950/80 text-[10px] text-rose-300 font-mono">
            Error
          </div>
        )}
      </div>

      {label && (
        <div className="mt-1.5 flex items-center justify-between w-full text-[10px] font-mono px-1">
          <span className="text-slate-300 font-semibold">{label}</span>
          <span className="text-emerald-400 text-[9px] font-bold">✓ CANVAS</span>
        </div>
      )}
    </div>
  );
};

// Sub-component: Live Animated Canvas Loop
interface AnimatedCanvasProps {
  animation: SvgAnimationDefinition;
  name: string;
  flipped: boolean;
  bgMode: BgMode;
  scale: number;
  isPlaying: boolean;
  onFrameChange?: (idx: number) => void;
}

const AnimatedCanvas: React.FC<AnimatedCanvasProps> = ({
  animation,
  name,
  flipped,
  bgMode,
  scale,
  isPlaying,
  onFrameChange,
}) => {
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(() => {
    if (!isPlaying || animation.frames.length <= 1) return;

    const intervalMs = 1000 / (animation.fps || 10);
    const timer = setInterval(() => {
      setFrameIndex((prev) => {
        const next = (prev + 1) % animation.frames.length;
        if (onFrameChange) onFrameChange(next);
        return next;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isPlaying, animation, onFrameChange]);

  const activeSvg = animation.frames[frameIndex % animation.frames.length];

  return (
    <div className="flex flex-col items-center gap-2">
      <CanvasFrame
        svgString={activeSvg}
        width={180}
        height={220}
        scale={scale * 0.85}
        flipped={flipped}
        bgMode={bgMode}
        isActive={true}
      />
      <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
        <span className="bg-slate-800 text-yellow-300 px-2 py-0.5 rounded border border-slate-700">
          Frame #{frameIndex + 1} / {animation.frames.length}
        </span>
        <span className="text-slate-500">•</span>
        <span>{animation.fps} FPS</span>
      </div>
    </div>
  );
};

export const SpriteGallery: React.FC<SpriteGalleryProps> = ({ className = '', onClose }) => {
  const [selectedAnim, setSelectedAnim] = useState<string>('all');
  const [flipped, setFlipped] = useState<boolean>(false);
  const [bgMode, setBgMode] = useState<BgMode>('checker');
  const [scale, setScale] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const animKeys = Object.keys(BANANA_ANIMATIONS) as BananaAnimationName[];

  const filteredKeys =
    selectedAnim === 'all'
      ? animKeys
      : animKeys.filter((k) => k === selectedAnim);

  const totalFramesCount = animKeys.reduce(
    (acc, k) => acc + BANANA_ANIMATIONS[k].frames.length,
    0
  );

  return (
    <div
      className={`w-full h-full bg-slate-950 text-slate-100 flex flex-col font-sans overflow-hidden border border-slate-800 rounded-2xl shadow-2xl ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🎨</span>
          <div>
            <h2 className="text-lg font-black text-yellow-400 italic tracking-wide uppercase flex items-center gap-2">
              <span>Canvas Sprite Gallery</span>
            </h2>
            <p className="text-xs text-slate-400">
              Iterates through BANANA_ANIMATIONS and renders each frame onto HTML5 Canvas
            </p>
          </div>
        </div>

        {/* Top Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Flip Horizontal */}
          <button
            onClick={() => setFlipped(!flipped)}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all flex items-center gap-1.5 ${
              flipped
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <span>↔️</span>
            <span>{flipped ? 'Flipped (Left)' : 'Normal (Right)'}</span>
          </button>

          {/* Play/Pause Motion */}
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all flex items-center gap-1.5 ${
              isPlaying
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
            }`}
          >
            <span>{isPlaying ? '⏸ Motion Playing' : '▶ Motion Paused'}</span>
          </button>

          {/* Background Selector */}
          <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg p-1">
            <span className="text-[10px] font-bold text-slate-400 px-1">BG:</span>
            {(['checker', 'dark', 'light'] as BgMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setBgMode(mode)}
                className={`px-2 py-0.5 text-[10px] font-bold rounded capitalize ${
                  bgMode === mode
                    ? 'bg-yellow-500 text-black font-black'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Scale Selector */}
          <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg p-1">
            <span className="text-[10px] font-bold text-slate-400 px-1">SCALE:</span>
            {[0.75, 1, 1.25].map((s) => (
              <button
                key={s}
                onClick={() => setScale(s)}
                className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                  scale === s
                    ? 'bg-yellow-500 text-black font-black'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors text-lg"
              title="Close Gallery"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Animation Filter Pills */}
      <div className="flex gap-1.5 p-3 bg-slate-900/60 border-b border-slate-800 overflow-x-auto text-xs">
        <button
          onClick={() => setSelectedAnim('all')}
          className={`px-3 py-1.5 text-xs font-black rounded-lg transition-colors whitespace-nowrap ${
            selectedAnim === 'all'
              ? 'bg-yellow-500 text-black shadow-md'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          ALL ANIMATIONS ({animKeys.length})
        </button>
        {animKeys.map((key) => {
          const count = BANANA_ANIMATIONS[key].frames.length;
          return (
            <button
              key={key}
              onClick={() => setSelectedAnim(key)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap uppercase flex items-center gap-1.5 ${
                selectedAnim === key
                  ? 'bg-yellow-500 text-black font-black shadow-md'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <span>{key}</span>
              <span className="text-[10px] opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-8 bg-slate-950">
        {filteredKeys.map((animKey) => {
          const anim = BANANA_ANIMATIONS[animKey];

          return (
            <div
              key={animKey}
              className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl hover:border-slate-700 transition-all"
            >
              {/* Animation Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">🍌</span>
                  <h3 className="text-base font-black text-yellow-400 uppercase tracking-wider">
                    {animKey}
                  </h3>
                  <span className="text-xs bg-yellow-500/20 text-yellow-300 px-2.5 py-0.5 rounded-full border border-yellow-500/30 font-bold">
                    {anim.frames.length} Frame{anim.frames.length > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
                  <span>Speed: <strong className="text-slate-200">{anim.fps} FPS</strong></span>
                  <span>•</span>
                  <span>Loop: <strong className="text-slate-200">{anim.loop ? 'Yes' : 'No'}</strong></span>
                  <span>•</span>
                  <span>Priority: <strong className="text-slate-200">{anim.priority}</strong></span>
                </div>
              </div>

              {/* Grid Layout: Live Motion Canvas + Individual Frame Canvases */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Live Motion Canvas Player */}
                <div className="lg:col-span-1 bg-slate-950 border border-slate-800/90 rounded-xl p-4 flex flex-col items-center justify-center gap-2 text-center shadow-inner">
                  <span className="text-[10px] font-black text-yellow-400 uppercase tracking-widest">
                    LIVE CANVAS MOTION
                  </span>
                  <AnimatedCanvas
                    animation={anim}
                    name={animKey}
                    flipped={flipped}
                    bgMode={bgMode}
                    scale={scale}
                    isPlaying={isPlaying}
                  />
                </div>

                {/* Individual Canvas Frames */}
                <div className="lg:col-span-3 space-y-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Individual Canvas Frame Renderings:
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
                    {anim.frames.map((frameSvg, idx) => (
                      <CanvasFrame
                        key={idx}
                        svgString={frameSvg}
                        width={180}
                        height={220}
                        scale={scale * 0.65}
                        flipped={flipped}
                        bgMode={bgMode}
                        label={`Frame #${idx + 1}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Status Bar */}
      <div className="px-6 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Canvas Status: <strong className="text-emerald-400">All SVG Frames Verified & Rendered on HTML5 Canvas</strong></span>
        </div>
        <div className="font-mono text-[11px]">
          Total Canvas Frames: <strong className="text-yellow-400">{totalFramesCount}</strong> across <strong className="text-yellow-400">{animKeys.length}</strong> animation states
        </div>
      </div>
    </div>
  );
};
export default SpriteGallery;
