// Cena da Lua do robô B.O.L.A.: superfície jogável + cenário espacial
// completo (Terra, estrelas, módulo lunar, rover, bandeira, cristais),
// foguete cartoon da viagem e props 3D de pedra/papel/tesoura.
// Tudo procedural, sem texturas externas e com poucos meshes (< ~180)
// para o celular não pagar centenas de draw calls.
//
// Caixas jogáveis (x centro, topo y, largura, profundidade z, cz = 0):
//   chão        (0,    0,   22,  7)
//   plataformas (-6,   1.6, 3.4, 3) (-1.5, 2.8, 3, 3)
//               (3,    1.7, 3.4, 3) (7,    3,   3, 3)
// O topo visual de cada caixa bate exatamente no y informado; a
// decoração fica nas bordas (z perto de ±3 no chão, fundo z < -2)
// para não invadir a pista onde o jogador anda.

import * as THREE from 'three';

// ---------------------------------------------------------------- helpers

const std = (
  color: string,
  roughness = 0.85,
  metalness = 0,
  flatShading = false,
): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading });

const basic = (color: string, opacity = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    fog: false,
  });

/** Aleatório determinístico: a Lua é a mesma em toda visita. */
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

type AnyMesh = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;

/** Atributo de posição (todas as geometrias daqui são BufferAttribute). */
const positionAttr = (geo: THREE.BufferGeometry): THREE.BufferAttribute =>
  geo.getAttribute('position') as THREE.BufferAttribute;

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): AnyMesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/** Rocha facetada irregular (dodecaedro achatado e girado). */
function rock(r: number, color: string, rand: () => number): AnyMesh {
  const m = mesh(
    new THREE.DodecahedronGeometry(r, 0),
    std(color, 0.95, 0, true),
  );
  m.scale.set(1, 0.62 + rand() * 0.35, 0.8 + rand() * 0.35);
  m.rotation.set(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Luzinha piscante nomeada (esfera emissiva visual, sem custo de luz). */
function blinkLight(color: string, r = 0.09): AnyMesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 1,
    fog: false,
  });
  const m = mesh(new THREE.SphereGeometry(r, 10, 8), mat);
  m.name = 'moonBlinkLight';
  return m;
}

// ------------------------------------------------------- superfície jogável

interface MoonBox {
  cx: number;
  top: number;
  w: number;
  d: number;
}

const MOON_BOXES: MoonBox[] = [
  { cx: 0, top: 0, w: 22, d: 7 },
  { cx: -6, top: 1.6, w: 3.4, d: 3 },
  { cx: -1.5, top: 2.8, w: 3, d: 3 },
  { cx: 3, top: 1.7, w: 3.4, d: 3 },
  { cx: 7, top: 3, w: 3, d: 3 },
];

const SOIL = '#8f949e';
const SOIL_TOP = '#b9bdc6';
const SOIL_DARK = '#6e737d';

/** Caixa jogável: laje de solo lunar com topo claro e base rochosa. */
function playableBox(box: MoonBox, isGround: boolean, blink: THREE.Group): THREE.Group {
  const g = new THREE.Group();
  const slabH = isGround ? 1.4 : 0.5;

  const slab = mesh(
    new THREE.BoxGeometry(box.w, slabH, box.d),
    std(SOIL, 0.98),
    box.cx,
    box.top - 0.05 - slabH / 2,
    0,
  );
  slab.receiveShadow = true;
  g.add(slab);

  // Pele clara do topo (poeira lunar): a face de cima fica exatamente
  // no y da caixa jogável.
  const skin = mesh(
    new THREE.BoxGeometry(box.w + 0.04, 0.05, box.d + 0.04),
    std(SOIL_TOP, 1),
    box.cx,
    box.top - 0.025,
    0,
  );
  skin.receiveShadow = true;
  g.add(skin);

  if (!isGround) {
    // Underside de rocha afunilada: ilha flutuante de gravidade baixa.
    const under = mesh(
      new THREE.CylinderGeometry(1, 0.32, 1.25, 4, 1),
      std(SOIL_DARK, 0.98, 0, true),
      box.cx,
      box.top - slabH - 0.6,
      0,
    );
    under.rotation.y = Math.PI / 4;
    under.scale.set((box.w - 0.25) / Math.SQRT2, 1, (box.d - 0.25) / Math.SQRT2);
    under.castShadow = true;
    g.add(under);

    // Luzinhas de pouso nos cantos da frente: lê a borda de longe.
    for (const sx of [-1, 1]) {
      const lamp = blinkLight('#67e8f9', 0.075);
      lamp.position.set(box.cx + sx * (box.w / 2 - 0.18), box.top + 0.05, box.d / 2 - 0.16);
      blink.add(lamp);
    }
  }
  return g;
}

/** Cratera: disco escuro afundado + borda levantada (torus achatado). */
function crater(x: number, y: number, z: number, r: number): THREE.Group {
  const g = new THREE.Group();
  const bowl = mesh(
    new THREE.CircleGeometry(r, 24),
    std('#7c818b', 1),
    x,
    y + 0.012,
    z,
  );
  bowl.rotation.x = -Math.PI / 2;
  bowl.receiveShadow = true;
  g.add(bowl);
  const rim = mesh(
    new THREE.TorusGeometry(r, r * 0.16, 8, 28),
    std('#a6abb5', 1, 0, true),
    x,
    y + 0.02,
    z,
  );
  rim.rotation.x = Math.PI / 2;
  rim.scale.z = 0.45; // achata a borda na vertical após o giro
  rim.receiveShadow = true;
  g.add(rim);
  return g;
}

