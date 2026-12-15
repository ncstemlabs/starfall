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
 * Every major boss has its own phase script.
 *
 * Classic uses the first 2-4 entries because the boss config sets that phase
 * count. Hardcore always runs five phases, so it also uses the last entries.
 * Boss Rush never spawns turrets or normal hulls, so the scene filters those
 * abilities there. Each boss keeps a distinct set: nothing is copy-pasted.
 */
export const BOSS_KITS: Record<BossId, BossPhaseKit[]> = {
  harbinger: [
    { title: 'THE HERALD', abilities: ['wall', 'escorts'] },
    { title: 'THE BREACH', abilities: ['rapid', 'escorts', 'kamikaze'] },
    { title: 'THE STORM', abilities: ['wall', 'rapid', 'turret'] },
    { title: 'THE HUNT', abilities: ['kamikaze', 'teleport', 'rapid'] },
    { title: 'THE LAST HERALD', abilities: ['wall', 'kamikaze', 'rapid', 'escorts', 'barrier'] }
  ],
  devourer: [
    { title: 'THE HUNGER', abilities: ['escorts', 'zone'] },
    { title: 'THE MAW', abilities: ['escorts', 'rapid', 'wall'] },
    { title: 'THE SWARM', abilities: ['escorts', 'kamikaze', 'turret'] },
    { title: 'THE ENGULF', abilities: ['gravity', 'zone', 'rapid'] },
    { title: 'INFINITE HUNGER', abilities: ['escorts', 'kamikaze', 'gravity', 'barrier', 'rapid'] }
  ],
  eclipse: [
    { title: 'THE CORONA', abilities: ['wall', 'zone'] },
    { title: 'THE TOTALITY', abilities: ['rapid', 'wall', 'escorts'] },
    { title: 'THE FLARE', abilities: ['zone', 'rapid', 'turret', 'escorts'] },
    { title: 'CORONAL MASS', abilities: ['gravity', 'wall', 'rapid', 'teleport'] },
    { title: 'SOLAR COLLAPSE', abilities: ['zone', 'kamikaze', 'gravity', 'barrier', 'turret'] }
  ],
  voidWarden: [
    { title: 'THE KEEPER', abilities: ['gravity', 'wall'] },
    { title: 'THE COLLAPSE', abilities: ['teleport', 'escorts', 'gravity'] },
    { title: 'THE SINGULARITY', abilities: ['rapid', 'zone', 'gravity', 'teleport'] },
    { title: 'EVENT HORIZON', abilities: ['gravity', 'wall', 'barrier', 'escorts'] },
    { title: 'THE VOID ITSELF', abilities: ['teleport', 'rapid', 'gravity', 'kamikaze', 'zone'] }
  ],
  starbreaker: [
    { title: 'THE ENGINE', abilities: ['wall', 'rapid'] },
    { title: 'THE CORE BREACH', abilities: ['zone', 'escorts', 'wall'] },
    { title: 'THE CHAIN REACTION', abilities: ['gravity', 'rapid', 'zone'] },
    { title: 'OMEGA', abilities: ['turret', 'rapid', 'kamikaze', 'zone', 'escorts'] },
    { title: 'SUPERNOVA', abilities: ['wall', 'gravity', 'rapid', 'barrier', 'turret', 'kamikaze'] }
  ],
  finalFrontier: [
    { title: 'THE PICKET', abilities: ['lockdown', 'wall'] },
    { title: 'THE LAST LINE', abilities: ['lockdown', 'rapid', 'escorts', 'kamikaze'] },
    { title: 'THE FALLBACK', abilities: ['lockdown', 'wall', 'turret', 'escorts'] },
    { title: 'THE BREAKWATER', abilities: ['lockdown', 'gravity', 'rapid', 'barrier'] },
    { title: 'NO RETREAT', abilities: ['lockdown', 'kamikaze', 'rapid', 'wall', 'turret'] }
  ],
  starNebula: [
    { title: 'THE ECHO', abilities: ['echo', 'wall'] },
    { title: 'THE MIRAGE', abilities: ['echo', 'gravity', 'escorts'] },
    { title: 'THE COLLAPSE', abilities: ['echo', 'teleport', 'rapid', 'zone'] },
    { title: 'THE COMET CHOIR', abilities: ['echo', 'gravity', 'kamikaze', 'wall'] },
    { title: 'THE NEBULA CROWN', abilities: ['echo', 'teleport', 'rapid', 'barrier', 'zone'] }
  ],
  voidRegent: [
    { title: 'THE THRONE', abilities: ['rift', 'wall'] },
    { title: 'THE RIFT STEP', abilities: ['rift', 'teleport', 'escorts'] },
    { title: 'THE EMPTY CROWN', abilities: ['rift', 'rapid', 'zone', 'teleport'] },
    { title: 'THE HOLLOW COURT', abilities: ['rift', 'teleport', 'barrier', 'gravity'] },
    { title: 'THE VOID SOVEREIGN', abilities: ['rift', 'kamikaze', 'rapid', 'teleport', 'zone'] }
  ],
  alienKing: [
    { title: 'THE CROWNED', abilities: ['guards', 'wall'] },
    { title: 'THE HIVE', abilities: ['guards', 'escorts', 'kamikaze'] },
    { title: 'THE SWARM', abilities: ['guards', 'zone', 'rapid'] },
    { title: 'THE LAST HIVE', abilities: ['guards', 'kamikaze', 'rapid', 'wall', 'escorts'] },
    { title: 'THE ETERNAL SWARM', abilities: ['guards', 'kamikaze', 'gravity', 'barrier', 'zone'] }
  ],
  ancientOne: [
    { title: 'THE WATCHER', abilities: ['fracture', 'wall'] },
    { title: 'THE FRACTURED', abilities: ['fracture', 'teleport', 'kamikaze'] },
    { title: 'THE DEVOURER', abilities: ['fracture', 'gravity', 'zone', 'rapid'] },
    { title: 'THE UNBOUND', abilities: ['fracture', 'decoys', 'turret', 'rapid', 'kamikaze'] },
    { title: 'THE END OF TIME', abilities: ['fracture', 'kamikaze', 'gravity', 'rapid', 'zone'] }
  ],
  seraph: [
    { title: 'THE CHOIR', abilities: ['wall', 'rapid'] },
    { title: 'THE HALO', abilities: ['barrier', 'wall', 'rapid'] },
    { title: 'THE FALLING SUN', abilities: ['zone', 'teleport', 'rapid', 'wall'] },
    { title: 'SERAPH UNBOUND', abilities: ['barrier', 'kamikaze', 'rapid', 'teleport'] },
    { title: 'THE LAST LIGHT', abilities: ['barrier', 'rapid', 'kamikaze', 'wall', 'zone'] }
  ],
  chronarch: [
    { title: 'THE HOURGLASS', abilities: ['gravity', 'zone'] },
    { title: 'THE FIRST SECOND', abilities: ['teleport', 'wall'] },
    { title: 'THE REWIND', abilities: ['decoys', 'rapid', 'gravity'] },
    { title: 'THE PARADOX', abilities: ['barrier', 'zone', 'rapid', 'teleport'] },
    { title: 'END OF TIME', abilities: ['gravity', 'kamikaze', 'rapid', 'barrier', 'decoys'] }
  ],
  leviathan: [
    { title: 'INITIAL ASSAULT', abilities: ['wall'] },
    { title: 'TURRET DEPLOYMENT', abilities: ['turret'] },
    { title: 'TURRET OVERLOAD', abilities: ['turret', 'zone'] },
    { title: 'RAPID ASSAULT', abilities: ['rapid', 'wall', 'zone'] },
    { title: 'FINAL ASCENSION', abilities: ['guards', 'kamikaze', 'rapid', 'zone', 'barrier'] }
  ]
};

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'] as const;

export function bossPhaseTitle(id: BossId, phase: number): string {
  const kit = BOSS_KITS[id];
  const entry = kit?.[Math.min(kit.length - 1, Math.max(0, phase - 1))];
  return entry?.title ?? 'THE UNKNOWN';
}
