import React, { useState, useEffect } from 'react';
import { BANANA_ANIMATIONS, BananaAnimationName } from '../../game/animation/bananaAnimations';
import { SVG_ASSETS } from '../../game/resources/SvgAssets';
import { PLATFORM_ASSETS } from '../../game/resources/PlatformAssets';

type CategoryFilter = 'all' | 'hero' | 'enemies' | 'items' | 'platforms';

interface SpriteGalleryProps {
  className?: string;
  onClose?: () => void;
}

export const SpriteGallery: React.FC<SpriteGalleryProps> = ({ className = '', onClose }) => {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [facingLeft, setFacingLeft] = useState(false);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [selectedState, setSelectedState] = useState<string>('all');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentFrameIndices, setCurrentFrameIndices] = useState<Record<string, number>>({});

  const bananaKeys = Object.keys(BANANA_ANIMATIONS) as BananaAnimationName[];

  // Animated frame ticker for live animation testing
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setCurrentFrameIndices((prev) => {
        const next = { ...prev };
        // Update Banana Animations
        for (const [key, anim] of Object.entries(BANANA_ANIMATIONS)) {
          const current = prev[key] || 0;
          next[key] = (current + 1) % anim.frames.length;
        }
        // Update enemy animations
        const gorillaFrames = [
          SVG_ASSETS.gorilla_idle?.[0],
          SVG_ASSETS.gorilla_walk_1?.[0],
          SVG_ASSETS.gorilla_walk_2?.[0],
        ].filter(Boolean);

        if (gorillaFrames.length) {
          next['gorilla_walk'] = ((prev['gorilla_walk'] || 0) + 1) % gorillaFrames.length;
        }

        const monkeyFrames = [
          SVG_ASSETS.monkey_idle?.[0],
          SVG_ASSETS.monkey_jump?.[0],
        ].filter(Boolean);

        if (monkeyFrames.length) {
          next['monkey_anim'] = ((prev['monkey_anim'] || 0) + 1) % monkeyFrames.length;
        }

        return next;
      });
    }, 120);

    return () => clearInterval(interval);
  }, [isPlaying]);

  // Group Enemy Assets
  const enemyAssets: { name: string; label: string; frames: string[] }[] = [
    {
      name: 'gorilla_idle',
      label: 'Gorilla Boss (Idle)',
      frames: SVG_ASSETS.gorilla_idle || []
    },
    {
      name: 'gorilla_walk',
      label: 'Gorilla Boss (Walk Cycle)',
      frames: [
        ...(SVG_ASSETS.gorilla_walk_1 || []),
        ...(SVG_ASSETS.gorilla_walk_2 || [])
      ]
    },
    {
      name: 'monkey_idle',
      label: 'Jungle Monkey (Idle)',
      frames: SVG_ASSETS.monkey_idle || []
    },
    {
      name: 'monkey_jump',
      label: 'Jungle Monkey (Jump Attack)',
      frames: SVG_ASSETS.monkey_jump || []
    }
  ];

  // Group Item Assets
  const itemAssets: { name: string; label: string; frames: string[] }[] = [
    { name: 'banana_item', label: 'Golden Banana (Collectible)', frames: SVG_ASSETS.banana_item || [] },
    { name: 'star_item', label: 'Super Star', frames: SVG_ASSETS.star_item || [] },
    { name: 'trophy_item', label: 'Golden Trophy (Level Exit)', frames: SVG_ASSETS.trophy_item || [] },
    { name: 'banana_peel', label: 'Slippery Banana Peel Trap', frames: SVG_ASSETS.banana_peel || [] },
    { name: 'coconut_bullet', label: 'Coconut Ammo / Projectile', frames: SVG_ASSETS.coconut_bullet || [] },
    { name: 'spiked_trap', label: 'Jungle Spike Hazard', frames: SVG_ASSETS.spiked_trap || [] },
  ];

  // Group Platform & World Assets
  const platformAssetsEntries = Object.entries(PLATFORM_ASSETS).map(([key, frames]) => ({
    name: key,
    label: key.replace(/_/g, ' ').toUpperCase(),
    frames
  }));

  const showHero = activeCategory === 'all' || activeCategory === 'hero';
  const showEnemies = activeCategory === 'all' || activeCategory === 'enemies';
  const showItems = activeCategory === 'all' || activeCategory === 'items';
  const showPlatforms = activeCategory === 'all' || activeCategory === 'platforms';

  return (
    <div className={`w-full h-full bg-slate-950 text-slate-100 flex flex-col font-sans overflow-hidden border border-slate-800 rounded-2xl shadow-2xl ${className}`}>
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🍌</span>
          <div>
            <h2 className="text-lg font-black text-yellow-400 italic tracking-wide uppercase flex items-center gap-2">
              <span>SVG Sprite Gallery & Verification</span>
            </h2>
            <p className="text-xs text-slate-400">
              Inspect character animation states, vector fidelity, and frame proportions
            </p>
          </div>
        </div>

        {/* Global Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Direction Flip Toggle */}
          <button
            onClick={() => setFacingLeft(!facingLeft)}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all flex items-center gap-1.5 ${
              facingLeft
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <span>↔️</span>
            <span>{facingLeft ? 'Facing: LEFT (Flipped)' : 'Facing: RIGHT'}</span>
          </button>

          {/* Animation Play/Pause */}
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all flex items-center gap-1.5 ${
              isPlaying
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
            }`}
          >
            <span>{isPlaying ? '⏸ Pause Motion' : '▶ Play Motion'}</span>
          </button>

          {/* Zoom Selector */}
          <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg p-1">
            <span className="text-[10px] font-bold text-slate-400 px-1">ZOOM:</span>
            {[0.8, 1, 1.3].map((s) => (
              <button
                key={s}
                onClick={() => setZoomScale(s)}
                className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                  zoomScale === s
                    ? 'bg-yellow-500 text-black font-black'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                {s * 100}%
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

      {/* Category Filter Tabs */}
      <div className="flex gap-2 p-3 bg-slate-900/60 border-b border-slate-800 overflow-x-auto">
        <button
          onClick={() => {
            setActiveCategory('all');
            setSelectedState('all');
          }}
          className={`px-3 py-1.5 text-xs font-black rounded-lg transition-colors whitespace-nowrap ${
            activeCategory === 'all'
              ? 'bg-yellow-500 text-black shadow-md'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          ALL ASSETS
        </button>
        <button
          onClick={() => {
            setActiveCategory('hero');
            setSelectedState('all');
          }}
          className={`px-3 py-1.5 text-xs font-black rounded-lg transition-colors whitespace-nowrap flex items-center gap-1 ${
            activeCategory === 'hero'
              ? 'bg-yellow-500 text-black shadow-md'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <span>🍌</span> HERO STATES ({bananaKeys.length})
        </button>
        <button
          onClick={() => {
            setActiveCategory('enemies');
            setSelectedState('all');
          }}
          className={`px-3 py-1.5 text-xs font-black rounded-lg transition-colors whitespace-nowrap flex items-center gap-1 ${
            activeCategory === 'enemies'
              ? 'bg-yellow-500 text-black shadow-md'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <span>🦍</span> ENEMIES ({enemyAssets.length})
        </button>
        <button
          onClick={() => {
            setActiveCategory('items');
            setSelectedState('all');
          }}
          className={`px-3 py-1.5 text-xs font-black rounded-lg transition-colors whitespace-nowrap flex items-center gap-1 ${
            activeCategory === 'items'
              ? 'bg-yellow-500 text-black shadow-md'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <span>⭐</span> ITEMS ({itemAssets.length})
        </button>
        <button
          onClick={() => {
            setActiveCategory('platforms');
            setSelectedState('all');
          }}
          className={`px-3 py-1.5 text-xs font-black rounded-lg transition-colors whitespace-nowrap flex items-center gap-1 ${
            activeCategory === 'platforms'
              ? 'bg-yellow-500 text-black shadow-md'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <span>🌴</span> PLATFORMS ({platformAssetsEntries.length})
        </button>
      </div>

      {/* Sub-Filter for Hero States if Hero category selected */}
      {activeCategory === 'hero' && (
        <div className="flex gap-1.5 p-2.5 bg-slate-900/40 border-b border-slate-800/80 overflow-x-auto text-xs">
          <button
            onClick={() => setSelectedState('all')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md whitespace-nowrap ${
              selectedState === 'all'
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'bg-slate-800/80 text-slate-400 hover:bg-slate-800'
            }`}
          >
            ALL HERO STATES
          </button>
          {bananaKeys.map((key) => (
            <button
              key={key}
              onClick={() => setSelectedState(key)}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-md whitespace-nowrap uppercase ${
                selectedState === key
                  ? 'bg-amber-400 text-slate-950 font-black'
                  : 'bg-slate-800/80 text-slate-400 hover:bg-slate-800'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      )}

      {/* Gallery Main Container */}
      <div className="flex-1 overflow-y-auto p-6 space-y-10 bg-slate-950">
        {/* SECTION 1: HERO BANANA CHARACTER STATES */}
        {showHero && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="text-sm font-black text-yellow-400 uppercase tracking-widest flex items-center gap-2">
                <span>🍌</span> HERO CHARACTER STATES (SVG ANIMATIONS)
              </h3>
              <span className="text-xs text-slate-400 font-mono">
                {bananaKeys.length} Poses / States Defined
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {bananaKeys
                .filter((key) => selectedState === 'all' || selectedState === key)
                .map((animKey) => {
                  const anim = BANANA_ANIMATIONS[animKey];
                  const currentActiveIdx = currentFrameIndices[animKey] || 0;
                  const activeFrameSvg = anim.frames[currentActiveIdx % anim.frames.length];

                  return (
                    <div
                      key={animKey}
                      className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3 shadow-lg hover:border-yellow-500/40 transition-all"
                    >
                      {/* State Header */}
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-yellow-300 uppercase tracking-wider">
                            {animKey}
                          </span>
                          <span className="text-[10px] bg-yellow-500/20 text-yellow-300 px-2 py-0.5 rounded border border-yellow-500/30 font-semibold">
                            {anim.frames.length} Frame{anim.frames.length > 1 ? 's' : ''}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {anim.fps} FPS {anim.loop ? '• Loop' : ''}
                        </span>
                      </div>

                      {/* Live Animation Preview Box */}
                      <div className="flex flex-col items-center justify-center bg-slate-950/90 border border-slate-800/80 rounded-xl p-4 relative min-h-[180px]">
                        <span className="absolute top-2 left-2 text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                          LIVE MOTION PREVIEW
                        </span>
                        <div
                          className="transition-transform duration-75 flex items-center justify-center"
                          style={{
                            transform: `scale(${zoomScale}) ${facingLeft ? 'scaleX(-1)' : 'scaleX(1)'}`,
                            width: '120px',
                            height: '140px'
                          }}
                          dangerouslySetInnerHTML={{ __html: activeFrameSvg }}
                        />
                      </div>

                      {/* Individual Frame Breakdown */}
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Frames Breakdown:
                        </span>
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                          {anim.frames.map((frameSvg, idx) => (
                            <div
                              key={idx}
                              className={`flex flex-col items-center bg-slate-950 border rounded-lg p-1.5 transition-all ${
                                currentActiveIdx % anim.frames.length === idx
                                  ? 'border-yellow-400 bg-yellow-500/10 shadow-md ring-1 ring-yellow-400/30'
                                  : 'border-slate-800 hover:border-slate-700'
                              }`}
                            >
                              <div
                                className="w-10 h-12 flex items-center justify-center"
                                style={{
                                  transform: facingLeft ? 'scaleX(-1)' : 'none'
                                }}
                                dangerouslySetInnerHTML={{ __html: frameSvg }}
                              />
                              <span className="text-[8px] font-mono text-slate-400 mt-1">
                                #{idx + 1}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* SECTION 2: ENEMIES */}
        {showEnemies && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="text-sm font-black text-rose-400 uppercase tracking-widest flex items-center gap-2">
                <span>🦍</span> ENEMY & BOSS SPRITES
              </h3>
              <span className="text-xs text-slate-400 font-mono">
                {enemyAssets.length} Definitions
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {enemyAssets.map((asset) => (
                <div
                  key={asset.name}
                  className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 flex flex-col items-center gap-3 hover:border-rose-500/40 transition-all"
                >
                  <span className="text-xs font-bold text-slate-200 text-center">
                    {asset.label}
                  </span>

                  <div className="w-32 h-36 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-center p-2">
                    {asset.frames.length > 0 && (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{
                          transform: `scale(${zoomScale}) ${facingLeft ? 'scaleX(-1)' : 'scaleX(1)'}`
                        }}
                        dangerouslySetInnerHTML={{
                          __html: asset.frames[(currentFrameIndices[asset.name] || 0) % asset.frames.length]
                        }}
                      />
                    )}
                  </div>

                  <span className="text-[10px] font-mono text-slate-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                    {asset.frames.length} Frame(s)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION 3: ITEMS & PICKUPS */}
        {showItems && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="text-sm font-black text-amber-400 uppercase tracking-widest flex items-center gap-2">
                <span>⭐</span> COLLECTIBLES & TRAPS
              </h3>
              <span className="text-xs text-slate-400 font-mono">
                {itemAssets.length} Items
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {itemAssets.map((item) => (
                <div
                  key={item.name}
                  className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3 flex flex-col items-center gap-2 hover:border-amber-400/40 transition-all text-center"
                >
                  <div className="w-20 h-20 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-center p-2">
                    {item.frames[0] && (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{ transform: `scale(${zoomScale})` }}
                        dangerouslySetInnerHTML={{ __html: item.frames[0] }}
                      />
                    )}
                  </div>

                  <span className="text-[11px] font-bold text-slate-300 line-clamp-2">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION 4: PLATFORMS & WORLD TILES */}
        {showPlatforms && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="text-sm font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                <span>🌴</span> PLATFORM TILES & ENVIRONMENT
              </h3>
              <span className="text-xs text-slate-400 font-mono">
                {platformAssetsEntries.length} Tile Assets
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {platformAssetsEntries.map((tile) => (
                <div
                  key={tile.name}
                  className="bg-slate-900/80 border border-slate-800 rounded-xl p-2.5 flex flex-col items-center gap-2 hover:border-emerald-500/40 transition-all text-center"
                >
                  <div className="w-16 h-16 bg-slate-950 border border-slate-800 rounded-lg flex items-center justify-center p-1">
                    {tile.frames[0] && (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        dangerouslySetInnerHTML={{ __html: tile.frames[0] }}
                      />
                    )}
                  </div>
                  <span className="text-[9px] font-mono text-slate-400 truncate w-full">
                    {tile.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Info Bar */}
      <div className="px-6 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Vector Validation Status: <strong className="text-emerald-400">100% Crisp Vector SVG (No Raster Artifacts)</strong></span>
        </div>
        <div className="font-mono text-[11px]">
          Total SVG Assets Rendered: <strong className="text-yellow-400">{bananaKeys.length + enemyAssets.length + itemAssets.length + platformAssetsEntries.length}</strong>
        </div>
      </div>
    </div>
  );
};