/** Cluster de cristais brilhantes que pulsam (grupo nomeado 'crystals'). */
function crystalCluster(
  x: number,
  y: number,
  z: number,
  scale: number,
  rand: () => number,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const colors = ['#22d3ee', '#a78bfa', '#67e8f9'];
  const base = rock(0.42 * scale, '#5b606b', rand);
  base.position.y = 0.08 * scale;
  g.add(base);
  const shards: Array<[number, number, number, number]> = [
    [0, 0.62, 0, 0],
    [-0.3, 0.42, 0.12, 0.38],
    [0.32, 0.48, -0.08, -0.34],
    [0.1, 0.34, 0.3, 0.18],
  ];
  shards.forEach(([sx, h, sz, tilt], i) => {
    const mat = new THREE.MeshStandardMaterial({
      color: colors[i % colors.length],
      roughness: 0.15,
      metalness: 0.1,
      emissive: colors[i % colors.length],
      emissiveIntensity: 0.85,
      flatShading: true,
    });
    const shard = mesh(
      new THREE.OctahedronGeometry(0.2 * scale, 0),
      mat,
      sx * scale,
      h * scale,
      sz * scale,
    );
    shard.scale.y = 2.1;
    shard.rotation.z = tilt;
    shard.name = 'moonCrystal';
    g.add(shard);
  });
  return g;
}

// ------------------------------------------------------------- cenário céu

/** Terra azul grande no céu, com continentes e nuvens em relevo. */
function makeEarth(): THREE.Group {
  const earth = new THREE.Group();
  earth.name = 'earth';
  const R = 3.4;
  earth.position.set(8.2, 9.4, -20);

  const ocean = mesh(
    new THREE.SphereGeometry(R, 36, 24),
    new THREE.MeshStandardMaterial({
      color: '#2563eb',
      roughness: 0.55,
      emissive: '#1d4ed8',
      emissiveIntensity: 0.28,
    }),
  );
  earth.add(ocean);

  // Atmosfera: halo translúcido um pouco maior que o planeta.
  const halo = mesh(
    new THREE.SphereGeometry(R * 1.07, 32, 20),
    basic('#60a5fa', 0.16),
  );
  halo.name = 'earthHalo';
  earth.add(halo);

  // Continentes: calotas achatadas coladas na esfera, espalhadas em
  // longitude para sempre haver terra visível enquanto ela gira.
  const landMat = std('#22c55e', 0.8);
  const sandMat = std('#e7c873', 0.85);
  const patches: Array<[number, number, number, boolean]> = [
    // [longitude°, latitude°, raio, areia?]
    [-30, 32, 0.95, false], [-52, -8, 0.62, false], [18, 42, 0.8, true],
    [38, 6, 0.72, true], [78, 34, 0.9, false], [118, -22, 0.58, true],
    [150, 18, 0.66, false], [-120, 40, 0.85, false], [-150, -18, 0.5, false],
    [0, -38, 0.45, false],
  ];
  for (const [lon, lat, r, sandy] of patches) {
    const phi = THREE.MathUtils.degToRad(90 - lat);
    const theta = THREE.MathUtils.degToRad(lon);
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.sin(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.cos(theta),
    );
    const patch = mesh(
      new THREE.SphereGeometry(r, 14, 10),
      sandy ? sandMat : landMat,
      dir.x * R * 0.985,
      dir.y * R * 0.985,
      dir.z * R * 0.985,
    );
    patch.scale.set(1.25, 0.8, 0.32);
    patch.lookAt(dir.clone().multiplyScalar(R * 2));
    earth.add(patch);
  }

  // Nuvens: faixas brancas achatadas girando um tico mais rápido.
  const clouds = new THREE.Group();
  clouds.name = 'earthClouds';
  const cloudMat = basic('#ffffff', 0.88);
  const rand = seededRand(777);
  for (let i = 0; i < 7; i++) {
    const lon = rand() * Math.PI * 2;
    const lat = (rand() - 0.5) * 1.7;
    const dir = new THREE.Vector3(
      Math.cos(lat) * Math.sin(lon),
      Math.sin(lat),
      Math.cos(lat) * Math.cos(lon),
    );
    const cloud = mesh(
      new THREE.SphereGeometry(0.5 + rand() * 0.45, 12, 8),
      cloudMat,
      dir.x * R * 1.02,
      dir.y * R * 1.02,
      dir.z * R * 1.02,
    );
    cloud.scale.set(1.7, 0.42, 0.3);
    cloud.lookAt(dir.clone().multiplyScalar(R * 2));
    clouds.add(cloud);
  }
  earth.add(clouds);
  return earth;
}

