import { BALANCE, getSectorForWave } from '../../config/balance';
import { ENEMIES, ENEMY_LIST } from '../../data/enemies';
import { variantForWave, withVariant } from '../../data/enemyVariants';
import { EnemyConfig, EnemyTypeId, SectorThemeId } from '../../types/game';

export type FormationKind = 'single' | 'vee' | 'line' | 'flank' | 'column';

export interface WaveRules {
  /** Multiplier applied to the displayed wave for HP/fire/speed scaling. */
  scaleWave?: number;
  hpMult?: number;
  speedMult?: number;
  fireMult?: number; // multiplies the fire interval (below 1 = faster)
  fireMinScale?: number;
  bossEvery?: number;
  /** Restrict spawn rolls to these enemy ids. */
  enemyPool?: EnemyConfig[];
  /** Absolute count for the wave (0 = no regular enemies). */
  enemyCount?: number;
  /** Concurrency cap override. */
  maxConcurrent?: number;
  /** Force squad sizes of this many enemies (0 = normal random squads). */
  squadSize?: number;
  /** Boss wave with no escorts. */
  noEscorts?: boolean;
  /** Do not treat this wave as a boss wave even when the number matches. */
  suppressBossWave?: boolean;
  /** Score value multiplier for this wave. */
  scoreMult?: number;
}

export class WaveManager {
  public currentWave = 1;
  public totalEnemiesToSpawn = 0;
  public spawnedCount = 0;
  public defeatedCount = 0;
  public waveClearTriggered = false;
  public rules: WaveRules = {};

  private spawnTimerMs = 0;
  private forcedNext: EnemyConfig | null = null;

  public startWave(wave: number, rules: WaveRules = {}): void {
    this.currentWave = Math.max(1, wave);
    this.rules = rules;
    this.spawnedCount = 0;
    this.defeatedCount = 0;
    this.waveClearTriggered = false;
    this.spawnTimerMs = 420;

    if (rules.suppressBossWave) {
      // Campaign boss waves are spawned explicitly, so only the escort count applies.
      this.totalEnemiesToSpawn = 4 + Math.min(8, Math.floor(this.currentWave));
    } else if (this.isBossWave(this.currentWave) && rules.noEscorts) {
      this.totalEnemiesToSpawn = 0;
    } else if (typeof rules.enemyCount === 'number') {
      this.totalEnemiesToSpawn = Math.max(0, rules.enemyCount);
    } else if (this.isBossWave(this.currentWave)) {
      // Boss wave also includes a small escort squad
      this.totalEnemiesToSpawn = rules.noEscorts
        ? 0
        : 4 + Math.min(10, Math.floor(this.currentWave / 5));
    } else {
      this.totalEnemiesToSpawn =
        BALANCE.WAVE_BASE_ENEMY_COUNT +
        (this.currentWave - 1) * BALANCE.WAVE_ENEMY_COUNT_PER_WAVE;
    }
  }

  public isBossWave(wave: number): boolean {
    const interval = this.rules.bossEvery ?? BALANCE.BOSS_WAVE_INTERVAL;
    return wave > 0 && wave % interval === 0;
  }

  /** Wave number used for difficulty scaling (Adventure remaps its short waves). */
  public get scaleWave(): number {
    return Math.max(1, this.rules.scaleWave ?? this.currentWave);
  }

  public getSectorTheme(): SectorThemeId {
    return getSectorForWave(this.currentWave);
  }

  public getHpScale(): number {
    const wave = this.scaleWave;
    // Waves past 30 keep climbing instead of flattening out.
    const late = wave > 30 ? 1 + (wave - 30) * 0.045 : 1;
    return (1 + (wave - 1) * BALANCE.WAVE_HP_SCALE_PER_WAVE) * late * (this.rules.hpMult ?? 1);
  }

  /** Enemy shot damage grows slowly, so late waves hit harder without one-shots. */
  public getDamageScale(): number {
    const wave = this.scaleWave;
    const late = wave > 30 ? (wave - 30) * 0.006 : 0;
    return Math.min(2.2, 1 + (wave - 1) * 0.012 + late);
  }

  public getSpeedScale(): number {
    const wave = this.scaleWave;
    const late = wave > 30 ? 1 + (wave - 30) * 0.008 : 1;
    return (
      Math.min(2.35, (1 + (wave - 1) * BALANCE.WAVE_SPEED_SCALE_PER_WAVE) * late) *
      (this.rules.speedMult ?? 1)
    );
  }

  /** Multiplier applied to enemy fire intervals. Below 1 means faster attacks. */
  public getFireIntervalScale(): number {
    const wave = this.scaleWave;
    const late = wave > 30 ? 1 - Math.min(0.22, (wave - 30) * 0.005) : 1;
    return Math.max(
      this.rules.fireMinScale ?? BALANCE.WAVE_FIRE_INTERVAL_MIN_SCALE,
      (1 - (wave - 1) * BALANCE.WAVE_FIRE_INTERVAL_SCALE_PER_WAVE) * late * (this.rules.fireMult ?? 1)
    );
  }

  /** Multiplier applied to enemy projectile speed. */
  public getProjectileSpeedScale(): number {
    return Math.min(
      BALANCE.WAVE_PROJECTILE_SPEED_MAX_SCALE,
      1 + (this.scaleWave - 1) * BALANCE.WAVE_PROJECTILE_SPEED_SCALE_PER_WAVE
    );
  }

  public getSpawnIntervalMs(): number {
    return Math.max(330, 1200 - (this.scaleWave - 1) * 34);
  }

