import { CLASSIC_BOSSES, getBossForWave } from '../../data/bosses';
import { getSectorDef } from '../../data/adventure';
import { BossConfig, GameMode } from '../../types/game';
import type { WaveRules } from '../systems/WaveManager';
import { HARDCORE_BOSS_EVERY, HARDCORE_EVENT_CHANCE, HARDCORE_SCALE_PER_WAVE } from './modeConstants';

/** Rules given to the wave manager for each mode, per wave. */
export function modeWaveRules(mode: GameMode, wave: number, sector: number): WaveRules {
  switch (mode) {
    case 'hardcore':
      return {
        scaleWave: 1 + (wave - 1) * HARDCORE_SCALE_PER_WAVE,
        bossEvery: HARDCORE_BOSS_EVERY,
        hpMult: 1.1,
        speedMult: 1.12,
        fireMult: 0.85,
        fireMinScale: 0.3,
        maxConcurrent: 22
      };
    case 'bossRush':
      return {
        scaleWave: Math.max(10, wave * 5),
        bossEvery: 1,
        noEscorts: true,
        enemyCount: 0,
        hpMult: 1.9,
        speedMult: 1.12,
        fireMult: 0.9,
        fireMinScale: 0.34
      };
    case 'adventure': {
      const sectorDef = getSectorDef(sector);
      // Cumulative scale keeps every new sector above the previous sector's end.
      const global = Math.round(((sector - 1) * 24 + Math.min(wave, 24)) * 0.62);
      return {
        scaleWave: global,
        bossEvery: 999, // the adventure boss is spawned explicitly
        suppressBossWave: true,
        // Campaign hulls are tougher than Classic at the same wave and fire more.
        hpMult: sectorDef.hpMult * 1.35,
        speedMult: sectorDef.speedMult * 1.08,
        fireMult: sectorDef.fireMult * 0.85,
        fireMinScale: 0.28,
        maxConcurrent: 22,
        squadSize: sector >= 3 ? 3 : 0
      };
    }
    case 'timeAttack':
      return { scaleWave: wave, maxConcurrent: 22, fireMult: 0.92, fireMinScale: 0.36 };
    case 'classic':
    default:
      return {};
  }
}

/** How many bosses spawn in one Boss Rush wave. */
export function bossRushCount(wave: number): number {
  if (wave <= 5) return 1;
  if (wave <= 10) return 2;
  if (wave <= 15) return 3;
  // Late waves can throw four bosses at once; every one is independently active.
  return 4;
}

/** Which boss template a Boss Rush wave uses (rotates, with extra giants). */
export function bossRushBoss(
  wave: number,
  index: number
): { cfg: BossConfig; hpMult: number; shieldMult: number } {
  const cycle = Math.floor((wave - 1) / CLASSIC_BOSSES.length);
  const cfg = CLASSIC_BOSSES[(wave - 1 + index) % CLASSIC_BOSSES.length];
  const extra = cycle > 0 ? 1 + cycle * 0.65 : 1;
  return {
    cfg: { ...getBossForWave(10), ...cfg, waveMilestone: wave },
    hpMult: 1.35 * extra,
    shieldMult: 0.55 * extra
  };
}

/** Wave numbers that may roll a challenge event, and the roll chance. */
export function challengeChance(mode: GameMode): number {
  if (mode === 'hardcore') return HARDCORE_EVENT_CHANCE;
  if (mode === 'classic') return 0.05;
  return 0;
}

/** Challenge events make no sense during a boss-only wave. */
export function challengesAllowed(mode: GameMode, wave: number, isBossWave: boolean): boolean {
  if (mode === 'classic') return wave > 10 && !isBossWave;
  if (mode === 'hardcore') return wave > 10 && !isBossWave;
  return false;
}