/** Céu estrelado em Points + pano de fundo espacial em degradê. */
function makeSky(): THREE.Group {
  const g = new THREE.Group();

  // Degradê por vértice: azul-noite em cima, roxo escuro no horizonte.
  const skyGeo = new THREE.PlaneGeometry(110, 55, 1, 8);
  const pos = positionAttr(skyGeo);
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color('#020617');
  const bottom = new THREE.Color('#1e1b4b');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp(pos.getY(i) / 55 + 0.5, 0, 1);
    tmp.copy(bottom).lerp(top, t);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const sky = mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
    0,
    12,
    -34,
  );
  sky.name = 'moonSky';
  g.add(sky);

  const rand = seededRand(4242);
  const count = 420;
  const starPos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    starPos[i * 3] = (rand() - 0.5) * 64;
    starPos[i * 3 + 1] = 1.5 + rand() * 22;
    starPos[i * 3 + 2] = -16 - rand() * 14;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: '#e0f2fe',
      size: 0.13,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
      fog: false,
      depthWrite: false,
    }),
  );
  stars.name = 'stars';
  g.add(stars);

  // Sol distante com halo, canto oposto à Terra.
  const sun = mesh(new THREE.SphereGeometry(0.55, 16, 12), basic('#fef9c3'), -14, 12.5, -26);
  const sunHalo = mesh(new THREE.SphereGeometry(1.15, 16, 12), basic('#fde68a', 0.22), -14, 12.5, -26);
  g.add(sun, sunHalo);
  return g;
}

/** Cordilheira lunar ao fundo + planície que se perde no horizonte. */
function makeBackdrop(rand: () => number): THREE.Group {
  const g = new THREE.Group();

  const plain = mesh(
    new THREE.CircleGeometry(46, 40),
    std('#7e838e', 1),
    0,
    -1.46,
    -6,
  );
  plain.rotation.x = -Math.PI / 2;
  plain.receiveShadow = true;
  g.add(plain);

  const peaks: Array<[number, number, number]> = [
    [-17, 5.2, -13], [-11.5, 3.6, -11], [-6, 4.6, -14], [-0.5, 3.1, -11.5],
    [5, 5.6, -14], [10.5, 3.8, -11], [16.5, 4.8, -13],
  ];
  for (const [x, h, z] of peaks) {
    const peak = mesh(
      new THREE.ConeGeometry(h * 0.85, h, 7),
      std('#6b7280', 1, 0, true),
      x,
      -1.46 + h / 2,
      z,
    );
    peak.scale.z = 0.55;
    peak.rotation.y = rand() * Math.PI;
    g.add(peak);
    const cap = mesh(
      new THREE.ConeGeometry(h * 0.3, h * 0.34, 7),
      std('#c3c8d1', 1, 0, true),
      x,
      -1.46 + h * 0.84,
      z,
    );
    cap.scale.z = 0.55;
    cap.rotation.y = peak.rotation.y;
    g.add(cap);
  }

  // Crateras distantes na planície, atrás da pista.
  g.add(crater(-13, -1.47, -7.5, 1.7));
  g.add(crater(13.5, -1.47, -8, 2.1));
  g.add(crater(2, -1.47, -9.5, 1.3));
  return g;
}

// ------------------------------------------------------------ props da cena

/** Módulo lunar pousado à esquerda, com pernas, escada e farol. */
function makeLander(blink: THREE.Group): THREE.Group {
  const g = new THREE.Group();
  g.name = 'lunarModule';
  g.position.set(-9.15, 0, -2.05);
  g.rotation.y = 0.5;

  const gold = std('#d97706', 0.45, 0.65, true);
  const silver = std('#cbd5e1', 0.35, 0.7);

  // Corpo octogonal dourado (folha térmica) + cabine.
  const body = mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.95, 8), gold, 0, 1.15, 0);
  body.castShadow = true;
  g.add(body);
  const cabin = mesh(new THREE.BoxGeometry(0.95, 0.7, 0.9), silver, 0, 1.95, 0);
  cabin.castShadow = true;
  g.add(cabin);
  const roof = mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.35, 8), gold, 0, 2.45, 0);
  g.add(roof);

  // Janelinhas triangulares escuras viradas para a pista (+z local).
  for (const sx of [-1, 1]) {
    const win = mesh(
      new THREE.CircleGeometry(0.17, 3),
      basic('#0f172a'),
      sx * 0.26,
      2.05,
      0.46,
    );
    win.rotation.z = Math.PI;
    g.add(win);
  }
  const stripe = mesh(new THREE.CylinderGeometry(0.97, 0.97, 0.16, 8, 1, true), std('#facc15', 0.5, 0.3), 0, 0.82, 0);
  g.add(stripe);

  // Quatro pernas inclinadas com pés redondos.
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const leg = mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.35, 8),
      silver,
      sx * 0.95,
      0.55,
      sz * 0.95,
    );
    leg.rotation.z = sx * 0.62;
    leg.rotation.x = -sz * 0.62;
    leg.castShadow = true;
    g.add(leg);
    const foot = mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.07, 12),
      gold,
      sx * 1.32,
      0.04,
      sz * 1.32,
    );
    foot.receiveShadow = true;
    g.add(foot);
  }

  // Escadinha na perna da frente.
  for (let i = 0; i < 3; i++) {
    const rung = mesh(
      new THREE.BoxGeometry(0.34, 0.045, 0.06),
      silver,
      0.72 + i * 0.14,
      0.35 + i * 0.3,
      0.98 - i * 0.02,
    );
    g.add(rung);
  }

  // Antena parabólica + farol piscante no topo.
  const dishPole = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6), silver, -0.55, 2.55, -0.2);
  g.add(dishPole);
  const dish = mesh(
    new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 3),
    std('#e2e8f0', 0.4, 0.5),
    -0.55,
    2.95,
    -0.2,
  );
  dish.rotation.x = Math.PI * 0.78;
  g.add(dish);

  const beacon = blinkLight('#f87171', 0.1);
  beacon.position.set(0, 2.78, 0);
  // Filho do grupo de piscantes, mas na posição mundial do módulo:
  // converte o ponto local para o espaço da cena.
  beacon.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position);
  blink.add(beacon);
  return g;
}

