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
  | 'magnetRange'
  | 'shieldReduction'
  | 'abilityDuration'
  | 'critDamage';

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
  | 'tripleSpread'
  | 'gravityWell'
  | 'phaseDash'
  | 'nuke'
  | 'piercingRounds'
  | 'shieldSurge'
  | 'afterburner'
  | 'fireBreath'
  | 'rearGuard'
  | 'vampiricRounds'
  | 'minefield'
  | 'charms'
  | 'arcWeb'
  | 'eventHorizon'
  | 'voidTether';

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
  | 'sentinel'
  | 'skirmisher'
  | 'artillery'
  | 'charger'
  | 'carrier'
  | 'sower'
  | 'repair'
  | 'disruptor'
  | 'summoner'
  | 'hunter'
  | 'guard'
  | 'kamikaze'
  | 'picket'
  | 'wisp'
  | 'riftling'
  | 'spitter'
  | 'relic';

/** Wave-gated strength tier of a hull. V1 is the base version. */
export type EnemyVariant = 1 | 2 | 3 | 4;

export type EnemyRole =
  | 'striker'
  | 'skirmisher'
  | 'artillery'
  | 'sniper'
  | 'support'
  | 'summoner'
  | 'bruiser'
  | 'guard';

export type BossId =
  | 'harbinger'
  | 'devourer'
  | 'eclipse'
  | 'voidWarden'
  | 'starbreaker'
  | 'finalFrontier'
  | 'starNebula'
  | 'voidRegent'
  | 'alienKing'
  | 'ancientOne'
  | 'seraph'
  | 'chronarch'
  | 'leviathan';

export type PowerUpType =
  | 'healthCell'
  | 'shieldCell'
  | 'rapidFire'
  | 'damageBoost'
  | 'coinMagnet'
  | 'overcharge'
  | 'timeSlow'
  | 'armorBoost';

export type MovementPattern =
  | 'straight'
  | 'zigzag'
  | 'circle'
  | 'dive'
  | 'swarm'
  | 'track'
  | 'skirmish'
  | 'hover'
  | 'hunt'
  | 'flee';

export type SectorThemeId =
  | 'deepSpace'
  | 'nebulaSector'
  | 'asteroidBelt'
  | 'frozenPlanet'
  | 'solarFrontier'
  | 'unknownSector';

export type ShipClass = 'fighter' | 'interceptor' | 'tank' | 'heavy' | 'support' | 'stealth';

export type GameMode = 'classic' | 'timeAttack' | 'bossRush' | 'adventure' | 'hardcore' | 'training';

export type AdventureEffect = 'comet' | 'blackHole';

export type ProjectileId =
  | 'standard'
  | 'rapid'
  | 'heavy'
  | 'rail'
  | 'explosive'
  | 'scatter'
  | 'plasma'
  | 'needle'
  | 'arc';

export type ChallengeKind =
  | 'swarm'
  | 'ironclad'
  | 'velocity'
  | 'blackout'
  | 'overdrive'
  | 'ambush'
  | 'eliteSquad';

export type ControlAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'fire'
  | 'ability1'
  | 'ability2'
  | 'ability3'
  | 'ability4'
  | 'ability5'
  | 'ability6';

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
  ability3: 'AltLeft',
  ability4: 'Digit4',
  ability5: 'Digit5',
  ability6: 'Digit6'
};

