// ============================================================
// BANANA CHASE — MASTER CHARACTER SVG ASSETS
// All frames maintain strict character design consistency:
// - ViewBox: 0 0 180 220
// - Baseline: y ≈ 207 (feet)
// - Anchor: bottom-center (0.5, 1.0)
// - Color palette: #FACC15, #FDE047, #FEF08A, #E5A50A, #3B210D
// ============================================================

const SVG_HEADER = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="220" viewBox="0 0 180 220" preserveAspectRatio="xMidYMid meet">
<defs>
  <linearGradient id="bananaBody" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#FEF08A"/>
    <stop offset="28%" stop-color="#FDE047"/>
    <stop offset="65%" stop-color="#FACC15"/>
    <stop offset="100%" stop-color="#E5A50A"/>
  </linearGradient>
  <linearGradient id="shoeGradient" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#D97706"/>
    <stop offset="100%" stop-color="#8A3D08"/>
  </linearGradient>
  <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
    <feGaussianBlur stdDeviation="3" result="blur" />
    <feComposite in="SourceGraphic" in2="blur" operator="over" />
  </filter>
</defs>`;

const SVG_FOOTER = `</svg>`;

/**
 * Master SVG Builder Helper to guarantee consistent geometry and styling across frames
 */
function buildBananaFrame(config: {
  bodyTransform?: string;
  bodyD?: string;
  shadowD?: string;
  highlightD?: string;
  stemTransform?: string;
  leftArmD?: string;
  rightArmD?: string;
  leftGloveTransform?: string;
  rightGloveTransform?: string;
  leftLegD?: string;
  rightLegD?: string;
  leftShoeTransform?: string;
  rightShoeTransform?: string;
  eyes?: string;
  eyebrows?: string;
  mouth?: string;
  blaster?: string;
  extras?: string;
}): string {
  const defaultBody = `
    M72 32
    C91 28 108 37 118 53
    C132 75 129 104 117 130
    C107 153 92 170 76 175
    C62 179 51 170 52 155
    C54 134 62 116 65 96
    C69 72 65 51 72 32 Z`;

  const defaultShadow = `
    M108 51
    C122 76 119 104 108 128
    C99 148 88 160 78 166`;

  const defaultHighlight = `
    M78 45
    C72 67 74 91 68 116
    C65 132 61 145 64 153`;

  const defaultEyes = `
    <!-- LEFT EYE -->
    <ellipse cx="82" cy="70" rx="11" ry="15" fill="#FFFFFF" stroke="#3B210D" stroke-width="4"/>
    <!-- RIGHT EYE -->
    <ellipse cx="106" cy="68" rx="11" ry="15" fill="#FFFFFF" stroke="#3B210D" stroke-width="4"/>
    <!-- PUPILS -->
    <ellipse cx="86" cy="73" rx="4.5" ry="7" fill="#111111"/>
    <ellipse cx="110" cy="71" rx="4.5" ry="7" fill="#111111"/>
    <!-- EYE HIGHLIGHTS -->
    <circle cx="87" cy="69" r="1.8" fill="#FFFFFF"/>
    <circle cx="111" cy="67" r="1.8" fill="#FFFFFF"/>`;

  const defaultEyebrows = `
    <path d="M73 53 Q82 47 91 52" fill="none" stroke="#3B210D" stroke-width="4" stroke-linecap="round"/>
    <path d="M98 50 Q108 45 117 51" fill="none" stroke="#3B210D" stroke-width="4" stroke-linecap="round"/>`;

  const defaultMouth = `
    <path d="M80 91 Q95 104 111 90 Q108 111 94 114 Q82 111 80 91 Z" fill="#7F1D1D" stroke="#3B210D" stroke-width="4" stroke-linejoin="round"/>
    <path d="M84 94 Q96 100 107 93" fill="#FFFFFF" stroke="none"/>
    <path d="M89 107 Q96 102 103 107 Q98 112 93 111 Z" fill="#FB7185"/>`;

  const defaultLeftGlove = `<g transform="${config.leftGloveTransform || 'translate(25 132)'}">
    <circle cx="0" cy="0" r="10" fill="#FFFFFF" stroke="#292524" stroke-width="4"/>
    <circle cx="-7" cy="-3" r="5" fill="#FFFFFF" stroke="#292524" stroke-width="3"/>
    <circle cx="-3" cy="-9" r="5" fill="#FFFFFF" stroke="#292524" stroke-width="3"/>
    <path d="M-5 4 Q0 8 6 4" fill="none" stroke="#D6D3D1" stroke-width="2"/>
  </g>`;

  const defaultRightGlove = `<g transform="${config.rightGloveTransform || 'translate(147 130)'}">
    <circle cx="0" cy="0" r="10" fill="#FFFFFF" stroke="#292524" stroke-width="4"/>
    <circle cx="7" cy="-3" r="5" fill="#FFFFFF" stroke="#292524" stroke-width="3"/>
    <circle cx="3" cy="-9" r="5" fill="#FFFFFF" stroke="#292524" stroke-width="3"/>
    <path d="M-6 4 Q0 8 5 4" fill="none" stroke="#D6D3D1" stroke-width="2"/>
  </g>`;

  const defaultLeftShoe = `<g transform="${config.leftShoeTransform || 'translate(52 199)'}">
    <path d="M0 -5 C-7 -2 -13 2 -15 7 C-11 12 5 12 15 7 C14 1 9 -4 0 -5 Z" fill="url(#shoeGradient)" stroke="#422006" stroke-width="4"/>
    <path d="M-10 7 Q2 10 12 6" fill="none" stroke="#F59E0B" stroke-width="2"/>
  </g>`;

  const defaultRightShoe = `<g transform="${config.rightShoeTransform || 'translate(123 199)'}">
    <path d="M0 -5 C7 -2 13 2 15 7 C11 12 -5 12 -15 7 C-14 1 -9 -4 0 -5 Z" fill="url(#shoeGradient)" stroke="#422006" stroke-width="4"/>
    <path d="M10 7 Q-2 10 -12 6" fill="none" stroke="#F59E0B" stroke-width="2"/>
  </g>`;

  const bodyGroupTransform = config.bodyTransform ? `transform="${config.bodyTransform}"` : '';

  return `${SVG_HEADER}
  <!-- REAR ARM -->
  <path d="${config.leftArmD || 'M55 103 C42 108 34 117 29 129'}" fill="none" stroke="#E5A50A" stroke-width="10" stroke-linecap="round"/>
  ${defaultLeftGlove}

  <!-- REAR LEG -->
  <path d="${config.leftLegD || 'M75 171 C68 183 63 190 57 197'}" fill="none" stroke="#8B4513" stroke-width="9" stroke-linecap="round"/>
  ${defaultLeftShoe}

  <!-- RIGHT LEG -->
  <path d="${config.rightLegD || 'M102 169 C109 181 113 189 119 196'}" fill="none" stroke="#8B4513" stroke-width="9" stroke-linecap="round"/>
  ${defaultRightShoe}

  <!-- MAIN BODY GROUP -->
  <g ${bodyGroupTransform}>
    <!-- BANANA BODY -->
    <path d="${config.bodyD || defaultBody}" fill="url(#bananaBody)" stroke="#3B210D" stroke-width="6" stroke-linejoin="round"/>

    <!-- BODY SHADOW -->
    <path d="${config.shadowD || defaultShadow}" fill="none" stroke="#D99B08" stroke-width="8" stroke-linecap="round" opacity="0.55"/>

    <!-- BODY HIGHLIGHT -->
    <path d="${config.highlightD || defaultHighlight}" fill="none" stroke="#FEF08A" stroke-width="7" stroke-linecap="round" opacity="0.85"/>

    <!-- STEM -->
    <g transform="${config.stemTransform || ''}">
      <path d="M73 34 C70 26 69 18 74 12 C81 10 88 12 92 17 C88 24 86 29 87 36 Z" fill="#8B4513" stroke="#3B210D" stroke-width="5" stroke-linejoin="round"/>
      <path d="M76 16 Q82 13 87 17" fill="none" stroke="#C66A21" stroke-width="3" stroke-linecap="round"/>
    </g>

    ${config.eyes || defaultEyes}
    ${config.eyebrows || defaultEyebrows}
    ${config.mouth || defaultMouth}
  </g>

  <!-- FRONT ARM -->
  <path d="${config.rightArmD || 'M112 102 C127 105 137 115 143 126'}" fill="none" stroke="#FACC15" stroke-width="10" stroke-linecap="round"/>
  ${defaultRightGlove}

  ${config.blaster || ''}
  ${config.extras || ''}
