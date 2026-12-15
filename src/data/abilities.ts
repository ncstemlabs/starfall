import { AbilityConfig, AbilityId, AbilityTier } from '../types/game';

/**
 * Power levels.
 *
 * Level 1 is the base unlock. Every level above it is a separate purchase and
 * adds the effect written in its tier. The first copy of a power keeps its
 * original unlock price so old saves and early progress still work; every
 * extra level starts at 10K and climbs fast.
 */

/** Standard price ladder for the cheaper powers. */
const S = [10000, 30000, 50000, 100000, 150000, 300000];
/** Steeper ladder for the heavy powers. */
const A = [18000, 45000, 90000, 160000, 260000, 420000];
/** The ultimate. The last level alone costs 1.5M. */
const N = [250000, 500000, 900000, 1500000];

function t(cost: number, name: string, detail: string, mods: Partial<AbilityTier> = {}): AbilityTier {
  return { cost, name, detail, ...mods };
}

export const ABILITIES: AbilityConfig[] = [
  {
    id: 'doubleShot',
    shortName: 'Twin Split',
    name: 'Twin Splitter',
    description: 'Fires parallel plasma streams for a short burst.',
    cost: 400,
    durationMs: 9000,
    cooldownMs: 16000,
    keyHint: 'P1',
    accentColor: '#38bdf8',
    tiers: [
      t(S[0], 'Third Stream', '+1 stream, +8% duration', { countAdd: 1, durationMult: 1.08 }),
      t(S[1], 'Hot Barrels', '+15% damage, +12% fire rate', { damageMult: 1.15, rateMult: 1.12 }),
      t(S[2], 'Fourth Stream', '+1 stream, +10% damage', { countAdd: 1, damageMult: 1.1 }),
      t(S[3], 'Split Lock', '+15% critical chance', { critChance: 0.15 }),
      t(S[4], 'Overdrive Feed', '+20% fire rate, +15% damage', { rateMult: 1.2, damageMult: 1.15 }),
      t(S[5], 'Twin Eternity', '+25% duration, +30% damage', { durationMult: 1.25, damageMult: 1.3 })
    ]
  },
  {
    id: 'tripleSpread',
    shortName: 'Nova Fan',
    name: 'Nova Fan',
    description: 'Fires a plasma fan at reduced damage per bolt.',
    cost: 850,
    durationMs: 7000,
    cooldownMs: 19000,
    keyHint: 'P1',
    accentColor: '#fb7185',
    tiers: [
      t(S[0], 'Wider Fan', '+1 bolt', { countAdd: 1 }),
      t(S[1], 'Sharp Bolts', '+20% damage', { damageMult: 1.2 }),
      t(S[2], 'Nova Storm', '+2 bolts', { countAdd: 2 }),
      t(S[3], 'Burning Fan', '+12% critical chance', { critChance: 0.12 }),
      t(S[4], 'Quick Fan', '+20% fire rate', { rateMult: 1.2 }),
      t(S[5], 'Solar Spiral', '+30% damage, +20% duration', { damageMult: 1.3, durationMult: 1.2 })
    ]
  },
  {
    id: 'laserCannon',
    shortName: 'Solar Lance',
    name: 'Solar Lance',
    description: 'Fires piercing crimson beams with a strong damage bonus for 5.5s.',
    cost: 1100,
    durationMs: 5500,
    cooldownMs: 20000,
    keyHint: 'P2',
    accentColor: '#f43f5e',
    tiers: [
      t(S[0], 'Thicker Lance', '+30% beam width', { radiusMult: 1.3 }),
      t(S[1], 'Hot Core', '+20% beam damage', { damageMult: 1.2 }),
      t(S[2], 'Wide Lance', '+30% width, +10% damage', { radiusMult: 1.3, damageMult: 1.1 }),
      t(S[3], 'Pierce Matrix', '+12% critical chance', { critChance: 0.12 }),
      t(S[4], 'Fast Beam', '+20% beam tick rate', { rateMult: 1.2 }),
      t(S[5], 'Eternal Lance', '+30% damage, +25% duration', { damageMult: 1.3, durationMult: 1.25 })
    ]
  },
  {
    id: 'energyShield',
    shortName: 'Barrier',
    name: 'Phase Barrier',
    description: 'Surrounds your hull in an invulnerable energy barrier for 3.2s.',
    cost: 1500,
    durationMs: 3200,
    cooldownMs: 26000,
    keyHint: 'P3',
    accentColor: '#22d3ee',
    tiers: [
      t(S[0], 'Longer Barrier', '+25% barrier time', { durationMult: 1.25 }),
      t(S[1], 'Fast Recharge', '-15% cooldown', { cooldownMult: 0.85 }),
      t(S[2], 'Wide Barrier', '+20% barrier size', { radiusMult: 1.2 }),
      t(S[3], 'Quick Barrier', '-15% cooldown', { cooldownMult: 0.85 }),
      t(S[4], 'Deep Barrier', '+25% barrier time', { durationMult: 1.25 }),
      t(S[5], 'Aegis Eternal', '+40% time, -20% cooldown', { durationMult: 1.4, cooldownMult: 0.8 })
    ]
  },
  {
    id: 'nanoRepair',
    shortName: 'Nano Fix',
    name: 'Nano Swarm',
    description: 'Instantly restores Hull and Shield with a repair pulse.',
    cost: 1700,
    durationMs: 600,
    cooldownMs: 28000,
    keyHint: 'P4',
    accentColor: '#4ade80',
    tiers: [
      t(S[0], 'Bigger Patch', '+25% repair', { powerMult: 1.25 }),
      t(S[1], 'Shield Salve', '+20% repair, -10% cooldown', { powerMult: 1.2, cooldownMult: 0.9 }),
      t(S[2], 'Nano Flood', '+30% repair', { powerMult: 1.3 }),
      t(S[3], 'Fast Swarm', '-20% cooldown', { cooldownMult: 0.8 }),
      t(S[4], 'Deep Repair', '+35% repair', { powerMult: 1.35 }),
      t(S[5], 'Rebuild', '+50% repair, clears nearby shots', { powerMult: 1.5 })
    ]
  },
  {
    id: 'empBlast',
    shortName: 'EMP',
    name: 'EMP Nova',
    description: 'Blasts nearby foes and clears enemy shots around your ship.',
    cost: 1900,
    durationMs: 450,
    cooldownMs: 22000,
    keyHint: 'P3',
    accentColor: '#a855f7',
    unlockWave: 4,
    tiers: [
      t(S[0], 'Wide Pulse', '+20% radius', { radiusMult: 1.2 }),
      t(S[1], 'Hard Pulse', '+30% damage', { damageMult: 1.3 }),
      t(S[2], 'Twin Pulse', '+25% radius, -10% cooldown', { radiusMult: 1.25, cooldownMult: 0.9 }),
      t(S[3], 'Crush Pulse', '+40% damage', { damageMult: 1.4 }),
      t(S[4], 'Fast Nova', '-20% cooldown', { cooldownMult: 0.8 }),
      t(S[5], 'EMP Storm', '+40% radius, +40% damage', { radiusMult: 1.4, damageMult: 1.4 })
    ]
  },
  {
    id: 'phaseDash',
    shortName: 'Phase Dash',
    name: 'Phase Dash',
    description: 'Instantly shifts forward and becomes invulnerable for 1.2s.',
    cost: 3000,
    durationMs: 1200,
    cooldownMs: 12000,
    keyHint: 'P1',
    accentColor: '#67e8f9',
    unlockWave: 10,
    tiers: [
      t(A[0], 'Long Shift', '+25% dash distance', { powerMult: 1.25 }),
      t(A[1], 'Ghost Step', '+30% invulnerability', { durationMult: 1.3 }),
      t(A[2], 'Far Shift', '+30% dash distance', { powerMult: 1.3 }),
      t(A[3], 'Fast Step', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[4], 'Phase Storm', '+25% invulnerability', { durationMult: 1.25 }),
      t(A[5], 'Warp Master', '+50% distance, -25% cooldown', { powerMult: 1.5, cooldownMult: 0.75 })
    ]
  },
  {
    id: 'chronoField',
    shortName: 'Chrono',
    name: 'Chrono Field',
    description: 'Slows all enemies, turrets, and enemy bullets to 40% speed for 5s.',
    cost: 2600,
    durationMs: 5000,
    cooldownMs: 24000,
    keyHint: 'P2',
    accentColor: '#60a5fa',
    unlockWave: 6,
    tiers: [
      t(S[0], 'Deep Slow', '+15% slow strength', { powerMult: 1.15 }),
      t(S[1], 'Long Field', '+25% field time', { durationMult: 1.25 }),
      t(S[2], 'Wide Slow', '+20% slow strength', { powerMult: 1.2 }),
      t(S[3], 'Fast Field', '-15% cooldown', { cooldownMult: 0.85 }),
      t(S[4], 'Time Lock', '+20% slow strength', { powerMult: 1.2 }),
      t(S[5], 'Frozen Eternity', '+40% time, -20% cooldown', { durationMult: 1.4, cooldownMult: 0.8 })
    ]
  },
  {
    id: 'overdrive',
    shortName: 'Overdrive',
    name: 'Warp Overdrive',
    description: 'Boosts movement speed and fire rate sharply for 6s.',
    cost: 2900,
    durationMs: 6000,
    cooldownMs: 22000,
    keyHint: 'P1',
    accentColor: '#f59e0b',
    unlockWave: 8,
    tiers: [
      t(S[0], 'Hot Engine', '+10% speed and fire rate', { powerMult: 1.1 }),
      t(S[1], 'Long Burn', '+25% burn time', { durationMult: 1.25 }),
      t(S[2], 'War Engine', '+15% speed and fire rate', { powerMult: 1.15 }),
      t(S[3], 'Fast Burn', '-15% cooldown', { cooldownMult: 0.85 }),
      t(S[4], 'Overclock', '+20% speed and fire rate', { powerMult: 1.2 }),
      t(S[5], 'Warp Eternal', '+35% time, +25% power', { durationMult: 1.35, powerMult: 1.25 })
    ]
  },
  {
    id: 'bulletEater',
    shortName: 'Siphon',
    name: 'Aegis Siphon',
    description: 'Absorbs all enemy bullets on screen into Shield energy and a few coins.',
    cost: 3400,
    durationMs: 500,
    cooldownMs: 22000,
    keyHint: 'P3',
    accentColor: '#2dd4bf',
    unlockWave: 10,
    tiers: [
      t(A[0], 'Bigger Siphon', '+25% shield per shot', { powerMult: 1.25 }),
      t(A[1], 'Gold Siphon', '+20% coins per shot', { powerMult: 1.15 }),
      t(A[2], 'Deep Siphon', '+30% shield per shot', { powerMult: 1.3 }),
      t(A[3], 'Fast Siphon', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[4], 'Greedy Siphon', '+35% shield and coins', { powerMult: 1.35 }),
      t(A[5], 'Aegis Feast', '+50% shield, -20% cooldown', { powerMult: 1.5, cooldownMult: 0.8 })
    ]
  },
  {
    id: 'plasmaOrbital',
    shortName: 'Orbital',
    name: 'Orbital Drones',
    description: 'Deploys orbiting drones that auto-fire at enemies and bullets.',
    cost: 4200,
    durationMs: 6000,
    cooldownMs: 24000,
    keyHint: 'P2',
    accentColor: '#c084fc',
    unlockWave: 14,
    tiers: [
      t(S[0], 'Twin Feed', 'Shot rate and damage x2', { rateMult: 2, damageMult: 2 }),
      t(S[1], 'Second Drone', '+1 drone', { countAdd: 1 }),
      t(S[2], 'Third Drone', '+1 drone', { countAdd: 1 }),
      t(S[3], 'Crit Array', '+25% critical chance', { critChance: 0.25 }),
      t(S[4], 'Laser Drone', '+1 drone that fires lasers', { countAdd: 1, laser: true }),
      t(S[5], 'Extended Orbit', 'Duration 6s to 10s', { durationMult: 10 / 6 })
    ]
  },
  {
    id: 'gravityWell',
    shortName: 'Gravity',
    name: 'Gravity Well',
    description: 'Creates a gravity well that pulls enemies in and damages them for 6s.',
    cost: 4600,
    durationMs: 6000,
    cooldownMs: 26000,
    keyHint: 'P2',
    accentColor: '#818cf8',
    unlockWave: 16,
    tiers: [
      t(A[0], 'Wider Well', '+20% radius', { radiusMult: 1.2 }),
      t(A[1], 'Heavy Pull', '+30% damage', { damageMult: 1.3 }),
      t(A[2], 'Big Well', '+25% radius', { radiusMult: 1.25 }),
      t(A[3], 'Long Well', '+25% time', { durationMult: 1.25 }),
      t(A[4], 'Crush Well', '+40% damage', { damageMult: 1.4 }),
      t(A[5], 'Singularity', '+40% radius, +25% time', { radiusMult: 1.4, durationMult: 1.25 })
    ]
  },
  {
    id: 'missileBarrage',
    shortName: 'Seekers',
    name: 'Seeker Swarm',
    description: 'Launches homing micro-missiles that track enemies, turrets and bosses.',
    cost: 5000,
    durationMs: 900,
    cooldownMs: 24000,
    keyHint: 'P3',
    accentColor: '#10b981',
    unlockWave: 18,
    tiers: [
      t(A[0], 'Extra Pods', '+2 missiles', { countAdd: 2 }),
      t(A[1], 'Hot Warheads', '+25% damage', { damageMult: 1.25 }),
      t(A[2], 'Full Salvo', '+3 missiles', { countAdd: 3 }),
      t(A[3], 'Smart Seeker', '+15% critical chance', { critChance: 0.15 }),
      t(A[4], 'Fast Pods', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[5], 'Swarm Storm', '+4 missiles, +30% damage', { countAdd: 4, damageMult: 1.3 })
    ]
  },
  {
    id: 'starfallRain',
    shortName: 'Starfall',
    name: 'Starfall Rain',
    description: 'Calls down blazing meteor-plasma lances across the sector.',
    cost: 6500,
    durationMs: 1100,
    cooldownMs: 30000,
    keyHint: 'P1',
    accentColor: '#facc15',
    unlockWave: 24,
    tiers: [
      t(A[0], 'More Meteors', '+2 meteors', { countAdd: 2 }),
      t(A[1], 'Heavy Meteors', '+30% damage', { damageMult: 1.3 }),
      t(A[2], 'Wide Rain', '+3 meteors', { countAdd: 3 }),
      t(A[3], 'Burning Sky', '+20% critical chance', { critChance: 0.2 }),
      t(A[4], 'Fast Comets', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[5], 'Star Storm', '+4 meteors, +40% damage', { countAdd: 4, damageMult: 1.4 })
    ]
  },
  {
    id: 'piercingRounds',
    shortName: 'Rail Rounds',
    name: 'Rail Rounds',
    description: 'Your shots pierce every hull in a line for 7s. Great against columns.',
    cost: 2800,
    durationMs: 7000,
    cooldownMs: 24000,
    keyHint: 'P4',
    accentColor: '#c084fc',
    unlockWave: 12,
    tiers: [
      t(S[0], 'Hard Rounds', '+20% shot damage', { damageMult: 1.2 }),
      t(S[1], 'Long Rail', '+25% time', { durationMult: 1.25 }),
      t(S[2], 'Sharp Rounds', '+25% shot damage', { damageMult: 1.25 }),
      t(S[3], 'Fast Rail', '-15% cooldown', { cooldownMult: 0.85 }),
      t(S[4], 'Deep Rail', '+30% damage, +20% time', { damageMult: 1.3, durationMult: 1.2 }),
      t(S[5], 'Infinity Rail', '+40% shot damage', { damageMult: 1.4 })
    ]
  },
  {
    id: 'shieldSurge',
    shortName: 'Shield Surge',
    name: 'Shield Surge',
    description: 'Emergency pulse: instantly restores 60% of your shield.',
    cost: 2000,
    durationMs: 500,
    cooldownMs: 26000,
    keyHint: 'P4',
    accentColor: '#38bdf8',
    unlockWave: 8,
    tiers: [
      t(S[0], 'Bigger Surge', '+25% shield', { powerMult: 1.25 }),
      t(S[1], 'Fast Surge', '-15% cooldown', { cooldownMult: 0.85 }),
      t(S[2], 'Deep Surge', '+30% shield', { powerMult: 1.3 }),
      t(S[3], 'Twin Surge', '-15% cooldown', { cooldownMult: 0.85 }),
      t(S[4], 'Huge Surge', '+35% shield', { powerMult: 1.35 }),
      t(S[5], 'Full Aegis', '+50% shield, -25% cooldown', { powerMult: 1.5, cooldownMult: 0.75 })
    ]
  },
  {
    id: 'afterburner',
    shortName: 'Afterburn',
    name: 'Afterburner',
    description: 'Boosts your movement speed by 45% for 5s.',
    cost: 2400,
    durationMs: 5000,
    cooldownMs: 18000,
    keyHint: 'P2',
    accentColor: '#f59e0b',
    unlockWave: 10,
    tiers: [
      t(S[0], 'Hot Burn', '+15% speed', { powerMult: 1.15 }),
      t(S[1], 'Long Burn', '+30% time', { durationMult: 1.3 }),
      t(S[2], 'War Burn', '+15% speed', { powerMult: 1.15 }),
      t(S[3], 'Fast Burn', '-15% cooldown', { cooldownMult: 0.85 }),
      t(S[4], 'Afterglow', '+20% speed', { powerMult: 1.2 }),
      t(S[5], 'Comet Drive', '+35% time, +25% speed', { durationMult: 1.35, powerMult: 1.25 })
    ]
  },
  {
    id: 'fireBreath',
    shortName: 'Fire Breath',
    name: 'Fire Breath',
    description: 'Sets every round on fire for 9s. Hulls hit by a burning round take damage for 5s.',
    cost: 3600,
    durationMs: 9000,
    cooldownMs: 24000,
    keyHint: 'P1',
    accentColor: '#fb923c',
    unlockWave: 8,
    tiers: [
      t(A[0], 'Hotter Burn', '+30% burn damage', { powerMult: 1.3 }),
      t(A[1], 'Longer Burn', '+25% time', { durationMult: 1.25 }),
      t(A[2], 'Wildfire', '+30% burn damage', { powerMult: 1.3 }),
      t(A[3], 'Fast Fire', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[4], 'Inferno', '+40% burn damage', { powerMult: 1.4 }),
      t(A[5], 'Sun Breath', '+50% burn, +25% time', { powerMult: 1.5, durationMult: 1.25 })
    ]
  },
  {
    id: 'rearGuard',
    shortName: 'Aft Battery',
    name: 'Aft Battery',
    description: 'Links rear turrets to your hull. They fire behind you.',
    cost: 3400,
    durationMs: 8000,
    cooldownMs: 22000,
    keyHint: 'P4',
    accentColor: '#f472b6',
    unlockWave: 7,
    tiers: [
      t(A[0], 'Third Barrel', '+1 rear shot', { countAdd: 1 }),
      t(A[1], 'Hot Aft', '+25% damage', { damageMult: 1.25 }),
      t(A[2], 'Quad Aft', '+1 rear shot', { countAdd: 1 }),
      t(A[3], 'Long Aft', '+25% time', { durationMult: 1.25 }),
      t(A[4], 'Fast Aft', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[5], 'Rear Wall', '+2 rear shots, +30% damage', { countAdd: 2, damageMult: 1.3 })
    ]
  },
  {
    id: 'vampiricRounds',
    shortName: 'Vampiric',
    name: 'Vampiric Rounds',
    description: 'For 8s every kill repairs 3% of your hull.',
    cost: 3800,
    durationMs: 8000,
    cooldownMs: 26000,
    keyHint: 'P2',
    accentColor: '#e11d48',
    unlockWave: 11,
    tiers: [
      t(A[0], 'Bigger Bite', '+30% hull repair per kill', { powerMult: 1.3 }),
      t(A[1], 'Long Hunt', '+25% time', { durationMult: 1.25 }),
      t(A[2], 'Blood Frenzy', '+35% hull repair', { powerMult: 1.35 }),
      t(A[3], 'Fast Hunt', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[4], 'Crimson Feast', '+40% hull repair', { powerMult: 1.4 }),
      t(A[5], 'Eternal Hunger', '+50% repair, +25% time', { powerMult: 1.5, durationMult: 1.25 })
    ]
  },
  {
    id: 'minefield',
    shortName: 'Mines',
    name: 'Minefield',
    description: 'Drops proximity mines that blast hulls and enemy shots.',
    cost: 4000,
    durationMs: 9000,
    cooldownMs: 24000,
    keyHint: 'P3',
    accentColor: '#f59e0b',
    unlockWave: 13,
    tiers: [
      t(A[0], 'Extra Mine', '+1 mine', { countAdd: 1 }),
      t(A[1], 'Big Blast', '+25% blast radius', { radiusMult: 1.25 }),
      t(A[2], 'Third Mine', '+1 mine', { countAdd: 1 }),
      t(A[3], 'Hot Mines', '+35% damage', { damageMult: 1.35 }),
      t(A[4], 'Wide Blast', '+30% radius', { radiusMult: 1.3 }),
      t(A[5], 'Mine Storm', '+2 mines, +30% damage', { countAdd: 2, damageMult: 1.3 })
    ]
  },
  {
    id: 'charms',
    shortName: 'Charms',
    name: 'Warding Charms',
    description: 'Glowing charms orbit your hull and cut any hull they touch.',
    cost: 5200,
    durationMs: 8000,
    cooldownMs: 24000,
    keyHint: 'P1',
    accentColor: '#f472b6',
    unlockWave: 15,
    tiers: [
      t(A[0], 'Third Charm', '+1 charm', { countAdd: 1 }),
      t(A[1], 'Wide Orbit', '+25% orbit radius', { radiusMult: 1.25 }),
      t(A[2], 'Sharp Charms', '+35% contact damage', { damageMult: 1.35 }),
      t(A[3], 'Warding Orbit', 'Charms now destroy enemy shots'),
      t(A[4], 'Fourth Charm', '+1 charm, faster orbit', { countAdd: 1 }),
      t(A[5], 'Halo Storm', '+50% damage, +30% time', { damageMult: 1.5, durationMult: 1.3 })
    ]
  },
  {
    id: 'arcWeb',
    shortName: 'Arc Web',
    name: 'Arc Web',
    description:
      'Lightning leaps between hulls and burns a share of each target\'s health. Bosses take a bigger slice than your gun can.',
    cost: 7500,
    durationMs: 700,
    cooldownMs: 26000,
    keyHint: 'P3',
    accentColor: '#a3e635',
    unlockWave: 17,
    damageModel: 'percentMaxHp',
    percentMaxHp: 0.12,
    bossPercentFactor: 0.25,
    tiers: [
      t(A[0], 'Chain Two', '+1 jump', { countAdd: 1 }),
      t(A[1], 'Live Wire', '+25% health drain', { damageMult: 1.25 }),
      t(A[2], 'Forked Web', '+1 jump, +10% drain', { countAdd: 1, damageMult: 1.1 }),
      t(A[3], 'Static Lock', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[4], 'Chain Four', '+2 jumps', { countAdd: 2 }),
      t(A[5], 'Thunder Crown', '+40% drain, +1 jump', { damageMult: 1.4, countAdd: 1 })
    ]
  },
  {
    id: 'eventHorizon',
    shortName: 'Horizon',
    name: 'Event Horizon',
    description:
      'Collapses a point in space. Every hull inside loses a share of its health and all enemy fire is eaten.',
    cost: 9000,
    durationMs: 1400,
    cooldownMs: 32000,
    keyHint: 'P2',
    accentColor: '#8b5cf6',
    unlockWave: 26,
    damageModel: 'percentMaxHp',
    percentMaxHp: 0.22,
    bossPercentFactor: 0.3,
    tiers: [
      t(A[0], 'Wider Collapse', '+25% radius', { radiusMult: 1.25 }),
      t(A[1], 'Deep Pull', '+25% health drain', { damageMult: 1.25 }),
      t(A[2], 'Heavy Core', '+30% radius', { radiusMult: 1.3 }),
      t(A[3], 'Fast Collapse', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[4], 'Crush Point', '+35% health drain', { damageMult: 1.35 }),
      t(A[5], 'Final Singularity', '+50% radius, +25% drain', { radiusMult: 1.5, damageMult: 1.25 })
    ]
  },
  {
    id: 'voidTether',
    shortName: 'Tether',
    name: 'Void Tether',
    description:
      'Latches a drain beam onto the toughest target, burning its health and feeding your shield. Bosses are always picked first.',
    cost: 11000,
    durationMs: 6000,
    cooldownMs: 28000,
    keyHint: 'P4',
    accentColor: '#2dd4bf',
    unlockWave: 30,
    damageModel: 'percentMaxHp',
    percentMaxHp: 0.03,
    bossPercentFactor: 0.12,
    tiers: [
      t(A[0], 'Long Tether', '+25% tether time', { durationMult: 1.25 }),
      t(A[1], 'Deep Drain', '+30% health drain', { damageMult: 1.3 }),
      t(A[2], 'Shield Feast', '+25% shield return', { powerMult: 1.25 }),
      t(A[3], 'Fast Lock', '-20% cooldown', { cooldownMult: 0.8 }),
      t(A[4], 'Crimson Drain', '+35% health drain', { damageMult: 1.35 }),
      t(A[5], 'Eternal Tether', '+50% drain, +30% time', { damageMult: 1.5, durationMult: 1.3 })
    ]
  },
  {
    id: 'nuke',
    shortName: 'NUKE',
    name: 'NUKE',
    description: 'Ultimate. Chain explosions that kill every normal hull and batter bosses.',
    cost: 90000,
    durationMs: 5000,
    cooldownMs: 90000,
    keyHint: 'ULT',
    accentColor: '#facc15',
    unlockWave: 12,
    tiers: [
      t(N[0], 'Bigger Sun', '+4% boss damage, +25% fallout size', { radiusMult: 1.25 }),
      t(N[1], 'Long Chain', '+0.8s chain, +3s fallout'),
      t(N[2], 'Deep Fallout', '+3s fallout, +25% size', { radiusMult: 1.25 }),
      t(N[3], 'Final Sun', '+8% boss damage, +0.8s chain')
    ]
  }
];

