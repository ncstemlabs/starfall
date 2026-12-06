import { UpgradeConfig, UpgradeId } from '../types/game';

export const UPGRADES: UpgradeConfig[] = [
  {
    id: 'maxHealth',
    name: 'Hull Reinforcement',
    description: 'Increases maximum hull integrity.',
    maxLevel: 10,
    baseCost: 110,
    costGrowth: 1.48,
    perLevelValue: 20,
    unitLabel: '+20 HP'
  },
  {
    id: 'maxShield',
    name: 'Aegis Capacitor',
    description: 'Increases maximum shield capacity.',
    maxLevel: 10,
    baseCost: 120,
    costGrowth: 1.5,
    perLevelValue: 22,
    unitLabel: '+22 SHD'
  },
  {
    id: 'weaponDamage',
    name: 'Plasma Overcharge',
    description: 'Increases base weapon damage per shot.',
    maxLevel: 10,
    baseCost: 140,
    costGrowth: 1.55,
    perLevelValue: 4,
    unitLabel: '+4 DMG'
  },
  {
    id: 'firingSpeed',
    name: 'Cycle Accelerator',
    description: 'Reduces delay between shots.',
    maxLevel: 8,
    baseCost: 160,
    costGrowth: 1.62,
    perLevelValue: 6,
    unitLabel: '+6% SPD'
  },
  {
    id: 'moveSpeed',
    name: 'Vector Thrusters',
    description: 'Increases ship movement speed.',
    maxLevel: 8,
    baseCost: 100,
    costGrowth: 1.45,
    perLevelValue: 18,
    unitLabel: '+18 SPD'
  },
  {
    id: 'coinBonus',
    name: 'Salvage Scanner',
    description: 'Boosts coin rewards from enemies and bosses.',
    maxLevel: 8,
    baseCost: 180,
    costGrowth: 1.65,
    perLevelValue: 8,
    unitLabel: '+8% COINS',
    unlockWave: 5
  },
  {
    id: 'powerUpLuck',
    name: 'Drop Harmonic',
    description: 'Increases chance of enemies dropping power-ups.',
    maxLevel: 6,
    baseCost: 240,
    costGrowth: 1.75,
    perLevelValue: 4,
    unitLabel: '+4% LUCK',
    unlockWave: 10
  }
];

export function getUpgradeConfig(id: UpgradeId): UpgradeConfig {
  return UPGRADES.find((u) => u.id === id) ?? UPGRADES[0];
}

export function getUpgradeCost(upgrade: UpgradeConfig, currentLevel: number): number {
  if (currentLevel >= upgrade.maxLevel) return 0;
  return Math.round(upgrade.baseCost * Math.pow(upgrade.costGrowth, currentLevel));
}
