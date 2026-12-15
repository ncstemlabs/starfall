import { BossConfig, BossId } from '../types/game';
import { SUPERBOSS } from './superboss';

export const BOSSES: BossConfig[] = [
  {
    id: 'harbinger',
    name: 'The Harbinger',
    title: 'Vanguard of the Rift',
    description: 'Opens the boss cycle. Fans of shots, aimed heavy orbs and slow rings.',
    waveMilestone: 10,
    baseHp: 1750,
    coinReward: 460,
    dropCount: 3,
    primaryColor: '#f97316',
    accentColor: '#fde047',
    coreColor: '#ef4444',
    patterns: ['fan', 'aimed', 'ring'], phases: 2, abilities: ['Fan volley', 'Heavy orb', 'Escort call'],
  },
  {
    id: 'devourer',
    name: 'The Devourer',
    title: 'Swarm Maw of the Rift',
    description: 'Spins spiral streams and wide walls with a gap. Calls elite escorts when wounded.',
    waveMilestone: 20,
    baseHp: 3400,
    coinReward: 960,
    dropCount: 4,
    primaryColor: '#a855f7',
    accentColor: '#f0abfc',
    coreColor: '#ec4899',
    patterns: ['spiral', 'wall', 'aimed'], phases: 2, abilities: ['Spiral streams', 'Gap wall', 'Elite escorts'],
  },
  {
    id: 'eclipse',
    name: 'The Eclipse',
    title: 'Solar Corona Sovereign',
    description: 'Sweeps the arena with bullet walls and heavy aimed volleys. Watch the gaps.',
    waveMilestone: 30,
    baseHp: 6000,
    coinReward: 1750,
    dropCount: 5,
    primaryColor: '#ef4444',
    accentColor: '#fbbf24',
    coreColor: '#38bdf8',
    patterns: ['wall', 'aimed', 'ring'], phases: 3, abilities: ['Bullet walls', 'Corona ring', 'Heavy volley'],
  },
  {
    id: 'voidWarden',
    name: 'The Void Warden',
    title: 'Keeper of Collapsed Stars',
    description: 'Mixes spirals with crossfire and rings. It never stops moving.',
    waveMilestone: 40,
    baseHp: 9800,
    coinReward: 3050,
    dropCount: 6,
    primaryColor: '#3b82f6',
    accentColor: '#c4b5fd',
    coreColor: '#22d3ee',
    patterns: ['spiral', 'cross', 'ring'], phases: 3, abilities: ['Crossfire', 'Spiral spin', 'Ring burst'],
  },
  {
    id: 'starbreaker',
    name: 'The Starbreaker',
    title: 'Omega Core Engine',
    description: 'The final horror: rings, walls, spirals, bursts and heavy orbs in one fight.',
    waveMilestone: 50,
    baseHp: 15500,
    coinReward: 5200,
    dropCount: 8,
    primaryColor: '#ec4899',
    accentColor: '#fef08a',
    coreColor: '#f43f5e',
    patterns: ['ring', 'wall', 'spiral', 'burst', 'aimed'], phases: 4, abilities: ['Omega ring', 'Wall sweep', 'Burst volley'],
  },
  {
    id: 'finalFrontier',
    name: 'THE FINAL FRONTIER',
    title: 'Guardian of the Frontier Line',
    description:
      'The first campaign wall. Wide fans, aimed heavy orbs and a ring burst when it is hurt.',
    waveMilestone: 121,
    // Campaign walls are per-phase totals: 15,000 hull per phase, four phases.
    baseHp: 60000,
    coinReward: 5200,
    dropCount: 6,
    primaryColor: '#38bdf8',
    accentColor: '#e0f2fe',
    coreColor: '#facc15',
    patterns: ['fan', 'aimed', 'ring'], phases: 4, abilities: ['FRONTIER LOCKDOWN', 'Fan volley', 'Ring burst', 'Pylon barrier'],
  },
  {
    id: 'starNebula',
    name: 'THE STAR NEBULA',
    title: 'Comet Caller',
    description:
      'Hurls comets across the arena and opens miniature black holes that drag you off course.',
    waveMilestone: 122,
    baseHp: 80000,
    coinReward: 7800,
    dropCount: 7,
    primaryColor: '#a855f7',
    accentColor: '#f0abfc',
    coreColor: '#22d3ee',
    patterns: ['comet', 'spiral', 'aimed'], phases: 4, abilities: ['NEBULA ECHO', 'Comet call', 'Mini black hole', 'Echo decoys'],
  },
  {
    id: 'voidRegent',
    name: 'THE VOID REGENT',
    title: 'Sovereign of the Empty Throne',
    description:
      'Teleports around the arena and fires streams of near-instant projectiles. Keep moving.',
    waveMilestone: 123,
    baseHp: 104000,
    coinReward: 10500,
    dropCount: 8,
    primaryColor: '#3b82f6',
    accentColor: '#c4b5fd',
    coreColor: '#e879f9',
    patterns: ['stream', 'cross', 'aimed'], phases: 4, abilities: ['PHASE RIFT', 'Teleport', 'Fast stream', 'Rift crossfire'],
  },
  {
    id: 'alienKing',
    name: 'THE ALIEN KING',
    title: 'Crowned Hive Monarch',
    description:
      'Wears a crown of bone and summons small alien formations to fight beside it.',
    waveMilestone: 124,
    baseHp: 136000,
    coinReward: 14000,
    dropCount: 9,
    primaryColor: '#22c55e',
    accentColor: '#fef08a',
    coreColor: '#a3e635',
    patterns: ['fan', 'wall', 'aimed'], phases: 4, abilities: ['ROYAL GUARD', 'Alien squadrons', 'Crown fan', 'Hive storm'],
  },
  {
    id: 'ancientOne',
    name: 'THE ANCIENT ONE',
    title: 'The Beginning and the End',
    description:
      'The oldest thing in the galaxy. It slows time, calls black holes and turns rapid-fire mid-fight.',
    waveMilestone: 125,
    // Five phases, 48,000 hull each.
    baseHp: 240000,
    coinReward: 30000,
    dropCount: 12,
    primaryColor: '#7c3aed',
    accentColor: '#fde68a',
    coreColor: '#2dd4bf',
    patterns: ['ring', 'cross', 'burst', 'stream'], phases: 5, abilities: ['REALITY FRACTURE', 'Time dilation', 'Rapid fire', 'Formations'],
  },
  {
    id: 'seraph',
    name: 'THE SERAPH',
    title: 'Warden of the Burning Choir',
    description:
      'A six-winged engine of light. It sings rings of fire, dives through its own halo and raises a radiant barrier when wounded.',
    waveMilestone: 60,
    baseHp: 24000,
    coinReward: 7200,
    dropCount: 7,
    primaryColor: '#f59e0b',
    accentColor: '#fef3c7',
    coreColor: '#22d3ee',
    patterns: ['ring', 'stream', 'wall', 'burst'], phases: 4,
    abilities: ['Halo Ring', 'Choir Wall', 'Seraph Dive', 'Radiant Barrier']
  },
  {
    id: 'chronarch',
    name: 'THE CHRONARCH',
    title: 'Keeper of the Hourglass',
    description:
      'It stops time in pockets, rewinds its own wounds and splits into echoes. Every second you take from it, it takes back.',
    waveMilestone: 70,
    baseHp: 32000,
    coinReward: 9200,
    dropCount: 8,
    primaryColor: '#14b8a6',
    accentColor: '#a5f3fc',
    coreColor: '#c084fc',
    patterns: ['cross', 'spiral', 'burst', 'wall', 'ring'], phases: 4,
    abilities: ['Hourglass Field', 'Time Rewind', 'Echo Split', 'Chrono Cross']
  },
  SUPERBOSS
];

export function getBossById(id: BossId): BossConfig {
  return BOSSES.find((b) => b.id === id) ?? BOSSES[0];
}

/** Classic/Boss Rush only use the five classic bosses. Campaign bosses stay campaign-only. */
export const CLASSIC_BOSSES: BossConfig[] = BOSSES.filter((b) =>
  ['harbinger', 'devourer', 'eclipse', 'voidWarden', 'starbreaker', 'seraph', 'chronarch'].includes(b.id)
);

export function getBossForWave(wave: number): BossConfig {
  const exact = CLASSIC_BOSSES.find((b) => b.waveMilestone === wave);
  if (exact) return exact;

  const cycleIndex = Math.floor((Math.max(10, wave) - 10) / 10) % CLASSIC_BOSSES.length;
  const template = CLASSIC_BOSSES[cycleIndex];
  const extraCycles = Math.max(0, Math.floor((wave - 10) / 10));
  const scaleFactor = Math.pow(1.35, extraCycles);

  return {
    ...template,
    waveMilestone: wave,
    baseHp: Math.round(template.baseHp * scaleFactor),
    coinReward: Math.round(template.coinReward * Math.pow(1.25, extraCycles))
  };
}