${SVG_FOOTER}`;
}

// ============================================================
// 1. IDLE FRAMES (3 Frames)
// ============================================================

export const BANANA_IDLE_01 = buildBananaFrame({});

export const BANANA_IDLE_02 = buildBananaFrame({
  bodyTransform: 'translate(0, -3)',
  leftGloveTransform: 'translate(25 129)',
  rightGloveTransform: 'translate(147 127)',
  leftArmD: 'M55 101 C42 106 34 115 29 126',
  rightArmD: 'M112 100 C127 102 137 112 143 123'
});

export const BANANA_IDLE_03 = buildBananaFrame({
  eyes: `
    <ellipse cx="82" cy="70" rx="11" ry="12" fill="#FFFFFF" stroke="#3B210D" stroke-width="4"/>
    <ellipse cx="106" cy="68" rx="11" ry="12" fill="#FFFFFF" stroke="#3B210D" stroke-width="4"/>
    <ellipse cx="86" cy="71" rx="4.5" ry="5.5" fill="#111111"/>
    <ellipse cx="110" cy="69" rx="4.5" ry="5.5" fill="#111111"/>
    <circle cx="87" cy="68" r="1.8" fill="#FFFFFF"/>
    <circle cx="111" cy="66" r="1.8" fill="#FFFFFF"/>`
});

// ============================================================
// 2. RUN FRAMES (6 Frames)
// ============================================================

export const BANANA_RUN_01 = buildBananaFrame({
  bodyTransform: 'rotate(7, 90, 110)',
  leftLegD: 'M75 168 C60 178 45 188 35 198',
  leftShoeTransform: 'translate(30 200)',
  rightLegD: 'M102 168 C115 178 130 188 140 198',
  rightShoeTransform: 'translate(145 200)',
  leftArmD: 'M55 103 C40 95 30 85 25 75',
  leftGloveTransform: 'translate(22 72)',
  rightArmD: 'M112 102 C125 115 135 128 142 142',
  rightGloveTransform: 'translate(145 145)'
});

export const BANANA_RUN_02 = buildBananaFrame({
  bodyTransform: 'translate(0, 4) rotate(9, 90, 110)',
  leftLegD: 'M75 171 C65 182 52 190 48 198',
  leftShoeTransform: 'translate(45 201)',
  rightLegD: 'M102 171 C112 181 122 191 130 198',
  rightShoeTransform: 'translate(133 201)',
  leftArmD: 'M55 103 C45 102 35 98 28 90',
  leftGloveTransform: 'translate(25 87)',
  rightArmD: 'M112 102 C122 110 132 120 138 132',
  rightGloveTransform: 'translate(140 135)'
});

export const BANANA_RUN_03 = buildBananaFrame({
  bodyTransform: 'rotate(8, 90, 110)',
  leftLegD: 'M75 171 C72 184 70 192 68 198',
  leftShoeTransform: 'translate(65 200)',
  rightLegD: 'M102 169 C112 179 120 189 125 198',
  rightShoeTransform: 'translate(128 200)',
  leftArmD: 'M55 103 C48 108 40 115 32 122',
  leftGloveTransform: 'translate(28 125)',
  rightArmD: 'M112 102 C122 100 132 92 138 82',
  rightGloveTransform: 'translate(140 80)'
});

export const BANANA_RUN_04 = buildBananaFrame({
  bodyTransform: 'translate(0, -5) rotate(10, 90, 110)',
  leftLegD: 'M75 168 C88 178 102 188 115 198',
  leftShoeTransform: 'translate(120 198)',
  rightLegD: 'M102 168 C88 178 72 188 58 198',
  rightShoeTransform: 'translate(55 198)',
  leftArmD: 'M55 103 C68 115 78 128 85 140',
  leftGloveTransform: 'translate(88 142)',
  rightArmD: 'M112 102 C100 92 90 82 82 72',
  rightGloveTransform: 'translate(80 70)'
});

export const BANANA_RUN_05 = buildBananaFrame({
  bodyTransform: 'translate(0, 3) rotate(8, 90, 110)',
  leftLegD: 'M75 171 C82 181 90 190 98 199',
  leftShoeTransform: 'translate(100 201)',
  rightLegD: 'M102 171 C92 181 82 191 72 199',
  rightShoeTransform: 'translate(68 201)',
  leftArmD: 'M55 103 C62 110 70 120 76 130',
  leftGloveTransform: 'translate(78 132)',
  rightArmD: 'M112 102 C102 98 92 90 85 80',
  rightGloveTransform: 'translate(82 78)'
});

export const BANANA_RUN_06 = buildBananaFrame({
  bodyTransform: 'rotate(7, 90, 110)',
  leftLegD: 'M75 171 C70 180 62 190 55 198',
  leftShoeTransform: 'translate(52 200)',
  rightLegD: 'M102 171 C100 182 98 191 95 198',
  rightShoeTransform: 'translate(92 200)',
  leftArmD: 'M55 103 C45 98 35 88 28 78',
  leftGloveTransform: 'translate(25 75)',
  rightArmD: 'M112 102 C122 112 132 122 138 135',
  rightGloveTransform: 'translate(140 138)'
});

// ============================================================
// 3. JUMP FRAMES (2 Frames)
// ============================================================

export const BANANA_JUMP_START = buildBananaFrame({
  bodyTransform: 'translate(0, 6) scale(1.05, 0.95)',
  leftArmD: 'M55 105 C40 95 30 80 25 65',
  leftGloveTransform: 'translate(22 60)',
  rightArmD: 'M112 105 C128 95 138 80 145 65',
  rightGloveTransform: 'translate(148 60)',
  leftLegD: 'M75 175 C65 185 55 192 48 198',
  leftShoeTransform: 'translate(45 200)',
  rightLegD: 'M102 175 C112 185 122 192 130 198',
  rightShoeTransform: 'translate(132 200)',
  eyebrows: `
    <path d="M71 49 Q80 43 90 49" fill="none" stroke="#3B210D" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M99 47 Q109 42 118 48" fill="none" stroke="#3B210D" stroke-width="4.5" stroke-linecap="round"/>`
});