/** Roverzinho com seis rodas, painel solar e antena que gira. */
function makeRover(blink: THREE.Group): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rover';
  g.position.set(8.55, 0, 2.35);
  g.rotation.y = -0.45;

  const gold = std('#b45309', 0.5, 0.55);
  const silver = std('#94a3b8', 0.4, 0.65);
  const dark = std('#334155', 0.7, 0.3);

  const deck = mesh(new THREE.BoxGeometry(1.5, 0.42, 0.95), gold, 0, 0.72, 0);
  deck.castShadow = true;
  g.add(deck);
  const belly = mesh(new THREE.BoxGeometry(1.2, 0.3, 0.75), dark, 0, 0.42, 0);
  g.add(belly);

  // Painel solar inclinado com grade.
  const panel = mesh(new THREE.BoxGeometry(1.35, 0.05, 0.8), std('#1e3a8a', 0.25, 0.6), -0.1, 1.02, 0);
  panel.rotation.z = 0.16;
  panel.castShadow = true;
  g.add(panel);
  for (let i = -1; i <= 1; i++) {
    const line = mesh(new THREE.BoxGeometry(0.03, 0.06, 0.8), std('#60a5fa', 0.3, 0.5), -0.1 + i * 0.42, 1.03 + i * -0.067, 0);
    line.rotation.z = 0.16;
    g.add(line);
  }

  // Seis rodas com cubo claro.
  const wheelGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.16, 14);
  const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10);
  for (const sx of [-0.62, 0, 0.62]) {
    for (const sz of [-0.55, 0.55]) {
      const wheel = mesh(wheelGeo, dark, sx, 0.27, sz);
      wheel.rotation.x = Math.PI / 2;
      wheel.castShadow = true;
      g.add(wheel);
      const hub = mesh(hubGeo, silver, sx, 0.27, sz);
      hub.rotation.x = Math.PI / 2;
      g.add(hub);
    }
  }

  // Mastro com "olhos" câmera.
  const mast = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.75, 8), silver, 0.62, 1.25, 0);
  g.add(mast);
  const head = mesh(new THREE.BoxGeometry(0.42, 0.24, 0.3), silver, 0.62, 1.68, 0);
  head.castShadow = true;
  g.add(head);
  for (const sz of [-0.09, 0.09]) {
    const eye = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), basic('#38bdf8'), 0.85, 1.7, sz);
    eye.rotation.z = Math.PI / 2;
    g.add(eye);
  }

  // Antena giratória nomeada: prato + haste + pontinha piscante.
  const antenna = new THREE.Group();
  antenna.name = 'roverAntenna';
  antenna.position.set(-0.55, 0.95, -0.25);
  const aPole = mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.55, 8), silver, 0, 0.27, 0);
  antenna.add(aPole);
  const dish = mesh(
    new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 3.2),
    std('#e2e8f0', 0.35, 0.55),
    0,
    0.72,
    0,
  );
  dish.rotation.x = Math.PI * 0.82;
  dish.castShadow = true;
  antenna.add(dish);
  const feed = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), silver, 0, 0.78, 0.14);
  feed.rotation.x = 0.7;
  antenna.add(feed);
  g.add(antenna);

  const tip = blinkLight('#4ade80', 0.07);
  tip.position.set(-0.55, 1.95, -0.1);
  tip.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position);
  blink.add(tip);
  return g;
}

/** Bandeira fincada que ondula (plano segmentado com cores por vértice). */
function makeFlag(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'moonFlagPole';
  g.position.set(9.85, 0, -2.55);
  g.rotation.y = Math.PI - 0.35; // pano voa para dentro da cena, não para fora

  const pole = mesh(
    new THREE.CylinderGeometry(0.045, 0.055, 3.1, 10),
    std('#cbd5e1', 0.35, 0.7),
    0,
    1.55,
    0,
  );
  pole.castShadow = true;
  g.add(pole);
  const finial = mesh(new THREE.SphereGeometry(0.11, 12, 10), std('#facc15', 0.3, 0.6), 0, 3.18, 0);
  g.add(finial);
  const base = rock(0.34, '#6e737d', seededRand(99));
  base.position.y = 0.1;
  g.add(base);

  // Bandeira amarela com faixa verde e círculo azul (cores por vértice).
  const W = 1.55;
  const H = 0.95;
  const geo = new THREE.PlaneGeometry(W, H, 16, 8);
  geo.translate(W / 2, 0, 0); // origem na haste: ondula a partir dela
  const pos = positionAttr(geo);
  const colors = new Float32Array(pos.count * 3);
  const yellow = new THREE.Color('#fde047');
  const green = new THREE.Color('#16a34a');
  const blue = new THREE.Color('#2563eb');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const inCircle = Math.hypot(x - W * 0.52, y) < 0.27;
    const onBorder = x > W - 0.14 || Math.abs(y) > H / 2 - 0.11;
    const c = inCircle ? blue : onBorder ? green : yellow;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const flag = mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
    0.05,
    2.62,
    0,
  );
  flag.name = 'moonFlag';
  flag.castShadow = true;
  g.add(flag);
  return g;
}

