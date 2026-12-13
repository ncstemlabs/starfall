import { UpgradeConfig, UpgradeId } from '../types/game';

export const UPGRADES: UpgradeConfig[] = [
  {
    id: 'maxHealth',
    name: 'Hull Plating',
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
    name: 'Plasma Core',
    description: 'Increases base weapon damage per shot.',
    maxLevel: 10,
    baseCost: 165,
    costGrowth: 1.6,
    perLevelValue: 4,
    unitLabel: '+4 DMG'
  },
  {
    id: 'firingSpeed',
    name: 'Cycle Accelerator',
    description: 'Reduces delay between shots.',
    maxLevel: 8,
    baseCost: 175,
    costGrowth: 1.62,
    perLevelValue: 6,
    unitLabel: '+6% RATE'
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
    id: 'bulletBuster',
    name: 'Flak Shredder',
    description: 'Bonus damage against destructible enemy bullets and space turrets.',
    maxLevel: 8,
    baseCost: 130,
    costGrowth: 1.5,
    perLevelValue: 25,
    unitLabel: '+25% FLAK'
  },
  {
    id: 'shieldRegen',
    name: 'Shield Recharger',
    description: 'Passively restores shields after 3s without taking damage.',
    maxLevel: 8,
    baseCost: 175,
    costGrowth: 1.6,
    perLevelValue: 2,
    unitLabel: '+2 SHD/s'
  },
  {
    id: 'shieldReduction',
    name: 'Harmonic Plating',
    description: 'Reduces damage that your shield takes from every hit.',
    maxLevel: 5,
    baseCost: 240,
    costGrowth: 1.7,
    perLevelValue: 3,
    unitLabel: '-3% SHD DMG',
    unlockWave: 10
  },
  {
    id: 'critChance',
    name: 'Critical Matrix',
    description: 'Adds a chance for shots to deal 2x critical damage.',
    maxLevel: 8,
    baseCost: 210,
    costGrowth: 1.62,
    perLevelValue: 5,
    unitLabel: '+5% CRIT',
    unlockWave: 3
  },
  {
    id: 'magnetRange',
    name: 'Tractor Coil',
    description: 'Passively pulls nearby coins and power-ups toward your ship.',
    maxLevel: 6,
    baseCost: 165,
    costGrowth: 1.55,
    perLevelValue: 40,
    unitLabel: '+40px PULL'
  },
  {
    id: 'abilityCooldown',
    name: 'Flux Cooldown',
    description: 'Shortens cooldowns for all equipped active abilities.',
    maxLevel: 8,
    baseCost: 220,
    costGrowth: 1.65,
    perLevelValue: 6,
    unitLabel: '-6% CD',
    unlockWave: 4
  },
  {
    id: 'coinBonus',
    name: 'Salvage Scanner',
    description: 'Boosts coin rewards from enemies, turrets, and bosses.',
    maxLevel: 8,
    baseCost: 185,
    costGrowth: 1.68,
    perLevelValue: 8,
    unitLabel: '+8% COINS',
    unlockWave: 5
  },
  {
    id: 'abilityDuration',
    name: 'Flux Capacitor',
    description: 'Extends how long every active ability stays on.',
    maxLevel: 6,
    baseCost: 260,
    costGrowth: 1.62,
    perLevelValue: 8,
    unitLabel: '+8% TIME',
    unlockWave: 7
  },
  {
    id: 'critDamage',
    name: 'Overkill Lens',
    description: 'Critical hits deal even more damage.',
    maxLevel: 6,
    baseCost: 280,
    costGrowth: 1.68,
    perLevelValue: 10,
    unitLabel: '+10% CRIT DMG',
    unlockWave: 9
  },
  {
    id: 'powerUpLuck',
    name: 'Drop Harmonic',
    description: 'Increases chance of enemies and turrets dropping power-ups.',
    maxLevel: 6,
    baseCost: 240,
    costGrowth: 1.75,
    perLevelValue: 4,
    unitLabel: '+4% LUCK',
    unlockWave: 8
  }
];

export function getUpgradeConfig(id: UpgradeId): UpgradeConfig {
  return UPGRADES.find((u) => u.id === id) ?? UPGRADES[0];
}

export function getUpgradeCost(upgrade: UpgradeConfig, currentLevel: number): number {
  if (currentLevel >= upgrade.maxLevel) return 0;
  return Math.round(upgrade.baseCost * Math.pow(upgrade.costGrowth, currentLevel));
}