export const BANANA_JUMP_RISE = buildBananaFrame({
  bodyTransform: 'translate(0, -12) scale(0.96, 1.05)',
  leftArmD: 'M55 100 C38 85 28 65 22 45',
  leftGloveTransform: 'translate(20 40)',
  rightArmD: 'M112 100 C130 85 140 65 148 45',
  rightGloveTransform: 'translate(150 40)',
  leftLegD: 'M75 168 C68 180 58 188 52 195',
  leftShoeTransform: 'translate(48 196)',
  rightLegD: 'M102 168 C110 178 120 185 128 195',
  rightShoeTransform: 'translate(130 196)',
  eyebrows: `
    <path d="M71 47 Q80 41 90 47" fill="none" stroke="#3B210D" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M99 45 Q109 40 118 46" fill="none" stroke="#3B210D" stroke-width="4.5" stroke-linecap="round"/>`,
  mouth: `
    <path d="M82 88 Q95 106 109 88 Z" fill="#7F1D1D" stroke="#3B210D" stroke-width="4" stroke-linejoin="round"/>
    <path d="M85 91 Q95 96 106 91" fill="#FFFFFF"/>`
});

// ============================================================
// 4. FALL FRAMES (2 Frames)
// ============================================================

export const BANANA_FALL_01 = buildBananaFrame({
  bodyTransform: 'translate(0, -4) scale(1.02, 0.98)',
  leftArmD: 'M55 103 C38 108 25 118 18 130',
  leftGloveTransform: 'translate(15 132)',
  rightArmD: 'M112 102 C130 108 145 118 152 130',
  rightGloveTransform: 'translate(155 132)',
  leftLegD: 'M75 171 C70 185 68 192 65 200',
  leftShoeTransform: 'translate(62 201)',
  rightLegD: 'M102 169 C108 183 110 191 112 200',
  rightShoeTransform: 'translate(115 201)',
  eyes: `
    <ellipse cx="82" cy="72" rx="12" ry="16" fill="#FFFFFF" stroke="#3B210D" stroke-width="4"/>
    <ellipse cx="106" cy="70" rx="12" ry="16" fill="#FFFFFF" stroke="#3B210D" stroke-width="4"/>
    <ellipse cx="86" cy="76" rx="5" ry="7.5" fill="#111111"/>
    <ellipse cx="110" cy="74" rx="5" ry="7.5" fill="#111111"/>
    <circle cx="87" cy="72" r="2" fill="#FFFFFF"/>
    <circle cx="111" cy="70" r="2" fill="#FFFFFF"/>`
});

