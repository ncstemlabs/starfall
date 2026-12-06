import { AchievementDef, SaveDataV1 } from '../types/game';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_blood',
    title: 'First Blood',
    description: 'Defeat your first hostile craft.',
    target: 1
  },
  {
    id: 'veteran_gunner',
    title: 'Sector Sweeper',
    description: 'Defeat 250 enemies across runs.',
    target: 250
  },
  {
    id: 'survivor_10',
    title: 'Survivor',
    description: 'Reach Wave 10.',
    target: 10
  },
  {
    id: 'boss_hunter_5',
    title: 'Boss Hunter',
    description: 'Defeat 5 bosses.',
    target: 5
  },
  {
    id: 'collector_ship',
    title: 'Collector',
    description: 'Unlock your first new spaceship.',
    target: 2
  },
  {
    id: 'fully_armed',
    title: 'Fully Armed',
    description: 'Unlock all 6 active abilities.',
    target: 6
  },
  {
    id: 'veteran_50',
    title: 'Veteran',
    description: 'Reach Wave 50.',
    target: 50
  }
];

export function evaluateAchievements(state: SaveDataV1): string[] {
  const newlyUnlocked: string[] = [];
  const has = (id: string) => state.unlockedAchievements.includes(id);

  const checks: Record<string, boolean> = {
    first_blood: state.stats.totalEnemiesDefeated >= 1,
    veteran_gunner: state.stats.totalEnemiesDefeated >= 250,
    survivor_10: state.stats.highestWave >= 10,
    boss_hunter_5: state.stats.totalBossesDefeated >= 5,
    collector_ship: state.unlockedShips.length >= 2,
    fully_armed: state.unlockedAbilities.length >= 6,
    veteran_50: state.stats.highestWave >= 50
  };

  for (const ach of ACHIEVEMENTS) {
    if (!has(ach.id) && checks[ach.id]) {
      state.unlockedAchievements.push(ach.id);
      newlyUnlocked.push(ach.id);
    }
  }

  return newlyUnlocked;
}
