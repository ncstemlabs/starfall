import { AbilityConfig, AbilityId } from '../types/game';

export const ABILITIES: AbilityConfig[] = [
  {
    id: 'doubleShot',
    name: 'Twin Splitter',
    description: 'Fires parallel dual plasma streams for 10 seconds.',
    cost: 200,
    durationMs: 10000,
    cooldownMs: 15000,
    keyHint: '1',
    accentColor: '#38bdf8'
  },
  {
    id: 'laserCannon',
    name: 'Solar Lance',
    description: 'Projects a high-damage piercing beam downrange for 6 seconds.',
    cost: 550,
    durationMs: 6000,
    cooldownMs: 18000,
    keyHint: '2',
    accentColor: '#f43f5e'
  },
  {
    id: 'energyShield',
    name: 'Phase Barrier',
    description: 'Surrounds your hull in an invulnerable barrier for 5 seconds.',
    cost: 700,
    durationMs: 5000,
    cooldownMs: 22000,
    keyHint: '3',
    accentColor: '#22d3ee'
  },
  {
    id: 'empBlast',
    name: 'EMP Nova',
    description: 'Detonates a shockwave that damages nearby foes and clears enemy shots.',
    cost: 950,
    durationMs: 450,
    cooldownMs: 16000,
    keyHint: '4',
    accentColor: '#a855f7',
    unlockWave: 6
  },
  {
    id: 'overdrive',
    name: 'Warp Overdrive',
    description: 'Boosts speed and fire rate sharply for 7 seconds.',
    cost: 1400,
    durationMs: 7000,
    cooldownMs: 19000,
    keyHint: '5',
    accentColor: '#f59e0b',
    unlockWave: 12
  },
  {
    id: 'missileBarrage',
    name: 'Seeker Swarm',
    description: 'Launches 8 homing micro-missiles at active targets.',
    cost: 2600,
    durationMs: 900,
    cooldownMs: 20000,
    keyHint: '6',
    accentColor: '#10b981',
    unlockWave: 20
  }
];

export function getAbilityConfig(id: AbilityId): AbilityConfig {
  return ABILITIES.find((a) => a.id === id) ?? ABILITIES[0];
}