export const BANANA_FALL_02 = buildBananaFrame({
  bodyTransform: 'translate(0, -1) scale(1.01, 0.99)',
  leftArmD: 'M55 103 C35 112 22 122 15 135',
  leftGloveTransform: 'translate(12 138)',
  rightArmD: 'M112 102 C132 112 148 122 155 135',
  rightGloveTransform: 'translate(158 138)',
  leftLegD: 'M75 171 C68 184 65 192 62 200',
  leftShoeTransform: 'translate(59 201)',
  rightLegD: 'M102 169 C110 184 112 192 115 200',
  rightShoeTransform: 'translate(118 201)'
});

// ============================================================
// 5. SHOOT FRAMES (3 Frames)
// ============================================================

export const BANANA_SHOOT_ANTICIPATION = buildBananaFrame({
  bodyTransform: 'rotate(-4, 90, 110)',
  rightArmD: 'M112 102 C120 102 128 102 135 102',
  rightGloveTransform: 'translate(138 102)',
  blaster: `
    <g transform="translate(135 92)">
      <rect x="0" y="0" width="22" height="14" rx="3" fill="#0284c7" stroke="#3B210D" stroke-width="3"/>
      <rect x="22" y="3" width="8" height="8" rx="1" fill="#38bdf8" stroke="#3B210D" stroke-width="2"/>
    </g>`
});

