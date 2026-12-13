import { BossConfig } from '../types/game';

/**
 * Superboss milestone: every 25 waves in the wave-based modes.
 * It uses the normal Boss entity but with five scripted phases, a larger hull
 * and its own summon hierarchy. Its ID is not part of CLASSIC_BOSSES, so it can
 * never leak into the normal boss cycle, Boss Rush or Adventure.
 */
export const SUPERBOSS_ID = 'leviathan' as const;

export const SUPERBOSS: BossConfig = {
  id: 'leviathan',
  name: 'THE LEVIATHAN',
  title: 'Devourer of Fleets',
  description:
    'A moon-sized siege beast. Five phases: assault, turret deployment, turret overload, rapid assault, and final ascension where it wakes other bosses.',
  waveMilestone: 25,
  baseHp: 11000,
  coinReward: 2400,
  dropCount: 8,
  primaryColor: '#0ea5e9',
  accentColor: '#f0abfc',
  coreColor: '#f43f5e',
  patterns: ['fan', 'wall', 'ring', 'spiral', 'burst', 'cross'],
  phases: 5,
  abilities: ['Turret deployment', 'Turret overload', 'Rapid assault', 'Final ascension']
};

/** Superboss only appears in the endless wave modes, on the 25-wave marks. */
export function isSuperbossMilestone(mode: string, wave: number): boolean {
  if (mode !== 'classic' && mode !== 'hardcore') return false;
  return wave > 0 && wave % 25 === 0;
}

