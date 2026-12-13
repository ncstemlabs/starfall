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
  attack: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#facc15" d="M7 1h2v3h2v2h2v4h-2v2H9v2H7v-2H5v-2H3V6h2V4h2z"/><rect x="6" y="5" width="4" height="5" fill="#fef9c3"/></svg>`,
  codex: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#38bdf8" d="M2 2h5v12H2zm7 0h5v12H9z"/><rect x="3" y="4" width="3" height="1" fill="#e0f2fe"/><rect x="3" y="7" width="3" height="1" fill="#e0f2fe"/><rect x="10" y="4" width="3" height="1" fill="#e0f2fe"/><rect x="10" y="7" width="3" height="1" fill="#e0f2fe"/><rect x="10" y="10" width="3" height="1" fill="#e0f2fe"/></svg>`,
  daily: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="11" fill="#818cf8"/><rect x="2" y="3" width="12" height="3" fill="#c7d2fe"/><rect x="4" y="1" width="2" height="3" fill="#e0e7ff"/><rect x="10" y="1" width="2" height="3" fill="#e0e7ff"/><rect x="5" y="8" width="6" height="2" fill="#ffffff"/><rect x="7" y="6" width="2" height="6" fill="#ffffff"/></svg>`,
  trail: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="6" y="1" width="4" height="3" fill="#e2e8f0"/><rect x="7" y="4" width="2" height="3" fill="#67e8f9"/><rect x="5" y="4" width="2" height="3" fill="#22d3ee"/><rect x="9" y="4" width="2" height="3" fill="#22d3ee"/><rect x="6" y="7" width="4" height="4" fill="#38bdf8"/><rect x="7" y="11" width="2" height="3" fill="#a5f3fc"/></svg>`,
  training: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#22d3ee" d="M2 11h2v2H2zm3-3h2v5H5zm3-3h2v8H8zm3-2h2v10h-2z"/><rect x="1" y="13" width="14" height="2" fill="#a5f3fc"/></svg>`,
  back: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 2v3h6v6H8v3L2 8z"/></svg>`
};

/** Large glyphs for the mode-select cards. */
export const MODE_ICONS: Record<string, string> = {
  classic: `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#38bdf8" d="M7 1h2v3h2v2h2v4h-2v2H9v3H7v-3H5v-2H3V6h2V4h2z"/><rect x="7" y="4" width="2" height="5" fill="#e0f2fe"/></svg>`,
  time: `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#facc15" d="M5 1h6v2h2v2h2v6h-2v2h-2v2H5v-2H3v-2H1V5h2V3h2z"/><path fill="#0b1224" d="M6 4h4v2h2v4h-2v2H6v-2H4V6h2z"/><rect x="7" y="5" width="2" height="4" fill="#fef9c3"/><rect x="6" y="7" width="4" height="2" fill="#fef9c3"/></svg>`,
  boss: `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#f43f5e" d="M2 3h3v2h2v2h2V5h2V3h3v4h-1v5h-1v2H7v-2H5v-1H4V7H2z"/><rect x="5" y="6" width="2" height="2" fill="#fee2e2"/><rect x="9" y="6" width="2" height="2" fill="#fee2e2"/><rect x="5" y="10" width="6" height="1" fill="#fecdd3"/></svg>`,
  adventure: `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#a78bfa" d="M8 1l2 3 4 1-2 3 1 4-5-2-5 2 1-4-2-3 4-1z"/><rect x="7" y="5" width="2" height="2" fill="#f8fafc"/><path fill="#e9d5ff" d="M7 8h2v5H7z"/></svg>`,
  hardcore: `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#fb7185" d="M8 1l2 3h4v5l-2 3-4 3-4-3-2-3V4h4z"/><path fill="#0b1224" d="M6 4h4v1H8v2h2v3H6v-1h2V7H6z"/><rect x="7" y="12" width="2" height="1" fill="#fecdd3"/></svg>`,
  training: `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#22d3ee" d="M2 11h2v2H2zm3-3h2v5H5zm3-3h2v8H8zm3-2h2v10h-2z"/><rect x="1" y="13" width="14" height="2" fill="#a5f3fc"/></svg>`
};