export const BANANA_SHOOT_FIRE = buildBananaFrame({
  bodyTransform: 'rotate(2, 90, 110)',
  rightArmD: 'M112 102 C130 100 148 98 160 98',
  rightGloveTransform: 'translate(162 98)',
  blaster: `
    <g transform="translate(158 88)">
      <rect x="0" y="0" width="24" height="16" rx="3" fill="#0284c7" stroke="#3B210D" stroke-width="3"/>
      <rect x="24" y="3" width="10" height="10" rx="1" fill="#38bdf8" stroke="#3B210D" stroke-width="2"/>
      <!-- Cartoon Muzzle Flash -->
      <path d="M34 -2 L48 8 L38 10 L52 18 L36 16 L42 28 L32 20 Z" fill="#facc15" stroke="#ea580c" stroke-width="2" filter="url(#glow)"/>
    </g>`,
  mouth: `
    <path d="M82 88 Q95 108 109 88 Z" fill="#7F1D1D" stroke="#3B210D" stroke-width="4"/>
    <path d="M85 91 Q95 98 106 91" fill="#FFFFFF"/>`
});

export const BANANA_SHOOT_RECOVER = buildBananaFrame({
  bodyTransform: 'rotate(-2, 90, 110)',
  rightArmD: 'M112 102 C125 102 138 102 148 102',
  rightGloveTransform: 'translate(150 102)',
  blaster: `
    <g transform="translate(146 92)">
      <rect x="0" y="0" width="22" height="14" rx="3" fill="#0284c7" stroke="#3B210D" stroke-width="3"/>
      <rect x="22" y="3" width="8" height="8" rx="1" fill="#38bdf8" stroke="#3B210D" stroke-width="2"/>
      <!-- Smoke Puff -->
      <circle cx="34" cy="5" r="4" fill="#cbd5e1" opacity="0.7"/>
      <circle cx="40" cy="2" r="3" fill="#94a3b8" opacity="0.5"/>
    </g>`
});

