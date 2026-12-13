export type DailyGoalType = 'kills' | 'bosses' | 'coins' | 'abilities' | 'wave';
export type DailyModifier = 'none' | 'fastEnemies' | 'fragileHull' | 'heavyFire';

export interface DailyChallengeDef {
  id: string;
  name: string;
  description: string;
  goal: DailyGoalType;
  target: number;
  rewardCoins: number;
  modifier: DailyModifier;
  modifierText: string;
}

export const DAILY_POOL: DailyChallengeDef[] = [
  {
    id: 'exterminator',
    name: 'Exterminator',
    description: 'Destroy 150 enemies in Classic mode runs today.',
    goal: 'kills',
    target: 150,
    rewardCoins: 350,
    modifier: 'none',
    modifierText: 'No modifier'
  },
  {
    id: 'boss_bounty',
    name: 'Boss Bounty',
    description: 'Defeat 2 bosses today.',
    goal: 'bosses',
    target: 2,
    rewardCoins: 500,
    modifier: 'heavyFire',
    modifierText: 'Enemies fire 15% faster'
  },
  {
    id: 'wave_rider',
    name: 'Wave Rider',
    description: 'Reach wave 8 today.',
    goal: 'wave',
    target: 8,
    rewardCoins: 400,
    modifier: 'fastEnemies',
    modifierText: 'Enemies move 12% faster'
  },
  {
    id: 'coin_rush',
    name: 'Coin Rush',
    description: 'Earn 600 coins in runs today.',
    goal: 'coins',
    target: 600,
    rewardCoins: 400,
    modifier: 'none',
    modifierText: 'No modifier'
  },
  {
    id: 'power_practice',
    name: 'Power Practice',
    description: 'Use active abilities 15 times today.',
    goal: 'abilities',
    target: 15,
    rewardCoins: 350,
    modifier: 'fragileHull',
    modifierText: 'Player hull is 15% lower'
  },
  {
    id: 'deep_survivor',
    name: 'Deep Survivor',
    description: 'Reach wave 12 today.',
    goal: 'wave',
    target: 12,
    rewardCoins: 600,
    modifier: 'heavyFire',
    modifierText: 'Enemies fire 15% faster'
  },
  {
    id: 'elite_hunter',
    name: 'Elite Hunter',
    description: 'Destroy 400 enemies today.',
    goal: 'kills',
    target: 400,
    rewardCoins: 700,
    modifier: 'fastEnemies',
    modifierText: 'Enemies move 12% faster'
  },
  {
    id: 'boss_breaker',
    name: 'Boss Breaker',
    description: 'Defeat 4 bosses today.',
    goal: 'bosses',
    target: 4,
    rewardCoins: 800,
    modifier: 'fragileHull',
    modifierText: 'Player hull is 15% lower'
  }
];

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyForDate(dateKey: string): DailyChallengeDef {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return DAILY_POOL[hash % DAILY_POOL.length];
}

export function msUntilNextDay(now = new Date()): number {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return Math.max(0, next.getTime() - now.getTime());
}
