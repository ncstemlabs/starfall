import { BALANCE, getSectorForWave } from '../../config/balance';
import { ENEMY_LIST } from '../../data/enemies';
import { EnemyConfig, SectorThemeId } from '../../types/game';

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
    this.spawnTimerMs = 450;

    if (this.isBossWave(this.currentWave)) {
      // Boss wave also includes a small escort squad
      this.totalEnemiesToSpawn = 4 + Math.min(8, Math.floor(this.currentWave / 5));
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
    return Math.min(1.85, 1 + (this.currentWave - 1) * BALANCE.WAVE_SPEED_SCALE_PER_WAVE);
  }

  public getSpawnIntervalMs(): number {
    return Math.max(360, 1150 - (this.currentWave - 1) * 28);
  }

  public pickEnemyConfig(): EnemyConfig {
    const unlocked = ENEMY_LIST.filter((e) => e.minWave <= this.currentWave);
    const pool = unlocked.length > 0 ? unlocked : [ENEMY_LIST[0]];

    const weighted = pool.map((enemy) => {
      let weight = 10;
      if (enemy.id === 'scout') weight = Math.max(3, 14 - Math.floor(this.currentWave * 0.3));
      if (enemy.id === 'fighter') weight = 12;
      if (enemy.id === 'swarm') weight = this.currentWave >= 2 ? 11 : 0;
      if (enemy.id === 'sniper') weight = this.currentWave >= 3 ? 8 : 0;
      if (enemy.id === 'bomber') weight = this.currentWave >= 4 ? 8 : 0;
      if (enemy.id === 'tank') weight = this.currentWave >= 5 ? 7 : 0;
      if (enemy.id === 'elite') weight = this.currentWave >= 7 ? Math.min(10, 3 + Math.floor(this.currentWave / 4)) : 0;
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
    onSpawn: (config: EnemyConfig) => void
  ): void {
    if (this.spawnedCount >= this.totalEnemiesToSpawn) return;
    if (activeEnemyCount >= BALANCE.WAVE_MAX_CONCURRENT_ENEMIES) return;

    this.spawnTimerMs -= dtMs;
    if (this.spawnTimerMs <= 0) {
      this.spawnTimerMs = this.getSpawnIntervalMs();
      this.spawnedCount++;
      onSpawn(this.pickEnemyConfig());
    }
  }

  public getRemainingCount(activeEnemyCount: number, bossAlive: boolean): number {
    const unspawned = Math.max(0, this.totalEnemiesToSpawn - this.spawnedCount);
    return unspawned + activeEnemyCount + (bossAlive ? 1 : 0);
  }
}