// ============================================================
// 6. SHOOT JUMP FRAMES (2 Frames)
// ============================================================

export const BANANA_SHOOT_JUMP_UP = buildBananaFrame({
  bodyTransform: 'translate(0, -10) rotate(-6, 90, 110)',
  leftLegD: 'M75 168 C65 180 52 188 45 195',
  leftShoeTransform: 'translate(42 196)',
  rightLegD: 'M102 168 C115 180 125 188 132 195',
  rightShoeTransform: 'translate(135 196)',
  rightArmD: 'M112 100 C132 98 150 96 162 96',
  rightGloveTransform: 'translate(164 96)',
  blaster: `
    <g transform="translate(160 86)">
      <rect x="0" y="0" width="24" height="16" rx="3" fill="#0284c7" stroke="#3B210D" stroke-width="3"/>
      <rect x="24" y="3" width="10" height="10" rx="1" fill="#38bdf8" stroke="#3B210D" stroke-width="2"/>
      <path d="M34 -2 L48 8 L38 10 L52 18 L36 16 L42 28 L32 20 Z" fill="#facc15" stroke="#ea580c" stroke-width="2"/>
    </g>`
});

export const BANANA_SHOOT_JUMP_DOWN = buildBananaFrame({
  bodyTransform: 'translate(0, -5) rotate(4, 90, 110)',
  leftArmD: 'M55 103 C38 108 25 118 18 130',
  leftGloveTransform: 'translate(15 132)',
  leftLegD: 'M75 171 C70 185 68 192 65 200',
  leftShoeTransform: 'translate(62 201)',
  rightLegD: 'M102 169 C108 183 110 191 112 200',
  rightShoeTransform: 'translate(115 201)',
  rightArmD: 'M112 100 C130 105 145 112 158 120',
  rightGloveTransform: 'translate(160 122)',
  blaster: `
    <g transform="translate(156 112) rotate(15)">
      <rect x="0" y="0" width="24" height="16" rx="3" fill="#0284c7" stroke="#3B210D" stroke-width="3"/>
      <rect x="24" y="3" width="10" height="10" rx="1" fill="#38bdf8" stroke="#3B210D" stroke-width="2"/>
      <path d="M34 -2 L48 8 L38 10 L52 18 L36 16 L42 28 L32 20 Z" fill="#facc15" stroke="#ea580c" stroke-width="2"/>
    </g>`
});

// ============================================================
// 7. LAND FRAMES (2 Frames)
// ============================================================

