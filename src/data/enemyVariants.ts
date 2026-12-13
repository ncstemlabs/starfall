import { EnemyConfig, EnemyVariant } from '../types/game';
import { ENEMIES } from './enemies';

/**
 * Wave at which each stronger tier starts to appear. Tune progression here.
 * A tier only appears for a hull once the base hull itself is unlocked.
 */
export const VARIANT_WAVE_THRESHOLDS: Record<Exclude<EnemyVariant, 1>, number> = {
  2: 12,
  3: 24,
  4: 38
};

/** Stat growth per tier. Kept modest so V3 is not a bullet sponge. */
const VARIANT_STATS: Record<EnemyVariant, { hp: number; damage: number; speed: number; score: number; coin: number }> = {
  1: { hp: 1, damage: 1, speed: 1, score: 1, coin: 1 },
  2: { hp: 2.1, damage: 1.2, speed: 1.08, score: 2.4, coin: 2 },
  3: { hp: 4.2, damage: 1.45, speed: 1.16, score: 5, coin: 4 },
  4: { hp: 7.5, damage: 1.7, speed: 1.24, score: 9.5, coin: 7 }
};

const VARIANT_LABEL: Record<EnemyVariant, string> = { 1: '', 2: 'V2', 3: 'V3', 4: 'V4' };

/** Higher tiers trade a little attack speed for their extra punch. */
const VARIANT_FIRE: Record<EnemyVariant, number> = { 1: 1, 2: 0.96, 3: 0.9, 4: 0.84 };

export function variantForWave(wave: number): EnemyVariant {
  if (wave >= VARIANT_WAVE_THRESHOLDS[4]) return 4;
  if (wave >= VARIANT_WAVE_THRESHOLDS[3]) return 3;
  if (wave >= VARIANT_WAVE_THRESHOLDS[2]) return 2;
  return 1;
}

/** Applies tier stats, name and sprite key to a base hull config. */
export function withVariant(base: EnemyConfig, variant: EnemyVariant): EnemyConfig {
  if (variant === 1) return { ...base, variant: 1, codexId: base.id, textureKey: `enemy_${base.id}` };
  const stats = VARIANT_STATS[variant];
  return {
    ...base,
    name: `${base.name} ${VARIANT_LABEL[variant]}`,
    variant,
    codexId: `${base.id}_v${variant}`,
    textureKey: `enemy_${base.id}_v${variant}`,
    hp: Math.round(base.hp * stats.hp),
    damage: Math.round(base.damage * stats.damage),
    speed: base.speed * stats.speed,
    fireIntervalMs: Math.round(base.fireIntervalMs * VARIANT_FIRE[variant]),
    projectileSpeed: base.projectileSpeed * (1 + (variant - 1) * 0.07),
    coinReward: Math.round(base.coinReward * stats.coin),
    scoreValue: Math.round(base.scoreValue * stats.score),
    shieldHp: base.shieldHp ? Math.round(base.shieldHp * stats.hp * 0.8) : undefined,
    dropChance: Math.min(0.6, base.dropChance + (variant - 1) * 0.06)
  };
}

/** The hull to spawn for a given wave: base config plus the unlocked tier. */
export function enemyForWave(id: keyof typeof ENEMIES, wave: number): EnemyConfig {
  const base = ENEMIES[id];
  const variant = variantForWave(wave);
  return withVariant(base, variant);
}

/** Every hull/tier combination, for the Codex. */
export function allEnemyVariants(): EnemyConfig[] {
  const out: EnemyConfig[] = [];
  for (const base of Object.values(ENEMIES)) {
    for (const v of [1, 2, 3, 4] as EnemyVariant[]) {
      const cfg = withVariant(base, v);
      out.push({ ...cfg, minWave: v === 1 ? base.minWave : Math.max(base.minWave, VARIANT_WAVE_THRESHOLDS[v as 2 | 3 | 4]) });
    }
  }
  return out;
}

export const VARIANT_NAMES: Record<EnemyVariant, string> = {
  1: 'V1 • STANDARD',
  2: 'V2 • ADVANCED',
  3: 'V3 • ELITE',
  4: 'V4 • APEX'
};
