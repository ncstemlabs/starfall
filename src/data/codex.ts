import { GameMode } from '../types/game';
import { ADVENTURE_SECTORS } from './adventure';
import { BOSSES } from './bosses';
import { ENEMIES } from './enemies';
import { VARIANT_NAMES, VARIANT_WAVE_THRESHOLDS, allEnemyVariants } from './enemyVariants';

export type CodexKind = 'enemy' | 'variant' | 'boss' | 'turret';

export interface CodexUnlock {
  mode: GameMode;
  sector?: number;
  wave?: number;
  label: string;
}

export interface CodexEntry {
  /** Save key used by discoveredEnemies / discoveredBosses / discoveredTurrets. */
  id: string;
  name: string;
  kind: CodexKind;
  /** Grouping key: all tiers of one hull share a family. */
  family: string;
  familyName: string;
  variant: 1 | 2 | 3 | 4;
  role: string;
  description: string;
  hp: number;
  damage: number;
  speed: number;
  score: number;
  coins: number;
  attack: string;
  special: string;
  threat: number;
  textureKey: string;
  unlocks: CodexUnlock[];
  phases?: number;
  abilities?: string[];
  accent: string;
}

const TURRETS: Array<{
  id: string;
  name: string;
  description: string;
  attack: string;
  special: string;
  hp: number;
  damage: number;
  coins: number;
  score: number;
  wave: number;
  accent: string;
}> = [
  {
    id: 'pulse',
    name: 'Pulse Turret',
    description: 'Stationary defence pod bolted to the wreckage lane.',
    attack: 'Single aimed bolt every 1.7s.',
    special: 'Deploys with a short materialise animation.',
    hp: 78,
    damage: 12,
    coins: 34,
    score: 260,
    wave: 1,
    accent: '#f97316'
  },
  {
    id: 'spread',
    name: 'Spread Turret',
    description: 'Wide-mouth pod that covers the whole lane.',
    attack: 'Three-shot fan every 2s.',
    special: 'Punishes standing still.',
    hp: 88,
    damage: 11,
    coins: 42,
    score: 300,
    wave: 1,
    accent: '#fb7185'
  },
  {
    id: 'laser',
    name: 'Laser Turret',
    description: 'Charge beam emplacement with a visible targeting line.',
    attack: 'Charges, then fires a beam along a fixed line.',
    special: 'The beam cannot be shot down. Move out of the line.',
    hp: 94,
    damage: 26,
    coins: 48,
    score: 380,
    wave: 2,
    accent: '#f43f5e'
  },
  {
    id: 'plasma',
    name: 'Plasma Turret',
    description: 'Heavy core turret with the toughest turret armour.',
    attack: 'Burst of plasma orbs every 2.3s.',
    special: 'High hull, high reward.',
    hp: 112,
    damage: 18,
    coins: 52,
    score: 430,
    wave: 3,
    accent: '#a855f7'
  }
];

function threatFor(hp: number, score: number): number {
  if (score >= 1500 || hp >= 900) return 5;
  if (score >= 600 || hp >= 300) return 4;
  if (score >= 300 || hp >= 140) return 3;
  if (score >= 150 || hp >= 70) return 2;
  return 1;
}

function sectorsFor(id: string): number[] {
  return ADVENTURE_SECTORS.filter((s) => s.enemyPool.includes(id as never)).map((s) => s.index);
}

function enemyUnlocks(family: string, minWave: number, variant: 1 | 2 | 3 | 4): CodexUnlock[] {
  const unlocks: CodexUnlock[] = [];
  if (variant === 1) {
    unlocks.push({
      mode: 'classic',
      wave: minWave,
      label: `Classic • Wave ${minWave}`
    });
    const sectors = sectorsFor(family);
    if (sectors.length > 0) {
      unlocks.push({
        mode: 'adventure',
        sector: sectors[0],
        label: `Adventure • Sector ${sectors[0]}`
      });
    }
    unlocks.push({ mode: 'hardcore', wave: minWave, label: `Hardcore • Wave ${minWave}` });
  } else {
    const wave = Math.max(minWave, VARIANT_WAVE_THRESHOLDS[variant as 2 | 3 | 4]);
    unlocks.push({ mode: 'classic', wave, label: `Classic • Wave ${wave}` });
    unlocks.push({ mode: 'hardcore', wave, label: `Hardcore • Wave ${wave}` });
    const sectors = sectorsFor(family);
    if (sectors.length > 0) {
      unlocks.push({
        mode: 'adventure',
        sector: sectors[0],
        label: `Adventure • Sector ${sectors[0]} (late waves)`
      });
    }
    if (family === 'guard' || family === 'sentinel') {
      unlocks.push({ mode: 'bossRush', label: 'Boss Rush • boss escorts' });
    }
  }
  return unlocks;
}

