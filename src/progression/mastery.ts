export interface MasteryProgress {
  level: number;
  currentXp: number;
  nextXp: number;
  percent: number;
  title: string;
}

export const MASTERY_THRESHOLDS = [0, 300, 800, 1500, 2400, 3600, 5000, 6800, 9000, 12000];
export const MAX_MASTERY_LEVEL = MASTERY_THRESHOLDS.length;

const TITLES = [
  'ROOKIE',
  'CADET',
  'PILOT',
  'ACE',
  'VETERAN',
  'ELITE',
  'HUNTER',
  'COMMANDER',
  'STARLORD',
  'LEGEND'
];

export interface MasteryReward {
  level: number;
  coins: number;
  title: string;
}

export const MASTERY_REWARDS: MasteryReward[] = [
  { level: 2, coins: 150, title: 'CADET' },
  { level: 4, coins: 350, title: 'ACE' },
  { level: 6, coins: 700, title: 'VETERAN' },
  { level: 8, coins: 1500, title: 'COMMANDER' },
  { level: 10, coins: 3000, title: 'LEGEND' }
];

export function getMasteryLevel(xp: number): number {
  let level = 1;
  for (let i = 0; i < MASTERY_THRESHOLDS.length; i++) {
    if (xp >= MASTERY_THRESHOLDS[i]) level = i + 1;
  }
  return level;
}

export function getMasteryTitle(level: number): string {
  return TITLES[Math.max(0, Math.min(TITLES.length - 1, level - 1))];
}

export function getMasteryProgress(xp: number): MasteryProgress {
  const level = getMasteryLevel(xp);
  const currentThreshold = MASTERY_THRESHOLDS[level - 1] ?? 0;
  const nextThreshold = MASTERY_THRESHOLDS[level] ?? currentThreshold;
  const span = Math.max(1, nextThreshold - currentThreshold);
  const percent =
    level >= MAX_MASTERY_LEVEL
      ? 100
      : Math.max(0, Math.min(100, ((xp - currentThreshold) / span) * 100));
  return {
    level,
    currentXp: Math.max(0, xp - currentThreshold),
    nextXp: level >= MAX_MASTERY_LEVEL ? 0 : span,
    percent,
    title: getMasteryTitle(level)
  };
}