export const POWERUP_ICONS: Record<PowerUpType, string> = {
  healthCell: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#4ade80" d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z"/><rect x="7" y="4" width="2" height="8" fill="#ffffff" opacity="0.65"/></svg>`,
  shieldCell: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#38bdf8" d="M3 2h10v6h-1v3h-2v2H8v2H6v-2H4v-2H3z"/><rect x="5" y="4" width="2" height="5" fill="#e0f2fe"/></svg>`,
  rapidFire: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#facc15" d="M9 1L3 9h4l-1 6 7-8H9z"/><path fill="#fef9c3" d="M8 3L5 8h3z"/></svg>`,
  damageBoost: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#f87171" d="M7 1h2v3h2v2h4v2h-4v2H9v5H7v-5H5V8H1V6h4V4h2z"/><rect x="6" y="6" width="4" height="4" fill="#fef2f2"/></svg>`,
  coinMagnet: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#c084fc" d="M3 3h3v7h4V3h3v8h-1v2H4v-2H3z"/><rect x="3" y="2" width="3" height="2" fill="#f8fafc"/><rect x="10" y="2" width="3" height="2" fill="#f8fafc"/></svg>`,
  overcharge: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#fb923c" d="M7 1h2v2h3v3h3v2h-3v3H9v4H7v-4H4V8H1V6h3V3h3z"/><rect x="6" y="5" width="4" height="4" fill="#fef08a"/></svg>`,
  timeSlow: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#60a5fa" d="M5 1h6v2h2v2h2v6h-2v2h-2v2H5v-2H3v-2H1V5h2V3h2z"/><path fill="#0b1224" d="M6 4h4v2h2v4h-2v2H6v-2H4V6h2z"/><rect x="7" y="5" width="2" height="4" fill="#dbeafe"/><rect x="6" y="6" width="4" height="2" fill="#dbeafe"/></svg>`,
  armorBoost: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#a3e635" d="M3 2h10v6h-1v3h-2v2H8v2H6v-2H4v-2H3V8z"/><path fill="#0b1224" d="M5 4h6v2h1v3h-2v2H6v-2H5V6h0z"/><rect x="6" y="5" width="4" height="3" fill="#ecfccb"/></svg>`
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
  starfallRain: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#facc15" d="M3 1h2v5H3zm4 3h2v6H7zm4-2h2v5h-2z"/><rect x="3" y="7" width="2" height="2" fill="#ffffff"/><rect x="7" y="11" width="2" height="3" fill="#ffffff"/><rect x="11" y="8" width="2" height="2" fill="#ffffff"/></svg>`,
  gravityWell: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="#818cf8" stroke-width="2"/><circle cx="8" cy="8" r="3" fill="#4338ca"/><path fill="#c7d2fe" d="M7 2h2v5H7zm3 7h4v2h-4zM2 10h3v2H2z"/></svg>`,
  phaseDash: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#67e8f9" d="M2 3h4v2H4v6h2v2H2zm8 0h4v10h-4v-2h2V5h-2z"/><rect x="6" y="6" width="4" height="4" fill="#ecfeff"/><rect x="7" y="2" width="2" height="3" fill="#22d3ee"/><rect x="7" y="11" width="2" height="3" fill="#22d3ee"/></svg>`,
  piercingRounds: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="7" y="1" width="2" height="14" fill="#c084fc"/><rect x="7" y="4" width="2" height="2" fill="#ffffff"/><rect x="7" y="10" width="2" height="2" fill="#ffffff"/><rect x="3" y="6" width="3" height="4" fill="#7c3aed"/><rect x="10" y="6" width="3" height="4" fill="#7c3aed"/></svg>`,
  shieldSurge: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#38bdf8" d="M8 1l6 3v4c0 4-3 6-6 7-3-1-6-3-6-7V4z"/><path fill="#0b1224" d="M8 4l3 2v2c0 2-1.6 3.4-3 4-1.4-.6-3-2-3-4V6z"/><rect x="7" y="5" width="2" height="5" fill="#e0f2fe"/><rect x="5" y="7" width="6" height="2" fill="#e0f2fe"/></svg>`,
  afterburner: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#f59e0b" d="M8 1l3 5H8l3 4H8l3 5H5l3-5H5l3-4H5z"/><rect x="7" y="2" width="2" height="4" fill="#fef3c7"/></svg>`,
  vampiricRounds: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#e11d48" d="M8 1l2 3 3 1-2 3 1 4-4-2-4 2 1-4-2-3 3-1z"/><rect x="7" y="5" width="2" height="4" fill="#fecdd3"/><rect x="6" y="9" width="4" height="2" fill="#fecdd3"/></svg>`,
  minefield: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="9" r="5" fill="#f59e0b"/><circle cx="8" cy="9" r="2" fill="#7c2d12"/><rect x="7" y="1" width="2" height="3" fill="#fbbf24"/><rect x="2" y="4" width="3" height="2" fill="#fbbf24"/><rect x="11" y="4" width="3" height="2" fill="#fbbf24"/><rect x="1" y="8" width="2" height="2" fill="#fde68a"/><rect x="13" y="8" width="2" height="2" fill="#fde68a"/></svg>`,
  fireBreath: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#fb923c" d="M8 1l2 3 2 1v3l2 2v3l-2 2H4l-2-2V9l2-2V4l2-1z"/><path fill="#fef08a" d="M8 6l1 2 1 1v3l-1 1H7l-1-1V9l1-1z"/><rect x="7" y="10" width="2" height="2" fill="#ffffff"/></svg>`,
  rearGuard: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#f472b6" d="M6 1h4v3h3v8H3V4h3z"/><rect x="5" y="5" width="6" height="4" fill="#0b1224"/><rect x="7" y="6" width="2" height="2" fill="#fce7f3"/><rect x="7" y="11" width="2" height="4" fill="#f9a8d4"/><rect x="3" y="12" width="2" height="3" fill="#f9a8d4"/><rect x="11" y="12" width="2" height="3" fill="#f9a8d4"/></svg>`,
  nuke: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="#facc15" d="M7 1h2v2h2v2h2v2h2v2h-2v2h-2v2H9v2H7v-2H5v-2H3v-2H1V7h2V5h2V3h2z"/><circle cx="8" cy="8" r="3" fill="#7c2d12"/><circle cx="8" cy="8" r="1" fill="#fef3c7"/></svg>`
};
