import { AchievementDef, SaveDataV1 } from '../types/game';
import { getMasteryLevel } from '../progression/mastery';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_blood',
    title: 'First Blood',
    description: 'Defeat your first hostile craft.',
    target: 1,
    rewardCoins: 50
  },
  {
    id: 'veteran_gunner',
    title: 'Sector Sweeper',
    description: 'Defeat 250 enemies across runs.',
    target: 250,
    rewardCoins: 300
  },
  {
    id: 'survivor_10',
    title: 'Survivor',
    description: 'Reach Wave 10.',
    target: 10,
    rewardCoins: 200
  },
  {
    id: 'boss_hunter_5',
    title: 'Boss Hunter',
    description: 'Defeat 5 bosses.',
    target: 5,
    rewardCoins: 500
  },
  {
    id: 'collector_ship',
    title: 'Collector',
    description: 'Unlock your first new spaceship.',
    target: 2,
    rewardCoins: 200
  },
  {
    id: 'fully_armed',
    title: 'Fully Armed',
    description: 'Unlock 6 active abilities.',
    target: 6,
    rewardCoins: 250
  },
  {
    id: 'veteran_50',
    title: 'Veteran',
    description: 'Reach Wave 50.',
    target: 50,
    rewardCoins: 1500
  },
  {
    id: 'deep_wave_30',
    title: 'Deep Survivor',
    description: 'Reach Wave 30.',
    target: 30,
    rewardCoins: 600
  },
  {
    id: 'nuke_dropper',
    title: 'Big Red Button',
    description: 'Use the NUKE ultimate once.',
    target: 1,
    rewardCoins: 300
  },
  {
    id: 'challenger',
    title: 'Event Horizon',
    description: 'Complete 3 challenge waves.',
    target: 3,
    rewardCoins: 400
  },
  {
    id: 'daily_devotee',
    title: 'Daily Routine',
    description: 'Claim 3 daily challenge rewards.',
    target: 3,
    rewardCoins: 400
  },
  {
    id: 'codex_hunter',
    title: 'Codex Hunter',
    description: 'Discover every enemy type in the Codex.',
    target: 10,
    rewardCoins: 600
  },
  {
    id: 'bullet_collector',
    title: 'Arsenal',
    description: 'Unlock 4 projectile types.',
    target: 4,
    rewardCoins: 300
  },
  {
    id: 'master_pilot',
    title: 'Master Pilot',
    description: 'Reach mastery level 5 with any ship.',
    target: 5,
    rewardCoins: 800
  },
  {
    id: 'power_collector',
    title: 'Power Overwhelming',
    description: 'Unlock 12 active abilities.',
    target: 12,
    rewardCoins: 500
  }
];

function highestMasteryLevel(state: SaveDataV1): number {
  return Object.values(state.shipMastery).reduce(
    (best, entry) => Math.max(best, getMasteryLevel(entry.xp)),
    1
  );
}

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
    veteran_50: state.stats.highestWave >= 50,
    deep_wave_30: state.stats.highestWave >= 30,
    nuke_dropper: state.stats.totalNukesUsed >= 1,
    challenger: state.stats.totalChallengesCompleted >= 3,
    daily_devotee: state.stats.totalDailiesCompleted >= 3,
    codex_hunter: state.discoveredEnemies.length >= 10,
    bullet_collector: state.unlockedProjectiles.length >= 4,
    master_pilot: highestMasteryLevel(state) >= 5,
    power_collector: state.unlockedAbilities.length >= 12
  };

  for (const ach of ACHIEVEMENTS) {
    if (!has(ach.id) && checks[ach.id]) {
      state.unlockedAchievements.push(ach.id);
      state.coins += ach.rewardCoins;
      state.stats.totalCoinsEarned += ach.rewardCoins;
      newlyUnlocked.push(ach.id);
    }
  }

  return newlyUnlocked;
}
