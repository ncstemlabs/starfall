import { CosmeticPalette } from '../types/game';

export const COSMETICS: CosmeticPalette[] = [
  {
    id: 'default_cyan',
    name: 'Orbital Cyan',
    description: 'The classic fleet paint: clean cyan trim with a pale hull.',
    cost: 0,
    hullColor: '#e2e8f0',
    accentColor: '#38bdf8',
    trailColor: '#22d3ee',
    projectileColor: '#38bdf8'
  },
  {
    id: 'solar_flare',
    name: 'Solar Flare',
    description: 'Orange and gold paint that matches the heat of a dying star.',
    cost: 300,
    hullColor: '#fef3c7',
    accentColor: '#f97316',
    trailColor: '#fb923c',
    projectileColor: '#facc15'
  },
  {
    id: 'venom_pulse',
    name: 'Venom Pulse',
    description: 'Toxic green plating with a bright engine trail.',
    cost: 600,
    hullColor: '#dcfce7',
    accentColor: '#10b981',
    trailColor: '#34d399',
    projectileColor: '#4ade80'
  },
  {
    id: 'amethyst_void',
    name: 'Amethyst Rift',
    description: 'Violet armour from the far side of the rift.',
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
    description: 'Red ace paint for players who never stop firing.',
    cost: 2400,
    unlockWave: 15,
    hullColor: '#fee2e2',
    accentColor: '#ef4444',
    trailColor: '#f87171',
    projectileColor: '#fb7185'
  },
  {
    id: 'frostbyte',
    name: 'Frostbyte',
    description: 'Ice-white hull with a frozen blue trail.',
    cost: 3200,
    unlockWave: 12,
    hullColor: '#f0f9ff',
    accentColor: '#7dd3fc',
    trailColor: '#bae6fd',
    projectileColor: '#e0f2fe'
  },
  {
    id: 'neon_wraith',
    name: 'Neon Wraith',
    description: 'Black hull with acid-green signal lines.',
    cost: 4200,
    unlockWave: 18,
    hullColor: '#0f172a',
    accentColor: '#a3e635',
    trailColor: '#bef264',
    projectileColor: '#d9f99d'
  },
  {
    id: 'supernova_gold',
    name: 'Supernova Crown',
    description: 'Golden flagship paint reserved for late-wave pilots.',
    cost: 7500,
    unlockWave: 25,
    hullColor: '#fef9c3',
    accentColor: '#eab308',
    trailColor: '#fde047',
    projectileColor: '#ffffff'
  },
  {
    id: 'obsidian_star',
    name: 'Obsidian Star',
    description: 'Matte black armour with gold trim and white bolts.',
    cost: 9500,
    unlockWave: 30,
    hullColor: '#1e293b',
    accentColor: '#fbbf24',
    trailColor: '#f59e0b',
    projectileColor: '#fef3c7'
  },
  {
    id: 'blood_orbit',
    name: 'Blood Orbit',
    description: 'Deep crimson and black paint with a hot pink engine.',
    cost: 12000,
    unlockWave: 35,
    hullColor: '#450a0a',
    accentColor: '#dc2626',
    trailColor: '#fb7185',
    projectileColor: '#fecdd3'
  },
  {
    id: 'quantum_pearl',
    name: 'Quantum Pearl',
    description: 'Iridescent white hull with a blue-violet trail.',
    cost: 15000,
    unlockWave: 42,
    hullColor: '#f8fafc',
    accentColor: '#818cf8',
    trailColor: '#c4b5fd',
    projectileColor: '#e0e7ff'
  },
  {
    id: 'aurora_veil',
    name: 'Aurora Veil',
    description: 'Green-cyan curtains of light wrapped around a pale hull.',
    cost: 18000,
    unlockWave: 45,
    hullColor: '#ecfeff',
    accentColor: '#2dd4bf',
    trailColor: '#5eead4',
    projectileColor: '#a7f3d0'
  },
  {
    id: 'marshal_red',
    name: 'Marshal Red',
    description: 'Fleet marshal paint: deep red, white trim, gold bolts.',
    cost: 22000,
    unlockWave: 50,
    hullColor: '#fff1f2',
    accentColor: '#be123c',
    trailColor: '#fb7185',
    projectileColor: '#fecdd3'
  },
  {
    id: 'eventide',
    name: 'Eventide',
    description: 'Dusk blue hull with a soft lavender engine glow.',
    cost: 26000,
    unlockWave: 55,
    hullColor: '#e0e7ff',
    accentColor: '#4f46e5',
    trailColor: '#c4b5fd',
    projectileColor: '#e0e7ff'
  }
];

export function getCosmeticById(id: string): CosmeticPalette {
  return COSMETICS.find((c) => c.id === id) ?? COSMETICS[0];
}
