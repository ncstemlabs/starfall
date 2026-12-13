import { GameMode } from '../types/game';

export interface ModeDef {
  id: GameMode;
  title: string;
  tagline: string;
  description: string;
  difficulty: number; // 1..5 pips
  difficultyLabel: string;
  accent: string;
  icon: string;
  rules: string[];
}

export const MODES: ModeDef[] = [
  {
    id: 'classic',
    title: 'CLASSIC',
    tagline: 'ENDLESS SURVIVAL',
    description:
      'Endless waves that keep getting tougher. A boss arrives every 10 waves. One revive per run.',
    difficulty: 2,
    difficultyLabel: 'STANDARD',
    accent: '#38bdf8',
    icon: 'classic',
    rules: ['Endless waves', 'Boss every 10 waves', '1 paid revive', 'Daily challenge active']
  },
  {
    id: 'timeAttack',
    title: 'TIME ATTACK',
    tagline: '3 MINUTE BLITZ',
    description:
      'You have exactly 3 minutes. Kill as many hostiles as you can and bank the highest score.',
    difficulty: 3,
    difficultyLabel: 'FAST',
    accent: '#facc15',
    icon: 'time',
    rules: ['3:00 timer', 'Score-based', 'Auto-ends at zero', 'No revives']
  },
  {
    id: 'bossRush',
    title: 'BOSS RUSH',
    tagline: 'BOSS GAUNTLET',
    description:
      'Only bosses, no filler. 1 boss for waves 1-5, 2 for 6-10, 3 for 11-15, then more.',
    difficulty: 4,
    difficultyLabel: 'HARD',
    accent: '#f43f5e',
    icon: 'boss',
    rules: ['Bosses only', 'Double HP & shields', '+150 HP and shield', 'Heal 50 per wave']
  },
  {
    id: 'adventure',
    title: 'ADVENTURE',
    tagline: '5 SECTOR CAMPAIGN',
    description:
      'Five sectors, 10 waves and a sector boss each. Beat THE ANCIENT ONE to save the galaxy.',
    difficulty: 3,
    difficultyLabel: 'CAMPAIGN',
    accent: '#a78bfa',
    icon: 'adventure',
    rules: ['5 sectors', 'Boss per sector', 'Checkpoints saved', 'Boss retry allowed']
  },
  {
    id: 'hardcore',
    title: 'HARDCORE',
    tagline: 'NO SECOND CHANCES',
    description:
      'Brutal scaling, a boss every 5 waves and a 50% event chance. One death ends the run.',
    difficulty: 5,
    difficultyLabel: 'EXTREME',
    accent: '#fb7185',
    icon: 'hardcore',
    rules: ['Wave 5 ≈ Classic 50', 'Boss every 5 waves', '50% events', 'No revives']
  },
  {
    id: 'training',
    title: 'TRAINING',
    tagline: 'FREE ARENA',
    description: 'Sandbox arena. Pick hostiles, toggle god mode and test builds. No rewards.',
    difficulty: 0,
    difficultyLabel: 'PRACTICE',
    accent: '#22d3ee',
    icon: 'training',
    rules: ['Free sandbox', 'No rewards', 'Any ship', 'Any weapon']
  }
];

export function getModeDef(id: GameMode): ModeDef {
  return MODES.find((m) => m.id === id) ?? MODES[0];
}
