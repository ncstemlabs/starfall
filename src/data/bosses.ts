import { BossConfig } from '../types/game';

export const BOSSES: BossConfig[] = [
  {
    id: 'harbinger',
    name: 'The Harbinger',
    title: 'Vanguard of the Rift',
    waveMilestone: 10,
    baseHp: 1450,
    coinReward: 420,
    dropCount: 3,
    primaryColor: '#f97316',
    accentColor: '#fde047',
    coreColor: '#ef4444'
  },
  {
    id: 'devourer',
    name: 'The Devourer',
    title: 'Swarm Maw of Sector IX',
    waveMilestone: 20,
    baseHp: 2900,
    coinReward: 880,
    dropCount: 4,
    primaryColor: '#a855f7',
    accentColor: '#f0abfc',
    coreColor: '#ec4899'
  },
  {
    id: 'eclipse',
    name: 'The Eclipse',
    title: 'Solar Corona Sovereign',
    waveMilestone: 30,
    baseHp: 5200,
    coinReward: 1650,
    dropCount: 5,
    primaryColor: '#ef4444',
    accentColor: '#fbbf24',
    coreColor: '#38bdf8'
  },
  {
    id: 'voidWarden',
    name: 'The Void Warden',
    title: 'Keeper of Collapsed Stars',
    waveMilestone: 40,
    baseHp: 8800,
    coinReward: 2900,
    dropCount: 6,
    primaryColor: '#3b82f6',
    accentColor: '#c4b5fd',
    coreColor: '#22d3ee'
  },
  {
    id: 'starbreaker',
    name: 'The Starbreaker',
    title: 'Omega Core Engine',
    waveMilestone: 50,
    baseHp: 14200,
    coinReward: 5000,
    dropCount: 8,
    primaryColor: '#ec4899',
    accentColor: '#fef08a',
    coreColor: '#f43f5e'
  }
];

export function getBossForWave(wave: number): BossConfig {
  const exact = BOSSES.find((b) => b.waveMilestone === wave);
  if (exact) return exact;

  const cycleIndex = Math.floor((Math.max(10, wave) - 10) / 10) % BOSSES.length;
  const template = BOSSES[cycleIndex];
  const extraCycles = Math.max(0, Math.floor((wave - 10) / 10));
  const scaleFactor = Math.pow(1.42, extraCycles);

  return {
    ...template,
    waveMilestone: wave,
    baseHp: Math.round(template.baseHp * scaleFactor),
    coinReward: Math.round(template.coinReward * Math.pow(1.28, extraCycles))
  };
}