/** Pegadas na poeira, do módulo até a bandeira (instanciadas). */
function makeFootprints(): THREE.InstancedMesh {
  const geo = new THREE.CircleGeometry(0.16, 12);
  const mat = std('#838892', 1);
  const steps = 16;
  const inst = new THREE.InstancedMesh(geo, mat, steps);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const x = -7.6 + t * 16.4;
    const z = 1.95 + Math.sin(t * Math.PI * 1.6) * 0.55 + (i % 2 === 0 ? -0.17 : 0.17);
    dummy.position.set(x, 0.018, z);
    dummy.rotation.set(-Math.PI / 2, 0, (i % 2 === 0 ? 0.22 : -0.22) + Math.PI / 2);
    dummy.scale.set(0.75, 1.35, 1);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.receiveShadow = true;
  inst.name = 'footprints';
  return inst;
}

/** Postezinho de luz da pista (bulbô entra no grupo piscante). */
function lightPost(x: number, z: number, color: string, blink: THREE.Group): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const pole = mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.15, 8), std('#475569', 0.5, 0.6), 0, 0.57, 0);
  pole.castShadow = true;
  g.add(pole);
  const cap = mesh(new THREE.ConeGeometry(0.2, 0.18, 10), std('#334155', 0.6, 0.4), 0, 1.32, 0);
  g.add(cap);
  const bulb = blinkLight(color, 0.11);
  bulb.position.set(x, 1.16, z);
  blink.add(bulb);
  return g;
}

// ------------------------------------------------------------------- cena

export function makeMoonScene(): THREE.Group {
  const scene = new THREE.Group();
  scene.name = 'moonScene';
  const rand = seededRand(20261227);

  const blink = new THREE.Group();
  blink.name = 'blinkLights';

  scene.add(makeSky());
  scene.add(makeBackdrop(rand));
  scene.add(makeEarth());

  // Superfície jogável alinhada às caixas.
  MOON_BOXES.forEach((box, i) => scene.add(playableBox(box, i === 0, blink)));

  // Crateras nas bordas do chão (fora da pista central).
  scene.add(crater(-3.6, 0, -2.45, 1.05));
  scene.add(crater(5.4, 0, 2.55, 0.85));
  scene.add(crater(-0.4, 0, 2.9, 0.6));
  scene.add(crater(3.9, 1.7, -0.92, 0.42)); // cantinho da plataforma

  // Manchas de poeira mais escura para quebrar o cinza chapado.
  const patchMat = std('#a2a7b1', 1);
  for (let i = 0; i < 5; i++) {
    const patch = mesh(
      new THREE.CircleGeometry(0.5 + rand() * 0.9, 16),
      patchMat,
      -10 + rand() * 20,
      0.008,
      (rand() > 0.5 ? 1 : -1) * (2.1 + rand() * 1.1),
    );
    patch.rotation.x = -Math.PI / 2;
    patch.scale.y = 0.55;
    patch.receiveShadow = true;
    scene.add(patch);
  }

  // Rochas espalhadas nas bordas + pedrinhas instanciadas.
  const rockSpots: Array<[number, number, number, number]> = [
    // [x, y, z, raio]
    [-10.4, 0, 1.6, 0.55], [-4.9, 0, 3, 0.36],
    [-2.2, 0, -3.05, 0.5], [0.9, 0, 3.05, 0.4], [2.1, 0, -2.9, 0.34],
    [6.3, 0, -3, 0.48], [10.4, 0, 0.6, 0.6],
    [-7.35, 1.6, -1.1, 0.26], [-0.35, 2.8, 1.1, 0.24],
    [1.75, 1.7, 1.15, 0.25], [8.25, 3, -1.1, 0.27],
  ];
  for (const [x, y, z, r] of rockSpots) {
    const rk = rock(r, rand() > 0.5 ? '#7d828c' : '#686e78', rand);
    rk.position.set(x, y + r * 0.32, z);
    scene.add(rk);
  }
  const pebbles = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.09, 0),
    std('#848a94', 1, 0, true),
    44,
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 44; i++) {
    dummy.position.set(
      -10.6 + rand() * 21.2,
      0.03,
      (rand() > 0.5 ? 1 : -1) * (1.9 + rand() * 1.45),
    );
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.setScalar(0.6 + rand() * 1.1);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
  }
  pebbles.receiveShadow = true;
  scene.add(pebbles);

  // Cristais: dois clusters no chão e um na plataforma alta.
  const crystals = new THREE.Group();
  crystals.name = 'crystals';
  crystals.add(crystalCluster(-8.1, 0, 2.75, 1.15, rand));
  crystals.add(crystalCluster(1.15, 0, -2.85, 0.95, rand));
  crystals.add(crystalCluster(6.05, 3, 1.05, 0.7, rand));
  scene.add(crystals);

  scene.add(makeLander(blink));
  scene.add(makeRover(blink));
  scene.add(makeFlag());
  scene.add(makeFootprints());
  scene.add(lightPost(-4.6, -3.15, '#fbbf24', blink));
  scene.add(lightPost(6.6, -3.15, '#67e8f9', blink));
  scene.add(blink);

  // Brilhos reais (só dois, baratos): ciano dos cristais e âmbar do módulo.
  const crystalGlow = new THREE.PointLight('#22d3ee', 7, 9, 2);
  crystalGlow.name = 'moonGlowLight';
  crystalGlow.position.set(-8.1, 1.1, 2.4);
  scene.add(crystalGlow);
  const landerGlow = new THREE.PointLight('#fbbf24', 6, 8, 2);
  landerGlow.name = 'moonGlowLight2';
  landerGlow.position.set(-9.15, 2.2, -1.2);
  scene.add(landerGlow);

  return scene;
}

