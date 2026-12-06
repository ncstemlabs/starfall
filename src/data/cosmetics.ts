import { CosmeticPalette } from '../types/game';

export const COSMETICS: CosmeticPalette[] = [
  {
    id: 'default_cyan',
    name: 'Orbital Cyan',
    cost: 0,
    hullColor: '#e2e8f0',
    accentColor: '#38bdf8',
    trailColor: '#22d3ee',
    projectileColor: '#38bdf8'
  },
  {
    id: 'solar_flare',
    name: 'Solar Flare',
    cost: 300,
    hullColor: '#fef3c7',
    accentColor: '#f97316',
    trailColor: '#fb923c',
    projectileColor: '#facc15'
  },
  {
    id: 'venom_pulse',
    name: 'Venom Pulse',
    cost: 600,
    hullColor: '#dcfce7',
    accentColor: '#10b981',
    trailColor: '#34d399',
    projectileColor: '#4ade80'
  },
  {
    id: 'amethyst_void',
    name: 'Amethyst Rift',
    cost: 1200,
    unlockWave: 8,
    hullColor: '#f3e8ff',
    accentColor: '#a855f7',
    trailColor: '#c084fc',
    projectileColor: '#e879f9'
  },
  {
    id: 'crimson_ace',
    name: 'Crimson Ace',
    cost: 2400,
    unlockWave: 15,
    hullColor: '#fee2e2',
    accentColor: '#ef4444',
    trailColor: '#f87171',
    projectileColor: '#fb7185'
  },
  {
    id: 'supernova_gold',
    name: 'Supernova Crown',
    cost: 7500,
    unlockWave: 25,
    hullColor: '#fef9c3',
    accentColor: '#eab308',
    trailColor: '#fde047',
    projectileColor: '#ffffff'
  }
];

export function getCosmeticById(id: string): CosmeticPalette {
  return COSMETICS.find((c) => c.id === id) ?? COSMETICS[0];
}
