import { BossId } from '../types/game';

/** Scripted boss abilities, executed by GameScene. */
export type BossAbilityId =
  | 'lockdown'
  | 'echo'
  | 'rift'
  | 'guards'
  | 'fracture'
  | 'kamikaze'
  | 'escorts'
  | 'wall'
  | 'zone'
  | 'gravity'
  | 'turret'
  | 'decoys'
  | 'teleport'
  | 'rapid'
  | 'barrier';

export const BOSS_ABILITY_NAMES: Record<BossAbilityId, string> = {
  lockdown: 'Frontier Lockdown',
  echo: 'Nebula Echo',
  rift: 'Phase Rift',
  guards: 'Royal Guard',
  fracture: 'Reality Fracture',
  kamikaze: 'Kamikaze Call',
  escorts: 'Escort Call',
  wall: 'Bullet Wall',
  zone: 'Energy Zones',
  gravity: 'Gravity Anomaly',
  turret: 'Turret Drop',
  decoys: 'Decoys',
  teleport: 'Blink',
  rapid: 'Overdrive',
  barrier: 'Hard Barrier'
};

export interface BossPhaseKit {
  /** Roman numeral label, e.g. "PHASE I — THE WATCHER". */
  title: string;
  /** Abilities that can fire during this phase. */
  abilities: BossAbilityId[];
}

/**
 * Every major boss has its own phase script. The first phase sets the theme,
 * later phases add pressure. Boss Rush never spawns turrets or normal hulls,
 * so the scene filters those abilities there.
 */
export const BOSS_KITS: Record<BossId, BossPhaseKit[]> = {
  harbinger: [
    { title: 'THE HERALD', abilities: ['wall', 'escorts'] },
    { title: 'THE BREACH', abilities: ['rapid', 'escorts', 'kamikaze'] }
  ],
  devourer: [
    { title: 'THE HUNGER', abilities: ['escorts', 'zone'] },
    { title: 'THE MAW', abilities: ['escorts', 'rapid', 'wall'] }
  ],
  eclipse: [
    { title: 'THE CORONA', abilities: ['wall', 'zone'] },
    { title: 'THE TOTALITY', abilities: ['rapid', 'wall', 'escorts'] },
    { title: 'THE FLARE', abilities: ['zone', 'rapid', 'turret', 'escorts'] }
  ],
  voidWarden: [
    { title: 'THE KEEPER', abilities: ['gravity', 'wall'] },
    { title: 'THE COLLAPSE', abilities: ['teleport', 'escorts', 'gravity'] },
    { title: 'THE SINGULARITY', abilities: ['rapid', 'zone', 'gravity', 'teleport'] }
  ],
  starbreaker: [
    { title: 'THE ENGINE', abilities: ['wall', 'rapid'] },
    { title: 'THE CORE BREACH', abilities: ['zone', 'escorts', 'wall'] },
    { title: 'THE CHAIN REACTION', abilities: ['gravity', 'rapid', 'zone'] },
    { title: 'OMEGA', abilities: ['turret', 'rapid', 'kamikaze', 'zone', 'escorts'] }
  ],
  finalFrontier: [
    { title: 'THE PICKET', abilities: ['lockdown', 'wall'] },
    { title: 'THE LAST LINE', abilities: ['lockdown', 'rapid', 'escorts', 'kamikaze'] }
  ],
  starNebula: [
    { title: 'THE ECHO', abilities: ['echo', 'wall'] },
    { title: 'THE MIRAGE', abilities: ['echo', 'gravity', 'escorts'] },
    { title: 'THE COLLAPSE', abilities: ['echo', 'teleport', 'rapid', 'zone'] }
  ],
  voidRegent: [
    { title: 'THE THRONE', abilities: ['rift', 'wall'] },
    { title: 'THE RIFT STEP', abilities: ['rift', 'teleport', 'escorts'] },
    { title: 'THE EMPTY CROWN', abilities: ['rift', 'rapid', 'zone', 'teleport'] }
  ],
  alienKing: [
    { title: 'THE CROWNED', abilities: ['guards', 'wall'] },
    { title: 'THE HIVE', abilities: ['guards', 'escorts', 'kamikaze'] },
    { title: 'THE SWARM', abilities: ['guards', 'zone', 'rapid'] },
    { title: 'THE LAST HIVE', abilities: ['guards', 'kamikaze', 'rapid', 'wall', 'escorts'] }
  ],
  ancientOne: [
    { title: 'THE WATCHER', abilities: ['fracture', 'wall'] },
    { title: 'THE FRACTURED', abilities: ['fracture', 'teleport', 'kamikaze'] },
    { title: 'THE DEVOURER', abilities: ['fracture', 'gravity', 'zone', 'rapid'] },
    { title: 'THE UNBOUND', abilities: ['fracture', 'decoys', 'turret', 'rapid', 'kamikaze'] },
    { title: 'THE END OF TIME', abilities: ['fracture', 'kamikaze', 'gravity', 'rapid', 'zone'] }
  ]
};

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'] as const;

export function bossPhaseTitle(id: BossId, phase: number): string {
  const kit = BOSS_KITS[id];
  const entry = kit?.[Math.min(kit.length - 1, Math.max(0, phase - 1))];
  return entry?.title ?? 'THE UNKNOWN';
}
