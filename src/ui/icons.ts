import { AbilityId, PowerUpType } from '../types/game';

/**
 * Crisp 16x16 pixel-style inline SVG icons for HUD, power-ups, abilities, and audio toggles.
 * Uses pure integer pixel rects for authentic 90s sharpness with zero asset fetch latency.
 */
export const UI_ICONS = {
  hp: `<svg class="px-icon icon-hp" viewBox="0 0 16 16" aria-hidden="true"><path fill="#4ade80" d="M2 4h3v1h2v1h2V5h2V4h3v4h-1v2h-2v2H9v2H7v-2H5v-2H3V8H2z"/><path fill="#bbf7d0" d="M3 5h2v2H3z"/></svg>`,
  shield: `<svg class="px-icon icon-shd" viewBox="0 0 16 16" aria-hidden="true"><path fill="#38bdf8" d="M3 2h10v6h-1v3h-2v2H8v2H6v-2H4v-2H3V8z"/><path fill="#bae6fd" d="M5 4h3v6H6V8H5z"/></svg>`,
  coin: `<svg class="px-icon icon-coin" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="2" width="8" height="12" fill="#facc15"/><rect x="2" y="4" width="12" height="8" fill="#facc15"/><rect x="5" y="4" width="2" height="8" fill="#fef9c3"/><rect x="9" y="5" width="2" height="6" fill="#ca8a04"/></svg>`,
  musicOn: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M6 2h8v3H8v7H4v-3h2V2zm6 3h2v6h-4V8h2V5z"/></svg>`,
  musicOff: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" opacity="0.45" d="M6 2h8v3H8v7H4v-3h2V2zm6 3h2v6h-4V8h2V5z"/><path fill="#f87171" d="M2 3l1-1 11 11-1 1z"/></svg>`,
  sfxOn: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 6h3l4-3v10l-4-3H2V6zm9-1h2v6h-2V5zm3-2h1v10h-1V3z"/></svg>`,
  sfxOff: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" opacity="0.45" d="M2 6h3l4-3v10l-4-3H2V6z"/><path fill="#f87171" d="M10 5l1-1 2 2 2-2 1 1-2 2 2 2-1 1-2-2-2 2-1-1 2-2z"/></svg>`,
  pause: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="4" height="12" fill="currentColor"/><rect x="9" y="2" width="4" height="12" fill="currentColor"/></svg>`,
  menuShips: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#38bdf8" d="M7 1h2v3h2v3h3v4h-2v-1H9v3H7v-3H4v1H2V7h3V4h2z"/><rect x="7" y="4" width="2" height="4" fill="#ffffff"/></svg>`,
  menuUpgrades: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#4ade80" d="M7 1h2v3h3v2H9v8H7V6H4V4h3z"/><rect x="6" y="3" width="4" height="2" fill="#dcfce7"/></svg>`,
  menuPowers: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#facc15" d="M9 1L3 9h4l-1 6 7-8H9z"/><rect x="7" y="4" width="2" height="4" fill="#ffffff"/></svg>`,
  menuSkins: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#e879f9" d="M4 2h8v2h2v6h-2v2H8v2H5v-2H3V4h1z"/><rect x="5" y="4" width="2" height="2" fill="#38bdf8"/><rect x="9" y="4" width="2" height="2" fill="#facc15"/><rect x="5" y="8" width="2" height="2" fill="#4ade80"/></svg>`,
  menuStats: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#fb923c" d="M3 2h10v5h-2v2H9v3h3v2H4v-2h3V9H5V7H3z"/><rect x="5" y="3" width="6" height="3" fill="#fef08a"/></svg>`,
  menuOptions: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#94a3b8" d="M6 1h4v2h2v2h2v6h-2v2h-2v2H6v-2H4v-2H2V5h2V3h2z"/><rect x="6" y="6" width="4" height="4" fill="#0b1224"/></svg>`,
  back: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 2v3h6v6H8v3L2 8z"/></svg>`
};