export const BANANA_LAND_IMPACT = buildBananaFrame({
  bodyTransform: 'translate(0, 14) scale(1.15, 0.85)',
  leftArmD: 'M55 108 C38 115 25 125 18 138',
  leftGloveTransform: 'translate(15 140)',
  rightArmD: 'M112 108 C130 115 145 125 152 138',
  rightGloveTransform: 'translate(155 140)',
  leftLegD: 'M75 178 C60 185 45 195 38 200',
  leftShoeTransform: 'translate(35 202)',
  rightLegD: 'M102 178 C118 185 132 195 140 200',
  rightShoeTransform: 'translate(142 202)',
  eyebrows: `
    <path d="M72 55 Q80 50 90 56" fill="none" stroke="#3B210D" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M99 54 Q109 49 118 55" fill="none" stroke="#3B210D" stroke-width="4.5" stroke-linecap="round"/>`,
  mouth: `
    <path d="M82 95 Q95 106 109 95 Z" fill="#7F1D1D" stroke="#3B210D" stroke-width="4"/>
    <path d="M85 97 Q95 101 106 97" fill="#FFFFFF"/>`
});

export const BANANA_LAND_RECOVER = buildBananaFrame({
  bodyTransform: 'translate(0, 4) scale(1.05, 0.95)',
  leftArmD: 'M55 105 C42 110 34 118 29 130',
  leftGloveTransform: 'translate(25 132)',
  rightArmD: 'M112 105 C127 108 137 118 143 130',
  rightGloveTransform: 'translate(147 132)',
  leftLegD: 'M75 173 C68 184 63 190 57 198',
  leftShoeTransform: 'translate(52 199)',
  rightLegD: 'M102 171 C109 182 113 189 119 198',
  rightShoeTransform: 'translate(123 199)'
});

// ============================================================
// 8. HURT FRAMES (2 Frames)
// ============================================================

export const BANANA_HURT_01 = buildBananaFrame({
  bodyTransform: 'rotate(-12, 90, 110) translate(-8, 0)',
  eyes: `
    <!-- SQUINTED HURT EYES -->
    <path d="M72 65 L90 77 M72 77 L90 65" stroke="#3B210D" stroke-width="5" stroke-linecap="round"/>
    <path d="M98 63 L116 75 M98 75 L116 63" stroke="#3B210D" stroke-width="5" stroke-linecap="round"/>`,
  eyebrows: `
    <path d="M71 58 L89 50" fill="none" stroke="#3B210D" stroke-width="5" stroke-linecap="round"/>
    <path d="M99 50 L117 58" fill="none" stroke="#3B210D" stroke-width="5" stroke-linecap="round"/>`,
  mouth: `
    <path d="M80 96 C90 85 102 85 112 96 C102 108 90 108 80 96 Z" fill="#7F1D1D" stroke="#3B210D" stroke-width="4"/>`,
  leftArmD: 'M55 103 C38 100 25 90 18 80',
  leftGloveTransform: 'translate(15 78)',
  rightArmD: 'M112 102 C128 100 142 90 150 80',
  rightGloveTransform: 'translate(152 78)',
  extras: `
    <!-- Hurt Stars -->
    <path d="M60 25 L64 33 L72 34 L66 40 L68 48 L60 43 L52 48 L54 40 L48 34 L56 33 Z" fill="#facc15" stroke="#3B210D" stroke-width="2"/>
    <path d="M125 20 L128 26 L134 27 L129 32 L131 38 L125 34 L119 38 L121 32 L116 27 L122 26 Z" fill="#facc15" stroke="#3B210D" stroke-width="2"/>`
});

