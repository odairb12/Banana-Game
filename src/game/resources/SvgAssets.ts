
export const SVG_ASSETS: Record<string, string[]> = {
  banana: [
    `<!-- Idle 01 -->
    <svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg">
      <path d="M20,130 Q10,80 30,30 Q40,10 60,10 Q80,10 85,40 Q90,80 75,130 Q65,145 45,145 Q25,145 20,130Z" fill="#facc15" stroke="#78350f" stroke-width="4"/>
      <circle cx="45" cy="45" r="5" fill="#000"/>
      <circle cx="70" cy="45" r="5" fill="#000"/>
    </svg>`,
    `<!-- Idle 02 -->
    <svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg">
      <path d="M20,130 Q10,80 30,30 Q40,10 60,10 Q80,10 85,40 Q90,80 75,130 Q65,145 45,145 Q25,145 20,130Z" fill="#facc15" stroke="#78350f" stroke-width="4"/>
      <circle cx="45" cy="45" r="5" fill="#000"/>
      <circle cx="70" cy="45" r="5" fill="#000"/>
      <path d="M45,70 Q57,75 70,70" fill="none" stroke="#78350f" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    `<!-- Run 01 -->
    <svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg">
      <path d="M20,130 Q10,80 30,30 Q40,10 60,10 Q80,10 85,40 Q90,80 75,130 Q65,145 45,145 Q25,145 20,130Z" fill="#facc15" stroke="#78350f" stroke-width="4"/>
      <path d="M30,100 L10,120" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
      <path d="M70,100 L90,120" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
    </svg>`,
    `<!-- Run 02 -->
    <svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg">
      <path d="M20,130 Q10,80 30,30 Q40,10 60,10 Q80,10 85,40 Q90,80 75,130 Q65,145 45,145 Q25,145 20,130Z" fill="#facc15" stroke="#78350f" stroke-width="4"/>
      <path d="M30,100 L20,130" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
      <path d="M70,100 L80,130" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
    </svg>`
  ],
  pineapple: [
    `<!-- Idle -->
    <svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="40" width="50" height="70" rx="20" fill="#fbbf24" stroke="#78350f" stroke-width="4"/>
    </svg>`,
    `<!-- Scared -->
    <svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="40" width="50" height="70" rx="20" fill="#fbbf24" stroke="#78350f" stroke-width="4"/>
      <circle cx="40" cy="65" r="5" fill="#000"/>
      <circle cx="60" cy="65" r="5" fill="#000"/>
    </svg>`
  ],
  monkey: [
    `<!-- Idle -->
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="45" r="35" fill="#78350f" stroke="#451a03" stroke-width="3"/>
    </svg>`,
    `<!-- Walk -->
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="45" r="35" fill="#78350f" stroke="#451a03" stroke-width="3"/>
      <path d="M30,80 L40,60" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
      <path d="M70,80 L60,60" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
    </svg>`
  ],
  bat: [
    `<!-- Fly 01 -->
    <svg viewBox="0 0 120 80" xmlns="http://www.w3.org/2000/svg">
      <path d="M10,40 Q30,10 60,40 Q90,10 110,40 Q90,50 60,40 Q30,50 10,40Z" fill="#4c1d95" stroke="#2e1065" stroke-width="3"/>
    </svg>`,
    `<!-- Fly 02 -->
    <svg viewBox="0 0 120 80" xmlns="http://www.w3.org/2000/svg">
      <path d="M10,20 Q30,40 60,40 Q90,40 110,20 Q90,50 60,40 Q30,50 10,20Z" fill="#4c1d95" stroke="#2e1065" stroke-width="3"/>
    </svg>`
  ],
  gorilla: [
    `<!-- Idle -->
    <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
      <rect x="40" y="60" width="120" height="120" rx="40" fill="#374151" stroke="#111827" stroke-width="5"/>
    </svg>`,
    `<!-- Attack -->
    <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
      <rect x="40" y="60" width="120" height="120" rx="40" fill="#374151" stroke="#111827" stroke-width="5"/>
      <path d="M40,80 L0,50" stroke="#374151" stroke-width="20" stroke-linecap="round"/>
    </svg>`
  ],
  platform: [
    `<svg viewBox="0 0 200 60" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="10" width="200" height="50" rx="10" fill="#78350f"/>
    </svg>`
  ]
};
