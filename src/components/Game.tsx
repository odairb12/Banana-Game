import { useEffect, useRef, useState } from 'react';
import { Entity, Platform, Enemy, Projectile } from '../types';

const GRAVITY = 0.55;
const JUMP_FORCE = -16;
const MOVE_SPEED = 9;
const FRICTION = 0.92;

const CANVAS_WIDTH = 1600;
const CANVAS_HEIGHT = 900;

const IMAGES = {
  background: '/src/assets/images/forest_background_v2_1786289964852.jpg',
  banana: '/src/assets/images/banana_v2_1786289975714.jpg',
  pineapple: '/src/assets/images/pineapple_v2_1786289987662.jpg',
  monkey: '/src/assets/images/monkey_enemy_1786289999940.jpg',
  bat: '/src/assets/images/bat_enemy_1786291319210.jpg',
  gorilla: '/src/assets/images/gorilla_boss_1786291495716.jpg',
  platform: '/src/assets/images/forest_platform_1786289694050.jpg',
};

const INITIAL_PLATFORMS: Platform[] = [
  { x: 0, y: 840, width: 1600, height: 60 }, // Ground
  { x: 200, y: 650, width: 450, height: 70 },
  { x: 900, y: 580, width: 550, height: 70 },
  { x: 500, y: 380, width: 450, height: 70 },
  { x: 1000, y: 250, width: 400, height: 70 },
];

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [status, setStatus] = useState<'idle' | 'playing' | 'gameOver' | 'win'>('idle');
  const [lastCatch, setLastCatch] = useState<number>(0);
  
  const gameState = useRef({
    player: { x: 50, y: 700, width: 120, height: 180, vx: 0, vy: 0, facingRight: true, onGround: false, hp: 3, maxHp: 3 },
    pineapple: { x: 1300, y: 100, width: 120, height: 150, vx: 0, vy: 0, facingRight: true, onGround: false },
    enemies: [] as Enemy[],
    projectiles: [] as Projectile[],
    platforms: INITIAL_PLATFORMS,
    score: 0,
    level: 1,
    status: 'idle' as 'idle' | 'playing' | 'gameOver' | 'win',
    keys: {
      left: false,
      right: false,
      up: false,
      shoot: false,
    }
  });

  const imagesRef = useRef<{ [key: string]: HTMLImageElement }>({});
  const audioContextRef = useRef<AudioContext | null>(null);
  const musicStepRef = useRef<number>(0);

  const musicPlayingRef = useRef<boolean>(false);

  const initAudio = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    } else if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
    if (!musicPlayingRef.current) {
      startMusic();
    }
  };

  const startMusic = () => {
    if (!audioContextRef.current || musicPlayingRef.current) return;
    musicPlayingRef.current = true;
    const ctx = audioContextRef.current;
    
    const playNote = (freq: number, time: number, duration: number, type: OscillatorType = 'square') => {
      if (freq <= 0) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      g.gain.setValueAtTime(0.04, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + duration);
    };

    let nextNoteTime = ctx.currentTime;
    // Faster, high-pitched 8-bit melody
    const bassline = [220, 0, 220, 293, 329, 0, 220, 392];
    const melody = [880, 987, 1046, 1174, 1318, 1174, 1046, 987, 880, 0, 1046, 0, 1318, 0, 1174, 0];

    const scheduler = () => {
      while (nextNoteTime < ctx.currentTime + 0.1) {
        if (gameState.current.status === 'playing') {
          const step = musicStepRef.current;
          // Play bass every 2 steps
          if (step % 2 === 0) {
            playNote(bassline[(step / 2) % bassline.length], nextNoteTime, 0.15, 'square');
          }
          // Play melody every step
          playNote(melody[step % melody.length], nextNoteTime, 0.1, 'square');
        }
        musicStepRef.current++;
        nextNoteTime += 0.15; // Even faster tempo
      }
      setTimeout(scheduler, 50);
    };
    scheduler();
  };

  const playSound = (type: 'jump' | 'collect' | 'defeat' | 'gameOver' | 'shoot' | 'hit' | 'victory') => {
    if (!audioContextRef.current) return;
    const ctx = audioContextRef.current;
    const now = ctx.currentTime;

    const playTone = (freq: number, duration: number, startGain: number, type: OscillatorType = 'square', freqEnd?: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
      gain.gain.setValueAtTime(startGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    };

    if (type === 'jump') playTone(200, 0.1, 0.1, 'square', 800);
    else if (type === 'collect') playTone(1000, 0.2, 0.1, 'square', 2000);
    else if (type === 'defeat') playTone(400, 0.2, 0.15, 'sawtooth', 100);
    else if (type === 'shoot') playTone(600, 0.1, 0.1, 'sawtooth', 100);
    else if (type === 'hit') playTone(150, 0.1, 0.2, 'sawtooth', 40);
    else if (type === 'gameOver') playTone(300, 0.5, 0.2, 'square', 50);
    else if (type === 'victory') {
      [523.25, 659.25, 783.99, 1046.50].forEach((f, i) => {
        setTimeout(() => {
          if (!audioContextRef.current) return;
          const o = audioContextRef.current.createOscillator();
          const gn = audioContextRef.current.createGain();
          o.type = 'square';
          o.frequency.setValueAtTime(f, audioContextRef.current.currentTime);
          gn.gain.setValueAtTime(0.05, audioContextRef.current.currentTime);
          gn.gain.exponentialRampToValueAtTime(0.001, audioContextRef.current.currentTime + 0.3);
          o.connect(gn);
          gn.connect(audioContextRef.current.destination);
          o.start();
          o.stop(audioContextRef.current.currentTime + 0.3);
        }, i * 150);
      });
    }
  };

  const removeWhite = (img: HTMLImageElement): Promise<HTMLImageElement> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(img);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // Threshold for white
        if (r > 240 && g > 240 && b > 240) {
          data[i + 3] = 0;
        }
      }
      ctx.putImageData(imageData, 0, 0);
      const newImg = new Image();
      newImg.onload = () => resolve(newImg);
      newImg.src = canvas.toDataURL();
    });
  };

  useEffect(() => {
    // Preload images
    const loadImages = async () => {
      for (const [key, src] of Object.entries(IMAGES)) {
        const img = new Image();
        img.src = src;
        await new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });

        if (['banana', 'pineapple', 'monkey', 'bat', 'gorilla'].includes(key)) {
          imagesRef.current[key] = await removeWhite(img);
        } else {
          imagesRef.current[key] = img;
        }
      }
    };
    loadImages();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') gameState.current.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') gameState.current.keys.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') gameState.current.keys.up = true;
      if (e.key === 'f' || e.key === 'Shift') {
        if (!gameState.current.keys.shoot) {
          shootFireball();
        }
        gameState.current.keys.shoot = true;
      }
      
      if (status !== 'playing' && e.key === 'Enter') {
        initAudio();
        resetGame();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') gameState.current.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') gameState.current.keys.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') gameState.current.keys.up = false;
      if (e.key === 'f' || e.key === 'Shift') gameState.current.keys.shoot = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [status]);

  const resetGame = () => {
    gameState.current.player = { x: 100, y: 700, width: 120, height: 180, vx: 0, vy: 0, facingRight: true, onGround: false, hp: 3, maxHp: 3 };
    gameState.current.pineapple = { x: 1300, y: 100, width: 120, height: 150, vx: 0, vy: 0, facingRight: true, onGround: false };
    gameState.current.level = 1;
    gameState.current.enemies = [
      { x: 800, y: 750, width: 120, height: 120, vx: 3, vy: 0, facingRight: true, onGround: false, alive: true, patrolRange: { min: 500, max: 1200 }, type: 'ground' }
    ];
    gameState.current.projectiles = [];
    gameState.current.score = 0;
    gameState.current.status = 'playing';
    setScore(0);
    setLevel(1);
    setStatus('playing');
  };

  const shootFireball = () => {
    if (status !== 'playing') return;
    initAudio();
    const { player, projectiles } = gameState.current;
    projectiles.push({
      x: player.facingRight ? player.x + player.width : player.x - 60,
      y: player.y + player.height / 2 - 30,
      width: 60,
      height: 60,
      vx: player.facingRight ? 25 : -25,
      vy: 0,
      active: true
    });
    playSound('shoot');
  };

  const spawnMoreEnemies = () => {
    const aliveCount = gameState.current.enemies.filter(e => e.alive).length;
    if (aliveCount === 0) {
      gameState.current.level += 1;
      setLevel(gameState.current.level);
      
      const level = gameState.current.level;
      const newEnemies: Enemy[] = [];
      const playerX = gameState.current.player.x;

      if (level === 10) {
        // BOSS LEVEL
        newEnemies.push({
          x: 800,
          y: 600,
          width: 300,
          height: 300,
          vx: 2,
          vy: 0,
          facingRight: true,
          onGround: false,
          alive: true,
          patrolRange: { min: 100, max: 1500 },
          type: 'boss',
          hp: 10
        });
      } else if (level > 10) {
        // Post boss - random mix
        const count = 5 + Math.floor(level / 2);
        for (let i = 0; i < count; i++) {
          const type = Math.random() > 0.5 ? 'air' : 'ground';
          const plat = INITIAL_PLATFORMS[Math.floor(Math.random() * INITIAL_PLATFORMS.length)];
          newEnemies.push({
            x: plat.x + Math.random() * (plat.width - 120),
            y: type === 'air' ? plat.y - 300 : plat.y - 150,
            width: 120,
            height: 120,
            vx: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 5),
            vy: 0,
            facingRight: true,
            onGround: false,
            alive: true,
            patrolRange: { min: plat.x, max: plat.x + plat.width },
            type
          });
        }
      } else {
        // Normal levels 2-9
        for (let i = 0; i < level; i++) {
          let spawned = false;
          let attempts = 0;
          while (!spawned && attempts < 10) {
            const plat = INITIAL_PLATFORMS[Math.floor(Math.random() * INITIAL_PLATFORMS.length)];
            const spawnX = plat.x + Math.random() * (plat.width - 120);
            if (Math.abs(spawnX - playerX) > 400) {
              const type = Math.random() > 0.7 && level > 3 ? 'air' : 'ground';
              newEnemies.push({
                x: spawnX,
                y: type === 'air' ? plat.y - 300 : plat.y - 150,
                width: 120,
                height: 120,
                vx: (Math.random() > 0.5 ? 1 : -1) * (4 + Math.random() * 3),
                vy: 0,
                facingRight: true,
                onGround: false,
                alive: true,
                patrolRange: { min: plat.x, max: plat.x + plat.width },
                type
              });
              spawned = true;
            }
            attempts++;
          }
        }
      }
      gameState.current.enemies = newEnemies;
    }
  };

  const movePineapple = () => {
    const p = gameState.current.pineapple;
    const pl = gameState.current.player;

    // Movement logic for pineapple: try to stay away from the player
    const dist = Math.sqrt(Math.pow(p.x - pl.x, 2) + Math.pow(p.y - pl.y, 2));

    if (dist < 200) {
      // Move away from player
      if (p.x < pl.x) {
        p.vx = -3;
      } else {
        p.vx = 3;
      }

      // Jump if player is close and pineapple is on ground
      if (p.onGround && Math.random() < 0.1) {
        p.vy = JUMP_FORCE * 0.8;
        p.onGround = false;
      }
    } else {
      // Idle movement
      if (p.onGround && Math.random() < 0.01) {
        p.vx = (Math.random() - 0.5) * 5;
      }
    }
  };

  useEffect(() => {
    let animationFrameId: number;
    const ctx = canvasRef.current?.getContext('2d');

    const update = () => {
      if (status !== 'playing') return;

      const { player, pineapple, enemies, projectiles, platforms, keys } = gameState.current;

      // Player Movement
      if (keys.left) {
        player.vx = -MOVE_SPEED;
        player.facingRight = false;
      } else if (keys.right) {
        player.vx = MOVE_SPEED;
        player.facingRight = true;
      } else {
        player.vx *= FRICTION;
      }

      if (keys.up && player.onGround) {
        player.vy = JUMP_FORCE;
        player.onGround = false;
        playSound('jump');
      }

      // Gravity
      player.vy += GRAVITY;
      player.x += player.vx;
      player.y += player.vy;

      // Pineapple
      pineapple.vy += GRAVITY;
      pineapple.x += pineapple.vx;
      pineapple.y += pineapple.vy;
      pineapple.vx *= 0.95;
      movePineapple();

      // Projectiles
      projectiles.forEach(proj => {
        if (!proj.active) return;
        proj.x += proj.vx;
        
        // Remove if off screen
        if (proj.x < -100 || proj.x > CANVAS_WIDTH + 100) {
          proj.active = false;
        }

        // Collision with enemies
        enemies.forEach(enemy => {
          if (!enemy.alive || !proj.active) return;
          if (
            proj.x < enemy.x + enemy.width &&
            proj.x + proj.width > enemy.x &&
            proj.y < enemy.y + enemy.height &&
            proj.y + proj.height > enemy.y
          ) {
            if (enemy.type === 'boss') {
              enemy.hp = (enemy.hp || 1) - 1;
              if (enemy.hp <= 0) {
                enemy.alive = false;
                gameState.current.score += 100;
                if (enemy.type === 'boss') {
                  gameState.current.status = 'win';
                  setStatus('win');
                  playSound('victory');
                }
              } else {
                // Flash or feedback for boss hit
                gameState.current.score += 10;
              }
            } else {
              enemy.alive = false;
              gameState.current.score += 5;
            }
            
            proj.active = false;
            setScore(gameState.current.score);
            playSound(enemy.alive ? 'collect' : 'defeat');
            spawnMoreEnemies();
          }
        });
      });

      // Enemy Updates
      enemies.forEach(enemy => {
        if (!enemy.alive) return;
        
        if (enemy.type === 'air') {
          // Flying movement (sine wave)
          enemy.x += enemy.vx;
          enemy.y += Math.sin(Date.now() / 200) * 4;
        } else {
          // Ground movement
          enemy.vy += GRAVITY;
          enemy.y += enemy.vy;
          enemy.x += enemy.vx;
        }

        // Patrol logic
        if (enemy.x <= enemy.patrolRange.min) {
          enemy.vx = Math.abs(enemy.vx);
          enemy.facingRight = true;
        } else if (enemy.x + enemy.width >= enemy.patrolRange.max) {
          enemy.vx = -Math.abs(enemy.vx);
          enemy.facingRight = false;
        }

        // Magnetic attraction to head when player is falling above
        if (player.vy > 0 && 
            player.y + player.height < enemy.y && 
            Math.abs((player.x + player.width/2) - (enemy.x + enemy.width/2)) < 150 &&
            Math.abs((player.y + player.height) - enemy.y) < 200) {
          // Gently pull player towards enemy center for easier stomping
          player.x += (enemy.x + (enemy.width - player.width)/2 - player.x) * 0.15;
        }

        // Enemy Collision with Player
        const dist = Math.sqrt(Math.pow(player.x - enemy.x, 2) + Math.pow(player.y - enemy.y, 2));
        if (dist < 90) {
          // If falling onto enemy
          if (player.vy > 0 && player.y + player.height < enemy.y + enemy.height / 1.5) {
            enemy.alive = false;
            player.vy = JUMP_FORCE * 0.85; // Bounce off
            gameState.current.score += 5;
            setScore(gameState.current.score);
            playSound('defeat');
            spawnMoreEnemies();
          } else {
            // Player hit by enemy
            player.hp = (player.hp || 3) - 1;
            if (player.hp <= 0) {
              gameState.current.status = 'gameOver';
              setStatus('gameOver');
              playSound('gameOver');
            } else {
              playSound('hit');
              // Simple knockback
              player.vx = player.x < enemy.x ? -15 : 15;
              player.vy = -10;
              // Briefly move player away to avoid multiple hits
              player.x += player.vx * 2;
            }
          }
        }
      });

      // Platform Collisions
      [player, pineapple, ...enemies].forEach(entity => {
        if ('alive' in entity && (!entity.alive || (entity as any).type === 'air')) return;
        
        entity.onGround = false;
        platforms.forEach(plat => {
          if (
            entity.vx >= -20 && entity.x + entity.width > plat.x &&
            entity.x < plat.x + plat.width &&
            entity.y + entity.height > plat.y &&
            entity.y + entity.height < plat.y + plat.height + entity.vy + 5
          ) {
            if (entity.vy > 0) {
              entity.y = plat.y - entity.height;
              entity.vy = 0;
              entity.onGround = true;
            }
          }
        });

        // Boundary checks
        if (entity.x < 0) entity.x = 0;
        if (entity.x + entity.width > CANVAS_WIDTH) entity.x = CANVAS_WIDTH - entity.width;
        if (entity.y + entity.height > CANVAS_HEIGHT) {
           entity.y = CANVAS_HEIGHT - entity.height;
           entity.vy = 0;
           entity.onGround = true;
        }
      });

      // Catching pineapple
      const dist = Math.sqrt(
        Math.pow(player.x - pineapple.x, 2) + Math.pow(player.y - pineapple.y, 2)
      );

      if (dist < 100) {
        gameState.current.score += 1;
        setScore(gameState.current.score);
        setLastCatch(Date.now());
        playSound('collect');
        // Respawn pineapple
        pineapple.x = Math.random() * (CANVAS_WIDTH - 100);
        pineapple.y = 50;
        pineapple.vx = (Math.random() - 0.5) * 25;
      }
    };

    const draw = () => {
      if (!ctx) return;

      // Draw background
      if (imagesRef.current.background && imagesRef.current.background.complete) {
        ctx.drawImage(imagesRef.current.background, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.fillStyle = 'rgba(6, 78, 59, 0.4)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      } else {
        ctx.fillStyle = '#064e3b';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }

      const { player, pineapple, enemies, projectiles, platforms } = gameState.current;

      // Draw platforms
      platforms.forEach((plat, index) => {
        if (imagesRef.current.platform && imagesRef.current.platform.complete) {
          ctx.drawImage(imagesRef.current.platform, plat.x, plat.y, plat.width, plat.height);
          ctx.fillStyle = index === 0 ? '#34d399' : '#10b981';
          ctx.fillRect(plat.x, plat.y, plat.width, index === 0 ? 8 : 4);
        } else {
          ctx.fillStyle = index === 0 ? '#065f46' : '#78350f';
          ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
          ctx.fillStyle = index === 0 ? '#34d399' : '#10b981';
          ctx.fillRect(plat.x, plat.y, plat.width, index === 0 ? 8 : 4);
        }
      });

      // Draw Projectiles
      projectiles.forEach(proj => {
        if (!proj.active) return;
        ctx.fillStyle = '#f97316'; // orange-500
        ctx.shadowBlur = 40;
        ctx.shadowColor = '#fbbf24'; // yellow-400
        ctx.beginPath();
        ctx.arc(proj.x + proj.width / 2, proj.y + proj.height / 2, proj.width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // Draw Enemies
      enemies.forEach(enemy => {
        if (!enemy.alive) return;
        let img = imagesRef.current.monkey;
        if (enemy.type === 'air') img = imagesRef.current.bat;
        if (enemy.type === 'boss') img = imagesRef.current.gorilla;

        ctx.save();
        if (!enemy.facingRight) {
          ctx.translate(enemy.x + enemy.width, enemy.y);
          ctx.scale(-1, 1);
          if (img && img.complete) {
            ctx.drawImage(img, 0, 0, enemy.width, enemy.height);
          } else {
            ctx.fillStyle = enemy.type === 'air' ? '#a855f7' : (enemy.type === 'boss' ? '#1f2937' : 'brown');
            ctx.fillRect(0, 0, enemy.width, enemy.height);
          }
        } else {
          if (img && img.complete) {
            ctx.drawImage(img, enemy.x, enemy.y, enemy.width, enemy.height);
          } else {
            ctx.fillStyle = enemy.type === 'air' ? '#a855f7' : (enemy.type === 'boss' ? '#1f2937' : 'brown');
            ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
          }
        }
        ctx.restore();

        // Draw Boss HP bar
        if (enemy.type === 'boss' && enemy.hp !== undefined) {
          const barWidth = enemy.width;
          const barHeight = 20;
          const fillWidth = (enemy.hp / 10) * barWidth;
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(enemy.x, enemy.y - 30, barWidth, barHeight);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(enemy.x, enemy.y - 30, fillWidth, barHeight);
        }
      });

      // Draw Player (Banana)
      ctx.save();
      if (!player.facingRight) {
        ctx.translate(player.x + player.width, player.y);
        ctx.scale(-1, 1);
        if (imagesRef.current.banana && imagesRef.current.banana.complete) {
          ctx.drawImage(imagesRef.current.banana, 0, 0, player.width, player.height);
        } else {
          ctx.fillStyle = 'yellow';
          ctx.fillRect(0, 0, player.width, player.height);
        }
      } else {
        if (imagesRef.current.banana && imagesRef.current.banana.complete) {
          ctx.drawImage(imagesRef.current.banana, player.x, player.y, player.width, player.height);
        } else {
          ctx.fillStyle = 'yellow';
          ctx.fillRect(player.x, player.y, player.width, player.height);
        }
      }
      ctx.restore();

      // Draw Player HP Bar
      if (player.hp !== undefined && player.maxHp !== undefined) {
        const barWidth = 100;
        const barHeight = 15;
        const fillWidth = (player.hp / player.maxHp) * barWidth;
        const barX = player.x + (player.width - barWidth) / 2;
        const barY = player.y - 25;
        
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        ctx.fillStyle = '#10b981'; // emerald-500
        ctx.fillRect(barX, barY, fillWidth, barHeight);
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.strokeRect(barX, barY, barWidth, barHeight);
      }

      // Draw Target (Pineapple)
      if (imagesRef.current.pineapple && imagesRef.current.pineapple.complete) {
        ctx.drawImage(imagesRef.current.pineapple, pineapple.x, pineapple.y, pineapple.width, pineapple.height);
      } else {
        ctx.fillStyle = 'orange';
        ctx.fillRect(pineapple.x, pineapple.y, pineapple.width, pineapple.height);
      }
    };

    const loop = () => {
      update();
      draw();
      animationFrameId = requestAnimationFrame(loop);
    };

    loop();
    return () => cancelAnimationFrame(animationFrameId);
  }, [status]);

  return (
    <div className="w-full h-full min-h-screen bg-emerald-950 font-sans relative overflow-hidden flex flex-col text-white">
      {/* Background Decorative Elements */}
      <div className="absolute inset-0 opacity-20 pointer-events-none">
        <div className="absolute top-20 left-10 w-64 h-64 bg-emerald-400 rounded-full blur-3xl"></div>
        <div className="absolute bottom-40 right-20 w-80 h-80 bg-emerald-600 rounded-full blur-3xl"></div>
      </div>

      {/* Stylized Header */}
      <nav className="relative z-20 flex justify-between items-center px-6 md:px-10 py-6 bg-black/40 backdrop-blur-md border-b border-white/10">
        <div className="flex gap-8 md:gap-12">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-widest text-emerald-400 font-bold">Potassium Points</span>
            <span className="text-2xl font-black tabular-nums">{score.toString().padStart(5, '0')}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-widest text-emerald-400 font-bold">Level</span>
            <span className="text-2xl font-black tabular-nums">{level}</span>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden sm:flex gap-2">
            {[1, 2, 3].map((i) => (
              <div 
                key={i} 
                className={`w-6 h-6 rounded-full shadow-[0_0_10px_rgba(239,68,68,0.5)] ${i <= 3 ? 'bg-red-500' : 'bg-white/20'}`}
              ></div>
            ))}
          </div>
          <div className="px-4 py-2 bg-white text-emerald-950 font-black rounded-lg text-sm tracking-tighter">
            {level === 10 ? 'FINAL BOSS' : `STAGE ${level}`}
          </div>
        </div>
      </nav>

      {/* Main Game Stage */}
      <main className="relative flex-1 w-full h-full flex flex-col items-center justify-center overflow-hidden">
        <div className="relative w-full h-full max-h-[calc(100vh-200px)] aspect-video shadow-[0_0_100px_rgba(0,0,0,0.6)] border-y-4 md:border-8 border-emerald-900/50">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="bg-emerald-900/20 block w-full h-full object-contain"
          />

          {/* Catch Feedback */}
          {Date.now() - lastCatch < 1000 && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none animate-ping text-yellow-400 text-6xl md:text-9xl font-black opacity-30">
              GOTCHA!
            </div>
          )}

          {/* Overlays */}
          {status !== 'playing' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-950/90 backdrop-blur-2xl transition-all duration-500">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-0 opacity-10 pointer-events-none">
                <h1 className="text-[180px] md:text-[400px] font-black tracking-tighter select-none">
                  {status === 'win' ? 'VICTORY' : 'CHASE'}
                </h1>
              </div>
              
              <div className="relative z-10 text-center px-4">
                <h2 className={`text-5xl md:text-8xl font-black mb-12 tracking-tight drop-shadow-2xl ${status === 'win' ? 'text-yellow-400 animate-bounce' : 'text-white'}`}>
                  {status === 'idle' ? 'BANANA CHASE' : status === 'win' ? 'YOU WIN!' : 'STREAK ENDED'}
                </h2>
                
                {status === 'win' && (
                   <div className="mb-12 text-white font-black text-3xl md:text-5xl uppercase tracking-tighter">
                      Perfect Performance
                   </div>
                )}

                <button
                  onClick={() => {
                    initAudio();
                    resetGame();
                  }}
                  className="px-16 py-6 bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black rounded-3xl transition-all transform hover:scale-110 active:scale-95 shadow-[0_0_50px_rgba(52,211,153,0.4)] text-2xl md:text-3xl uppercase tracking-widest"
                >
                  {status === 'idle' ? 'Start Adventure' : status === 'win' ? 'Play Again' : 'Resume Sequence'}
                </button>
                
                <p className="mt-8 text-emerald-400 font-black animate-pulse tracking-[0.3em] text-sm md:text-base">
                  PRESS ENTER OR TAP TO SYNC
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Game Controls (Always Visible) */}
        <div className="mt-4 md:mt-8 flex items-center justify-between w-full max-w-6xl px-4 gap-4 md:gap-12">
          <div className="flex gap-3 md:gap-6">
            <button 
              onMouseDown={() => gameState.current.keys.left = true}
              onMouseUp={() => gameState.current.keys.left = false}
              onTouchStart={(e) => { e.preventDefault(); gameState.current.keys.left = true; }}
              onTouchEnd={(e) => { e.preventDefault(); gameState.current.keys.left = false; }}
              className="w-20 h-20 md:w-28 md:h-28 bg-emerald-800/80 border-2 border-white/20 rounded-3xl flex items-center justify-center active:scale-90 active:bg-emerald-600 transition-all shadow-xl select-none"
            >
              <span className="text-3xl md:text-5xl">◀</span>
            </button>
            <button 
              onMouseDown={() => gameState.current.keys.right = true}
              onMouseUp={() => gameState.current.keys.right = false}
              onTouchStart={(e) => { e.preventDefault(); gameState.current.keys.right = true; }}
              onTouchEnd={(e) => { e.preventDefault(); gameState.current.keys.right = false; }}
              className="w-20 h-20 md:w-28 md:h-28 bg-emerald-800/80 border-2 border-white/20 rounded-3xl flex items-center justify-center active:scale-90 active:bg-emerald-600 transition-all shadow-xl select-none"
            >
              <span className="text-3xl md:text-5xl">▶</span>
            </button>
          </div>
          
          <div className="flex gap-4 md:gap-8 items-center">
            <button 
              onMouseDown={() => {
                if (!gameState.current.keys.shoot) shootFireball();
                gameState.current.keys.shoot = true;
              }}
              onMouseUp={() => gameState.current.keys.shoot = false}
              onTouchStart={(e) => { 
                e.preventDefault(); 
                if (!gameState.current.keys.shoot) shootFireball();
                gameState.current.keys.shoot = true; 
              }}
              onTouchEnd={(e) => { e.preventDefault(); gameState.current.keys.shoot = false; }}
              className="w-20 h-20 md:w-32 md:h-32 bg-red-500 text-white border-4 border-white/40 rounded-3xl flex flex-col items-center justify-center active:scale-90 active:bg-red-400 transition-all shadow-[0_0_40px_rgba(239,68,68,0.6)] select-none"
            >
              <span className="text-[10px] md:text-xs font-black mb-1">POWER</span>
              <span className="text-2xl md:text-4xl font-black">FIRE</span>
            </button>

            <button 
              onMouseDown={() => gameState.current.keys.up = true}
              onMouseUp={() => gameState.current.keys.up = false}
              onTouchStart={(e) => { e.preventDefault(); gameState.current.keys.up = true; }}
              onTouchEnd={(e) => { e.preventDefault(); gameState.current.keys.up = false; }}
              className="w-24 h-24 md:w-40 md:h-40 bg-emerald-400 text-emerald-950 border-4 border-white/40 rounded-full flex items-center justify-center active:scale-90 active:bg-emerald-300 transition-all shadow-[0_0_60px_rgba(52,211,153,0.7)] select-none"
            >
              <span className="text-3xl md:text-5xl font-black italic">JUMP</span>
            </button>
          </div>
        </div>
      </main>

      {/* Stylized Footer (Desktop Legend) */}
      <footer className="relative z-20 hidden md:flex justify-center py-6 bg-black/20 border-t border-white/5">
        <div className="flex gap-4 items-center bg-white/10 px-6 py-3 rounded-2xl border border-white/5 backdrop-blur-md">
          <div className="flex gap-1.5">
            {['A', 'W', 'D', 'F'].map((key) => (
              <div key={key} className="w-10 h-10 rounded-lg bg-emerald-800/50 border border-white/10 flex items-center justify-center text-sm font-black text-emerald-400 shadow-inner">
                {key}
              </div>
            ))}
          </div>
          <div className="h-6 w-px bg-white/10 mx-2"></div>
          <span className="text-[10px] font-black text-emerald-300 uppercase tracking-[0.2em]">
            F to Shoot Fireballs
          </span>
        </div>
      </footer>
    </div>
  );
}
