import {
  AbilityId,
  AdventureState,
  ControlAction,
  DailyState,
  GameMode,
  ModeRecord,
  DEFAULT_KEY_BINDINGS,
  GameSettings,
  KeyBindings,
  MasteryState,
  PlayerStats,
  ProjectileId,
  SaveDataV1,
  ShakeLevel,
  UpgradeId
} from '../types/game';
import { getLocalDateKey } from '../data/dailies';
import { ABILITIES } from '../data/abilities';
import { BOSSES } from '../data/bosses';
import { ENEMY_LIST } from '../data/enemies';
import { allEnemyVariants } from '../data/enemyVariants';
import { PROJECTILES } from '../data/projectiles';
import { SHIPS } from '../data/ships';
import { TRAILS } from '../data/trails';
import { UPGRADES } from '../data/upgrades';

const STORAGE_KEY = 'starfall_save_v1';
const CURRENT_VERSION = 1;

// Derived from the data files, so a new upgrade or ability is never dropped by
// the save sanitizer (an older hard-coded list silently deleted purchases).
const ALL_UPGRADE_IDS: UpgradeId[] = UPGRADES.map((u) => u.id);
const ALL_ABILITY_IDS: AbilityId[] = ABILITIES.map((a) => a.id);

const ALL_PROJECTILE_IDS: ProjectileId[] = PROJECTILES.map((p) => p.id);
const ENEMY_IDS = new Set([
  ...ENEMY_LIST.map((e) => e.id as string),
  ...allEnemyVariants().map((e) => e.codexId as string)
]);
const TURRET_IDS = new Set(['pulse', 'laser', 'spread', 'plasma']);
const BOSS_IDS = new Set(BOSSES.map((b) => b.id as string));

const CONTROL_ACTIONS: ControlAction[] = [
  'up',
  'down',
  'left',
  'right',
  'fire',
  'ability1',
  'ability2',
  'ability3',
  'ability4',
  'ability5',
  'ability6'
];

const SHAKE_LEVELS: ShakeLevel[] = ['off', 'low', 'normal'];

export function createFreshDaily(dateKey = getLocalDateKey()): DailyState {
  return {
    dateKey,
    kills: 0,
    bosses: 0,
    coins: 0,
    abilityUses: 0,
    bestWave: 1,
    claimed: false
  };
}

export function createDefaultSettings(): GameSettings {
  return {
    masterVolume: 0.75,
    musicVolume: 0.55,
    sfxVolume: 0.8,
    musicEnabled: true,
    sfxEnabled: true,
    shakeLevel: 'normal',
    reducedFlashing: false,
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
    particlesEnabled: true,
    autoFire: true,
    pixelScaleMode: 'sharp'
  };
}

const ALL_MODES: GameMode[] = ['classic', 'timeAttack', 'bossRush', 'adventure', 'hardcore', 'training'];

export function createDefaultAdventure(): AdventureState {
  return { sector: 1, wave: 1, completed: false, totalDeaths: 0, finalBossRevealed: false, introSeen: false };
}

function createEmptyRecord(): ModeRecord {
  return { bestScore: 0, bestValue: 0, runs: 0, lastPlayedAt: 0 };
}

export function createDefaultModeRecords(): Record<GameMode, ModeRecord> {
  const records = {} as Record<GameMode, ModeRecord>;
  for (const mode of ALL_MODES) records[mode] = createEmptyRecord();
  return records;
}

export function createDefaultStats(): PlayerStats {
  const abilityUsage = {} as Record<AbilityId, number>;
  for (const id of ALL_ABILITY_IDS) abilityUsage[id] = 0;

  return {
    totalEnemiesDefeated: 0,
    totalBossesDefeated: 0,
    highestWave: 1,
    totalCoinsEarned: 0,
    totalRunsPlayed: 0,
    totalPlaytimeSec: 0,
    totalNukesUsed: 0,
    totalChallengesCompleted: 0,
    totalDailiesCompleted: 0,
    shipUsage: { vanguard: 1 },
    abilityUsage
  };
}

export function createDefaultAbilityLevels(): Record<AbilityId, number> {
  const levels = {} as Record<AbilityId, number>;
  for (const cfg of ABILITIES) levels[cfg.id] = 0;
  levels.doubleShot = 1;
  return levels;
}

