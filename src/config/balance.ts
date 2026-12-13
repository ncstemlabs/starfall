import { PowerUpType, SectorThemeId } from '../types/game';

export const BALANCE = {
  // Cosmetic test toggle. Keep false for normal play: skins must cost coins.
  TEMP_FREE_SKINS_FOR_TESTING: false,

  // Player health & shield defaults
  BASE_PLAYER_HP: 100,
  BASE_PLAYER_SHIELD: 100,
  HP_REGEN_INTERVAL_MS: 2600,
  HP_REGEN_AMOUNT: 1,
  INVULN_ON_HIT_MS: 650,
  INVULN_ON_REVIVE_MS: 2400,

  // Vertical play space: player can use ~80% of the screen height
  PLAYER_TOP_MARGIN_RATIO: 0.13,
  PLAYER_BOTTOM_MARGIN_PX: 96,

  // Revival scaling
  REVIVE_BASE_COST: 120,
  REVIVE_PER_WAVE_COST: 45,
  REVIVE_HP_RESTORE_RATIO: 0.5,
  REVIVE_SHIELD_RESTORE_RATIO: 0.4,

  // Wave progression scaling
  WAVE_TRANSITION_MS: 2000,
  BOSS_WAVE_INTERVAL: 10,
  WAVE_HP_SCALE_PER_WAVE: 0.12,
  WAVE_SPEED_SCALE_PER_WAVE: 0.03,
  WAVE_MAX_CONCURRENT_ENEMIES: 20,
  WAVE_BASE_ENEMY_COUNT: 6,
  WAVE_ENEMY_COUNT_PER_WAVE: 2,
  WAVE_FIRE_INTERVAL_SCALE_PER_WAVE: 0.026,
  WAVE_FIRE_INTERVAL_MIN_SCALE: 0.42,
  WAVE_PROJECTILE_SPEED_SCALE_PER_WAVE: 0.02,
  WAVE_PROJECTILE_SPEED_MAX_SCALE: 1.6,
  FORMATION_START_WAVE: 3,

  // Power-up drop weights & durations
  POWERUP_DURATIONS_MS: {
    rapidFire: 8000,
    damageBoost: 8000,
    coinMagnet: 10000,
    overcharge: 7000,
    timeSlow: 6000,
    armorBoost: 9000
  } as Record<Exclude<PowerUpType, 'healthCell' | 'shieldCell'>, number>,

  POWERUP_CELL_RESTORE_RATIO: 0.35,
  POWERUP_DROP_WEIGHTS: [
    { type: 'healthCell' as PowerUpType, weight: 22 },
    { type: 'shieldCell' as PowerUpType, weight: 22 },
    { type: 'rapidFire' as PowerUpType, weight: 16 },
    { type: 'damageBoost' as PowerUpType, weight: 15 },
    { type: 'coinMagnet' as PowerUpType, weight: 15 },
    { type: 'overcharge' as PowerUpType, weight: 10 },
    { type: 'timeSlow' as PowerUpType, weight: 8 },
    { type: 'armorBoost' as PowerUpType, weight: 10 }
  ],

  // Performance caps
  MAX_PLAYER_BULLETS: 110,
  MAX_ENEMY_BULLETS: 160,
  MAX_PARTICLES: 220,
  MAX_COINS_ON_SCREEN: 120,
  MAX_POWERUPS_ON_SCREEN: 10,

  // Missile lifetime safety net (also used by the Seeker Swarm ability)
  HOMING_MISSILE_LIFE_MS: 5000,

  // Sector rotation every 3 waves
  SECTORS: [
    'deepSpace',
    'nebulaSector',
    'asteroidBelt',
    'frozenPlanet',
    'solarFrontier',
    'unknownSector'
  ] as SectorThemeId[]
} as const;

export function calculateReviveCost(wave: number): number {
  return Math.round(BALANCE.REVIVE_BASE_COST + Math.max(0, wave - 1) * BALANCE.REVIVE_PER_WAVE_COST);
}

export function getSectorForWave(wave: number): SectorThemeId {
  const index = Math.floor((Math.max(1, wave) - 1) / 3) % BALANCE.SECTORS.length;
  return BALANCE.SECTORS[index];
}