// ---------------------------------------------------------------- animação

interface MoonAnimCache {
  earth: THREE.Object3D | null;
  clouds: THREE.Object3D | null;
  flag: AnyMesh | null;
  flagBase: Float32Array | null;
  antenna: THREE.Object3D | null;
  crystals: AnyMesh[];
  crystalBaseScale: THREE.Vector3[];
  blinkers: AnyMesh[];
  starsMat: THREE.PointsMaterial | null;
  glow: THREE.PointLight | null;
}

const animCache = new WeakMap<THREE.Group, MoonAnimCache>();

function buildCache(g: THREE.Group): MoonAnimCache {
  const flagObj = g.getObjectByName('moonFlag');
  const flag = flagObj instanceof THREE.Mesh ? (flagObj as AnyMesh) : null;
  const crystalGroup = g.getObjectByName('crystals');
  const crystals: AnyMesh[] = [];
  crystalGroup?.traverse((o) => {
    if (o.name === 'moonCrystal' && o instanceof THREE.Mesh) crystals.push(o as AnyMesh);
  });
  const blinkGroup = g.getObjectByName('blinkLights');
  const blinkers: AnyMesh[] = [];
  blinkGroup?.traverse((o) => {
    if (o.name === 'moonBlinkLight' && o instanceof THREE.Mesh) blinkers.push(o as AnyMesh);
  });
  const starsObj = g.getObjectByName('stars');
  const glowObj = g.getObjectByName('moonGlowLight');
  return {
    earth: g.getObjectByName('earth') ?? null,
    clouds: g.getObjectByName('earthClouds') ?? null,
    flag,
    flagBase: flag
      ? new Float32Array((positionAttr(flag.geometry).array as Float32Array).slice())
      : null,
    antenna: g.getObjectByName('roverAntenna') ?? null,
    crystals,
    crystalBaseScale: crystals.map((c) => c.scale.clone()),
    blinkers,
    starsMat:
      starsObj instanceof THREE.Points
        ? (starsObj.material as THREE.PointsMaterial)
        : null,
    glow: glowObj instanceof THREE.PointLight ? glowObj : null,
  };
}

/** Anima a cena lunar; `time` em segundos (relógio do jogo). */
export function animateMoonScene(g: THREE.Group, time: number): void {
  let c = animCache.get(g);
  if (!c) {
    c = buildCache(g);
    animCache.set(g, c);
  }

  // Terra gira devagar; nuvens um pouco mais rápido que o planeta.
  if (c.earth) c.earth.rotation.y = time * 0.045;
  if (c.clouds) c.clouds.rotation.y = time * 0.02;

  // Bandeira ondula: amplitude cresce longe da haste.
  if (c.flag && c.flagBase) {
    const pos = positionAttr(c.flag.geometry);
    const arr = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const bx = c.flagBase[i * 3] ?? 0;
      const by = c.flagBase[i * 3 + 1] ?? 0;
      arr[i * 3 + 2] =
        Math.sin(bx * 4.2 - time * 6 + by * 1.5) * 0.09 * (bx / 1.55);
    }
    pos.needsUpdate = true;
    c.flag.geometry.computeVertexNormals();
  }

  // Antena do rover varre o céu procurando sinal da Terra.
  if (c.antenna) {
    c.antenna.rotation.y = time * 0.85;
    c.antenna.rotation.x = Math.sin(time * 0.7) * 0.08;
  }

  // Cristais pulsam em escala e brilho, cada um no seu ritmo.
  c.crystals.forEach((crystal, i) => {
    const pulse = 1 + Math.sin(time * 2.2 + i * 1.35) * 0.1;
    const base = c.crystalBaseScale[i];
    if (!base) return;
    crystal.scale.set(base.x * pulse, base.y * (2 - pulse) * 0.5 + base.y * 0.5, base.z * pulse);
    const mat = crystal.material;
    if (mat instanceof THREE.MeshStandardMaterial) {
      mat.emissiveIntensity = 0.75 + Math.sin(time * 2.2 + i * 1.35) * 0.45;
    }
  });
  if (c.glow) c.glow.intensity = 7 + Math.sin(time * 2.2) * 2.2;

  // Luzinhas piscam alternadas (farol, rover, postes, bordas).
  c.blinkers.forEach((lamp, i) => {
    const wave = 0.5 + 0.5 * Math.sin(time * 3.4 + i * 1.9);
    const s = 0.75 + wave * 0.55;
    lamp.scale.setScalar(s);
    const mat = lamp.material;
    if (mat instanceof THREE.MeshBasicMaterial) mat.opacity = 0.35 + wave * 0.65;
  });

  // Estrelas cintilam leve.
  if (c.starsMat) {
    c.starsMat.opacity = 0.78 + Math.sin(time * 1.7) * 0.18;
    c.starsMat.size = 0.125 + Math.sin(time * 2.3) * 0.02;
  }
}

