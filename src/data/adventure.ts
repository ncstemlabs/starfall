import { AdventureEffect, BossId, EnemyTypeId, SectorThemeId } from '../types/game';

export interface SectorDef {
  index: number;
  name: string;
  tagline: string;
  intro: string;
  /** One-line mission order shown on the campaign map. */
  mission: string;
  /** Short briefing shown before the sector starts. */
  briefing: string;
  /** Narrative beats, one per milestone. */
  story: string[];
  /** Text shown after the sector boss falls. */
  clearText: string;
  bossName: string;
  /** Ability that defines this boss encounter. */
  bossAbility: string;
  /** Where the player first learns about the enemy. */
  bossIntel: string;
  theme: SectorThemeId;
  effect: AdventureEffect | null;
  /** Extra difficulty on top of the wave scaling. */
  hpMult: number;
  speedMult: number;
  fireMult: number;
  enemyPool: EnemyTypeId[];
  bossId: BossId;
  accent: string;
  ambient?: 'void' | 'core';
}

export const ADVENTURE_SECTORS: SectorDef[] = [
  {
    index: 1,
    name: 'FRONTIER',
    tagline: 'SECTOR 1',
    intro: 'The outer edge of human space. Live fire, mild resistance, one hard wall.',
    theme: 'deepSpace',
    effect: null,
    hpMult: 1,
    speedMult: 1,
    fireMult: 1,
    enemyPool: ['picket', 'scout', 'fighter', 'swarm', 'sniper'],
    bossId: 'finalFrontier',
    mission: 'Push to the rift edge and break the picket line.',
    briefing: 'The star above your home is dying. A rift opened at the edge of human space and something inside it is eating the light. Cut through the Frontier picket and find the source.',
    clearText: 'The Frontier line is broken. The rift mouth stands open, and the trail leads into the nebula.',
    bossName: 'THE FINAL FRONTIER',
    bossAbility: 'FRONTIER LOCKDOWN',
    bossIntel: 'It calls itself the frontier wall. Its pylons project a barrier you must break.',
    story: ['The colonial beacons are dark.', 'Wreckage matches no known fleet.', 'Something is guarding the rift mouth.'],
    accent: '#38bdf8'
  },
  {
    index: 2,
    name: 'NEBULA OUTPOST',
    tagline: 'SECTOR 2',
    intro: 'A purple cloud full of wreckage. Comets and miniature black holes cross the lane.',
    theme: 'nebulaSector',
    effect: 'comet',
    hpMult: 1.18,
    speedMult: 1.05,
    fireMult: 0.94,
    enemyPool: ['wisp', 'fighter', 'swarm', 'weaver', 'bomber', 'sniper', 'skirmisher', 'carrier'],
    bossId: 'starNebula',
    mission: 'Cross the wreck field and recover the outpost core.',
    briefing: 'The outpost that mined black holes is gone. Its generators drift loose in a purple cloud, and something is harvesting them.',
    clearText: 'The Star Nebula is scattered. Its echoes fade, and the black-hole generators are finally silent.',
    bossName: 'THE STAR NEBULA',
    bossAbility: 'NEBULA ECHO',
    bossIntel: 'It hides inside its own illusions. Only one hull takes real damage.',
    story: ['Comets cross the lane.', 'A black hole is pulling the wreckage.', 'The outpost core is still warm.'],
    accent: '#a855f7'
  },
  {
    index: 3,
    name: 'THE VOID',
    tagline: 'SECTOR 3',
    intro: 'Nothing but black. The hostiles here are faster and shoot far more often.',
    theme: 'frozenPlanet',
    effect: null,
    hpMult: 1.32,
    speedMult: 1.35,
    fireMult: 0.66,
    enemyPool: ['riftling', 'swarm', 'weaver', 'lancer', 'sniper', 'elite', 'skirmisher', 'charger', 'hunter'],
    bossId: 'voidRegent',
    mission: 'Hunt the throne through the dark.',
    briefing: 'Beyond the nebula there is nothing at all. The hostiles here are faster, and they fire like they have no fear left.',
    clearText: 'The empty throne is empty again. A rift opens where it stood, and the far side smells of pollen and bone.',
    bossName: 'THE VOID REGENT',
    bossAbility: 'PHASE RIFT',
    bossIntel: 'It tears paired portals into the lane. Fire enters one and leaves the other.',
    story: ['No stars. No sound.', 'Hostiles move in perfect silence.', 'A throne sits at the centre of the dark.'],
    accent: '#60a5fa',
    ambient: 'void'
  },
  {
    index: 4,
    name: 'ALIEN TERRITORY',
    tagline: 'SECTOR 4',
    intro: 'Swarm space. Formations move as one fleet and strike together.',
    theme: 'solarFrontier',
    effect: null,
    hpMult: 1.5,
    speedMult: 1.2,
    fireMult: 0.74,
    enemyPool: ['spitter', 'swarm', 'fighter', 'tank', 'elite', 'sentinel', 'carrier', 'summoner', 'sower'],
    bossId: 'alienKing',
    mission: 'Break the hive fleet and take the crown.',
    briefing: 'The hive fed on the rift and grew strong. Its King wears a crown of bone, and its soldiers move as one fleet.',
    clearText: 'The crown falls. The hive breaks apart, and behind it is a road straight into the Core.',
    bossName: 'THE ALIEN KING',
    bossAbility: 'ROYAL GUARD',
    bossIntel: 'Its royal guard shields it. Kill the guards to expose the King.',
    story: ['The swarm is coordinated.', 'Every formation has a leader.', 'The crown is in sight.'],
    accent: '#22c55e'
  },
  {
    index: 5,
    name: 'THE CORE',
    tagline: 'SECTOR 5',
    intro: 'The heart of the galaxy. Every hazard you met is here, plus what made them.',
    theme: 'asteroidBelt',
    effect: 'comet',
    hpMult: 1.78,
    speedMult: 1.25,
    fireMult: 0.62,
    enemyPool: ['relic', 'tank', 'sentinel', 'elite', 'lancer', 'bomber', 'weaver', 'guard', 'disruptor', 'artillery', 'repair'],
    bossId: 'ancientOne',
    mission: 'Reach the Core and face the unknown.',
    briefing: 'The heart of the rift. Every hazard you survived lives here, and so does the thing that is eating your sun. No record names it.',
    clearText: 'The unknown falls. The rift collapses inward, and time itself begins to run backwards.',
    bossName: '???',
    bossAbility: 'REALITY FRACTURE',
    bossIntel: 'It breaks the arena itself. Later phases leave more unstable ground. Its name is still unknown.',
    story: ['Comets and black holes everywhere.', 'The Core beats like a heart.', 'Something inside the Core is awake.'],
    accent: '#f59e0b',
    ambient: 'core'
  }
];