/** Shared NUKE level curve, used by combat and by the shop card. */
export function getNukeLevelValues(rawLevel: number): {
  level: number;
  bossSlice: number;
  chainMs: number;
  falloutMs: number;
} {
  const level = Math.max(1, Math.min(5, Math.floor(rawLevel)));
  return {
    level,
    bossSlice: Math.min(0.4, 0.2 + (level - 1) * 0.04 + (level >= 5 ? 0.04 : 0)),
    chainMs: 5000 + (level - 1) * 800,
    falloutMs: 18000 + (level - 1) * 3000
  };
}

export interface AbilityLevelStats {
  level: number;
  maxLevel: number;
  damageMult: number;
  rateMult: number;
  durationMult: number;
  cooldownMult: number;
  radiusMult: number;
  countAdd: number;
  critChance: number;
  powerMult: number;
  laser: boolean;
  /** Effective share of max health for percent-health powers. 0 = flat. */
  percentMaxHp: number;
  /** Boss share of that percent. */
  bossPercentFactor: number;
}

export function getAbilityConfig(id: AbilityId): AbilityConfig {
  return ABILITIES.find((a) => a.id === id) ?? ABILITIES[0];
}

export function getAbilityMaxLevel(cfg: AbilityConfig): number {
  return 1 + (cfg.tiers?.length ?? 0);
}