export function createDefaultSave(): SaveDataV1 {
  return {
    version: CURRENT_VERSION,
    coins: 150,
    selectedShipId: 'vanguard',
    unlockedShips: ['vanguard'],
    upgrades: UPGRADES.reduce((acc, up) => {
      acc[up.id] = 0;
      return acc;
    }, {} as Record<UpgradeId, number>),
    unlockedAbilities: ['doubleShot'],
    abilityLevels: createDefaultAbilityLevels(),
    equippedAbilities: ['doubleShot'],
    unlockedCosmetics: ['default_cyan'],
    selectedCosmeticId: 'default_cyan',
    unlockedTrails: ['ion_default'],
    selectedTrailId: 'ion_default',
    unlockedProjectiles: ['standard'],
    selectedProjectileId: 'standard',
    unlockedBulletTints: ['standard'],
    selectedBulletTint: 'standard',
    discoveredEnemies: [],
    discoveredBosses: [],
    discoveredTurrets: [],
    shipMastery: { vanguard: { xp: 0, claimed: [] } },
    unlockedTitles: [],
    selectedTitle: '',
    daily: createFreshDaily(),
    adventure: createDefaultAdventure(),
    modeRecords: createDefaultModeRecords(),
    stats: createDefaultStats(),
    unlockedAchievements: [],
    settings: createDefaultSettings()
  };
}

function clampNonNegInt(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.floor(val));
}

function clampUnitFloat(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(1, Math.max(0, val));
}

