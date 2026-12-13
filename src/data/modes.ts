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
    description: 'Endless waves that keep getting tougher.',
    difficulty: 2,
    difficultyLabel: 'STANDARD',
    accent: '#38bdf8',
    icon: 'classic',
    rules: ['Endless waves', 'Boss every 10 waves', '1 paid revive', 'Harder past wave 30']
  },
  {
    id: 'timeAttack',
    title: 'TIME ATTACK',
    tagline: '3 MINUTE BLITZ',
    description: 'Kill as many hostiles as possible and bank the highest score you can in 3 minutes.',
    difficulty: 3,
    difficultyLabel: 'FAST',
    accent: '#facc15',
    icon: 'time',
    rules: ['3:00 timer', 'Enemy-specific scoring', 'Combo multiplier', 'Full run report']
  },
  {
    id: 'bossRush',
    title: 'BOSS RUSH',
    tagline: 'BOSS GAUNTLET',
    description: 'Fight nothing but bosses. No filler.',
    difficulty: 4,
    difficultyLabel: 'HARD',
    accent: '#f43f5e',
    icon: 'boss',
    rules: ['Bosses only', 'No turrets or drones', 'Double HP & shields', 'Heal 50 per wave']
  },
  {
    id: 'adventure',
    title: 'ADVENTURE',
    tagline: '5 SECTOR CAMPAIGN',
    description: 'Can you save the galaxy on your quest to defeat the unknown?',
    difficulty: 3,
    difficultyLabel: 'CAMPAIGN',
    accent: '#a78bfa',
    icon: 'adventure',
    rules: ['5 sectors', '24 waves + boss each', 'Checkpoints saved', 'Boss retry allowed']
  },
  {
    id: 'hardcore',
    title: 'HARDCORE',
    tagline: 'NO SECOND CHANCES',
    description: 'Brutally difficult. Bosses every five waves. One death ends the entire run.',
    difficulty: 5,
    difficultyLabel: 'EXTREME',
    accent: '#fb7185',
    icon: 'hardcore',
    rules: ['Wave 5 = Classic 50', 'Boss every 5 waves', '50% events', 'No revives']
  },
  {
    id: 'training',
    title: 'TRAINING',
    tagline: 'FREE ARENA',
    description: 'A sandbox arena where you control every setting.',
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