export interface ShipConfig {
  id: string;
  name: string;
  role: string;
  shipClass: ShipClass;
  description: string;
  special: string;
  cost: number;
  unlockWave?: number;
  baseHp: number;
  baseShield: number;
  moveSpeed: number;
  damage: number;
  fireIntervalMs: number;
  armor: number; // 0 to 0.75 damage reduction
  shieldReduction: number; // extra shield-only damage reduction, 0 to 0.75
  abilitySlots: number;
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

/** One purchasable power level above the base unlock. */
export interface AbilityTier {
  /** Coin price for this level. */
  cost: number;
  /** Short name of the new unlock. */
  name: string;
  /** Player-facing text for what this level adds. */
  detail: string;
  damageMult?: number;
  /** Fire-rate multiplier. 2 means twice as fast. */
  rateMult?: number;
  durationMult?: number;
  cooldownMult?: number;
  radiusMult?: number;
  countAdd?: number;
  critChance?: number;
  /** Generic strength for shields, heals, slows and similar support effects. */
  powerMult?: number;
  /** The orbiting drone fires laser bolts. */
  laser?: boolean;
}

/** How a power deals its damage. */
export type AbilityDamageModel = 'flat' | 'percentMaxHp';

export interface AbilityConfig {
  id: AbilityId;
  name: string;
  /** Compact HUD label so the ability bar never clips long names. */
  shortName?: string;
  description: string;
  cost: number;
  durationMs: number;
  cooldownMs: number;
  keyHint: string;
  accentColor: string;
  unlockWave?: number;
  /** Levels 2..N. Each entry adds a new effect on top of the base power. */
  tiers?: AbilityTier[];
  /** Percent-health powers scale with the target, not with your gun. */
  damageModel?: AbilityDamageModel;
  /** Share of a hull's max health at level 1, e.g. 0.12 for 12%. */
  percentMaxHp?: number;
  /** Boss share of the same percent. Bosses never erase in one cast. */
  bossPercentFactor?: number;
}

export interface EnemyConfig {
  id: EnemyTypeId;
  name: string;
  description: string;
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
  /** Combat role shown in the Codex. */
  role?: EnemyRole;
  /** Attack description shown in the Codex. */
  attack?: string;
  /** Special ability text shown in the Codex. */
  special?: string;
  /** Hull tier. Missing means V1. */
  variant?: EnemyVariant;
  /** Codex key; variants use `id_v2` and so on. */
  codexId?: string;
  /** Sprite texture; defaults to `enemy_<id>`. */
  textureKey?: string;
  /** Barrier that must be broken before the hull takes damage. */
  shieldHp?: number;
  /** Support behaviour handled by the scene. */
  support?: 'repair' | 'disrupt' | 'summon';
  /** Contact damage. Applies once, then the hull is destroyed (Kamikaze). */
  ramDamage?: number;
}

export interface BossConfig {
  id: BossId;
  name: string;
  title: string;
  description: string;
  waveMilestone: number;
  baseHp: number;
  coinReward: number;
  dropCount: number;
  primaryColor: string;
  accentColor: string;
  coreColor: string;
  /** Bullet patterns the boss cycles through. */
  patterns?: string[];
  /** How many health phases the encounter has. */
  phases?: number;
  /** Named special abilities, shown in the Codex and boss warnings. */
  abilities?: string[];
  /** Phase names, one per phase. */
  phaseTitles?: string[];
  /** Where the boss can be met. */
  encounter?: string;
}

export interface CosmeticPalette {
  id: string;
  name: string;
  description: string;
  cost: number;
  unlockWave?: number;
  hullColor: string;
  accentColor: string;
  trailColor: string;
  projectileColor: string;
}

export interface TrailPalette {
  id: string;
  name: string;
  description: string;
  cost: number;
  unlockWave?: number;
  color: string;
  /** Thruster width, so each trail has its own silhouette. */
  size: number;
  /** Thruster length. Long trails stream far behind the hull. */
  length: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
}

export interface AdventureState {
  sector: number; // 1..5, highest sector the player can attempt
  wave: number; // 1..25 (25 = boss fight)
  completed: boolean;
  totalDeaths: number;
  /** True once the player has reached the final encounter. */
  finalBossRevealed: boolean;
  /** True once the opening story sequence has played. */
  introSeen: boolean;
}

export interface ModeRecord {
  bestScore: number;
  bestValue: number; // wave for boss rush / adventure, best self score otherwise
  runs: number;
  lastPlayedAt: number;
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
  totalNukesUsed: number;
  totalChallengesCompleted: number;
  totalDailiesCompleted: number;
  shipUsage: Record<string, number>;
  abilityUsage: Record<AbilityId, number>;
}

export interface MasteryState {
  xp: number;
  claimed: string[];
}

export interface DailyState {
  dateKey: string;
  kills: number;
  bosses: number;
  coins: number;
  abilityUses: number;
  bestWave: number;
  claimed: boolean;
}

export interface SaveDataV1 {
  version: 1;
  coins: number;
  selectedShipId: string;
  unlockedShips: string[];
  upgrades: Record<UpgradeId, number>;
  unlockedAbilities: AbilityId[];
  /** Power level per owned ability. 1 is the base unlock. */
  abilityLevels: Record<AbilityId, number>;
  equippedAbilities: AbilityId[];
  unlockedCosmetics: string[];
  selectedCosmeticId: string;
  unlockedTrails: string[];
  selectedTrailId: string;
  unlockedProjectiles: ProjectileId[];
  selectedProjectileId: ProjectileId;
  unlockedBulletTints: string[];
  selectedBulletTint: string;
  discoveredEnemies: string[];
  discoveredBosses: string[];
  discoveredTurrets: string[];
  shipMastery: Record<string, MasteryState>;
  unlockedTitles: string[];
  selectedTitle: string;
  daily: DailyState;
  adventure: AdventureState;
  modeRecords: Record<GameMode, ModeRecord>;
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

export interface TrainingConfig {
  spawnEnemies: boolean;
  enemiesMove: boolean;
  enemiesShoot: boolean;
  enemyTypes: EnemyTypeId[];
  enemyCount: number;
  spawnIntervalMs: number;
  spawnBoss: boolean;
  shipId: string;
  abilities: AbilityId[];
  projectileId: ProjectileId;
  unlimitedHealth: boolean;
  invulnerableEnemies: boolean;
}
