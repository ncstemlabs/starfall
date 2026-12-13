import { ProjectileId } from '../types/game';

export type ProjectilePattern = 'single' | 'scatter';

export interface ProjectileConfig {
  id: ProjectileId;
  name: string;
  description: string;
  cost: number;
  unlockWave?: number;
  damageMult: number;
  fireRateMult: number;
  speedMult: number;
  scale: number;
  textureKey: string;
  tint?: string;
  pattern: ProjectilePattern;
  pierce: boolean;
  explosiveRadius: number;
  splashMult: number;
  accentColor: string;
}

export const PROJECTILES: ProjectileConfig[] = [
  {
    id: 'standard',
    name: 'Pulse Bolt',
    description: 'Balanced blue bolts. Reliable damage, fire rate and speed.',
    cost: 0,
    damageMult: 1,
    fireRateMult: 1,
    speedMult: 1,
    scale: 1,
    textureKey: 'proj_player',
    pattern: 'single',
    pierce: false,
    explosiveRadius: 0,
    splashMult: 0,
    accentColor: '#38bdf8'
  },
  {
    id: 'rapid',
    name: 'Needle Rounds',
    description: 'Light darts with a high fire rate and low damage. Great for dodging fights.',
    cost: 280,
    damageMult: 0.7,
    fireRateMult: 1.5,
    speedMult: 1.15,
    scale: 0.85,
    textureKey: 'proj_rapid',
    tint: '#7dd3fc',
    pattern: 'single',
    pierce: false,
    explosiveRadius: 0,
    splashMult: 0,
    accentColor: '#22d3ee'
  },
  {
    id: 'heavy',
    name: 'Siege Slugs',
    description: 'Slow, heavy rounds. High damage per hit, but a slower fire rate.',
    cost: 700,
    damageMult: 1.75,
    fireRateMult: 0.7,
    speedMult: 0.92,
    scale: 1.35,
    textureKey: 'proj_slug',
    pattern: 'single',
    pierce: false,
    explosiveRadius: 0,
    splashMult: 0,
    accentColor: '#f97316'
  },
  {
    id: 'rail',
    name: 'Rail Lances',
    description: 'Fast piercing lances. Pass through every enemy in a line.',
    cost: 1100,
    unlockWave: 6,
    damageMult: 1.2,
    fireRateMult: 0.85,
    speedMult: 1.3,
    scale: 1,
    textureKey: 'proj_rail',
    pattern: 'single',
    pierce: true,
    explosiveRadius: 0,
    splashMult: 0,
    accentColor: '#c084fc'
  },
  {
    id: 'explosive',
    name: 'Blast Shells',
    description: 'Impact shells that explode and damage nearby enemies.',
    cost: 1600,
    unlockWave: 9,
    damageMult: 0.9,
    fireRateMult: 0.8,
    speedMult: 1,
    scale: 1.15,
    textureKey: 'proj_boom',
    pattern: 'single',
    pierce: false,
    explosiveRadius: 56,
    splashMult: 0.55,
    accentColor: '#facc15'
  },
  {
    id: 'scatter',
    name: 'Nova Scatter',
    description: 'Fires three bolts in a fan. Strong close range, weaker at the screen edge.',
    cost: 1900,
    unlockWave: 12,
    damageMult: 0.55,
    fireRateMult: 0.95,
    speedMult: 1.05,
    scale: 0.9,
    textureKey: 'proj_scatter',
    pattern: 'scatter',
    pierce: false,
    explosiveRadius: 0,
    splashMult: 0,
    accentColor: '#fb7185'
  },
  {
    id: 'plasma',
    name: 'Plasma Orbs',
    description: 'Big slow orbs that burst on impact and splash nearby hulls.',
    cost: 2400,
    unlockWave: 10,
    damageMult: 2.2,
    fireRateMult: 0.55,
    speedMult: 0.85,
    scale: 1.6,
    textureKey: 'proj_slug',
    tint: '#c084fc',
    pattern: 'single',
    pierce: false,
    explosiveRadius: 52,
    splashMult: 0.45,
    accentColor: '#a855f7'
  },
  {
    id: 'needle',
    name: 'Needle Storm',
    description: 'A very fast stream of tiny rounds. Low damage, huge fire rate.',
    cost: 1400,
    unlockWave: 8,
    damageMult: 0.5,
    fireRateMult: 1.9,
    speedMult: 1.2,
    scale: 0.75,
    textureKey: 'proj_rapid',
    tint: '#fde047',
    pattern: 'single',
    pierce: false,
    explosiveRadius: 0,
    splashMult: 0,
    accentColor: '#facc15'
  },
  {
    id: 'arc',
    name: 'Arc Lances',
    description: 'Piercing lances that crack open on every hit. Great for packed lanes.',
    cost: 3000,
    unlockWave: 14,
    damageMult: 1.1,
    fireRateMult: 0.95,
    speedMult: 1.05,
    scale: 1.1,
    textureKey: 'proj_rail',
    tint: '#22d3ee',
    pattern: 'single',
    pierce: true,
    explosiveRadius: 46,
    splashMult: 0.4,
    accentColor: '#22d3ee'
  }
];

export function getProjectileById(id: string): ProjectileConfig {
  return PROJECTILES.find((p) => p.id === id) ?? PROJECTILES[0];
}
