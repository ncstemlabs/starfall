import { TurretTypeId } from '../types/game';

/** Single source of truth for hostile turret stats (Codex reads this list). */
export const TURRET_STATS: Record<
  TurretTypeId,
  { hp: number; cooldownMs: number; coinReward: number; dropChance: number; radius: number }
> = {
  pulse: { hp: 78, cooldownMs: 1700, coinReward: 34, dropChance: 0.24, radius: 19 },
  laser: { hp: 94, cooldownMs: 2300, coinReward: 48, dropChance: 0.3, radius: 20 },
  spread: { hp: 88, cooldownMs: 2050, coinReward: 42, dropChance: 0.26, radius: 20 },
  plasma: { hp: 112, cooldownMs: 2350, coinReward: 52, dropChance: 0.32, radius: 21 }
};

export interface TurretCodexDef {
  id: TurretTypeId;
  name: string;
  description: string;
  attack: string;
  special: string;
  /** Bullet damage listed in the Codex. */
  damage: number;
  /** Score awarded when destroyed. */
  score: number;
  /** First wave the turret can appear in Classic. */
  wave: number;
  accent: string;
}

export const TURRET_CODEX: TurretCodexDef[] = [
  {
    id: 'pulse',
    name: 'Pulse Turret',
    description: 'Stationary defence pod bolted to the wreckage lane.',
    attack: 'Single aimed bolt every 1.7s.',
    special: 'Deploys with a short materialise animation.',
    damage: 12,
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
    damage: 11,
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
    damage: 26,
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
    damage: 18,
    score: 430,
    wave: 3,
    accent: '#a855f7'
  }
];
