export const GAME_CONFIG = {
  world: {
    width: 1600,
    height: 900,
    gravity: 0.65, // Slightly increased for better weight
    friction: 0.9,
    fixedDt: 1 / 60,
    maxFrameTime: 0.25,
  },
  
  player: {
    width: 64,
    height: 110,
    render: {
      width: 125,
      height: 153,
      anchorX: 0.5,
      anchorY: 1.0,
      offsetX: 0,
      offsetY: 4
    },
    moveSpeed: 10,
    jumpForce: -17,
    airResistance: 0.98,
    coyoteTime: 0.15, // seconds for smooth ledge jump responsiveness
    jumpBuffer: 0.15, // seconds for pre-landing jump buffering
    variableJumpModifier: 0.5,
    maxHp: 3,
    invulnerabilityDuration: 1.0, // seconds
  },

  pineapple: {
    width: 120,
    height: 150,
    escapeDist: 250,
    jumpChance: 0.05,
  },

  enemies: {
    ground: {
      width: 120,
      height: 120,
      speed: 4,
    },
    air: {
      width: 110,
      height: 90,
      speed: 5,
      floatAmplitude: 5,
      floatFrequency: 0.005,
    },
    boss: {
      width: 320,
      height: 320,
      speed: 2.5,
      maxHp: 15,
    }
  },

  projectiles: {
    width: 60,
    height: 40,
    speed: 24,
    fireRate: 0.3, // seconds
  },

  particles: {
    maxParticles: 300,
  },

  assets: {
    background: '/src/assets/images/forest_background_v2_1786289964852.jpg',
    banana: '/src/assets/images/banana_character_sprites_1786299780067.jpg',
    pineapple: '/src/assets/images/pineapple_target_sprite_1786299790175.jpg',
    monkey: '/src/assets/images/monkey_enemy_1786289999940.jpg',
    bat: '/src/assets/images/bat_enemy_1786291319210.jpg',
    gorilla: '/src/assets/images/gorilla_boss_1786291495716.jpg',
    platform: '/src/assets/images/forest_platform_1786289694050.jpg',
  }
};
