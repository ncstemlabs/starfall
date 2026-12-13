import { GameMode } from '../types/game';
import { ADVENTURE_SECTORS } from './adventure';
import { BOSSES } from './bosses';
import { ENEMIES } from './enemies';
import { VARIANT_NAMES, VARIANT_WAVE_THRESHOLDS, allEnemyVariants } from './enemyVariants';
import { TURRET_CODEX, TURRET_STATS } from './turrets';
import { BOSS_ABILITY_NAMES, BOSS_KITS, BossAbilityId, ROMAN } from './bossKits';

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
  phaseDetails?: Array<{ roman: string; title: string; abilities: string[]; behavior: string }>;
  accent: string;
}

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
    if (family === 'kamikaze') {
      unlocks.push({ mode: 'adventure', sector: 5, label: 'Adventure • Sector 5 boss adds' });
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
          { mode: 'adventure', sector: sector.index, wave: 25, label: `Adventure • Sector ${sector.index} boss` },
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
      // Boss guns deal 16 per hit in phase 1 and 20 in phase 2 (Boss.ts).
      damage: 16,
      speed: 0,
      score: boss.baseHp * 2,
      coins: boss.coinReward,
      attack: boss.patterns?.join(' • ') ?? 'Fan, ring and aimed heavy volleys.',
      special: boss.abilities?.join(' • ') ?? 'Standard boss arsenal.',
      threat: 5,
      textureKey: `boss_${boss.id}`,
      unlocks,
      phases: BOSS_KITS[boss.id]?.length ?? boss.phases ?? 1,
      abilities: (BOSS_KITS[boss.id] ?? [])
        .flatMap((p) => p.abilities)
        .filter((a, i, arr) => arr.indexOf(a) === i)
        .map((a) => BOSS_ABILITY_NAMES[a]),
      phaseDetails: (BOSS_KITS[boss.id] ?? []).map((phase, index) => ({
        roman: ROMAN[index] ?? String(index + 1),
        title: phase.title,
        abilities: phase.abilities.map((a) => BOSS_ABILITY_NAMES[a as BossAbilityId]),
        behavior: `Uses ${phase.abilities
          .map((a) => BOSS_ABILITY_NAMES[a])
          .join(', ')}. ${
          index === 0
            ? 'Opening pattern. Learn the gaps.'
            : index === 1
            ? 'Faster attacks and new hazards.'
            : 'Maximum pressure. Abilities overlap.'
        }`
      })),
      accent: boss.accentColor
    };
  });
}

function buildTurretEntries(): CodexEntry[] {
  return TURRET_CODEX.map((turret) => ({
    id: turret.id,
    name: turret.name,
    kind: 'turret' as const,
    family: `turret_${turret.id}`,
    familyName: turret.name,
    variant: 1 as const,
    role: 'stationary turret',
    description: turret.description,
    hp: TURRET_STATS[turret.id].hp,
    damage: turret.damage,
    speed: 0,
    score: turret.score,
    coins: TURRET_STATS[turret.id].coinReward,
    attack: turret.attack,
    special: turret.special,
    threat: threatFor(TURRET_STATS[turret.id].hp, turret.score),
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

export const CODEX_TURRET_STATS = TURRET_CODEX;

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