/** Regular waves in every sector. The boss is wave 25. */
export const ADVENTURE_WAVES_PER_SECTOR = 24;

export function getSectorDef(index: number): SectorDef {
  return ADVENTURE_SECTORS.find((s) => s.index === index) ?? ADVENTURE_SECTORS[0];
}

/** Waves 1-24 are normal, wave 25 is the sector boss. */
export function isSectorBossWave(wave: number): boolean {
  return wave > ADVENTURE_WAVES_PER_SECTOR;
}

/**
 * Display name of the boss that ends this sector.
 * The final boss stays masked until the player actually reaches it.
 */
export function sectorBossName(index: number, finalBossRevealed = false): string {
  const def = getSectorDef(index);
  if (def.bossId === 'ancientOne' && !finalBossRevealed) return '???';
  return BOSS_NAMES[def.bossId] ?? 'SECTOR BOSS';
}

/** Where a story beat belongs inside the 24-wave sector. */
export const ADVENTURE_STORY_WAVES = [1, 12, 24] as const;


const BOSS_NAMES: Record<string, string> = {
  finalFrontier: 'THE FINAL FRONTIER',
  starNebula: 'THE STAR NEBULA',
  voidRegent: 'THE VOID REGENT',
  alienKing: 'THE ALIEN KING',
  ancientOne: 'THE ANCIENT ONE'
};
