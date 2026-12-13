import { BALANCE, getSectorForWave } from '../../config/balance';
import { ENEMY_LIST } from '../../data/enemies';
import { EnemyConfig, SectorThemeId } from '../../types/game';

export type FormationKind = 'single' | 'vee' | 'line' | 'flank' | 'column';

export class WaveManager {
  public currentWave = 1;
  public totalEnemiesToSpawn = 0;
  public spawnedCount = 0;
  public defeatedCount = 0;
  public waveClearTriggered = false;

  private spawnTimerMs = 0;

  public startWave(wave: number): void {
    this.currentWave = Math.max(1, wave);
    this.spawnedCount = 0;
    this.defeatedCount = 0;
    this.waveClearTriggered = false;
    this.spawnTimerMs = 420;

    if (this.isBossWave(this.currentWave)) {
      // Boss wave also includes a small escort squad
      this.totalEnemiesToSpawn = 4 + Math.min(10, Math.floor(this.currentWave / 5));
    } else {
      this.totalEnemiesToSpawn =
        BALANCE.WAVE_BASE_ENEMY_COUNT +
        (this.currentWave - 1) * BALANCE.WAVE_ENEMY_COUNT_PER_WAVE;
    }
  }

  public isBossWave(wave: number): boolean {
    return wave > 0 && wave % BALANCE.BOSS_WAVE_INTERVAL === 0;
  }

  public getSectorTheme(): SectorThemeId {
    return getSectorForWave(this.currentWave);
  }

  public getHpScale(): number {
    return 1 + (this.currentWave - 1) * BALANCE.WAVE_HP_SCALE_PER_WAVE;
  }

  public getSpeedScale(): number {
    return Math.min(2.05, 1 + (this.currentWave - 1) * BALANCE.WAVE_SPEED_SCALE_PER_WAVE);
  }

  /** Multiplier applied to enemy fire intervals. Below 1 means faster attacks. */
  public getFireIntervalScale(): number {
    return Math.max(
      BALANCE.WAVE_FIRE_INTERVAL_MIN_SCALE,
      1 - (this.currentWave - 1) * BALANCE.WAVE_FIRE_INTERVAL_SCALE_PER_WAVE
    );
  }

  /** Multiplier applied to enemy projectile speed. */
  public getProjectileSpeedScale(): number {
    return Math.min(
      BALANCE.WAVE_PROJECTILE_SPEED_MAX_SCALE,
      1 + (this.currentWave - 1) * BALANCE.WAVE_PROJECTILE_SPEED_SCALE_PER_WAVE
    );
  }

  public getSpawnIntervalMs(): number {
    return Math.max(330, 1200 - (this.currentWave - 1) * 34);
  }

  public pickEnemyConfig(): EnemyConfig {
    const unlocked = ENEMY_LIST.filter((e) => e.minWave <= this.currentWave);
    const pool = unlocked.length > 0 ? unlocked : [ENEMY_LIST[0]];
    const wave = this.currentWave;

    const weighted = pool.map((enemy) => {
      let weight = 10;
      if (enemy.id === 'scout') weight = Math.max(3, 14 - Math.floor(wave * 0.3));
      if (enemy.id === 'fighter') weight = 12;
      if (enemy.id === 'swarm') weight = wave >= 2 ? 11 : 0;
      if (enemy.id === 'sniper') weight = wave >= 3 ? 8 : 0;
      if (enemy.id === 'weaver') weight = wave >= 4 ? 9 : 0;
      if (enemy.id === 'bomber') weight = wave >= 4 ? 8 : 0;
      if (enemy.id === 'tank') weight = wave >= 5 ? 7 : 0;
      if (enemy.id === 'lancer') weight = wave >= 6 ? 8 : 0;
      if (enemy.id === 'elite') weight = wave >= 7 ? Math.min(11, 4 + Math.floor(wave / 4)) : 0;
      if (enemy.id === 'sentinel') weight = wave >= 9 ? 7 : 0;
      return { enemy, weight };
    });

    const totalWeight = weighted.reduce((acc, item) => acc + item.weight, 0);
    let roll = Math.random() * totalWeight;
    for (const item of weighted) {
      roll -= item.weight;
      if (roll <= 0) return item.enemy;
    }
    return pool[pool.length - 1];
  }

  public tickSpawn(
    dtMs: number,
    activeEnemyCount: number,
    onSpawn: (configs: EnemyConfig[], formation: FormationKind) => void
  ): void {
    if (this.spawnedCount >= this.totalEnemiesToSpawn) return;
    if (activeEnemyCount >= BALANCE.WAVE_MAX_CONCURRENT_ENEMIES) return;

    this.spawnTimerMs -= dtMs;
    if (this.spawnTimerMs > 0) return;

    this.spawnTimerMs = this.getSpawnIntervalMs();

    const remaining = this.totalEnemiesToSpawn - this.spawnedCount;
    const freeSlots = BALANCE.WAVE_MAX_CONCURRENT_ENEMIES - activeEnemyCount;
    const canForm = this.currentWave >= BALANCE.FORMATION_START_WAVE;

    let squadSize = 1;
    if (canForm) {
      const roll = Math.random();
      squadSize = roll < 0.4 ? 1 : roll < 0.75 ? 2 : roll < 0.93 ? 3 : 4;
    }
    squadSize = Math.max(1, Math.min(squadSize, remaining, freeSlots, 4));

    const formation: FormationKind =
      squadSize >= 4 ? (Math.random() < 0.5 ? 'vee' : 'column') : squadSize === 3 ? (Math.random() < 0.6 ? 'vee' : 'line') : squadSize === 2 ? 'flank' : 'single';

    const configs: EnemyConfig[] = [];
    const baseConfig = this.pickEnemyConfig();
    for (let i = 0; i < squadSize; i++) {
      // Formations mostly share a hull type; single spawns stay fully random.
      configs.push(i === 0 || Math.random() < 0.65 ? baseConfig : this.pickEnemyConfig());
    }

    this.spawnedCount += squadSize;
    onSpawn(configs, formation);
  }

  /** Adds extra spawns to the current wave (used by challenge events). */
  public addExtraSpawns(count: number): void {
    this.totalEnemiesToSpawn += Math.max(0, Math.round(count));
  }

  public getRemainingCount(activeEnemyCount: number, bossAlive: boolean): number {
    const unspawned = Math.max(0, this.totalEnemiesToSpawn - this.spawnedCount);
    return unspawned + activeEnemyCount + (bossAlive ? 1 : 0);
  }
}