function sanitizeSave(raw: unknown): SaveDataV1 {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;

  const obj = raw as Record<string, unknown>;

  const coins = clampNonNegInt(obj.coins, base.coins);

  const rawUnlockedShips = Array.isArray(obj.unlockedShips) ? obj.unlockedShips : base.unlockedShips;
  const validShipIds = new Set(SHIPS.map((s) => s.id));
  const unlockedShips = Array.from(
    new Set(['vanguard', ...rawUnlockedShips.filter((s): s is string => typeof s === 'string')])
  ).filter((id) => validShipIds.has(id));

  const selectedShipId =
    typeof obj.selectedShipId === 'string' && unlockedShips.includes(obj.selectedShipId)
      ? obj.selectedShipId
      : 'vanguard';

  const rawUpgrades = (obj.upgrades && typeof obj.upgrades === 'object'
    ? obj.upgrades
    : {}) as Record<string, unknown>;
  const upgrades = { ...base.upgrades };
  for (const id of ALL_UPGRADE_IDS) {
    upgrades[id] = clampNonNegInt(rawUpgrades[id], 0);
  }

  const rawUnlockedAbilities = Array.isArray(obj.unlockedAbilities)
    ? obj.unlockedAbilities
    : base.unlockedAbilities;
  const unlockedAbilities = Array.from(
    new Set(
      rawUnlockedAbilities.filter(
        (a): a is AbilityId => typeof a === 'string' && ALL_ABILITY_IDS.includes(a as AbilityId)
      )
    )
  );
  if (unlockedAbilities.length === 0) unlockedAbilities.push('doubleShot');

  // Power levels: owned powers start at level 1, and old saves get level 1 for
  // free. A missing or broken value never deletes the owned power itself.
  const rawAbilityLevels = (obj.abilityLevels && typeof obj.abilityLevels === 'object'
    ? obj.abilityLevels
    : {}) as Record<string, unknown>;
  const abilityLevels = createDefaultAbilityLevels();
  for (const cfg of ABILITIES) {
    const maxLevel = 1 + (cfg.tiers?.length ?? 0);
    const owned = unlockedAbilities.includes(cfg.id);
    const stored = clampNonNegInt(rawAbilityLevels[cfg.id], owned ? 1 : 0);
    abilityLevels[cfg.id] = owned ? Math.min(maxLevel, Math.max(1, stored)) : 0;
  }

  const rawEquipped = Array.isArray(obj.equippedAbilities)
    ? obj.equippedAbilities
    : base.equippedAbilities;
  const shipSlots = SHIPS.find((s) => s.id === selectedShipId)?.abilitySlots ?? 5;
  const equippedAbilities = Array.from(
    new Set(
      rawEquipped.filter(
        (a): a is AbilityId =>
          typeof a === 'string' &&
          ALL_ABILITY_IDS.includes(a as AbilityId) &&
          unlockedAbilities.includes(a as AbilityId)
      )
    )
  ).slice(0, shipSlots);

  const rawCosmetics = Array.isArray(obj.unlockedCosmetics)
    ? obj.unlockedCosmetics
    : base.unlockedCosmetics;
  const unlockedCosmetics = Array.from(
    new Set(['default_cyan', ...rawCosmetics.filter((c): c is string => typeof c === 'string')])
  );
  const selectedCosmeticId =
    typeof obj.selectedCosmeticId === 'string' && unlockedCosmetics.includes(obj.selectedCosmeticId)
      ? obj.selectedCosmeticId
      : 'default_cyan';

  const rawTrails = Array.isArray(obj.unlockedTrails) ? obj.unlockedTrails : [];
  const unlockedTrails = Array.from(
    new Set(['ion_default', ...rawTrails.filter((t): t is string => typeof t === 'string')])
  ).filter((id) => TRAILS.some((t) => t.id === id));
  const selectedTrailId =
    typeof obj.selectedTrailId === 'string' && unlockedTrails.includes(obj.selectedTrailId)
      ? obj.selectedTrailId
      : 'ion_default';

  const rawProjectiles = Array.isArray(obj.unlockedProjectiles)
    ? obj.unlockedProjectiles
    : base.unlockedProjectiles;
  const unlockedProjectiles = Array.from(
    new Set(
      (['standard', ...rawProjectiles] as unknown[]).filter(
        (p): p is ProjectileId =>
          typeof p === 'string' && ALL_PROJECTILE_IDS.includes(p as ProjectileId)
      )
    )
  );
  const selectedProjectileId =
    typeof obj.selectedProjectileId === 'string' &&
    unlockedProjectiles.includes(obj.selectedProjectileId as ProjectileId)
      ? (obj.selectedProjectileId as ProjectileId)
      : 'standard';

  const rawTints = Array.isArray(obj.unlockedBulletTints) ? obj.unlockedBulletTints : [];
  const unlockedBulletTints = Array.from(
    new Set(['standard', ...rawTints.filter((t): t is string => typeof t === 'string')])
  );
  const selectedBulletTint =
    typeof obj.selectedBulletTint === 'string' && unlockedBulletTints.includes(obj.selectedBulletTint)
      ? obj.selectedBulletTint
      : 'standard';

  const discoveredEnemies = Array.isArray(obj.discoveredEnemies)
    ? Array.from(
        new Set(obj.discoveredEnemies.filter((e): e is string => typeof e === 'string' && ENEMY_IDS.has(e)))
      )
    : [];
  const discoveredBosses = Array.isArray(obj.discoveredBosses)
    ? Array.from(
        new Set(obj.discoveredBosses.filter((b): b is string => typeof b === 'string' && BOSS_IDS.has(b)))
      )
    : [];
  const discoveredTurrets = Array.isArray(obj.discoveredTurrets)
    ? Array.from(
        new Set(obj.discoveredTurrets.filter((t): t is string => typeof t === 'string' && TURRET_IDS.has(t)))
      )
    : [];

  const rawMastery = (obj.shipMastery && typeof obj.shipMastery === 'object'
    ? obj.shipMastery
    : {}) as Record<string, unknown>;
  const shipMastery: Record<string, MasteryState> = {};
  for (const shipId of unlockedShips) {
    const entry = rawMastery[shipId];
    const rec = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const claimed = Array.isArray(rec.claimed)
      ? Array.from(
          new Set(
            rec.claimed.filter(
              (c): c is string => typeof c === 'string' && c.length > 0 && c.length < 20
            )
          )
        )
      : [];
    shipMastery[shipId] = { xp: clampNonNegInt(rec.xp, 0), claimed };
  }
  if (!shipMastery.vanguard) shipMastery.vanguard = { xp: 0, claimed: [] };

  const unlockedTitles = Array.isArray(obj.unlockedTitles)
    ? Array.from(
        new Set(
          obj.unlockedTitles.filter(
            (t): t is string => typeof t === 'string' && t.length > 0 && t.length < 24
          )
        )
      )
    : [];
  const selectedTitle =
    typeof obj.selectedTitle === 'string' && unlockedTitles.includes(obj.selectedTitle)
      ? obj.selectedTitle
      : '';

  const todayKey = getLocalDateKey();
  const rawDaily = (obj.daily && typeof obj.daily === 'object' ? obj.daily : {}) as Record<
    string,
    unknown
  >;
  const daily: DailyState =
    rawDaily.dateKey === todayKey
      ? {
          dateKey: todayKey,
          kills: clampNonNegInt(rawDaily.kills, 0),
          bosses: clampNonNegInt(rawDaily.bosses, 0),
          coins: clampNonNegInt(rawDaily.coins, 0),
          abilityUses: clampNonNegInt(rawDaily.abilityUses, 0),
          bestWave: Math.max(1, clampNonNegInt(rawDaily.bestWave, 1)),
          claimed: rawDaily.claimed === true
        }
      : createFreshDaily(todayKey);

  const rawStats = (obj.stats && typeof obj.stats === 'object'
    ? obj.stats
    : {}) as Record<string, unknown>;
  const rawShipUsage = (rawStats.shipUsage && typeof rawStats.shipUsage === 'object'
    ? rawStats.shipUsage
    : {}) as Record<string, unknown>;
  const shipUsage: Record<string, number> = { ...base.stats.shipUsage };
  for (const [k, v] of Object.entries(rawShipUsage)) {
    if (typeof k === 'string') shipUsage[k] = clampNonNegInt(v, 0);
  }

  const rawAbilityUsage = (rawStats.abilityUsage && typeof rawStats.abilityUsage === 'object'
    ? rawStats.abilityUsage
    : {}) as Record<string, unknown>;
  const abilityUsage: Record<AbilityId, number> = { ...base.stats.abilityUsage };
  for (const id of ALL_ABILITY_IDS) {
    abilityUsage[id] = clampNonNegInt(rawAbilityUsage[id], 0);
  }

  const stats: PlayerStats = {
    totalEnemiesDefeated: clampNonNegInt(rawStats.totalEnemiesDefeated, 0),
    totalBossesDefeated: clampNonNegInt(rawStats.totalBossesDefeated, 0),
    highestWave: Math.max(1, clampNonNegInt(rawStats.highestWave, 1)),
    totalCoinsEarned: clampNonNegInt(rawStats.totalCoinsEarned, 0),
    totalRunsPlayed: clampNonNegInt(rawStats.totalRunsPlayed, 0),
    totalPlaytimeSec: clampNonNegInt(rawStats.totalPlaytimeSec, 0),
    totalNukesUsed: clampNonNegInt(rawStats.totalNukesUsed, 0),
    totalChallengesCompleted: clampNonNegInt(rawStats.totalChallengesCompleted, 0),
    totalDailiesCompleted: clampNonNegInt(rawStats.totalDailiesCompleted, 0),
    shipUsage,
    abilityUsage
  };

  const rawAdventure = (obj.adventure && typeof obj.adventure === 'object'
    ? obj.adventure
    : {}) as Record<string, unknown>;
  const adventure: AdventureState = {
    sector: Math.min(5, Math.max(1, clampNonNegInt(rawAdventure.sector, 1))),
    wave: Math.min(25, Math.max(1, clampNonNegInt(rawAdventure.wave, 1))),
    completed: rawAdventure.completed === true,
    totalDeaths: clampNonNegInt(rawAdventure.totalDeaths, 0),
    finalBossRevealed: rawAdventure.finalBossRevealed === true || rawAdventure.completed === true,
    introSeen: rawAdventure.introSeen === true
  };

  const rawRecords = (obj.modeRecords && typeof obj.modeRecords === 'object'
    ? obj.modeRecords
    : {}) as Record<string, unknown>;
  const modeRecords = createDefaultModeRecords();
  for (const mode of ALL_MODES) {
    const rec = (rawRecords[mode] && typeof rawRecords[mode] === 'object'
      ? rawRecords[mode]
      : {}) as Record<string, unknown>;
    modeRecords[mode] = {
      bestScore: clampNonNegInt(rec.bestScore, 0),
      bestValue: clampNonNegInt(rec.bestValue, 0),
      runs: clampNonNegInt(rec.runs, 0),
      lastPlayedAt: clampNonNegInt(rec.lastPlayedAt, 0)
    };
  }

  const unlockedAchievements = Array.isArray(obj.unlockedAchievements)
    ? Array.from(new Set(obj.unlockedAchievements.filter((x): x is string => typeof x === 'string')))
    : [];

  const rawSettings = (obj.settings && typeof obj.settings === 'object'
    ? obj.settings
    : {}) as Record<string, unknown>;

  const legacyShakeOff = rawSettings.screenShake === false;
  const rawShakeLevel = rawSettings.shakeLevel;
  const shakeLevel: ShakeLevel = SHAKE_LEVELS.includes(rawShakeLevel as ShakeLevel)
    ? (rawShakeLevel as ShakeLevel)
    : legacyShakeOff
    ? 'off'
    : base.settings.shakeLevel;

  const rawBindings = (rawSettings.keyBindings && typeof rawSettings.keyBindings === 'object'
    ? rawSettings.keyBindings
    : {}) as Record<string, unknown>;
  const keyBindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS };
  const usedCodes = new Set<string>();
  for (const action of CONTROL_ACTIONS) {
    const code = rawBindings[action];
    if (typeof code === 'string' && code.length > 0 && code.length <= 24 && !usedCodes.has(code)) {
      keyBindings[action] = code;
      usedCodes.add(code);
    }
  }

  const settings: GameSettings = {
    masterVolume: clampUnitFloat(rawSettings.masterVolume, base.settings.masterVolume),
    musicVolume: clampUnitFloat(rawSettings.musicVolume, base.settings.musicVolume),
    sfxVolume: clampUnitFloat(rawSettings.sfxVolume, base.settings.sfxVolume),
    musicEnabled:
      typeof rawSettings.musicEnabled === 'boolean'
        ? rawSettings.musicEnabled
        : base.settings.musicEnabled,
    sfxEnabled:
      typeof rawSettings.sfxEnabled === 'boolean'
        ? rawSettings.sfxEnabled
        : base.settings.sfxEnabled,
    shakeLevel,
    reducedFlashing:
      typeof rawSettings.reducedFlashing === 'boolean'
        ? rawSettings.reducedFlashing
        : base.settings.reducedFlashing,
    keyBindings,
    particlesEnabled:
      typeof rawSettings.particlesEnabled === 'boolean'
        ? rawSettings.particlesEnabled
        : base.settings.particlesEnabled,
    autoFire:
      typeof rawSettings.autoFire === 'boolean' ? rawSettings.autoFire : base.settings.autoFire,
    pixelScaleMode:
      rawSettings.pixelScaleMode === 'balanced' || rawSettings.pixelScaleMode === 'sharp'
        ? rawSettings.pixelScaleMode
        : base.settings.pixelScaleMode
  };

  return {
    version: CURRENT_VERSION,
    coins,
    selectedShipId,
    unlockedShips,
    upgrades,
    unlockedAbilities,
    abilityLevels,
    equippedAbilities,
    unlockedCosmetics,
    selectedCosmeticId,
    unlockedTrails,
    selectedTrailId,
    unlockedProjectiles,
    selectedProjectileId,
    unlockedBulletTints,
    selectedBulletTint,
    discoveredEnemies,
    discoveredBosses,
    discoveredTurrets,
    shipMastery,
    unlockedTitles,
    selectedTitle,
    daily,
    adventure,
    modeRecords,
    stats,
    unlockedAchievements,
    settings
  };
}