function buildEnemyEntries(): CodexEntry[] {
  const out: CodexEntry[] = [];
  for (const base of Object.values(ENEMIES)) {
    for (const v of [1, 2, 3, 4] as Array<1 | 2 | 3 | 4>) {
      const cfg = allEnemyVariants().find(
        (entry) => entry.id === base.id && (entry.variant ?? 1) === v
      );
      if (!cfg) continue;
      const id = v === 1 ? base.id : `${base.id}_v${v}`;
      out.push({
        id,
        name: cfg.name,
        kind: v === 1 ? 'enemy' : 'variant',
        family: base.id,
        familyName: base.name,
        variant: v,
        role: v === 1 ? (base.role ?? 'striker') : `${base.role ?? 'striker'} • ${VARIANT_NAMES[v]}`,
        description: base.description,
        hp: cfg.hp,
        damage: cfg.damage,
        speed: Math.round(cfg.speed),
        score: cfg.scoreValue,
        coins: cfg.coinReward,
        attack: base.attack ?? 'Aimed shots.',
        special:
          v === 1
            ? base.special ?? 'Standard hull.'
            : `${base.special ?? 'Standard hull.'} ${VARIANT_NAMES[v]} armour and damage.`,
        threat: Math.min(5, threatFor(cfg.hp, cfg.scoreValue)),
        textureKey: `enemy_${base.id}${v > 1 ? `_v${v}` : ''}`,
        unlocks: enemyUnlocks(base.id, base.minWave, v),
        accent: base.accentColor
      });
    }
  }
  return out;
}

function buildBossEntries(): CodexEntry[] {
  return BOSSES.map((boss) => {
    const sector = ADVENTURE_SECTORS.find((s) => s.bossId === boss.id);
    const unlocks: CodexUnlock[] = sector
      ? [
          { mode: 'adventure', sector: sector.index, wave: 11, label: `Adventure • Sector ${sector.index} boss` },
          { mode: 'bossRush', label: 'Boss Rush • after the first cycle' }
        ]
      : [
          { mode: 'classic', wave: boss.waveMilestone, label: `Classic • Wave ${boss.waveMilestone}` },
          { mode: 'hardcore', wave: boss.waveMilestone, label: `Hardcore • Wave ${boss.waveMilestone}` },
          { mode: 'bossRush', label: 'Boss Rush • rotating roster' }
        ];
    return {
      id: boss.id,
      name: boss.name,
      kind: 'boss' as const,
      family: boss.id,
      familyName: boss.name,
      variant: 1 as const,
      role: boss.title,
      description: boss.description,
      hp: boss.baseHp,
      damage: Math.round(18 + boss.baseHp * 0.0016),
      speed: 70,
      score: boss.baseHp * 2,
      coins: boss.coinReward,
      attack: boss.patterns?.join(' • ') ?? 'Fan, ring and aimed heavy volleys.',
      special: boss.abilities?.join(' • ') ?? 'Standard boss arsenal.',
      threat: 5,
      textureKey: `boss_${boss.id}`,
      unlocks,
      phases: boss.phases ?? 1,
      abilities: boss.abilities ?? [],
      accent: boss.accentColor
    };
  });
}

function buildTurretEntries(): CodexEntry[] {
  return TURRETS.map((turret) => ({
    id: turret.id,
    name: turret.name,
    kind: 'turret' as const,
    family: `turret_${turret.id}`,
    familyName: turret.name,
    variant: 1 as const,
    role: 'stationary turret',
    description: turret.description,
    hp: turret.hp,
    damage: turret.damage,
    speed: 0,
    score: turret.score,
    coins: turret.coins,
    attack: turret.attack,
    special: turret.special,
    threat: threatFor(turret.hp, turret.score),
    textureKey: `turret_${turret.id}`,
    unlocks: [
      { mode: 'classic', wave: turret.wave, label: `Classic • Wave ${turret.wave}` },
      { mode: 'hardcore', wave: turret.wave, label: `Hardcore • Wave ${turret.wave}` },
      { mode: 'adventure', sector: 2, label: 'Adventure • Sector 2 onward' }
    ],
    accent: turret.accent
  }));
}

export const CODEX_ENTRIES: CodexEntry[] = [
  ...buildEnemyEntries(),
  ...buildBossEntries(),
  ...buildTurretEntries()
];

export const CODEX_TURRET_STATS = TURRETS;

export function codexEntry(id: string): CodexEntry | undefined {
  return CODEX_ENTRIES.find((entry) => entry.id === id);
}

export type CodexFilter = 'all' | 'enemy' | 'variant' | 'boss' | 'turret';

export const CODEX_FILTERS: Array<{ id: CodexFilter; label: string }> = [
  { id: 'all', label: 'ALL' },
  { id: 'enemy', label: 'ENEMIES' },
  { id: 'variant', label: 'VARIANTS' },
  { id: 'boss', label: 'BOSSES' },
  { id: 'turret', label: 'TURRETS' }
];
