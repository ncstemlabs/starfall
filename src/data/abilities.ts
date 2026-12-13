import { AbilityConfig, AbilityId } from '../types/game';

export const ABILITIES: AbilityConfig[] = [
  {
    id: 'doubleShot',
    name: 'Twin Splitter',
    description: 'Fires parallel dual plasma streams for 9s.',
    cost: 400,
    durationMs: 9000,
    cooldownMs: 16000,
    keyHint: 'P1',
    accentColor: '#38bdf8'
  },
  {
    id: 'tripleSpread',
    name: 'Nova Fan',
    description: 'Fires a 5-way plasma fan at reduced damage per bolt for 7s.',
    cost: 850,
    durationMs: 7000,
    cooldownMs: 19000,
    keyHint: 'P1',
    accentColor: '#fb7185'
  },
  {
    id: 'laserCannon',
    name: 'Solar Lance',
    description: 'Fires piercing crimson beams with a strong damage bonus for 5.5s.',
    cost: 1100,
    durationMs: 5500,
    cooldownMs: 20000,
    keyHint: 'P2',
    accentColor: '#f43f5e'
  },
  {
    id: 'energyShield',
    name: 'Phase Barrier',
    description: 'Surrounds your hull in an invulnerable energy barrier for 3.2s.',
    cost: 1500,
    durationMs: 3200,
    cooldownMs: 26000,
    keyHint: 'P3',
    accentColor: '#22d3ee'
  },
  {
    id: 'nanoRepair',
    name: 'Nano Swarm',
    description: 'Instantly restores 30% Hull HP and 35% Shield with a repair pulse.',
    cost: 1700,
    durationMs: 600,
    cooldownMs: 28000,
    keyHint: 'P4',
    accentColor: '#4ade80'
  },
  {
    id: 'empBlast',
    name: 'EMP Nova',
    description: 'Blasts nearby foes and clears enemy shots around your ship.',
    cost: 1900,
    durationMs: 450,
    cooldownMs: 22000,
    keyHint: 'P3',
    accentColor: '#a855f7',
    unlockWave: 4
  },
  {
    id: 'phaseDash',
    name: 'Phase Dash',
    description: 'Instantly shifts forward and becomes invulnerable for 1.2s.',
    cost: 3000,
    durationMs: 1200,
    cooldownMs: 12000,
    keyHint: 'P1',
    accentColor: '#67e8f9',
    unlockWave: 10
  },
  {
    id: 'chronoField',
    name: 'Chrono Field',
    description: 'Slows all enemies, turrets, and enemy bullets to 40% speed for 5s.',
    cost: 2600,
    durationMs: 5000,
    cooldownMs: 24000,
    keyHint: 'P2',
    accentColor: '#60a5fa',
    unlockWave: 6
  },
  {
    id: 'overdrive',
    name: 'Warp Overdrive',
    description: 'Boosts movement speed and fire rate sharply for 6s.',
    cost: 2900,
    durationMs: 6000,
    cooldownMs: 22000,
    keyHint: 'P1',
    accentColor: '#f59e0b',
    unlockWave: 8
  },
  {
    id: 'bulletEater',
    name: 'Aegis Siphon',
    description: 'Absorbs all enemy bullets on screen into Shield energy and a few coins.',
    cost: 3400,
    durationMs: 500,
    cooldownMs: 22000,
    keyHint: 'P3',
    accentColor: '#2dd4bf',
    unlockWave: 10
  },
  {
    id: 'plasmaOrbital',
    name: 'Orbital Drones',
    description: 'Deploys 2 orbiting drones that auto-fire at enemies and bullets for 8s.',
    cost: 4200,
    durationMs: 8000,
    cooldownMs: 24000,
    keyHint: 'P2',
    accentColor: '#c084fc',
    unlockWave: 14
  },
  {
    id: 'gravityWell',
    name: 'Gravity Well',
    description: 'Creates a gravity well that pulls enemies in and damages them for 6s.',
    cost: 4600,
    durationMs: 6000,
    cooldownMs: 26000,
    keyHint: 'P2',
    accentColor: '#818cf8',
    unlockWave: 16
  },
  {
    id: 'missileBarrage',
    name: 'Seeker Swarm',
    description: 'Launches 8 homing micro-missiles that track enemies, turrets, and bosses.',
    cost: 5000,
    durationMs: 900,
    cooldownMs: 24000,
    keyHint: 'P3',
    accentColor: '#10b981',
    unlockWave: 18
  },
  {
    id: 'starfallRain',
    name: 'Starfall Rain',
    description: 'Calls down 8 blazing meteor-plasma lances across the entire sector.',
    cost: 6500,
    durationMs: 1100,
    cooldownMs: 30000,
    keyHint: 'P1',
    accentColor: '#facc15',
    unlockWave: 24
  },
  {
    id: 'piercingRounds',
    name: 'Rail Rounds',
    description: 'Your shots pierce every hull in a line for 7s. Great against columns.',
    cost: 2800,
    durationMs: 7000,
    cooldownMs: 24000,
    keyHint: 'P4',
    accentColor: '#c084fc',
    unlockWave: 12
  },
  {
    id: 'shieldSurge',
    name: 'Shield Surge',
    description: 'Emergency pulse: instantly restores 60% of your shield.',
    cost: 2000,
    durationMs: 500,
    cooldownMs: 26000,
    keyHint: 'P4',
    accentColor: '#38bdf8',
    unlockWave: 8
  },
  {
    id: 'afterburner',
    name: 'Afterburner',
    description: 'Boosts your movement speed by 45% for 5s.',
    cost: 2400,
    durationMs: 5000,
    cooldownMs: 18000,
    keyHint: 'P2',
    accentColor: '#f59e0b',
    unlockWave: 10
  },
  {
    id: 'fireBreath',
    name: 'Fire Breath',
    description: 'Sets every round on fire for 9s. Hulls hit by a burning round take damage for 5s.',
    cost: 3600,
    durationMs: 9000,
    cooldownMs: 24000,
    keyHint: 'P1',
    accentColor: '#fb923c',
    unlockWave: 8
  },
  {
    id: 'rearGuard',
    name: 'Aft Battery',
    description: 'Links a rear turret to your hull. It fires behind you for 8s.',
    cost: 3400,
    durationMs: 8000,
    cooldownMs: 22000,
    keyHint: 'P4',
    accentColor: '#f472b6',
    unlockWave: 7
  },
  {
    id: 'vampiricRounds',
    name: 'Vampiric Rounds',
    description: 'For 8s every kill repairs 3% of your hull.',
    cost: 3800,
    durationMs: 8000,
    cooldownMs: 26000,
    keyHint: 'P2',
    accentColor: '#e11d48',
    unlockWave: 11
  },
  {
    id: 'minefield',
    name: 'Minefield',
    description: 'Drops 3 proximity mines that blast hulls and enemy shots for 9s.',
    cost: 4000,
    durationMs: 9000,
    cooldownMs: 24000,
    keyHint: 'P3',
    accentColor: '#f59e0b',
    unlockWave: 13
  },
  {
    id: 'nuke',
    name: 'NUKE',
    description: 'Ultimate. Chain explosions for 5s. Kills every normal hull and batters bosses.',
    cost: 90000,
    durationMs: 5000,
    cooldownMs: 90000,
    keyHint: 'ULT',
    accentColor: '#facc15',
    unlockWave: 12
  }
];

export function getAbilityConfig(id: AbilityId): AbilityConfig {
  return ABILITIES.find((a) => a.id === id) ?? ABILITIES[0];
}