// ----------------------------------------------------------------- foguete

/**
 * Foguete cartoon da viagem à Lua. Origem na base do corpo; a chama
 * nomeada 'rocketFlame' aponta para baixo a partir da origem, então
 * escalar flame.scale.y estica a chama sem mexer no foguete.
 */
export function makeRocket(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rocket';

  const white = std('#f8fafc', 0.35, 0.15);
  const red = std('#ef4444', 0.45, 0.1);
  const dark = std('#334155', 0.5, 0.5);

  // Corpo + nariz cônico + faixa.
  const body = mesh(new THREE.CylinderGeometry(0.55, 0.6, 1.85, 24), white, 0, 1.28, 0);
  body.castShadow = true;
  g.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.6, 24, 14), white, 0, 0.42, 0);
  belly.scale.y = 0.72;
  g.add(belly);
  const nose = mesh(new THREE.ConeGeometry(0.55, 0.95, 24), red, 0, 2.68, 0);
  nose.castShadow = true;
  g.add(nose);
  const noseTip = mesh(new THREE.SphereGeometry(0.1, 12, 10), std('#facc15', 0.3, 0.5), 0, 3.18, 0);
  g.add(noseTip);
  const band = mesh(new THREE.CylinderGeometry(0.575, 0.585, 0.3, 24, 1, true), red, 0, 0.72, 0);
  g.add(band);
  const bandTop = mesh(new THREE.TorusGeometry(0.555, 0.045, 8, 28), std('#facc15', 0.35, 0.4), 0, 2.18, 0);
  bandTop.rotation.x = Math.PI / 2;
  g.add(bandTop);

  // Janela redonda com aro dourado e vidro azul brilhante.
  const rim = mesh(new THREE.TorusGeometry(0.27, 0.07, 10, 24), std('#f59e0b', 0.3, 0.6), 0, 1.62, 0.52);
  g.add(rim);
  const glass = mesh(
    new THREE.CircleGeometry(0.27, 24),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.1,
      metalness: 0.2,
      emissive: '#0ea5e9',
      emissiveIntensity: 0.45,
    }),
    0,
    1.62,
    0.53,
  );
  g.add(glass);
  const shine = mesh(new THREE.CircleGeometry(0.08, 12), basic('#ffffff', 0.85), -0.09, 1.74, 0.545);
  g.add(shine);

  // Quatro aletas extrudadas nas diagonais (nenhuma tampa a janela).
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.62, 0.08, 0.72, -0.55);
  finShape.lineTo(0.18, -0.55);
  finShape.quadraticCurveTo(0.05, -0.25, 0, 0);
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  for (let i = 0; i < 4; i++) {
    const fin = mesh(finGeo, red, 0, 0.95, -0.045);
    const holder = new THREE.Group();
    holder.rotation.y = (i / 4) * Math.PI * 2 + Math.PI / 4;
    fin.position.x = 0.42;
    fin.castShadow = true;
    holder.add(fin);
    g.add(holder);
  }

  // Bocal + chama em camadas apontando para baixo.
  const nozzle = mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.34, 16), dark, 0, 0.12, 0);
  g.add(nozzle);

  const flame = new THREE.Group();
  flame.name = 'rocketFlame';
  flame.position.y = -0.02;
  const outer = mesh(
    new THREE.ConeGeometry(0.34, 1.35, 18),
    basic('#f97316', 0.92),
    0,
    -0.67,
    0,
  );
  outer.rotation.x = Math.PI; // ponta para baixo
  const inner = mesh(
    new THREE.ConeGeometry(0.22, 0.95, 16),
    basic('#fbbf24', 0.95),
    0,
    -0.47,
    0,
  );
  inner.rotation.x = Math.PI;
  const core = mesh(
    new THREE.ConeGeometry(0.12, 0.6, 12),
    basic('#fef3c7'),
    0,
    -0.3,
    0,
  );
  core.rotation.x = Math.PI;
  flame.add(outer, inner, core);
  g.add(flame);

  return g;
}

// ------------------------------------------------------- pedra/papel/tesoura