class SaveManager {
  private state: SaveDataV1;
  private deferredTimer: number | null = null;
  private dirty = false;

  constructor() {
    this.state = this.load();
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.flush());
      window.addEventListener('beforeunload', () => this.flush());
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          this.flush();
        }
      });
    }
  }

  public load(): SaveDataV1 {
    try {
      const rawStr = window.localStorage.getItem(STORAGE_KEY);
      if (!rawStr) {
        const fresh = createDefaultSave();
        this.persist(fresh);
        return fresh;
      }
      const parsed = JSON.parse(rawStr) as unknown;
      const sanitized = sanitizeSave(parsed);
      this.persist(sanitized);
      return sanitized;
    } catch {
      const fallback = createDefaultSave();
      this.persist(fallback);
      return fallback;
    }
  }

  public getState(): SaveDataV1 {
    return this.state;
  }

  /** Resets daily progress when the local calendar day changes. Returns true when reset. */
  public ensureDailyFresh(): boolean {
    const todayKey = getLocalDateKey();
    if (this.state.daily.dateKey === todayKey) return false;
    this.state.daily = createFreshDaily(todayKey);
    this.persist();
    return true;
  }

  public persist(nextState?: SaveDataV1): void {
    if (nextState) {
      this.state = nextState;
    }
    this.state.version = CURRENT_VERSION;
    this.dirty = false;
    if (this.deferredTimer !== null) {
      window.clearTimeout(this.deferredTimer);
      this.deferredTimer = null;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }

  /**
   * Batches frequent in-combat saves (coin pickups, enemy kills, ability triggers)
   * so mobile browsers do not stall on synchronous localStorage I/O bursts.
   */
  public persistDeferred(nextState?: SaveDataV1, delayMs = 1200): void {
    if (nextState) {
      this.state = nextState;
    }
    this.state.version = CURRENT_VERSION;
    this.dirty = true;
    if (this.deferredTimer !== null || typeof window === 'undefined') return;
    this.deferredTimer = window.setTimeout(() => {
      this.deferredTimer = null;
      this.flush();
    }, delayMs);
  }

  public flush(): void {
    if (!this.dirty) return;
    this.persist();
  }

  public resetAll(): SaveDataV1 {
    const fresh = createDefaultSave();
    this.persist(fresh);
    return fresh;
  }
}

export const saveManager = new SaveManager();
