export const PLATFORM_ASSETS: Record<string, string[]> = {
  // ============================================================
  // 9-SLICE PLATFORM DEFINITIONS
  // Corner and edge assets for non-stretching scaling
  // ============================================================

  platform_top_left: [
    `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <path d="M 0 24 L 0 10 C 0 4.5 4.5 0 10 0 L 24 0 L 24 24 Z" fill="#522606" stroke="#291508" stroke-width="3"/>
      <path d="M 0 10 C 0 4.5 4.5 0 10 0 L 24 0 L 24 8 L 0 8 Z" fill="#15803d"/>
      <path d="M 0 8 L 24 8 L 24 10 L 0 10 Z" fill="#052e16"/>
      <path d="M 3 10 Q 8 16 14 10" fill="none" stroke="#16a34a" stroke-width="2"/>
    </svg>`
  ],

  platform_top_mid: [
    `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <rect x="0" y="0" width="24" height="24" fill="#522606"/>
      <line x1="0" y1="0" x2="24" y2="0" stroke="#291508" stroke-width="3"/>
      <rect x="0" y="0" width="24" height="8" fill="#15803d"/>
      <rect x="0" y="8" width="24" height="2" fill="#052e16"/>
      <!-- Grass blades -->
      <path d="M 2 8 L 6 13 L 10 8 M 14 8 L 18 14 L 22 8" fill="#16a34a"/>
    </svg>`
  ],

  platform_top_right: [
    `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <path d="M 0 0 L 14 0 C 19.5 0 24 4.5 24 10 L 24 24 L 0 24 Z" fill="#522606" stroke="#291508" stroke-width="3"/>
      <path d="M 0 0 L 14 0 C 19.5 0 24 4.5 24 10 L 24 8 L 0 8 Z" fill="#15803d"/>
      <path d="M 0 8 L 24 8 L 24 10 L 0 10 Z" fill="#052e16"/>
      <path d="M 10 10 Q 16 16 21 10" fill="none" stroke="#16a34a" stroke-width="2"/>
    </svg>`
  ],

  platform_mid_left: [
    `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <rect x="0" y="0" width="24" height="24" fill="#522606"/>
      <line x1="0" y1="0" x2="0" y2="24" stroke="#291508" stroke-width="3"/>
      <circle cx="8" cy="12" r="3" fill="#3e1b04"/>
    </svg>`
  ],

  platform_mid_center: [
    `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <rect x="0" y="0" width="24" height="24" fill="#522606"/>
      <circle cx="12" cy="12" r="2.5" fill="#3e1b04"/>
      <circle cx="4" cy="18" r="1.5" fill="#351507"/>
    </svg>`
  ],

  platform_mid_right: [
    `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <rect x="0" y="0" width="24" height="24" fill="#522606"/>
      <line x1="24" y1="0" x2="24" y2="24" stroke="#291508" stroke-width="3"/>
      <circle cx="16" cy="12" r="3" fill="#3e1b04"/>
    </svg>`
  ],

  platform_bot_left: [
    `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <path d="M 0 0 L 24 0 L 24 24 L 10 24 C 4.5 24 0 19.5 0 14 Z" fill="#522606" stroke="#291508" stroke-width="3"/>
    </svg>`
  ],

  platform_bot_mid: [
    `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <rect x="0" y="0" width="24" height="24" fill="#522606"/>
      <line x1="0" y1="24" x2="24" y2="24" stroke="#291508" stroke-width="3"/>
    </svg>`
  ],

  platform_bot_right: [
    `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <path d="M 0 0 L 24 0 L 24 14 C 24 19.5 19.5 24 14 24 L 0 24 Z" fill="#522606" stroke="#291508" stroke-width="3"/>
    </svg>`
  ],

  // ============================================================
  // 3-SLICE PLATFORM CAPS FOR HORIZONTAL JUMP PLATFORMS
  // ============================================================

  platform_left: [
    `<svg width="40" height="60" viewBox="0 0 40 60" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <path d="M 40 10 L 20 10 C 10 10 5 15 5 25 L 5 45 C 5 55 15 60 40 60 Z" fill="#522606" stroke="#291508" stroke-width="4"/>
      <path d="M 40 0 L 20 0 C 8 0 0 8 0 20 L 0 25 C 10 15 20 10 40 10 Z" fill="#15803d" stroke="#052e16" stroke-width="3"/>
      <!-- Moss details -->
      <path d="M 5 25 Q 15 35 25 25" fill="#16a34a"/>
    </svg>`
  ],

  platform_mid: [
    `<svg width="40" height="60" viewBox="0 0 40 60" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <rect x="0" y="10" width="40" height="50" fill="#522606" stroke="#291508" stroke-width="4"/>
      <rect x="0" y="0" width="40" height="15" fill="#15803d" stroke="#052e16" stroke-width="3"/>
      <!-- Grass blades -->
      <path d="M 5 15 L 10 25 L 15 15 M 25 15 L 30 25 L 35 15" fill="#16a34a"/>
    </svg>`
  ],

  platform_right: [
    `<svg width="40" height="60" viewBox="0 0 40 60" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <path d="M 0 10 L 20 10 C 30 10 35 15 35 25 L 35 45 C 35 55 25 60 0 60 Z" fill="#522606" stroke="#291508" stroke-width="4"/>
      <path d="M 0 0 L 20 0 C 32 0 40 8 40 20 L 40 25 C 30 15 20 10 0 10 Z" fill="#15803d" stroke="#052e16" stroke-width="3"/>
      <!-- Moss details -->
      <path d="M 35 25 Q 25 35 15 25" fill="#16a34a"/>
    </svg>`
  ]
};
