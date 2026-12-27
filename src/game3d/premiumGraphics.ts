// Gráficos de primeira qualidade (pedido do Odair, 27/12 noite:
// "se os gráficos ainda não estiverem de primeira qualidade, implemente
// em primeira qualidade"). O que faltava para sair do low-poly chapado:
// céu de cor única, sem luz de ambiente baseada em imagem, sem luz de
// contorno e partículas quadradas. Aqui, tudo procedural (zero assets,
// zero custo de download) e barato no celular:
//  - cúpula de céu em gradiente de 3 paradas + brilho do sol + dither
//    anti-bandas, com a paleta de cada fase;
//  - ambiente PBR via PMREM de um equiretangular pintado em canvas
//    (reflexo/brilho coerente com o céu da fase em todo material);
//  - sprite redondo macio para partículas (antes: quadrado);
//  - polimento de materiais: intensidade de ambiente por metalicidade
//    e anisotropia máxima nas texturas procedurais do realismo.
// Quem liga na cena é o Game3D; o governador de performance continua
// mandando em pixelRatio/sombra (qualidade alta só onde o FPS aguenta).

import * as THREE from 'three';
import type { Level3D } from './levels';
import type { QualityTier } from './perf';

export interface SkyPalette {
  zenith: THREE.Color;
  horizon: THREE.Color;
  ground: THREE.Color;
  sun: THREE.Color;
  rim: THREE.Color;
  fog: THREE.Color;
}

const WHITE = new THREE.Color('#ffffff');

/** Paleta da fase: zênite profundo, horizonte luminoso, neblina casando. */
export function paletteForLevel(info: Level3D): SkyPalette {
  const sky = new THREE.Color(info.sky);
  const accent = new THREE.Color(info.accent);
  const ground = new THREE.Color(info.ground);
  const zenith = sky.clone().multiplyScalar(0.42).lerp(accent, 0.22);
  const horizon = sky.clone().lerp(WHITE, 0.30);
  return {
    zenith,
    horizon,
    ground: ground.clone().multiplyScalar(0.8),
    sun: new THREE.Color('#fff3c4'),
    rim: accent.clone().lerp(WHITE, 0.25),
    // Neblina na cor do horizonte: o fundo some no céu sem faixa suja.
    fog: horizon.clone().lerp(sky, 0.35),
  };
}

export interface SkyDome {
  mesh: THREE.Mesh;
  update: (palette: SkyPalette) => void;
  dispose: () => void;
}

/** Cúpula de céu: gradiente + halo do sol + dither (sem bandas de cor). */
export function makeSkyDome(sunDirection: THREE.Vector3): SkyDome {
  const uniforms = {
    uZenith: { value: new THREE.Color('#2f7d5b') },
    uHorizon: { value: new THREE.Color('#c9f2dc') },
    uGround: { value: new THREE.Color('#14532d') },
    uSunColor: { value: new THREE.Color('#fff3c4') },
    uSunDir: { value: sunDirection.clone().normalize() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.65, h), 0.85))
          : mix(uHorizon, uGround, smoothstep(0.0, -0.45, h));
        float sunAmt = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sunAmt, 220.0) * 1.35 + pow(sunAmt, 10.0) * 0.28);
        // Dither de 1/255: mata as bandas do gradiente em tela de celular.
        col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(92, 32, 16), material);
  mesh.name = 'skyDome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {
    mesh,
    update(palette) {
      uniforms.uZenith.value.copy(palette.zenith);
      uniforms.uHorizon.value.copy(palette.horizon);
      uniforms.uGround.value.copy(palette.ground);
      uniforms.uSunColor.value.copy(palette.sun);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

const css = (c: THREE.Color) => `#${c.getHexString()}`;

/**
 * Ambiente PBR da fase: equiretangular pintado em canvas (céu, horizonte
 * luminoso, chão e mancha do sol) convertido por PMREM. É o que dá
 * brilho/reflexo coerente em casca, escama, metal do robô e coroa —
 * sem baixar HDRI nenhum. Regenerado a cada fase (custo único, ~ms).
 */
export function makeEnvironment(renderer: THREE.WebGLRenderer, palette: SkyPalette): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, css(palette.zenith));
  grad.addColorStop(0.42, css(palette.horizon));
  grad.addColorStop(0.52, css(palette.horizon.clone().lerp(WHITE, 0.35)));
  grad.addColorStop(0.58, css(palette.ground));
  grad.addColorStop(1, css(palette.ground.clone().multiplyScalar(0.55)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  // Mancha do sol (direção casada com a luz direcional da cena).
  const sun = ctx.createRadialGradient(356, 62, 2, 356, 62, 90);
  sun.addColorStop(0, 'rgba(255,246,200,1)');
  sun.addColorStop(0.18, 'rgba(255,238,170,0.85)');
  sun.addColorStop(1, 'rgba(255,238,170,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 256);
  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(equirect).texture;
  equirect.dispose();
  pmrem.dispose();
  return env;
}

let softDot: THREE.Texture | null = null;

/** Sprite redondo macio para partículas (antes era quadrado chapado). */
export function softDotTexture(): THREE.Texture {
  if (softDot) return softDot;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  softDot = new THREE.CanvasTexture(canvas);
  return softDot;
}

/**
 * Polimento final dos materiais da fase: metal reflete mais o ambiente,
 * superfície fosca recebe só o banho de luz; texturas procedurais com
 * anisotropia máxima do aparelho (nítidas em ângulo rasante).
 */
export function polishMaterials(root: THREE.Object3D, maxAnisotropy: number): void {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of materials) {
      if (m instanceof THREE.MeshStandardMaterial) {
        m.envMapIntensity = m.metalness > 0.35 ? 1.15 : 0.62;
        for (const tex of [m.map, m.bumpMap, m.roughnessMap]) {
          if (tex && tex.anisotropy !== anisotropy) {
            tex.anisotropy = anisotropy;
            tex.needsUpdate = true;
          }
        }
      }
    }
  });
}

/** Sombra suave de verdade só no nível bonito; nos demais, PCF barato. */
export function shadowTypeForTier(tier: QualityTier): THREE.ShadowMapType {
  return tier === 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
}