/** Cost of the next level. 0 means the power is maxed. */
export function getAbilityUpgradeCost(cfg: AbilityConfig, currentLevel: number): number {
  const max = getAbilityMaxLevel(cfg);
  if (currentLevel >= max) return 0;
  const tier = cfg.tiers?.[Math.max(0, currentLevel - 1)];
  return tier?.cost ?? 0;
}

/** The tier that the next purchase unlocks. */
export function getAbilityNextTier(cfg: AbilityConfig, currentLevel: number): AbilityTier | null {
  if (currentLevel >= getAbilityMaxLevel(cfg)) return null;
  return cfg.tiers?.[Math.max(0, currentLevel - 1)] ?? null;
}

/**
 * Adds every tier up to `level` into one set of multipliers.
 * Level 1 has no tiers and returns neutral values.
 */
export function getAbilityLevelStats(id: AbilityId, rawLevel: number): AbilityLevelStats {
  const cfg = getAbilityConfig(id);
  const maxLevel = getAbilityMaxLevel(cfg);
  const level = Math.max(1, Math.min(maxLevel, Math.floor(Number.isFinite(rawLevel) ? rawLevel : 1)));
  const stats: AbilityLevelStats = {
    level,
    maxLevel,
    damageMult: 1,
    rateMult: 1,
    durationMult: 1,
    cooldownMult: 1,
    radiusMult: 1,
    countAdd: 0,
    critChance: 0,
    powerMult: 1,
    laser: false,
    percentMaxHp: 0,
    bossPercentFactor: 1
  };

  for (let i = 0; i < level - 1; i++) {
    const tier = cfg.tiers?.[i];
    if (!tier) break;
    stats.damageMult *= tier.damageMult ?? 1;
    stats.rateMult *= tier.rateMult ?? 1;
    stats.durationMult *= tier.durationMult ?? 1;
    stats.cooldownMult *= tier.cooldownMult ?? 1;
    stats.radiusMult *= tier.radiusMult ?? 1;
    stats.countAdd += tier.countAdd ?? 0;
    stats.critChance += tier.critChance ?? 0;
    stats.powerMult *= tier.powerMult ?? 1;
    if (tier.laser) stats.laser = true;
  }

  if (cfg.damageModel === 'percentMaxHp') {
    stats.percentMaxHp = (cfg.percentMaxHp ?? 0) * stats.damageMult;
    stats.bossPercentFactor = cfg.bossPercentFactor ?? 0.3;
  }

  return stats;
}