export const BANANA_HURT_02 = buildBananaFrame({
  bodyTransform: 'rotate(-6, 90, 110) translate(-4, 0)',
  eyes: `
    <ellipse cx="82" cy="70" rx="11" ry="15" fill="#FFFFFF" stroke="#3B210D" stroke-width="4"/>
    <ellipse cx="106" cy="68" rx="11" ry="15" fill="#FFFFFF" stroke="#3B210D" stroke-width="4"/>
    <path d="M76 72 Q82 66 88 72" fill="none" stroke="#111111" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M100 70 Q106 64 112 70" fill="none" stroke="#111111" stroke-width="3.5" stroke-linecap="round"/>`,
  mouth: `
    <path d="M82 95 Q95 88 108 95" fill="none" stroke="#3B210D" stroke-width="4" stroke-linecap="round"/>`
});

// ============================================================
// 9. VICTORY FRAMES (4 Frames)
// ============================================================

export const BANANA_VICTORY_01 = buildBananaFrame({
  bodyTransform: 'translate(0, -10) scale(0.96, 1.04)',
  leftArmD: 'M55 100 C35 80 25 55 20 35',
  leftGloveTransform: 'translate(18 30)',
  rightArmD: 'M112 100 C132 80 142 55 148 35',
  rightGloveTransform: 'translate(150 30)',
  mouth: `
    <path d="M78 88 Q95 110 112 88 Z" fill="#7F1D1D" stroke="#3B210D" stroke-width="4"/>
    <path d="M82 91 Q95 98 108 91" fill="#FFFFFF"/>
    <path d="M86 104 Q95 100 104 104 Z" fill="#FB7185"/>`,
  extras: `
    <path d="M20 15 L26 15 L26 21 L20 21 Z" fill="#38bdf8" transform="rotate(15 23 18)"/>
    <path d="M150 15 L156 15 L156 21 L150 21 Z" fill="#f43f5e" transform="rotate(-20 153 18)"/>`
});

export const BANANA_VICTORY_02 = buildBananaFrame({
  bodyTransform: 'translate(0, -16) rotate(4, 90, 110)',
  leftArmD: 'M55 100 C32 78 22 50 18 28',
  leftGloveTransform: 'translate(15 22)',
  rightArmD: 'M112 100 C135 78 145 50 152 28',
  rightGloveTransform: 'translate(155 22)',
  leftLegD: 'M75 168 C65 178 52 185 45 192',
  leftShoeTransform: 'translate(42 193)',
  rightLegD: 'M102 168 C115 178 125 185 132 193',
  rightShoeTransform: 'translate(135 193)',
  eyes: `
    <!-- WINKING STAR EYE -->
    <path d="M72 70 L92 70" stroke="#3B210D" stroke-width="4.5" stroke-linecap="round"/>
    <ellipse cx="106" cy="68" rx="11" ry="15" fill="#FFFFFF" stroke="#3B210D" stroke-width="4"/>
    <ellipse cx="110" cy="71" rx="4.5" ry="7" fill="#111111"/>
    <circle cx="111" cy="67" r="1.8" fill="#FFFFFF"/>`
});

export const BANANA_VICTORY_03 = buildBananaFrame({
  bodyTransform: 'translate(0, 2)',
  leftArmD: 'M55 103 C42 115 35 125 30 135',
  leftGloveTransform: 'translate(28 138)',
  rightArmD: 'M112 102 C128 85 138 65 145 45',
  rightGloveTransform: 'translate(148 40)',
  extras: `
    <!-- THUMBS UP GLOVE -->
    <g transform="translate(148 40)">
      <circle cx="0" cy="0" r="10" fill="#FFFFFF" stroke="#292524" stroke-width="4"/>
      <path d="M0 -10 L0 -18 C0 -21 4 -21 4 -18 L4 -10 Z" fill="#FFFFFF" stroke="#292524" stroke-width="3"/>
    </g>`
});

export const BANANA_VICTORY_04 = buildBananaFrame({
  bodyTransform: 'translate(0, -6) scale(0.98, 1.02)',
  leftArmD: 'M55 100 C35 80 25 55 20 35',
  leftGloveTransform: 'translate(18 30)',
  rightArmD: 'M112 100 C132 80 142 55 148 35',
  rightGloveTransform: 'translate(150 30)'
});