function makeRockProp(): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(0.62, 1);
  // Jitter determinístico nos vértices: pedra facetada, não bola.
  const pos = positionAttr(geo);
  const rand = seededRand(31337);
  const seen = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let f = seen.get(key);
    if (f === undefined) {
      f = 0.82 + rand() * 0.36;
      seen.set(key, f);
    }
    pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * 0.88, pos.getZ(i) * f);
  }
  geo.computeVertexNormals();
  const stone = mesh(geo, std('#78716c', 0.95, 0, true));
  stone.castShadow = true;
  g.add(stone);
  // Lasquinhas claras para ler as facetas de longe.
  const chipMat = std('#a8a29e', 0.9, 0, true);
  const chips: Array<[number, number, number, number]> = [
    [0.34, 0.3, 0.42, 0.16], [-0.4, 0.12, 0.38, 0.13], [0.05, -0.38, 0.45, 0.12],
  ];
  for (const [x, y, z, r] of chips) {
    const chip = mesh(new THREE.DodecahedronGeometry(r, 0), chipMat, x, y, z);
    chip.rotation.set(rand() * 3, rand() * 3, 0);
    g.add(chip);
  }
  return g;
}

function makePaperProp(): THREE.Group {
  const g = new THREE.Group();
  const W = 1.0;
  const H = 1.32;
  // Curvatura suave da folha (onda + bordas levantadas).
  const bend = (x: number, y: number): number =>
    Math.sin((x / W + 0.5) * Math.PI) * 0.1 +
    Math.pow(Math.abs(x) / (W / 2), 2) * 0.09 +
    Math.sin((y / H + 0.5) * Math.PI * 1.4) * 0.035;

  const geo = new THREE.PlaneGeometry(W, H, 18, 18);
  const pos = positionAttr(geo);
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, bend(pos.getX(i), pos.getY(i)));
  }
  geo.computeVertexNormals();
  const sheet = mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  sheet.castShadow = true;
  g.add(sheet);

  // Pautas azuis + margem vermelha seguindo a curva (tubos fininhos).
  const lineMat = basic('#93c5fd');
  for (let row = 0; row < 5; row++) {
    const y = 0.42 - row * 0.21;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 8; s++) {
      const x = -0.4 + (s / 8) * 0.8;
      pts.push(new THREE.Vector3(x, y, bend(x, y) + 0.012));
    }
    const line = mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.012, 5),
      lineMat,
    );
    g.add(line);
  }
  const marginPts: THREE.Vector3[] = [];
  for (let s = 0; s <= 8; s++) {
    const y = -0.55 + (s / 8) * 1.1;
    marginPts.push(new THREE.Vector3(-0.34, y, bend(-0.34, y) + 0.012));
  }
  g.add(
    mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(marginPts), 16, 0.012, 5),
      basic('#fca5a5'),
    ),
  );

  // Cantinho dobrado (triângulo virado) no topo direito.
  const foldShape = new THREE.Shape();
  foldShape.moveTo(0, 0);
  foldShape.lineTo(-0.26, 0);
  foldShape.lineTo(0, -0.26);
  foldShape.closePath();
  const fold = mesh(
    new THREE.ShapeGeometry(foldShape),
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
    W / 2,
    H / 2,
    bend(W / 2, H / 2) + 0.02,
  );
  fold.rotation.y = -0.5;
  g.add(fold);
  return g;
}

function makeScissorsProp(): THREE.Group {
  const g = new THREE.Group();
  const steel = std('#e2e8f0', 0.22, 0.85);
  const handleMat = std('#f97316', 0.45, 0.05);

  // Lâmina: triângulo longo extrudado, ponta para cima.
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.09, 0);
  bladeShape.lineTo(0.09, 0);
  bladeShape.quadraticCurveTo(0.07, 0.55, 0, 0.92);
  bladeShape.quadraticCurveTo(-0.07, 0.55, -0.09, 0);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1,
  });

  for (const side of [-1, 1] as const) {
    const half = new THREE.Group();
    half.rotation.z = side * 0.42; // lâminas cruzadas em X
    const blade = mesh(bladeGeo, steel, 0, -0.05, side > 0 ? 0.03 : -0.075);
    blade.castShadow = true;
    half.add(blade);
    // Haste até o anel do cabo.
    const stem = mesh(new THREE.BoxGeometry(0.09, 0.42, 0.05), steel, 0, -0.24, side > 0 ? 0.03 : -0.03);
    half.add(stem);
    const ring = mesh(new THREE.TorusGeometry(0.17, 0.055, 10, 22), handleMat, 0, -0.58, side > 0 ? 0.03 : -0.03);
    ring.scale.y = 1.25;
    ring.castShadow = true;
    half.add(ring);
    g.add(half);
  }

  // Parafuso do pivô.
  const screw = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 14), std('#f59e0b', 0.3, 0.7));
  screw.rotation.x = Math.PI / 2;
  g.add(screw);
  const screwCap = mesh(new THREE.SphereGeometry(0.06, 12, 8), std('#fbbf24', 0.3, 0.7), 0, 0, 0.09);
  g.add(screwCap);
  g.scale.setScalar(0.72); // altura final ~1,25, igual aos outros props
  return g;
}

/**
 * Prop 3D do pedra-papel-tesoura, origem no centro e tamanho ~1.2,
 * legível de longe (silhueta forte, cores chapadas).
 */
export function makeRpsProp(choice: 'pedra' | 'papel' | 'tesoura'): THREE.Group {
  const g =
    choice === 'pedra'
      ? makeRockProp()
      : choice === 'papel'
        ? makePaperProp()
        : makeScissorsProp();
  g.name = `rpsProp-${choice}`;
  return g;
}
