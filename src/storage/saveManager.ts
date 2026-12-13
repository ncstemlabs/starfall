import {
  AbilityId,
  ControlAction,
  DEFAULT_KEY_BINDINGS,
  GameSettings,
  KeyBindings,
  PlayerStats,
  SaveDataV1,
  ShakeLevel,
  UpgradeId
} from '../types/game';

const CONTROL_ACTIONS: ControlAction[] = [
  'up',
  'down',
  'left',
  'right',
  'fire',
  'ability1',
  'ability2',
  'ability3'
];

const SHAKE_LEVELS: ShakeLevel[] = ['off', 'low', 'normal'];

const STORAGE_KEY = 'starfall_save_v1';
const CURRENT_VERSION = 1;

const ALL_UPGRADE_IDS: UpgradeId[] = [
  'maxHealth',
  'maxShield',
  'weaponDamage',
  'firingSpeed',
  'moveSpeed',
  'coinBonus',
  'powerUpLuck',
  'shieldRegen',
  'critChance',
  'abilityCooldown',
  'bulletBuster',
  'magnetRange'
];

const ALL_ABILITY_IDS: AbilityId[] = [
  'doubleShot',
  'laserCannon',
  'energyShield',
  'empBlast',
  'overdrive',
  'missileBarrage',
  'chronoField',
  'plasmaOrbital',
  'nanoRepair',
  'bulletEater',
  'starfallRain',
  'tripleSpread'
];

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

export function createDefaultStats(): PlayerStats {
  return {
    totalEnemiesDefeated: 0,
    totalBossesDefeated: 0,
    highestWave: 1,
    totalCoinsEarned: 0,
    totalRunsPlayed: 0,
    totalPlaytimeSec: 0,
    shipUsage: { vanguard: 1 },
    abilityUsage: {
      doubleShot: 0,
      laserCannon: 0,
      energyShield: 0,
      empBlast: 0,
      overdrive: 0,
      missileBarrage: 0,
      chronoField: 0,
      plasmaOrbital: 0,
      nanoRepair: 0,
      bulletEater: 0,
      starfallRain: 0,
      tripleSpread: 0
    }
  };
}

export function createDefaultSave(): SaveDataV1 {
  return {
    version: CURRENT_VERSION,
    coins: 150,
    selectedShipId: 'vanguard',
    unlockedShips: ['vanguard'],
    upgrades: {
      maxHealth: 0,
      maxShield: 0,
      weaponDamage: 0,
      firingSpeed: 0,
      moveSpeed: 0,
      coinBonus: 0,
      powerUpLuck: 0,
      shieldRegen: 0,
      critChance: 0,
      abilityCooldown: 0,
      bulletBuster: 0,
      magnetRange: 0
    },
    unlockedAbilities: ['doubleShot'],
    equippedAbilities: ['doubleShot'],
    unlockedCosmetics: ['default_cyan'],
    selectedCosmeticId: 'default_cyan',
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
  const unlockedShips = Array.from(
    new Set(
      ['vanguard', ...rawUnlockedShips.filter((s): s is string => typeof s === 'string')]
    )
  );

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

  const rawEquipped = Array.isArray(obj.equippedAbilities)
    ? obj.equippedAbilities
    : base.equippedAbilities;
  const equippedAbilities = Array.from(
    new Set(
      rawEquipped.filter(
        (a): a is AbilityId =>
          typeof a === 'string' &&
          ALL_ABILITY_IDS.includes(a as AbilityId) &&
          unlockedAbilities.includes(a as AbilityId)
      )
    )
  ).slice(0, 3);

  const rawCosmetics = Array.isArray(obj.unlockedCosmetics)
    ? obj.unlockedCosmetics
    : base.unlockedCosmetics;
  const unlockedCosmetics = Array.from(
    new Set(
      ['default_cyan', ...rawCosmetics.filter((c): c is string => typeof c === 'string')]
    )
  );
  const selectedCosmeticId =
    typeof obj.selectedCosmeticId === 'string' && unlockedCosmetics.includes(obj.selectedCosmeticId)
      ? obj.selectedCosmeticId
      : 'default_cyan';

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
    shipUsage,
    abilityUsage
  };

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
    equippedAbilities,
    unlockedCosmetics,
    selectedCosmeticId,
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