  public pickEnemyConfig(): EnemyConfig {
    const capped = this.rules.enemyPool;
    const unlocked = capped
      ? capped
      : ENEMY_LIST.filter((e) => e.minWave <= this.currentWave);
    const pool = unlocked.length > 0 ? unlocked : [ENEMY_LIST[0]];
    const wave = this.scaleWave;

    const weighted = pool.map((enemy) => ({
      enemy,
      weight: baseWeight(enemy.id as EnemyTypeId, wave)
    }));

    const totalWeight = weighted.reduce((acc, item) => acc + item.weight, 0);
    let roll = Math.random() * (totalWeight > 0 ? totalWeight : 1);
    let chosen = pool[pool.length - 1];
    for (const item of weighted) {
      roll -= item.weight;
      if (roll <= 0) {
        chosen = item.enemy;
        break;
      }
    }
    // Apply the tier unlocked at this point in the run.
    return withVariant(chosen, variantForWave(this.scaleWave));
  }

  /** Hull used for support and escort spawns (always the wave-appropriate tier). */
  public configFor(id: EnemyTypeId): EnemyConfig {
    return withVariant(ENEMIES[id], variantForWave(this.scaleWave));
  }

  public tickSpawn(
    dtMs: number,
    activeEnemyCount: number,
    onSpawn: (configs: EnemyConfig[], formation: FormationKind) => void
  ): void {
    if (this.spawnedCount >= this.totalEnemiesToSpawn) return;
    const cap = this.rules.maxConcurrent ?? BALANCE.WAVE_MAX_CONCURRENT_ENEMIES;
    if (activeEnemyCount >= cap) return;

    this.spawnTimerMs -= dtMs;
    if (this.spawnTimerMs > 0) return;

    this.spawnTimerMs = this.getSpawnIntervalMs();

    const remaining = this.totalEnemiesToSpawn - this.spawnedCount;
    const freeSlots = cap - activeEnemyCount;
    const canForm = this.currentWave >= BALANCE.FORMATION_START_WAVE;

    let squadSize = 1;
    if (this.rules.squadSize && this.rules.squadSize > 0) {
      squadSize = this.rules.squadSize;
    } else if (canForm) {
      const roll = Math.random();
      squadSize = roll < 0.4 ? 1 : roll < 0.75 ? 2 : roll < 0.93 ? 3 : 4;
    }
    squadSize = Math.max(1, Math.min(squadSize, remaining, freeSlots, 4));

    const forcedFormation = this.rules.squadSize && this.rules.squadSize > 0;
    const formation: FormationKind = forcedFormation
      ? squadSize >= 4
        ? 'column'
        : squadSize === 3
        ? 'vee'
        : 'flank'
      : squadSize >= 4 ? (Math.random() < 0.5 ? 'vee' : 'column') : squadSize === 3 ? (Math.random() < 0.6 ? 'vee' : 'line') : squadSize === 2 ? 'flank' : 'single';

    const configs: EnemyConfig[] = [];
    const baseConfig = this.forcedNext ?? this.pickEnemyConfig();
    // Occasional strike group: one heavy escort with its own support screen.
    const strikeChance = this.currentWave >= 20 ? 0.14 : this.currentWave >= 8 ? 0.08 : 0;
    if (!this.forcedNext && Math.random() < strikeChance && squadSize >= 2) {
      configs.push(this.configFor('guard'));
      configs.push(this.configFor(Math.random() < 0.5 ? 'repair' : 'sower'));
      configs.push(this.pickEnemyConfig());
      this.spawnedCount += configs.length;
      onSpawn(configs, 'column');
      return;
    }
    if (this.forcedNext) this.forcedNext = null;
    for (let i = 0; i < squadSize; i++) {
      // Formations mostly share a hull type; single spawns stay fully random.
      configs.push(i === 0 || Math.random() < 0.65 ? baseConfig : this.pickEnemyConfig());
    }

    this.spawnedCount += squadSize;
    onSpawn(configs, formation);
  }

  /** Adds extra spawns to the current wave (used by challenge events). */
  /** Forces one of the next spawns to use a specific hull type. */
  public setNextEnemy(config: EnemyConfig | null): void {
    this.forcedNext = config;
  }

  public addExtraSpawns(count: number): void {
    this.totalEnemiesToSpawn += Math.max(0, Math.round(count));
  }

  public getRemainingCount(activeEnemyCount: number, bossAlive: boolean): number {
    const unspawned = Math.max(0, this.totalEnemiesToSpawn - this.spawnedCount);
    return unspawned + activeEnemyCount + (bossAlive ? 1 : 0);
  }
}


/** Role weights by hull. New roles are mixed in gradually by wave. */
function baseWeight(id: EnemyTypeId, wave: number): number {
  const table: Record<EnemyTypeId, number> = {
    scout: Math.max(3, 14 - Math.floor(wave * 0.3)),
    fighter: 12,
    swarm: 5,
    sniper: 6,
    weaver: 6,
    bomber: 5,
    tank: 5,
    lancer: 5,
    elite: Math.min(10, 4 + Math.floor(wave / 5)),
    sentinel: 5,
    skirmisher: 8,
    artillery: 6,
    charger: 5,
    carrier: 5,
    sower: 5,
    repair: 3,
    disruptor: 3,
    summoner: 2,
    hunter: 6,
    guard: 2,
    kamikaze: 5,
    // Sector signature hulls only appear inside their own campaign pool.
    picket: 9,
    wisp: 9,
    riftling: 7,
    spitter: 6,
    relic: 5
  };
  const base = table[id] ?? 5;
  // Later waves favour the dangerous hulls.
  const lateBias = wave >= 8 && ['guard', 'hunter', 'summoner', 'disruptor', 'elite', 'carrier', 'kamikaze'].includes(id) ? 1.4 : 1;
  return Math.max(0, base * lateBias);
}
