export type UpgradeId =
  | 'maxHealth'
  | 'maxShield'
  | 'weaponDamage'
  | 'firingSpeed'
  | 'moveSpeed'
  | 'coinBonus'
  | 'powerUpLuck'
  | 'shieldRegen'
  | 'critChance'
  | 'abilityCooldown'
  | 'bulletBuster'
  | 'magnetRange';

export type AbilityId =
  | 'doubleShot'
  | 'laserCannon'
  | 'energyShield'
  | 'empBlast'
  | 'overdrive'
  | 'missileBarrage'
  | 'chronoField'
  | 'plasmaOrbital'
  | 'nanoRepair'
  | 'bulletEater'
  | 'starfallRain'
  | 'tripleSpread';

export type TurretTypeId = 'pulse' | 'laser' | 'spread' | 'plasma';

export type EnemyTypeId =
  | 'scout'
  | 'fighter'
  | 'tank'
  | 'swarm'
  | 'sniper'
  | 'bomber'
  | 'elite'
  | 'weaver'
  | 'lancer'
  | 'sentinel';

export type ControlAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'fire'
  | 'ability1'
  | 'ability2'
  | 'ability3';

export type KeyBindings = Record<ControlAction, string>;

export type ShakeLevel = 'off' | 'low' | 'normal';

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  fire: 'KeyJ',
  ability1: 'Space',
  ability2: 'ShiftLeft',
  ability3: 'AltLeft'
};

export type BossId =
  | 'harbinger'
  | 'devourer'
  | 'eclipse'
  | 'voidWarden'
  | 'starbreaker';

export type PowerUpType =
  | 'healthCell'
  | 'shieldCell'
  | 'rapidFire'
  | 'damageBoost'
  | 'coinMagnet'
  | 'overcharge';

export type MovementPattern =
  | 'straight'
  | 'zigzag'
  | 'circle'
  | 'dive'
  | 'swarm'
  | 'track';

export type SectorThemeId =
  | 'deepSpace'
  | 'nebulaSector'
  | 'asteroidBelt'
  | 'frozenPlanet'
  | 'solarFrontier'
  | 'unknownSector';

export interface ShipConfig {
  id: string;
  name: string;
  role: string;
  description: string;
  cost: number;
  unlockWave?: number;
  baseHp: number;
  baseShield: number;
  moveSpeed: number;
  damage: number;
  fireIntervalMs: number;
  armor: number; // 0 to 0.75 damage reduction
  primaryColor: string;
  accentColor: string;
  engineColor: string;
}

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costGrowth: number;
  perLevelValue: number;
  unitLabel: string;
  unlockWave?: number;
}

export interface AbilityConfig {
  id: AbilityId;
  name: string;
  description: string;
  cost: number;
  durationMs: number;
  cooldownMs: number;
  keyHint: string;
  accentColor: string;
  unlockWave?: number;
}

export interface EnemyConfig {
  id: EnemyTypeId;
  name: string;
  hp: number;
  speed: number;
  damage: number;
  coinReward: number;
  dropChance: number;
  scoreValue: number;
  movement: MovementPattern;
  fireIntervalMs: number;
  projectileSpeed: number;
  minWave: number;
  radius: number;
  primaryColor: string;
  accentColor: string;
}

export interface BossConfig {
  id: BossId;
  name: string;
  title: string;
  waveMilestone: number;
  baseHp: number;
  coinReward: number;
  dropCount: number;
  primaryColor: string;
  accentColor: string;
  coreColor: string;
}

export interface CosmeticPalette {
  id: string;
  name: string;
  cost: number;
  unlockWave?: number;
  hullColor: string;
  accentColor: string;
  trailColor: string;
  projectileColor: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  shakeLevel: ShakeLevel;
  reducedFlashing: boolean;
  keyBindings: KeyBindings;
  particlesEnabled: boolean;
  autoFire: boolean;
  pixelScaleMode: 'sharp' | 'balanced';
}

export interface PlayerStats {
  totalEnemiesDefeated: number;
  totalBossesDefeated: number;
  highestWave: number;
  totalCoinsEarned: number;
  totalRunsPlayed: number;
  totalPlaytimeSec: number;
  shipUsage: Record<string, number>;
  abilityUsage: Record<AbilityId, number>;
}

export interface SaveDataV1 {
  version: 1;
  coins: number;
  selectedShipId: string;
  unlockedShips: string[];
  upgrades: Record<UpgradeId, number>;
  unlockedAbilities: AbilityId[];
  equippedAbilities: AbilityId[];
  unlockedCosmetics: string[];
  selectedCosmeticId: string;
  stats: PlayerStats;
  unlockedAchievements: string[];
  settings: GameSettings;
}

export interface ActivePowerUpState {
  type: PowerUpType;
  remainingMs: number;
  totalMs: number;
}

export interface RunSummary {
  waveReached: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  coinsEarned: number;
  reviveUsed: boolean;
  durationSec: number;
}