export const POWERUP_ICONS: Record<PowerUpType, string> = {
  healthCell: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#4ade80" d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z"/><rect x="7" y="4" width="2" height="8" fill="#ffffff" opacity="0.65"/></svg>`,
  shieldCell: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#38bdf8" d="M3 2h10v6h-1v3h-2v2H8v2H6v-2H4v-2H3z"/><rect x="5" y="4" width="2" height="5" fill="#e0f2fe"/></svg>`,
  rapidFire: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#facc15" d="M9 1L3 9h4l-1 6 7-8H9z"/><path fill="#fef9c3" d="M8 3L5 8h3z"/></svg>`,
  damageBoost: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#f87171" d="M7 1h2v3h2v2h4v2h-4v2H9v5H7v-5H5V8H1V6h4V4h2z"/><rect x="6" y="6" width="4" height="4" fill="#fef2f2"/></svg>`,
  coinMagnet: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#c084fc" d="M3 3h3v7h4V3h3v8h-1v2H4v-2H3z"/><rect x="3" y="2" width="3" height="2" fill="#f8fafc"/><rect x="10" y="2" width="3" height="2" fill="#f8fafc"/></svg>`,
  overcharge: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#fb923c" d="M7 1h2v2h3v3h3v2h-3v3H9v4H7v-4H4V8H1V6h3V3h3z"/><rect x="6" y="5" width="4" height="4" fill="#fef08a"/></svg>`
};

export const ABILITY_ICONS: Record<AbilityId, string> = {
  doubleShot: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="2" width="3" height="12" fill="#38bdf8"/><rect x="9" y="2" width="3" height="12" fill="#38bdf8"/><rect x="5" y="3" width="1" height="6" fill="#fff"/><rect x="10" y="3" width="1" height="6" fill="#fff"/></svg>`,
  tripleSpread: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="7" y="1" width="2" height="13" fill="#fb7185"/><path fill="#fb7185" d="M2 4h2v2h2v3H4V7H2zm10 0h2v3h-2v2h-2V6h2z"/><rect x="7" y="3" width="2" height="5" fill="#fff"/></svg>`,
  laserCannon: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="1" width="6" height="14" fill="#f43f5e"/><rect x="7" y="1" width="2" height="14" fill="#ffffff"/><rect x="3" y="11" width="10" height="3" fill="#fda4af"/></svg>`,
  energyShield: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#22d3ee" d="M5 1h6v2h2v2h2v6h-2v2h-2v2H5v-2H3v-2H1V5h2V3h2z"/><path fill="#0b1224" d="M6 4h4v2h2v4h-2v2H6v-2H4V6h2z"/><rect x="6" y="6" width="4" height="4" fill="#cffafe"/></svg>`,
  nanoRepair: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#4ade80" d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z"/><rect x="7" y="4" width="2" height="8" fill="#dcfce7"/></svg>`,
  empBlast: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#a855f7" d="M5 1h6v2h2v2h2v6h-2v2h-2v2H5v-2H3v-2H1V5h2V3h2z"/><path fill="#0b1224" d="M6 3h4v2h2v6h-2v2H6v-2H4V5h2z"/><rect x="6" y="6" width="4" height="4" fill="#e9d5ff"/></svg>`,
  chronoField: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#60a5fa" d="M3 1h10v3h-2v2H9v4h2v2h2v3H3v-3h2v-2h2V6H5V4H3z"/><rect x="6" y="3" width="4" height="2" fill="#dbeafe"/><rect x="6" y="11" width="4" height="2" fill="#dbeafe"/></svg>`,
  overdrive: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#f59e0b" d="M9 1L3 9h4l-1 6 7-8H9z"/><path fill="#fef08a" d="M8 4L5 8h3z"/></svg>`,
  bulletEater: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#2dd4bf" d="M4 2h8v2h2v8h-2v2H4v-2H2V4h2z"/><rect x="5" y="5" width="6" height="6" fill="#0b1224"/><rect x="7" y="7" width="2" height="2" fill="#ccfbf1"/></svg>`,
  plasmaOrbital: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="6" y="6" width="4" height="4" fill="#f8fafc"/><rect x="2" y="2" width="4" height="4" fill="#c084fc"/><rect x="10" y="10" width="4" height="4" fill="#c084fc"/></svg>`,
  missileBarrage: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#10b981" d="M7 1h2v3h2v6H9v2H7v-2H5V4h2z"/><rect x="7" y="12" width="2" height="3" fill="#facc15"/><rect x="7" y="3" width="2" height="4" fill="#ffffff"/></svg>`,
  starfallRain: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#facc15" d="M3 1h2v5H3zm4 3h2v6H7zm4-2h2v5h-2z"/><rect x="3" y="7" width="2" height="2" fill="#ffffff"/><rect x="7" y="11" width="2" height="3" fill="#ffffff"/><rect x="11" y="8" width="2" height="2" fill="#ffffff"/></svg>`
};
