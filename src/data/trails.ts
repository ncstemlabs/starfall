import { TrailPalette } from '../types/game';

/** Engine trails. They only change the look of the thruster. */
export const TRAILS: TrailPalette[] = [
  {
    id: 'ion_default',
    name: 'Ion Standard',
    description: 'The stock engine flame. Clean cyan burn.',
    cost: 0,
    color: '#22d3ee',
    size: 1,
    length: 3.4
  },
  {
    id: 'comet_tail',
    name: 'Comet Tail',
    description: 'A cold white streak that reads well on dark waves.',
    cost: 450,
    color: '#f8fafc',
    size: 1.1,
    length: 4.2
  },
  {
    id: 'ember_wake',
    name: 'Ember Wake',
    description: 'Hot orange exhaust. Looks like a burning re-entry.',
    cost: 900,
    unlockWave: 6,
    color: '#fb923c',
    size: 1.2,
    length: 4.6
  },
  {
    id: 'toxic_stream',
    name: 'Toxic Stream',
    description: 'Acid green wash for pilots who fly dirty.',
    cost: 1500,
    unlockWave: 10,
    color: '#4ade80',
    size: 1,
    length: 3.6
  },
  {
    id: 'void_ribbon',
    name: 'Void Ribbon',
    description: 'A violet ribbon pulled straight out of the rift.',
    cost: 2600,
    unlockWave: 16,
    color: '#a855f7',
    size: 1.25,
    length: 5
  },
  {
    id: 'solar_corona',
    name: 'Solar Corona',
    description: 'A wide gold flare. The loudest trail in the fleet.',
    cost: 4200,
    unlockWave: 22,
    color: '#facc15',
    size: 1.4,
    length: 5.6
  },
  {
    id: 'retrowave',
    name: 'Retrowave',
    description: 'Neon pink afterburn that belongs on a 1980s poster.',
    cost: 6500,
    unlockWave: 30,
    color: '#f472b6',
    size: 1.3,
    length: 4.4
  },
  {
    id: 'ghost_drive',
    name: 'Ghost Drive',
    description: 'A pale spectral trail that fades fast behind you.',
    cost: 9000,
    unlockWave: 36,
    color: '#c4b5fd',
    size: 1.15,
    length: 4.8
  }
];

export function getTrailById(id: string): TrailPalette {
  return TRAILS.find((t) => t.id === id) ?? TRAILS[0];
}
