import { AbilityConfig, AbilityId } from '../types/game';

export const ABILITIES: AbilityConfig[] = [
  {
    id: 'doubleShot',
    name: 'Twin Splitter',
    description: 'Fires parallel dual plasma streams for 10s.',
    cost: 200,
    durationMs: 10000,
    cooldownMs: 15000,
    keyHint: 'SPC',
    accentColor: '#38bdf8'
  },
  {
    id: 'tripleSpread',
    name: 'Nova Fan',
    description: 'Fires a 5-way plasma fan that shreds waves and incoming bullets for 8s.',
    cost: 420,
    durationMs: 8000,
    cooldownMs: 17000,
    keyHint: 'SHF',
    accentColor: '#fb7185'
  },
  {
    id: 'laserCannon',
    name: 'Solar Lance',
    description: 'Fires high-damage piercing crimson beams that punch through bullets for 6s.',
    cost: 550,
    durationMs: 6000,
    cooldownMs: 18000,
    keyHint: 'SHF',
    accentColor: '#f43f5e'
  },
  {
    id: 'energyShield',
    name: 'Phase Barrier',
    description: 'Surrounds your hull in an invulnerable energy barrier for 5s.',
    cost: 700,
    durationMs: 5000,
    cooldownMs: 22000,
    keyHint: 'ALT',
    accentColor: '#22d3ee'
  },
  {
    id: 'nanoRepair',
    name: 'Nano Swarm',
    description: 'Instantly restores 35% Hull HP and 45% Shield with a repair pulse.',
    cost: 820,
    durationMs: 600,
    cooldownMs: 24000,
    keyHint: 'ALT',
    accentColor: '#4ade80'
  },
  {
    id: 'empBlast',
    name: 'EMP Nova',
    description: 'Detonates a shockwave that blasts nearby foes and clears enemy shots.',
    cost: 950,
    durationMs: 450,
    cooldownMs: 16000,
    keyHint: 'ALT',
    accentColor: '#a855f7',
    unlockWave: 4
  },
  {
    id: 'chronoField',
    name: 'Chrono Field',
    description: 'Slows all enemies, turrets, and enemy bullets to 35% speed for 6s.',
    cost: 1200,
    durationMs: 6000,
    cooldownMs: 21000,
    keyHint: 'SHF',
    accentColor: '#60a5fa',
    unlockWave: 6
  },
  {
    id: 'overdrive',
    name: 'Warp Overdrive',
    description: 'Boosts movement speed and fire rate sharply for 7s.',
    cost: 1400,
    durationMs: 7000,
    cooldownMs: 19000,
    keyHint: 'SPC',
    accentColor: '#f59e0b',
    unlockWave: 8
  },
  {
    id: 'bulletEater',
    name: 'Aegis Siphon',
    description: 'Absorbs all enemy bullets on screen into Shield energy and bonus coins.',
    cost: 1750,
    durationMs: 500,
    cooldownMs: 18000,
    keyHint: 'ALT',
    accentColor: '#2dd4bf',
    unlockWave: 10
  },
  {
    id: 'plasmaOrbital',
    name: 'Orbital Drones',
    description: 'Deploys 2 orbiting drones that auto-fire at enemies and bullets for 9s.',
    cost: 2100,
    durationMs: 9000,
    cooldownMs: 22000,
    keyHint: 'SHF',
    accentColor: '#c084fc',
    unlockWave: 14
  },
  {
    id: 'missileBarrage',
    name: 'Seeker Swarm',
    description: 'Launches 8 homing micro-missiles at enemies, turrets, and bosses.',
    cost: 2600,
    durationMs: 900,
    cooldownMs: 20000,
    keyHint: 'ALT',
    accentColor: '#10b981',
    unlockWave: 18
  },
  {
    id: 'starfallRain',
    name: 'Starfall Rain',
    description: 'Calls down 12 blazing meteor-plasma lances across the entire sector.',
    cost: 3600,
    durationMs: 1100,
    cooldownMs: 24000,
    keyHint: 'SPC',
    accentColor: '#facc15',
    unlockWave: 24
  }
];

export function getAbilityConfig(id: AbilityId): AbilityConfig {
  return ABILITIES.find((a) => a.id === id) ?? ABILITIES[0];
}
