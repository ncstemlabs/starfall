import Phaser from 'phaser';
import { soundEngine } from '../../audio/soundEngine';
import { BALANCE, calculateReviveCost } from '../../config/balance';
import { evaluateAchievements } from '../../data/achievements';
import {
  getAbilityConfig,
  getAbilityLevelStats,
  getNukeLevelValues
} from '../../data/abilities';
import { getBossForWave } from '../../data/bosses';
import { getCosmeticById } from '../../data/cosmetics';
import { getBulletTint } from '../../data/bulletTints';
import { getDailyForDate, type DailyModifier } from '../../data/dailies';
import { getProjectileById } from '../../data/projectiles';
import { getShipById } from '../../data/ships';
import { getTrailById } from '../../data/trails';
import { getUpgradeConfig } from '../../data/upgrades';
import { saveManager } from '../../storage/saveManager';
import {
  AbilityId,
  ActivePowerUpState,
  BossConfig,
  ChallengeKind,
  ControlAction,
  EnemyConfig,
  EnemyTypeId,
  GameMode,
  PowerUpType,
  RunSummary,
  TrainingConfig,
  TurretTypeId
} from '../../types/game';
import { getSectorDef, isSectorBossWave, ADVENTURE_WAVES_PER_SECTOR } from '../../data/adventure';
import { BOSSES } from '../../data/bosses';
import { ANCIENT_HULLS } from '../../data/enemies';
import { Hazards } from '../systems/Hazards';
import { EndingSequence } from './EndingSequence';
import {
  bossRushBoss,
  bossRushCount,
  challengeChance,
  challengesAllowed,
  modeWaveRules
} from './GameModes';
import {
  BOSS_RUSH_BONUS_STATS,
  BOSS_RUSH_WAVE_HEAL,
  HARDCORE_BOSS_HP_MULT,
  TIME_ATTACK_MS
} from './modeConstants';
import { ENEMIES } from '../../data/enemies';
import { ABILITY_ICONS, POWERUP_ICONS, UI_ICONS } from '../../ui/icons';
import {
  FULLSCREEN_ICONS,
  isFullscreen,
  subscribeFullscreen,
  toggleFullscreen
} from '../../ui/fullscreen';
import { BOSS_ABILITY_NAMES, BossAbilityId, ROMAN } from '../../data/bossKits';
import { formatKeyLabel } from '../../ui/keyLabels';
import { getShipCosmeticTextureKey } from '../art/pixelTextures';
import { Boss, BossPhaseChange } from '../entities/Boss';
import { Enemy, EnemyShotRequest } from '../entities/Enemy';
import { PlayerShip } from '../entities/PlayerShip';
import { PowerUpDrop } from '../entities/PowerUpDrop';
import { Projectile } from '../entities/Projectile';
import { Turret, TurretLaserHitCheck, TurretShotRequest } from '../entities/Turret';
import { BossSpecialSet } from '../entities/BossSpecials';
import { AbilityController } from '../systems/AbilityController';
import { BackgroundRenderer } from '../systems/BackgroundRenderer';
import { ObjectPool } from '../systems/ObjectPool';
import { percentBossDamage, percentHullDamage, percentTurretDamage } from '../systems/percentDamage';
import { FormationKind, WaveManager } from '../systems/WaveManager';
import { Announcer } from '../../ui/Announcer';
import { isSuperbossMilestone, SUPERBOSS } from '../../data/superboss';

interface CoinPickup {
  sprite: Phaser.GameObjects.Sprite;
  active: boolean;
  value: number;
  vy: number;
}

interface ParticleItem {
  rect: Phaser.GameObjects.Rectangle;
  active: boolean;
  vx: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface HudElements {
  wave: HTMLElement;
  waveBadge: HTMLElement;
  remaining: HTMLElement;
  coins: HTMLElement;
  hpLabel: HTMLElement;
  hpFill: HTMLElement;
  shdLabel: HTMLElement;
  shdFill: HTMLElement;
  powerUps: HTMLElement;
  bossBox: HTMLElement;
  bossTitle: HTMLElement;
  bossFill: HTMLElement;
  announce: HTMLElement;
  modalHost: HTMLElement;
  countdownEl: HTMLElement | null;
  scoreEl: HTMLElement | null;
  bossExtra: HTMLElement | null;
  abilityBtns: {
    btn: HTMLButtonElement;
    status: HTMLElement;
    lastClass: string;
    lastStatus: string;
  }[];
}

const POWERUP_META: Record<PowerUpType, { label: string; cls: string }> = {
  healthCell: { label: 'REPAIR', cls: 'chip-green' },
  shieldCell: { label: 'SHIELD', cls: 'chip-cyan' },
  rapidFire: { label: 'RAPID', cls: 'chip-gold' },
  damageBoost: { label: 'DMG+', cls: 'chip-red' },
  coinMagnet: { label: 'MAGNET', cls: 'chip-purple' },
  overcharge: { label: 'OVER', cls: 'chip-orange' },
  timeSlow: { label: 'SLOW', cls: 'chip-cyan' },
  armorBoost: { label: 'ARMOR', cls: 'chip-green' }
};

const SLOT_KEYS = ['SPC', 'SHF', 'ALT', '4', '5', '6'] as const;
const SLOT_ACTIONS = ['ability1', 'ability2', 'ability3', 'ability4', 'ability5', 'ability6'] as const;

const CHALLENGE_KINDS: ChallengeKind[] = [
  'swarm',
  'ironclad',
  'velocity',
  'blackout',
  'overdrive',
  'ambush',
  'eliteSquad'
];

const CHALLENGE_INFO: Record<ChallengeKind, { title: string; subtitle: string; color: string }> = {
  swarm: {
    title: 'SWARM INCOMING',
    subtitle: 'Hostile count doubling. Hold the line.',
    color: '#f97316'
  },
  ironclad: {
    title: 'IRONCLAD INCOMING',
    subtitle: 'Enemy hulls are reinforced with heavy armor.',
    color: '#94a3b8'
  },
  velocity: {
    title: 'VELOCITY INCOMING',
    subtitle: 'Hostiles are moving at attack speed.',
    color: '#22d3ee'
  },
  blackout: {
    title: 'BLACKOUT',
    subtitle: 'Sensor visibility reduced. Threat markers active.',
    color: '#a855f7'
  },
  overdrive: {
    title: 'OVERDRIVE INCOMING',
    subtitle: 'Hostile weapons are firing at maximum rate.',
    color: '#ef4444'
  },
  ambush: {
    title: 'AMBUSH INCOMING',
    subtitle: 'Coordinated formations detected on all vectors.',
    color: '#facc15'
  },
  eliteSquad: {
    title: 'ELITE SQUAD INCOMING',
    subtitle: 'Praetor-class hunters deployed. High-value targets.',
    color: '#2dd4bf'
  }
};

interface RadiationZone {
  x: number;
  y: number;
  radius: number;
  remainingMs: number;
  tickMs: number;
  circle: Phaser.GameObjects.Arc;
}

interface GravityWell {
  x: number;
  y: number;
  radius: number;
  remainingMs: number;
  tickMs: number;
  circle: Phaser.GameObjects.Arc;
}

/** One live boss in the encounter, with its own cooldowns and summon ownership. */
interface BossRuntime {
  boss: Boss;
  /** Unique token. Minions and summoned bosses store it as their owner. */
  token: number;
  /** Token of the boss that summoned this one, or null for encounter bosses. */
  ownerToken: number | null;
  timerMs: number;
  abilityStep: number;
  superboss: boolean;
  turretTimerMs: number;
  summonTimerMs: number;
  phase4Boost: boolean;
  phase5Applied: boolean;
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

export class GameScene extends Phaser.Scene {
  private bg!: BackgroundRenderer;
  private player!: PlayerShip;
  private waveMgr!: WaveManager;
  private abilities!: AbilityController;

  private playerBullets!: ObjectPool<Projectile>;
  private enemyBullets!: ObjectPool<Projectile>;
  private enemies!: ObjectPool<Enemy>;
  private turrets!: ObjectPool<Turret>;
  private bossSpecials!: BossSpecialSet;
  private taKills: Record<string, number> = {};
  private taDamageDealt = 0;
  private taDamageReceived = 0;
  private taCombo = 0;
  private taBestCombo = 0;
  private taComboMs = 0;
  private storyOpen = false;
  private previousBestScore = 0;
  private bulletTintHex: number | null = null;
  private supportPulseMs = 0;
  private abilityLockMs = 0;
  private bossGuardsAlive = 0;
  private fractureTickMs = 0;
  private diedOnBoss = false;
  private powerUps!: ObjectPool<PowerUpDrop>;
  private coinsPool: CoinPickup[] = [];
  private particlesPool: ParticleItem[] = [];

  private boss: Boss | null = null;
  private bossRuntimes: BossRuntime[] = [];
  private bossTokenSeq = 1;
  private taSpawnTimerMs = 0;
  private taEscaped = 0;
  private lastSuperWave = -1;
  private announcer: Announcer | null = null;
  private pendingAnnouncements: { title: string; body: string; accent: string; ttlMs: number }[] = [];
  private activePowerUps: ActivePowerUpState[] = [];

  // Player velocity (used by enemy aim prediction) and custom key bindings
  private playerVx = 0;
  private playerVy = 0;
  private lastPlayerX = Number.NaN;
  private lastPlayerY = Number.NaN;
  private bindings = saveManager.getState().settings.keyBindings;
  private pressedKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private keyupGuard: ((e: KeyboardEvent) => void) | null = null;
  private blurGuard: (() => void) | null = null;
  private shockwaveRing: Phaser.GameObjects.Arc | null = null;
  private shockwaveTimerMs = 0;
  private shockwaveMaxMs = 360;

  // Orbital drones (for plasmaOrbital ability)
  private droneSprites: Phaser.GameObjects.Sprite[] = [];
  private droneAngle = 0;
  private droneFireMs = 0;

  // Warding Charms (charms ability): spinning contact damage.
  private charmSprites: Phaser.GameObjects.Sprite[] = [];
  private charmAngle = 0;
  private charmTickMs = 0;

  // Void Tether (voidTether ability): a drain beam on the toughest target.
  private tetherGfx: Phaser.GameObjects.Graphics | null = null;
  private tetherTarget: Enemy | Boss | null = null;
  private tetherIsBoss = false;
  private tetherRemainingMs = 0;
  private tetherTickMs = 0;

  /** Power level per equipped ability, copied from the save at run start. */
  private abilityLevels: Partial<Record<AbilityId, number>> = {};
  private fullscreenUnsub: (() => void) | null = null;

  // Continuous player Solar Lance laser beam
  private playerLaserGfx: Phaser.GameObjects.Graphics | null = null;
  private playerLaserTickMs = 0;

  // Run mode & training
  private mode: GameMode = 'classic';
  private incomingTraining: TrainingConfig | null = null;
  private incomingAdventure: { sector: number; wave: number } | null = null;

  // Mode state
  private timeAttackRemainingMs = TIME_ATTACK_MS;
  private lastTimerSecond = -1;
  private runScore = 0;
  private bossQueue: { cfg: BossConfig; hpMult: number; shieldMult: number; delayMs: number }[] = [];
  private bossSpawnDelayMs = 0;
  private bossWaveTotal = 1;
  private sector = 1;
  private adventureWave = 1;
  private adventureCleared = false;
  private hazards: Hazards | null = null;
  private sectorSummonTimerMs = 2600;
  private aimSlowMs = 0;
  private get trainingConfig(): TrainingConfig | null {
    return this.incomingTraining;
  }
  private trainingSpawnTimerMs = 0;
  private trainingBossSpawned = false;

  // Challenge waves
  private challengeOffer: ChallengeKind | null = null;
  private challengeWarningMs = 0;
  private activeChallenge: ChallengeKind | null = null;
  private challengeBannerMs = 0;
  private challengeOverlay: Phaser.GameObjects.Rectangle | null = null;
  private challengeMarkers: Phaser.GameObjects.Graphics | null = null;
  private challengeRewardMult = 1;
  private enemyArmorMult = 1;

  // Daily modifier snapshot for this run
  private dailyActive = false;
  private dailyModifier: DailyModifier = 'none';

  // NUKE fallout & gravity well
  private falloutZones: RadiationZone[] = [];
  private falloutTimeMs = 0;
  private gravityWells: GravityWell[] = [];
  private nukeFlashEl: HTMLElement | null = null;
  /** Five second chain detonation window after a NUKE. */
  private nukeChainMs = 0;
  private nukeChainTickMs = 0;
  /** Fire Breath damage-over-time on bosses. */
  private bossBurns = new Map<Boss, { remainingMs: number; tickMs: number; damage: number }>();

  // Turret spawn cadence
  private turretSpawnTimerMs = 4800;

  // Upgrade cached combat modifiers
  private critChance = 0;
  private critMultiplier = 2;
  private bulletBusterMult = 1;
  private mines: { sprite: Phaser.GameObjects.Arc; remainingMs: number; armMs: number }[] = [];
  private visibilityHandler: (() => void) | null = null;
  private passiveMagnetRadius = 0;

  private runCoinsEarned = 0;
  private runEnemiesDefeated = 0;
  private runBossesDefeated = 0;
  private runDurationMs = 0;
  private creditedPlaytimeSec = 0;
  private reviveUsed = false;
  private isPaused = false;
  private isGameOver = false;
  private waveTransitionTimerMs = 0;
  private wavePulseTimerMs = 0;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    Z: Phaser.Input.Keyboard.Key;
    J: Phaser.Input.Keyboard.Key;
    ENTER: Phaser.Input.Keyboard.Key;
    ESC: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
    ALT: Phaser.Input.Keyboard.Key;
    ONE: Phaser.Input.Keyboard.Key;
    TWO: Phaser.Input.Keyboard.Key;
    THREE: Phaser.Input.Keyboard.Key;
    FOUR: Phaser.Input.Keyboard.Key;
    FIVE: Phaser.Input.Keyboard.Key;
    SIX: Phaser.Input.Keyboard.Key;
  };
  private keydownGuard: ((e: KeyboardEvent) => void) | null = null;

  private pointerActive = false;
  private activePointerId: number | null = null;
  private pointerTargetX: number | null = null;
  private pointerTargetY: number | null = null;

  private hudRoot!: HTMLDivElement;
  private hudEls: HudElements | null = null;
  private renderedModalMode: 'none' | 'paused' | 'gameover' | 'timeUp' | 'sectorClear' = 'none';
  private lastHudWave = -1;
  private lastHudRemaining = -1;
  private lastHudCoins = -1;
  private lastHudHpText = '';
  private lastHudHpPct = -1;
  private lastHudShdText = '';
  private lastHudShdPct = -1;
  private lastHudBossKey = '';
  private lastHudBossPct = -1;
  private lastHudPowerUpSig = '';
  private lastChronoOn = false;

  constructor() {
    super({ key: 'GameScene' });
  }

  public init(data?: {
    mode?: GameMode;
    training?: TrainingConfig;
    adventure?: { sector: number; wave: number };
  }): void {
    const mode = data?.mode ?? 'classic';
    this.mode = (['classic', 'timeAttack', 'bossRush', 'adventure', 'hardcore', 'training'] as GameMode[]).includes(mode)
      ? mode
      : 'classic';
    this.incomingTraining = data?.training ?? null;
    this.incomingAdventure = data?.adventure ?? null;
  }

  public create(): void {
    const { width, height } = this.scale;
    if (this.mode === 'classic') saveManager.ensureDailyFresh();
    const state = saveManager.getState();
    this.cameras.main.fadeIn(180, 2, 4, 14);
    this.aimSlowMs = 0;
    this.lastTimerSecond = -1;

    this.runCoinsEarned = 0;
    this.runEnemiesDefeated = 0;
    this.runBossesDefeated = 0;
    this.runDurationMs = 0;
    this.creditedPlaytimeSec = 0;
    this.runScore = 0;
    this.previousBestScore = state.modeRecords[this.mode]?.bestScore ?? 0;
    this.reviveUsed = false;
    this.isPaused = false;
    this.isGameOver = false;
    this.waveTransitionTimerMs = 0;
    this.wavePulseTimerMs = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.lastPlayerX = Number.NaN;
    this.lastPlayerY = Number.NaN;
    this.bindings = state.settings.keyBindings;
    this.pressedKeys.clear();
    this.justPressedKeys.clear();
    this.turretSpawnTimerMs = 4600;
    this.activePowerUps = [];
    for (const rt of this.bossRuntimes) rt.boss.destroy();
    this.bossRuntimes = [];
    this.bossTokenSeq = 1;
    this.taSpawnTimerMs = 0;
    this.taEscaped = 0;
    this.lastSuperWave = -1;
    this.boss = null;
    this.pointerActive = false;
    this.activePointerId = null;
    this.pointerTargetX = null;
    this.pointerTargetY = null;
    this.renderedModalMode = 'none';
    this.lastHudWave = -1;
    this.lastHudRemaining = -1;
    this.lastHudCoins = -1;
    this.lastHudHpText = '';
    this.lastHudHpPct = -1;
    this.lastHudShdText = '';
    this.lastHudShdPct = -1;
    this.lastHudBossKey = '';
    this.lastHudBossPct = -1;
    this.lastHudPowerUpSig = '';
        this.lastChronoOn = false;
    this.challengeOffer = null;
    this.challengeWarningMs = 0;
    this.activeChallenge = null;
    this.challengeBannerMs = 0;
    this.challengeOverlay = null;
    this.challengeMarkers = null;
    this.challengeRewardMult = 1;
    this.enemyArmorMult = 1;
    this.falloutZones.forEach((z) => z.circle.destroy());
    this.falloutZones = [];
    this.falloutTimeMs = 0;
    this.gravityWells.forEach((w) => w.circle.destroy());
    this.gravityWells = [];
    this.nukeFlashEl = null;
    this.trainingSpawnTimerMs = 0;
    this.trainingBossSpawned = false;
    this.timeAttackRemainingMs = TIME_ATTACK_MS;
    this.bossQueue = [];
    this.bossSpawnDelayMs = 0;
    this.bossWaveTotal = 1;
    this.adventureCleared = false;
    this.taKills = {};
    this.taDamageDealt = 0;
    this.taDamageReceived = 0;
    this.taCombo = 0;
    this.taBestCombo = 0;
    this.taComboMs = 0;
    this.hazards?.clear();
    this.hazards = null;
    if (this.mode === 'adventure' || this.incomingAdventure) this.initAdventureRun();

    const isTraining = this.mode === 'training';
    if (!isTraining) {
      state.stats.totalRunsPlayed += 1;
      state.stats.shipUsage[state.selectedShipId] =
        (state.stats.shipUsage[state.selectedShipId] ?? 0) + 1;
      saveManager.persist(state);
    }

    this.dailyActive = false;
    this.dailyModifier = 'none';
    if (!isTraining && !state.daily.claimed) {
      const dailyDef = getDailyForDate(state.daily.dateKey);
      if (this.getDailyProgressValue(dailyDef.goal) < dailyDef.target) {
        this.dailyActive = true;
        this.dailyModifier = dailyDef.modifier;
      }
    }

    const tintDef = getBulletTint(isTraining && this.incomingTraining ? 'standard' : state.selectedBulletTint);
    this.bulletTintHex = tintDef.color ? parseInt(tintDef.color.replace('#', ''), 16) : null;
    soundEngine.configure(state.settings);
    soundEngine.setModeForGame(this.mode);
    soundEngine.setMusicMode('combat');

    this.bg = new BackgroundRenderer(this, width, height);

    const activeShipId = isTraining && this.incomingTraining ? this.incomingTraining.shipId : state.selectedShipId;
    const shipCfg = getShipById(activeShipId);
    const cosCfg = getCosmeticById(state.selectedCosmeticId);

    const hpUp = getUpgradeConfig('maxHealth');
    const shUp = getUpgradeConfig('maxShield');
    const dmgUp = getUpgradeConfig('weaponDamage');
    const spdUp = getUpgradeConfig('firingSpeed');
    const movUp = getUpgradeConfig('moveSpeed');
    const shRegenUp = getUpgradeConfig('shieldRegen');
    const critUp = getUpgradeConfig('critChance');
    const cdUp = getUpgradeConfig('abilityCooldown');
    const durUp = getUpgradeConfig('abilityDuration');
    const critDmgUp = getUpgradeConfig('critDamage');
    const flakUp = getUpgradeConfig('bulletBuster');
    const magUp = getUpgradeConfig('magnetRange');

    let maxHp = shipCfg.baseHp + state.upgrades.maxHealth * hpUp.perLevelValue;
    if (this.dailyModifier === 'fragileHull') maxHp = Math.round(maxHp * 0.85);
    if (this.mode === 'bossRush') maxHp += BOSS_RUSH_BONUS_STATS;
    let maxShield = shipCfg.baseShield + state.upgrades.maxShield * shUp.perLevelValue;
    if (this.mode === 'bossRush') maxShield += BOSS_RUSH_BONUS_STATS;
    const shieldRedUp = getUpgradeConfig('shieldReduction');
    const totalShieldReduction = Math.min(
      0.7,
      shipCfg.shieldReduction + (state.upgrades.shieldReduction ?? 0) * (shieldRedUp.perLevelValue / 100)
    );
    const damage = shipCfg.damage + state.upgrades.weaponDamage * dmgUp.perLevelValue;
    const fireRateMult = 1 + state.upgrades.firingSpeed * (spdUp.perLevelValue / 100);
    const fireIntervalMs = shipCfg.fireIntervalMs / fireRateMult;
    const moveSpeed = shipCfg.moveSpeed + state.upgrades.moveSpeed * movUp.perLevelValue;
    const shieldRegenBase = (state.upgrades.shieldRegen ?? 0) * shRegenUp.perLevelValue;
    // Boss Rush has double the normal health regeneration.
    const shieldRegenPerSec = this.mode === 'bossRush' ? shieldRegenBase + 1.2 : shieldRegenBase;

    this.critChance = Math.min(0.4, ((state.upgrades.critChance ?? 0) * critUp.perLevelValue) / 100);
    this.critMultiplier = 2 + ((state.upgrades.critDamage ?? 0) * critDmgUp.perLevelValue) / 100;
    this.bulletBusterMult = 1 + ((state.upgrades.bulletBuster ?? 0) * flakUp.perLevelValue) / 100;
    this.passiveMagnetRadius = (state.upgrades.magnetRange ?? 0) * magUp.perLevelValue;
    const cooldownScale = Math.max(
      0.62,
      1 - ((state.upgrades.abilityCooldown ?? 0) * cdUp.perLevelValue) / 100
    );
    const durationScale = 1 + ((state.upgrades.abilityDuration ?? 0) * durUp.perLevelValue) / 100;
    const trail = getTrailById(state.selectedTrailId);

    this.player = new PlayerShip(
      this,
      width * 0.5,
      height - 110,
      shipCfg,
      maxHp,
      maxShield,
      moveSpeed,
      damage,
      fireIntervalMs,
      shieldRegenPerSec,
      totalShieldReduction
    );
    const shipTexKey = getShipCosmeticTextureKey(this, shipCfg, cosCfg);
    this.player.sprite.setTexture(shipTexKey);
    this.player.sprite.clearTint();
    this.player.setThrusterColor(trail.color);
    this.player.setThrusterStyle(trail.size, trail.length);

    this.playerLaserGfx = this.add.graphics().setDepth(11);
    this.playerLaserTickMs = 0;

    this.shockwaveRing = this.add
      .circle(-200, -200, 20, 0xa855f7, 0.08)
      .setStrokeStyle(3, 0xc084fc, 0.9)
      .setDepth(13)
      .setVisible(false);
    this.shockwaveTimerMs = 0;

    this.droneSprites = Array.from({ length: 4 }, () =>
      this.add.sprite(-100, -100, 'orbital_drone').setDepth(11).setVisible(false)
    );
    this.droneAngle = 0;
    this.droneFireMs = 0;

    this.charmSprites = Array.from({ length: 4 }, () =>
      this.add.sprite(-100, -100, 'charm_orb').setDepth(12).setVisible(false)
    );
    this.charmAngle = 0;
    this.charmTickMs = 0;

    this.tetherGfx = this.add.graphics().setDepth(11);
    this.tetherTarget = null;
    this.tetherIsBoss = false;
    this.tetherRemainingMs = 0;
    this.tetherTickMs = 0;

    this.playerBullets = new ObjectPool<Projectile>(
      () => new Projectile(this),
      28,
      BALANCE.MAX_PLAYER_BULLETS
    );
    this.enemyBullets = new ObjectPool<Projectile>(
      () => new Projectile(this),
      32,
      BALANCE.MAX_ENEMY_BULLETS
    );
    this.enemies = new ObjectPool<Enemy>(() => new Enemy(this), 14, 30);
    this.turrets = new ObjectPool<Turret>(() => new Turret(this), 3, 4);
    this.bossSpecials = new BossSpecialSet(this, {
      onRiftShot: (x, y, angle, damage) => {
        if (x < 0) return;
        this.enemyBullets.acquire(
          x,
          y,
          Math.cos(angle) * 300,
          Math.sin(angle) * 300,
          damage,
          false,
          'proj_enemy',
          undefined,
          false,
          undefined,
          undefined,
          Math.round(16 * Math.min(2.2, 1 + (this.waveMgr.currentWave - 1) * 0.06)),
          false
        );
      },
      onBurst: (x, y, color) => this.spawnBurst(x, y, color, 8),
      onToast: (title, body, accent) => this.showChallengeBanner(title, body, 3000, accent)
    });
    this.powerUps = new ObjectPool<PowerUpDrop>(
      () => new PowerUpDrop(this),
      4,
      BALANCE.MAX_POWERUPS_ON_SCREEN
    );

    this.initCoinsAndParticles();

    const runEquipped = isTraining && this.incomingTraining
      ? this.incomingTraining.abilities
      : state.equippedAbilities;
    if (this.mode === 'adventure') this.initHazards();
    this.abilityLevels = { ...state.abilityLevels };
    this.abilities = new AbilityController(
      runEquipped.slice(0, Math.max(1, shipCfg.abilitySlots)),
      cooldownScale,
      durationScale,
      this.abilityLevels
    );
    this.waveMgr = new WaveManager();
    if (isTraining) {
      this.startTrainingArena();
    } else if (this.mode === 'adventure') {
      this.beginAdventureWave(this.adventureWave);
    } else {
      this.beginWave(1);
    }

    this.setupInputs();
    this.createHudOverlay();

    // Quality of life: leaving the tab pauses the run instead of letting the
    // ship die in the background.
    this.visibilityHandler = () => {
      if (document.visibilityState === 'hidden' && !this.isPaused && !this.isGameOver) {
        this.togglePause();
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);

    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.bg?.resize(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', onResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', onResize);
      this.cleanupScene();
    });
  }

  private initCoinsAndParticles(): void {
    this.coinsPool = [];
    for (let i = 0; i < BALANCE.MAX_COINS_ON_SCREEN; i++) {
      const sprite = this.add.sprite(-120, -120, 'coin_token').setDepth(7).setVisible(false);
      this.coinsPool.push({ sprite, active: false, value: 5, vy: 110 });
    }

    this.particlesPool = [];
    for (let i = 0; i < BALANCE.MAX_PARTICLES; i++) {
      const rect = this.add.rectangle(-120, -120, 4, 4, 0xffffff, 1).setDepth(12).setVisible(false);
      this.particlesPool.push({
        rect,
        active: false,
        vx: 0,
        vy: 0,
        lifeMs: 0,
        maxLifeMs: 300
      });
    }
  }

  private setupInputs(): void {
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        Z: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Z),
        J: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J),
        ENTER: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
        ESC: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        SHIFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
        ALT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ALT),
        ONE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
        TWO: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
        THREE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
        FOUR: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR),
        FIVE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FIVE),
        SIX: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SIX)
      };
    }

    // Track bound keys directly so custom bindings work with any key code.
    this.keydownGuard = (e: KeyboardEvent) => {
      soundEngine.unlock();
      // F toggles fullscreen in every mode and on every device. A bound key or
      // a key repeat never fights the player's own controls.
      if (
        e.code === 'KeyF' &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !Object.values(this.bindings).includes('KeyF')
      ) {
        void toggleFullscreen();
      }
      this.pressedKeys.add(e.code);
      this.justPressedKeys.add(e.code);
      const isBound = Object.values(this.bindings).includes(e.code);
      if ((isBound || e.code.startsWith('Alt')) && !this.isPaused && !this.isGameOver) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', this.keydownGuard, { passive: false });

    this.keyupGuard = (e: KeyboardEvent) => {
      this.pressedKeys.delete(e.code);
    };
    window.addEventListener('keyup', this.keyupGuard);

    this.blurGuard = () => {
      this.pressedKeys.clear();
      this.justPressedKeys.clear();
    };
    window.addEventListener('blur', this.blurGuard);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      soundEngine.unlock();
      if (this.isPaused || this.isGameOver) return;
      const targetEl =
        pointer.event instanceof Event ? (pointer.event.target as HTMLElement | null) : null;
      if (targetEl && targetEl.closest('#ui-layer')) {
        return;
      }
      if (this.activePointerId === null) {
        this.activePointerId = pointer.id;
        this.pointerActive = true;
        this.pointerTargetX = pointer.x;
        this.pointerTargetY = pointer.y;
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.pointerActive && pointer.id === this.activePointerId) {
        this.pointerTargetX = pointer.x;
        this.pointerTargetY = pointer.y;
      }
    });

    const releasePointer = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id === this.activePointerId) {
        this.pointerActive = false;
        this.activePointerId = null;
        this.pointerTargetX = null;
        this.pointerTargetY = null;
      }
    };

    this.input.on('pointerup', releasePointer);
    this.input.on('pointerupoutside', releasePointer);
    this.maybeStartStoryIntro();
  }

  /** Opening campaign briefing. Runs once, before the first Adventure wave. */
  private maybeStartStoryIntro(): void {
    if (this.mode !== 'adventure' || this.sector !== 1 || this.adventureWave !== 1) return;
    const state = saveManager.getState();
    if (state.adventure.introSeen) return;
    this.storyOpen = true;
    const slides = [
      {
        title: 'THE LIGHT IS GOING OUT',
        line: 'Your sun is dying. A rift opened at the edge of human space, and something inside it is eating the light.'
      },
      {
        title: 'FIVE SECTORS',
        line: 'The trail runs from the Frontier picket, through the nebula wreck fields, into the Void, through hive space, to the Core.'
      },
      {
        title: 'ONE MISSION',
        line: 'Cut through every sector. Break the thing that waits at the end. Bring the light home.'
      }
    ];
    let index = 0;
    const overlay = document.createElement('div');
    overlay.className = 'story-cinematic';
    const paint = (): void => {
      const slide = slides[index];
      overlay.innerHTML = `
        <div class="story-glow"></div>
        <div class="story-panel">
          <p class="story-kicker">STARFALL • PROLOGUE ${index + 1}/${slides.length}</p>
          <h2 class="story-title">${slide.title}</h2>
          <p class="story-line">${slide.line}</p>
          <div class="story-dots">${slides.map((_, i) => `<span class="${i === index ? 'is-on' : ''}"></span>`).join('')}</div>
          <div class="story-actions">
            <button type="button" class="btn-secondary" id="story-skip">SKIP</button>
            <button type="button" class="btn-primary" id="story-next">${index === slides.length - 1 ? 'BEGIN MISSION' : 'CONTINUE'}</button>
          </div>
        </div>`;
      overlay.querySelector<HTMLButtonElement>('#story-next')?.addEventListener('click', advance);
      overlay.querySelector<HTMLButtonElement>('#story-skip')?.addEventListener('click', finish);
    };
    const advance = (): void => {
      index += 1;
      if (index >= slides.length) {
        finish();
        return;
      }
      soundEngine.playClick();
      paint();
    };
    const finish = (): void => {
      if (!this.storyOpen) return;
      this.storyOpen = false;
      overlay.classList.add('is-out');
      window.setTimeout(() => overlay.remove(), 300);
      const st = saveManager.getState();
      st.adventure.introSeen = true;
      saveManager.persist(st);
      soundEngine.playWaveClear();
    };
    paint();
    document.body.appendChild(overlay);
    soundEngine.playBossWarning();
  }

  private isActionDown(action: ControlAction): boolean {
    const code = this.bindings[action];
    return typeof code === 'string' && this.pressedKeys.has(code);
  }

  private isActionJustPressed(action: ControlAction): boolean {
    const code = this.bindings[action];
    return typeof code === 'string' && this.justPressedKeys.has(code);
  }

  private spawnFormation(configs: EnemyConfig[], formation: FormationKind): void {
    const offsets: Record<FormationKind, { dx: number; dy: number }[]> = {
      single: [{ dx: 0, dy: 0 }],
      flank: [
        { dx: -64, dy: -10 },
        { dx: 64, dy: -10 }
      ],
      line: [
        { dx: -66, dy: 0 },
        { dx: 0, dy: -18 },
        { dx: 66, dy: 0 }
      ],
      vee: [
        { dx: 0, dy: -26 },
        { dx: -54, dy: 0 },
        { dx: 54, dy: 0 },
        { dx: 0, dy: -52 }
      ],
      column: [
        { dx: 0, dy: 0 },
        { dx: 0, dy: -44 },
        { dx: 0, dy: -88 },
        { dx: 0, dy: -132 }
      ]
    };

    const state = saveManager.getState();
    const width = this.scale.width;
    const baseX = Phaser.Math.Between(80, Math.max(90, width - 80));
    const slots = offsets[formation] ?? offsets.single;

    configs.forEach((cfg, index) => {
      const slot = slots[index] ?? { dx: 0, dy: 0 };
      const margin = cfg.radius + 20;
      const x = Phaser.Math.Clamp(baseX + slot.dx, margin, Math.max(margin + 10, width - margin));
      const enemy = this.enemies.acquire(
        x,
        -28 + slot.dy,
        cfg,
        this.waveMgr.getHpScale(),
        this.waveMgr.getSpeedScale() * this.getChallengeSpeedMult(),
        this.waveMgr.getFireIntervalScale() * this.getChallengeFireMult(),
        this.waveMgr.getProjectileSpeedScale(),
        true,
        true
      );
      if (enemy) {
        enemy.reducedFlashing = state.settings.reducedFlashing;
        enemy.damage = Math.max(1, Math.round(enemy.damage * this.waveMgr.getDamageScale()));
        this.discoverEnemy(cfg.codexId ?? cfg.id);
      }
    });
  }

  private getChallengeSpeedMult(): number {
    let mult = this.activeChallenge === 'velocity' ? 1.45 : 1;
    if (this.dailyModifier === 'fastEnemies') mult *= 1.12;
    return mult;
  }

  private getChallengeFireMult(): number {
    let mult = this.activeChallenge === 'overdrive' ? 0.62 : 1;
    if (this.dailyModifier === 'heavyFire') mult *= 0.87;
    return mult;
  }

  private spawnBossEscort(x: number, y: number, ownerToken = 0): void {
    if (this.enemies.getActiveItems().length >= 26) return;
    const cfg = ENEMIES.elite;
    const margin = cfg.radius + 16;
    const clampedX = Phaser.Math.Clamp(x, margin, Math.max(margin + 10, this.scale.width - margin));
    const clampedY = Phaser.Math.Clamp(y, 60, this.scale.height * 0.42);
    const enemy = this.enemies.acquire(
      clampedX,
      clampedY,
      cfg,
      this.waveMgr.getHpScale(),
      this.waveMgr.getSpeedScale() * this.getChallengeSpeedMult(),
      this.waveMgr.getFireIntervalScale() * this.getChallengeFireMult(),
      this.waveMgr.getProjectileSpeedScale(),
      true,
      true
    );
    if (enemy) {
      enemy.reducedFlashing = saveManager.getState().settings.reducedFlashing;
      enemy.ownerToken = ownerToken;
      this.discoverEnemy(cfg.id);
    }
  }

  private findNearestTarget(
    x: number,
    y: number,
    maxDist = Number.POSITIVE_INFINITY
  ): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestDist = maxDist;

    this.enemies.forEachActive((enemy) => {
      const dist = Math.hypot(enemy.sprite.x - x, enemy.sprite.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = { x: enemy.sprite.x, y: enemy.sprite.y };
      }
    });

    this.turrets.forEachActive((turret) => {
      const dist = Math.hypot(turret.sprite.x - x, turret.sprite.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = { x: turret.sprite.x, y: turret.sprite.y };
      }
    });

    if (this.boss && this.boss.active) {
      const dist = Math.hypot(this.boss.sprite.x - x, this.boss.sprite.y - y);
      if (dist < bestDist) {
        best = { x: this.boss.sprite.x, y: this.boss.sprite.y };
      }
    }

    return best;
  }

  private updateHomingMissiles(): void {
    this.playerBullets.forEachActive((bullet) => {
      if (!bullet.homing) return;
      const target = this.findNearestTarget(bullet.sprite.x, bullet.sprite.y, 640);
      if (target) {
        bullet.setHomingTarget(target.x, target.y);
      } else {
        bullet.clearHomingTarget();
      }
    });
  }

  private beginWave(waveNumber: number): void {
    if (this.mode === 'adventure') {
      this.beginAdventureWave(waveNumber);
      return;
    }
    if (this.mode === 'timeAttack') {
      this.beginTimeAttackRun();
      return;
    }
    const superWave = isSuperbossMilestone(this.mode, waveNumber);
    const bossWave =
      this.mode === 'bossRush' ? true : waveNumber > 0 && this.isModeBossWave(waveNumber);
    this.endChallenge(false);
    if (this.mode === 'bossRush') {
      this.beginBossRushWave(waveNumber);
      return;
    }
    const rules = modeWaveRules(this.mode, waveNumber, 1);
    if (superWave) {
      // The milestone encounter owns the whole wave: no filler hulls, no queue.
      rules.enemyCount = 0;
      rules.noEscorts = true;
      rules.suppressBossWave = true;
    }
    this.waveMgr.startWave(waveNumber, rules);
    if (superWave) this.waveMgr.totalEnemiesToSpawn = 0;
    this.bg.setTheme(this.waveMgr.getSectorTheme());
    this.wavePulseTimerMs = 1400;
    this.trackDailyWave(waveNumber);

    const state = saveManager.getState();
    if (waveNumber > state.stats.highestWave) {
      state.stats.highestWave = waveNumber;
      evaluateAchievements(state);
      saveManager.persist(state);
    }

    this.bossWaveTotal = 1;

    // Challenge events: 5% after wave 10 in Classic, 50% in Hardcore.
    const chance = challengeChance(this.mode);
    if (challengesAllowed(this.mode, waveNumber, bossWave || superWave) && Math.random() < chance) {
      this.challengeOffer = Phaser.Utils.Array.GetRandom(CHALLENGE_KINDS) as ChallengeKind;
      this.challengeWarningMs = 10000;
      const info = CHALLENGE_INFO[this.challengeOffer];
      this.showChallengeBanner(info.title, `${info.subtitle} • T-10s`, 10000, info.color);
      soundEngine.playChallengeWarning();
    } else {
      this.challengeOffer = null;
      this.challengeWarningMs = 0;
    }

    if (superWave) {
      this.spawnSuperboss(waveNumber);
    } else if (bossWave) {
      const bossCfg = getBossForWave(waveNumber);
      const hardcore = this.mode === 'hardcore';
      const boss = new Boss(this, this.scale.width * 0.5, bossCfg, state.settings.reducedFlashing, {
        // Hardcore bosses run the full five-phase kit and a much larger pool.
        phases: hardcore ? 5 : undefined,
        hpMult: hardcore ? HARDCORE_BOSS_HP_MULT : undefined,
        shield: hardcore ? Math.round(bossCfg.baseHp * 0.35) : undefined,
        attackRateMult: hardcore ? 0.78 : undefined,
        bulletSpeedMult: hardcore ? 1.14 : undefined,
        extraPatterns: hardcore ? ['cross', 'burst', 'stream'] : undefined
      });
      this.registerBoss(boss, { timerMs: 6200 });
      this.discoverBoss(bossCfg.id);
      this.showChallengeBanner(
        `BOSS • ${bossCfg.name}`,
        `${bossCfg.title}. Break its phases.`,
        3200,
        bossCfg.accentColor
      );
      soundEngine.setMusicMode('boss');
      soundEngine.playBossWarning();
      if (state.settings.shakeLevel !== 'off') {
        this.cameras.main.shake(260, 0.004);
      }
    } else {
      soundEngine.setMusicMode('combat');
    }
  }

  /** Wave 25/50/75/...: one Superboss with five scripted phases. */
  private spawnSuperboss(wave: number): void {
    // One Superboss per milestone, even if the wave start is re-entered.
    if (this.lastSuperWave === wave) return;
    this.lastSuperWave = wave;
    const state = saveManager.getState();
    // Always substantially above the regular boss that this milestone replaces.
    // Classic and Hardcore use their own same-wave hulls as the baseline.
    const cycle = Math.max(0, Math.floor(wave / 25) - 1);
    const replaced = getBossForWave(wave);
    const modeBaseHp = replaced.baseHp * (this.mode === 'hardcore' ? HARDCORE_BOSS_HP_MULT : 1);
    const hpMult = Math.max(1, (modeBaseHp * 3) / SUPERBOSS.baseHp);
    const boss = new Boss(this, this.scale.width * 0.5, SUPERBOSS, state.settings.reducedFlashing, {
      hpMult,
      shield: Math.round(SUPERBOSS.baseHp * 0.45 * hpMult),
      attackRateMult: Math.max(0.78, 0.95 - cycle * 0.03),
      bulletSpeedMult: 1.05 + cycle * 0.02,
      phases: 5,
      extraPatterns: ['cross', 'burst', 'spiral']
    });
    boss.radius = 58;
    boss.sprite.setScale(1.7);
    this.bossWaveTotal = 1;
    this.registerBoss(boss, { superboss: true, timerMs: 5200 });
    this.discoverBoss(SUPERBOSS.id);
    soundEngine.setMusicMode('boss');
    soundEngine.playBossWarning();
    this.showChallengeBanner(
      'SUPERBOSS • THE LEVIATHAN',
      'Five phases. Kill it before it wakes its fleet.',
      4000,
      '#f0abfc'
    );
    this.flashScreen(0x0ea5e9, 420);
    if (state.settings.shakeLevel !== 'off') this.cameras.main.shake(420, 0.007);
  }

  private triggerShockwave(x: number, y: number, colorHex: number): void {
    if (!this.shockwaveRing) return;
    this.shockwaveRing.setPosition(x, y);
    this.shockwaveRing.setFillStyle(colorHex, 0.1);
    this.shockwaveRing.setStrokeStyle(3, colorHex, 0.95);
    this.shockwaveRing.setScale(1);
    this.shockwaveRing.setAlpha(1);
    this.shockwaveRing.setVisible(true);
    this.shockwaveTimerMs = this.shockwaveMaxMs;
  }

  private maybeSpawnTurret(dtMs: number): void {
    if (this.mode === 'bossRush') return;
    // Superboss waves own their turret deployment; no random filler turrets.
    if (this.bossRuntimes.some((rt) => rt.superboss && rt.boss.active)) return;
    if (this.waveTransitionTimerMs > 0) return;
    const maxTurrets = this.waveMgr.currentWave >= 5 ? 3 : 2;
    const activeTurrets = this.turrets.getActiveItems();
    if (activeTurrets.length >= maxTurrets) return;

    this.turretSpawnTimerMs -= dtMs;
    if (this.turretSpawnTimerMs > 0) return;

    this.turretSpawnTimerMs = Phaser.Math.Between(7200, 10800);

    // Choose stationary turret variation based on wave progression
    const wave = this.waveMgr.currentWave;
    const pool: TurretTypeId[] = ['pulse', 'spread'];
    if (wave >= 2) pool.push('laser');
    if (wave >= 3) pool.push('plasma');
    // Allow laser turret occasionally even on wave 1 so players see variation early
    if (wave === 1 && Math.random() < 0.35) pool.push('laser');

    const kind = pool[Phaser.Math.Between(0, pool.length - 1)];

    // Find a non-overlapping stationary spot in upper space
    const padX = 44;
    const minY = Math.max(105, Math.round(this.scale.height * 0.17));
    const maxY = Math.max(minY + 30, Math.round(this.scale.height * 0.41));

    let chosenX = Phaser.Math.Between(padX, Math.max(padX + 10, this.scale.width - padX));
    let chosenY = Phaser.Math.Between(minY, maxY);

    for (let attempt = 0; attempt < 6; attempt++) {
      const cx = Phaser.Math.Between(padX, Math.max(padX + 10, this.scale.width - padX));
      const cy = Phaser.Math.Between(minY, maxY);
      const tooClose = activeTurrets.some((t) => Math.hypot(t.sprite.x - cx, t.sprite.y - cy) < 76);
      if (!tooClose) {
        chosenX = cx;
        chosenY = cy;
        break;
      }
    }

    const turret = this.turrets.acquire(chosenX, chosenY, kind, this.waveMgr.getHpScale());
    if (turret) {
      turret.reducedFlashing = saveManager.getState().settings.reducedFlashing;
      this.discoverTurret(kind);
    }
  }

  public update(_time: number, delta: number): void {
    if (this.storyOpen) return;
    const dtMs = Math.min(delta, 50);
    const dtSec = dtMs / 1000;
    const state = saveManager.getState();

    if (this.keys && Phaser.Input.Keyboard.JustDown(this.keys.ESC) && !this.isGameOver) {
      this.togglePause();
    }

    if (this.isPaused || this.isGameOver) {
      this.justPressedKeys.clear();
      this.renderHud();
      return;
    }

    this.runDurationMs += dtMs;
    if (this.mode === 'timeAttack') {
      this.taComboMs -= dtMs;
      if (this.taComboMs <= 0) this.taCombo = 0;
    }

    if (Number.isFinite(this.lastPlayerX)) {
      const safeDt = Math.max(0.001, dtSec);
      this.playerVx = Phaser.Math.Clamp((this.player.sprite.x - this.lastPlayerX) / safeDt, -900, 900);
      this.playerVy = Phaser.Math.Clamp((this.player.sprite.y - this.lastPlayerY) / safeDt, -900, 900);
    }
    this.lastPlayerX = this.player.sprite.x;
    this.lastPlayerY = this.player.sprite.y;
    const chronoActive = this.abilities.isActive('chronoField');
    const chronoSlow = chronoActive
      ? Math.max(0.15, 0.4 / this.abilityStats('chronoField').powerMult)
      : 0;
    const timeSlowActive = this.hasActivePowerUp('timeSlow');
    const enemyTimeScale = chronoActive ? chronoSlow : timeSlowActive ? 0.55 : 1.0;

    this.bg.update(
      dtSec,
      this.abilities.isActive('overdrive') ? 1.55 : chronoActive ? 0.45 : 1.0
    );

    // Custom-bound ability keys plus the classic Space/Shift/Alt and 1/2/3 shortcuts.
    const slot0 =
      this.isActionJustPressed('ability1') ||
      Boolean(
        this.keys &&
          (Phaser.Input.Keyboard.JustDown(this.keys.SPACE) ||
            Phaser.Input.Keyboard.JustDown(this.keys.ONE))
      );
    const slot1 =
      this.isActionJustPressed('ability2') ||
      Boolean(
        this.keys &&
          (Phaser.Input.Keyboard.JustDown(this.keys.SHIFT) ||
            Phaser.Input.Keyboard.JustDown(this.keys.TWO))
      );
    const slot2 =
      this.isActionJustPressed('ability3') ||
      Boolean(
        this.keys &&
          (Phaser.Input.Keyboard.JustDown(this.keys.ALT) ||
            Phaser.Input.Keyboard.JustDown(this.keys.THREE))
      );
    const slot3 =
      this.isActionJustPressed('ability4') ||
      Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.FOUR));
    const slot4 =
      this.isActionJustPressed('ability5') ||
      Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.FIVE));
    const slot5 =
      this.isActionJustPressed('ability6') ||
      Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.SIX));
    if (slot0) this.triggerAbilitySlot(0);
    if (slot1) this.triggerAbilitySlot(1);
    if (slot2) this.triggerAbilitySlot(2);
    if (slot3) this.triggerAbilitySlot(3);
    if (slot4) this.triggerAbilitySlot(4);
    if (slot5) this.triggerAbilitySlot(5);

    this.abilities.update(dtMs);
    const overdriveActive = this.abilities.isActive('overdrive');
    this.player.setBarrierActive(
      this.abilities.isActive('energyShield') || this.abilities.isActive('phaseDash')
    );
    this.player.setBarrierScale(this.abilityStats('energyShield').radiusMult);
    this.player.updateTimersAndRegen(dtMs, overdriveActive);

    if (this.mode === 'classic' || this.mode === 'hardcore') this.updateChallengeState(dtMs);
    if (this.aimSlowMs > 0) {
      this.aimSlowMs = Math.max(0, this.aimSlowMs - dtMs);
      this.player.slowFactor = this.aimSlowMs > 0 ? 0.55 : 1;
    } else if (this.player.slowFactor !== 1) {
      this.player.slowFactor = 1;
    }
    if (this.mode === 'adventure') {
      this.applyEnemyTimeScale(this.aimSlowMs > 0 ? 0.6 : 1);
    }
    this.updateModeTimers(dtMs);
    this.updateNukeChain(dtMs);
    this.updateBurns(dtMs);
    this.updateFallout(dtMs);
    this.updateGravityWells(dtMs);
    this.updateModeWaves(dtMs);

    if (this.shockwaveTimerMs > 0 && this.shockwaveRing) {
      this.shockwaveTimerMs = Math.max(0, this.shockwaveTimerMs - dtMs);
      const t = 1 - this.shockwaveTimerMs / this.shockwaveMaxMs;
      this.shockwaveRing.setScale(1 + t * 13);
      this.shockwaveRing.setAlpha(1 - t);
      if (this.shockwaveTimerMs <= 0) {
        this.shockwaveRing.setVisible(false);
      }
    }

    if (this.wavePulseTimerMs > 0) {
      this.wavePulseTimerMs = Math.max(0, this.wavePulseTimerMs - dtMs);
    }

    this.updatePowerUpsTimers(dtMs);
    this.updatePlayerMovement(dtSec);
    this.updatePlayerWeapons(dtMs, state.settings.autoFire);
    this.updatePlayerLaserBeam(dtMs);
    this.updateOrbitalDrones(dtMs);
    this.updateCharms(dtMs);
    this.updateVoidTether(dtMs);
    this.updateMines(dtMs);

    // Wave spawning & transition, or free-play spawning in training.
    if (this.mode === 'training') {
      this.updateTraining(dtMs);
    } else if (this.mode === 'timeAttack') {
      this.updateTimeAttackSpawns(dtMs);
    } else if (this.waveTransitionTimerMs > 0) {
      this.waveTransitionTimerMs -= dtMs;
      if (this.waveTransitionTimerMs <= 0) {
        if (this.mode === 'adventure' && this.adventureCleared) {
          // Sector already cleared: the next step is chosen on the result screen.
          this.waveTransitionTimerMs = 0;
        } else {
          this.beginWave(this.waveMgr.currentWave + 1);
        }
      }
    } else {
      this.waveMgr.tickSpawn(
        dtMs * enemyTimeScale,
        this.enemies.getActiveItems().length,
        (configs, formation) => this.spawnFormation(configs, formation)
      );
      this.maybeSpawnTurret(dtMs * enemyTimeScale);
    }

    // Campaign hazards: comets and black holes push the player around.
    if (this.hazards) {
      this.hazards.update(dtMs, this.player.sprite.x, this.player.sprite.y, this.player.radius, !this.isPaused);
    }

    // Update enemies, turrets & boss
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const bulletHpScale = Math.min(2.2, 1 + (this.waveMgr.currentWave - 1) * 0.06);

    const handleEnemyShot = (shot: EnemyShotRequest) => {
      soundEngine.playEnemyShot();
      const tex = shot.textureKey ?? 'proj_enemy';
      const bHp = shot.bulletHp ?? Math.round(14 * bulletHpScale);
      this.enemyBullets.acquire(
        shot.x,
        shot.y,
        shot.vx,
        shot.vy,
        shot.damage,
        false,
        tex,
        undefined,
        false,
        undefined,
        undefined,
        bHp,
        false
      );
    };

    const handleTurretShot = (shot: TurretShotRequest) => {
      soundEngine.playEnemyShot();
      this.enemyBullets.acquire(
        shot.x,
        shot.y,
        shot.vx,
        shot.vy,
        shot.damage,
        false,
        shot.textureKey,
        undefined,
        false,
        undefined,
        undefined,
        shot.bulletHp,
        false
      );
    };

    const handleTurretLaser = (beam: TurretLaserHitCheck) => {
      const dist = pointToSegmentDist(px, py, beam.x1, beam.y1, beam.x2, beam.y2);
      if (dist <= this.player.radius + 9) {
        this.damagePlayer(beam.damage);
      }
    };

    this.enemies.forEachActive((enemy) => {
      enemy.update(
        dtMs,
        this.scale.width,
        this.scale.height,
        px,
        py,
        handleEnemyShot,
        enemyTimeScale,
        this.playerVx,
        this.playerVy
      );
    });

    this.updateEnemySupport(dtMs);

    // Black holes drag enemy fire off its course.
    const holes = this.hazards?.getHoles();
    if (holes && holes.length > 0) {
      this.enemyBullets.forEachActive((b) => {
        for (const hole of holes) {
          if (!hole.active) continue;
          const dx = hole.x - b.sprite.x;
          const dy = hole.y - b.sprite.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6 && dist <= hole.radius * 1.8) {
            const pull = (1 - dist / (hole.radius * 1.8)) * 170 * dtSec;
            b.sprite.x += (dx / dist) * pull;
            b.sprite.y += (dy / dist) * pull;
          }
        }
      });
    }

    this.turrets.forEachActive((turret) => {
      turret.update(
        dtMs,
        this.scale.height,
        px,
        py,
        this.waveMgr.getHpScale(),
        enemyTimeScale,
        handleTurretShot,
        handleTurretLaser,
        () => soundEngine.playLaser()
      );
    });

    // Every boss moves and attacks on its own clock. None of them share state.
    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (!boss.active) continue;
      const escorts =
        this.mode === 'bossRush' || this.mode === 'adventure'
          ? undefined
          : (sx: number, sy: number) => this.spawnBossEscort(sx, sy, rt.token);
      boss.update(dtMs, this.scale.width, px, py, handleEnemyShot, escorts, enemyTimeScale);
    }
    this.syncPrimaryBoss();
    this.bossSpecials.update(dtMs, px, py, this.boss?.sprite.x ?? 0, this.boss?.sprite.y ?? 0);
    this.checkKamikazeCollisions();
    this.updateBossSpecialTimer(dtMs);
    this.abilityLockMs = Math.max(0, this.abilityLockMs - dtMs);

    if (this.mode === 'bossRush') {
      // Boss Rush regenerates at twice the normal rate: 0.7 HP and 2x shield.
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 0.7 * dtSec);
      this.player.shield = Math.min(this.player.maxShield, this.player.shield + 1.4 * dtSec);
    }

    // Reality Fracture damages the player while they stand in a zone.
    if (this.bossSpecials.playerInFracture(px, py)) {
      this.fractureTickMs += dtMs;
      if (this.fractureTickMs >= 500) {
        this.fractureTickMs = 0;
        this.damagePlayer(9);
      }
    } else {
      this.fractureTickMs = 0;
    }

    // Update projectiles, powerups, coins, particles
    this.playerBullets.forEachActive((b) => b.update(dtSec, this.scale.width, this.scale.height, 1));
    this.updateHomingMissiles();
    this.enemyBullets.forEachActive((b) => {
      b.update(dtSec, this.scale.width, this.scale.height, enemyTimeScale);
      if (this.bossSpecials) {
        const exit = this.bossSpecials.teleportBullet(b.sprite.x, b.sprite.y, b.radius ?? 6);
        if (exit) {
          this.spawnBurst(b.sprite.x, b.sprite.y, 0x818cf8, 5);
          b.sprite.setPosition(exit.x, exit.y);
          this.spawnBurst(exit.x, exit.y, 0xa5b4fc, 5);
        }
      }
    });
    this.powerUps.forEachActive((p) => {
      p.update(dtSec, this.scale.height);
      if (p.active && this.passiveMagnetRadius > 0) {
        const dx = px - p.sprite.x;
        const dy = py - p.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist <= this.passiveMagnetRadius) {
          p.sprite.x += (dx / dist) * 260 * dtSec;
          p.sprite.y += (dy / dist) * 260 * dtSec;
        }
      }
    });

    this.updateCoins(dtSec, state.settings.sfxEnabled && state.settings.sfxVolume > 0);
    this.updateParticles(dtMs, state.settings.particlesEnabled);

    // Collisions (including shootable enemy bullets & turrets)
    this.handleCollisions();

    // Wave clear check
    const activeEnemyCount = this.enemies.getActiveItems().length;
    // The wave only ends when every boss in the encounter is gone.
    const bossAlive = this.activeBossCount() > 0;
    if (
      this.mode !== 'training' &&
      this.mode !== 'timeAttack' &&
      this.waveTransitionTimerMs <= 0 &&
      this.bossQueue.length === 0 &&
      this.bossSpawnDelayMs <= 0 &&
      !this.waveMgr.waveClearTriggered &&
      this.waveMgr.spawnedCount >= this.waveMgr.totalEnemiesToSpawn &&
      activeEnemyCount === 0 &&
      this.turrets.getActiveItems().length === 0 &&
      !bossAlive
    ) {
      this.waveMgr.waveClearTriggered = true;
      this.waveTransitionTimerMs = BALANCE.WAVE_TRANSITION_MS;
      if (this.mode === 'adventure') {
        this.onAdventureWaveCleared();
        this.justPressedKeys.clear();
        this.renderHud();
        return;
      }
      if (this.mode === 'bossRush') {
        this.onBossRushWaveCleared(this.waveMgr.currentWave);
        this.justPressedKeys.clear();
        this.renderHud();
        return;
      }
      if (this.mode === 'hardcore') {
        this.addScore(400 + this.waveMgr.currentWave * 80);
        this.grantCoins(30 + this.waveMgr.currentWave * 8);
        this.saveProgressNow();
        this.justPressedKeys.clear();
        this.renderHud();
        return;
      }
      const bonusCoins = 20 + this.waveMgr.currentWave * 6;
      this.grantCoins(bonusCoins);
      if (this.activeChallenge) {
        const info = CHALLENGE_INFO[this.activeChallenge];
        this.grantCoins(80 + this.waveMgr.currentWave * 4);
        this.showChallengeBanner(
          `CHALLENGE CLEARED: ${info.title}`,
          `Bonus coins awarded. Wave ${this.waveMgr.currentWave} secured.`,
          3400,
          info.color
        );
        state.stats.totalChallengesCompleted += 1;
        evaluateAchievements(state);
        this.endChallenge(true);
      }
      this.addShipMasteryXp(30);
      this.saveProgressNow();
      soundEngine.playWaveClear();
    }

    this.justPressedKeys.clear();
    this.renderHud();
  }

  private updatePlayerLaserBeam(dtMs: number): void {
    if (!this.playerLaserGfx) return;
    this.playerLaserGfx.clear();

    if (!this.abilities.isActive('laserCannon')) {
      this.playerLaserTickMs = 0;
      return;
    }

    const px = this.player.sprite.x;
    const py = this.player.sprite.y - 22;
    const reducedFlashing = saveManager.getState().settings.reducedFlashing;
    const flicker = reducedFlashing ? true : Math.floor(this.time.now / 45) % 2 === 0;

    // Blazing crimson-gold player Solar Lance continuous beam (unblockable by enemy bullets!)
    this.playerLaserGfx.lineStyle(flicker ? 16 : 13, 0xf43f5e, 0.36);
    this.playerLaserGfx.lineBetween(px, py, px, 0);
    this.playerLaserGfx.lineStyle(flicker ? 9 : 7, 0xfb7185, 0.9);
    this.playerLaserGfx.lineBetween(px, py, px, 0);
    this.playerLaserGfx.lineStyle(4, 0xffffff, 1);
    this.playerLaserGfx.lineBetween(px, py, px, 0);
    this.playerLaserGfx.fillStyle(0xffffff, 0.95);
    this.playerLaserGfx.fillCircle(px, py, flicker ? 7 : 5);

    this.playerLaserTickMs -= dtMs;
    if (this.playerLaserTickMs > 0) return;
    const laserStats = this.abilityStats('laserCannon');
    this.playerLaserTickMs = Math.max(60, 130 / laserStats.rateMult);

    const beamCrit = laserStats.critChance > 0 && Math.random() < laserStats.critChance;
    const beamDmg = Math.round(
      this.player.baseDamage *
        1.15 *
        laserStats.damageMult *
        (beamCrit ? this.critMultiplier : 1)
    );
    const beamHalfWidth = 20 * laserStats.radiusMult;

    this.enemies.forEachActive((e) => {
      if (e.sprite.y < py && Math.abs(e.sprite.x - px) <= beamHalfWidth + e.radius) {
        this.damageEnemy(e, beamDmg);
      }
    });
    this.turrets.forEachActive((t) => {
      if (t.sprite.y < py && Math.abs(t.sprite.x - px) <= beamHalfWidth + t.radius) {
        this.damageTurret(t, Math.round(beamDmg * this.bulletBusterMult));
      }
    });
    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (boss.active && boss.sprite.y < py && Math.abs(boss.sprite.x - px) <= beamHalfWidth + boss.radius) {
        this.damageBoss(beamDmg, boss);
      }
    }

  }

  /** Level multipliers for one ability. A missing level counts as a fresh unlock. */
  private abilityStats(id: AbilityId) {
    return getAbilityLevelStats(id, this.abilityLevels[id] ?? 1);
  }

  private updateOrbitalDrones(dtMs: number): void {
    const active = this.abilities.isActive('plasmaOrbital');
    if (!active) {
      for (const d of this.droneSprites) {
        if (d.visible) d.setVisible(false);
      }
      return;
    }

    const stats = this.abilityStats('plasmaOrbital');
    const count = Math.min(this.droneSprites.length, 1 + stats.countAdd);
    const orbitRadius = 48 * stats.radiusMult;
    this.droneAngle += (dtMs / 1000) * 3.8;
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    for (let i = 0; i < this.droneSprites.length; i++) {
      const drone = this.droneSprites[i];
      if (i >= count) {
        drone.setVisible(false);
        continue;
      }
      const angle = this.droneAngle + (i * Math.PI * 2) / count;
      const dx = px + Math.cos(angle) * orbitRadius;
      const dy = py + Math.sin(angle) * orbitRadius * 0.68;
      // The final drone is the laser platform once level 6 is owned.
      const laserDrone = stats.laser && i === count - 1;
      drone.setTint(laserDrone ? 0xf472b6 : 0xffffff);
      drone.setPosition(dx, dy).setVisible(true);
    }

    this.droneFireMs -= dtMs;
    if (this.droneFireMs > 0) return;
    this.droneFireMs = Math.max(70, 310 / stats.rateMult);

    // Pick nearest threat (enemy, turret, or boss)
    let targetX = px;
    let targetY = py - 240;
    let bestDist = Infinity;

    this.enemies.forEachActive((e) => {
      const d = Math.hypot(e.sprite.x - px, e.sprite.y - py);
      if (d < bestDist) {
        bestDist = d;
        targetX = e.sprite.x;
        targetY = e.sprite.y;
      }
    });
    this.turrets.forEachActive((t) => {
      const d = Math.hypot(t.sprite.x - px, t.sprite.y - py);
      if (d < bestDist) {
        bestDist = d;
        targetX = t.sprite.x;
        targetY = t.sprite.y;
      }
    });
    // Drones also shoot down enemy fire, just like the bullets themselves.
    this.enemyBullets.forEachActive((b) => {
      if (!b.active) return;
      const d = Math.hypot(b.sprite.x - px, b.sprite.y - py) * 0.8;
      if (d < bestDist) {
        bestDist = d;
        targetX = b.sprite.x;
        targetY = b.sprite.y;
      }
    });
    if (this.boss && this.boss.active && bestDist === Infinity) {
      targetX = this.boss.sprite.x;
      targetY = this.boss.sprite.y;
    }

    const baseDmg = Math.max(10, Math.round(this.player.baseDamage * 0.85 * stats.damageMult));
    for (let i = 0; i < count; i++) {
      const d = this.droneSprites[i];
      const laserDrone = stats.laser && i === count - 1;
      const isCrit = !laserDrone && stats.critChance > 0 && Math.random() < stats.critChance;
      const dmg = isCrit ? Math.round(baseDmg * this.critMultiplier) : baseDmg;
      const vx = targetX - d.x;
      const vy = targetY - d.y;
      const len = Math.hypot(vx, vy) || 1;
      this.playerBullets.acquire(
        d.x,
        d.y - 6,
        (vx / len) * (laserDrone ? 720 : 560),
        (vy / len) * (laserDrone ? 720 : 560),
        dmg,
        true,
        laserDrone ? 'proj_laser' : 'proj_player',
        laserDrone ? undefined : isCrit ? 0xfef08a : 0xc084fc
      );
    }
  }

  /**
   * Warding Charms: spinning contact damage around the hull.
   * Base is two charms. Levels add charms, orbit size, damage and shot warding.
   */
  private updateCharms(dtMs: number): void {
    const active = this.abilities.isActive('charms');
    if (!active) {
      for (const charm of this.charmSprites) {
        if (charm.visible) charm.setVisible(false);
      }
      return;
    }

    const stats = this.abilityStats('charms');
    const count = Math.min(this.charmSprites.length, 2 + stats.countAdd);
    const orbit = 66 * stats.radiusMult;
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    this.charmAngle += (dtMs / 1000) * (2.4 + (stats.level - 1) * 0.12);

    for (let i = 0; i < this.charmSprites.length; i++) {
      const charm = this.charmSprites[i];
      if (i >= count) {
        charm.setVisible(false);
        continue;
      }
      const angle = this.charmAngle + (i * Math.PI * 2) / count;
      charm.setPosition(px + Math.cos(angle) * orbit, py + Math.sin(angle) * orbit * 0.62);
      charm.setRotation(this.charmAngle + i);
      charm.setVisible(true);
    }

    this.charmTickMs -= dtMs;
    if (this.charmTickMs > 0) return;
    this.charmTickMs = 190;

    const dmg = Math.max(5, Math.round(this.player.baseDamage * 0.34 * stats.damageMult));
    const hit = new Set<Enemy>();
    this.enemies.forEachActive((enemy) => {
      if (!enemy.active) return;
      for (let i = 0; i < count; i++) {
        const charm = this.charmSprites[i];
        if (Math.hypot(charm.x - enemy.sprite.x, charm.y - enemy.sprite.y) <= 20 + enemy.radius) {
          hit.add(enemy);
          break;
        }
      }
    });
    hit.forEach((enemy) => {
      const isCrit = stats.critChance > 0 && Math.random() < stats.critChance;
      this.damageEnemy(enemy, isCrit ? Math.round(dmg * this.critMultiplier) : dmg);
      this.spawnBurst(enemy.sprite.x, enemy.sprite.y, 0xf472b6, 3);
    });

    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (!boss.active) continue;
      for (let i = 0; i < count; i++) {
        const charm = this.charmSprites[i];
        if (Math.hypot(charm.x - boss.sprite.x, charm.y - boss.sprite.y) <= 22 + boss.radius) {
          this.damageBoss(dmg, boss);
          break;
        }
      }
    }

    this.turrets.forEachActive((turret) => {
      if (!turret.active) return;
      for (let i = 0; i < count; i++) {
        const charm = this.charmSprites[i];
        if (Math.hypot(charm.x - turret.sprite.x, charm.y - turret.sprite.y) <= 20 + turret.radius) {
          this.damageTurret(turret, Math.round(dmg * 0.7 * this.bulletBusterMult));
          break;
        }
      }
    });

    // Warding Orbit (level 5) destroys enemy shots that touch a charm.
    if (stats.level >= 5) {
      this.enemyBullets.forEachActive((b) => {
        if (!b.active) return;
        for (let i = 0; i < count; i++) {
          const charm = this.charmSprites[i];
          if (Math.hypot(charm.x - b.sprite.x, charm.y - b.sprite.y) <= 20) {
            b.deactivate();
            this.spawnBurst(b.sprite.x, b.sprite.y, 0xf472b6, 2);
            break;
          }
        }
      });
    }
  }

  /**
   * Arc Web: lightning that leaps between hulls and takes a share of max
   * health from each one. The chain picks the nearest target each jump.
   */
  private castArcWeb(px: number, py: number): void {
    const stats = this.abilityStats('arcWeb');
    const jumps = 4 + stats.countAdd;
    const targets: Array<{ x: number; y: number; hit: () => void }> = [];

    this.enemies.forEachActive((enemy) => {
      if (!enemy.active) return;
      targets.push({
        x: enemy.sprite.x,
        y: enemy.sprite.y,
        hit: () =>
          this.damageEnemy(enemy, percentHullDamage(enemy.maxHp, enemy.hp, stats.percentMaxHp), true)
      });
    });
    this.turrets.forEachActive((turret) => {
      if (!turret.active) return;
      targets.push({
        x: turret.sprite.x,
        y: turret.sprite.y,
        hit: () =>
          this.damageTurret(
            turret,
            percentTurretDamage(turret.maxHp, turret.hp, stats.percentMaxHp)
          )
      });
    });
    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (!boss.active) continue;
      targets.push({
        x: boss.sprite.x,
        y: boss.sprite.y,
        hit: () =>
          this.damageBoss(
            percentBossDamage(boss.maxHp, stats.percentMaxHp, stats.bossPercentFactor),
            boss
          )
      });
    }

    const chain: typeof targets = [];
    let fromX = px;
    let fromY = py;
    while (chain.length < jumps && targets.length > 0) {
      let bestIndex = 0;
      let bestDist = Infinity;
      for (let i = 0; i < targets.length; i++) {
        const dist = Math.hypot(targets[i].x - fromX, targets[i].y - fromY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIndex = i;
        }
      }
      const [next] = targets.splice(bestIndex, 1);
      chain.push(next);
      fromX = next.x;
      fromY = next.y;
    }

    const gfx = this.add.graphics().setDepth(12);
    let ax = px;
    let ay = py;
    for (const point of chain) {
      const midX = (ax + point.x) / 2 + Phaser.Math.Between(-14, 14);
      const midY = (ay + point.y) / 2 + Phaser.Math.Between(-14, 14);
      gfx.lineStyle(6, 0x4ade80, 0.28);
      gfx.lineBetween(ax, ay, midX, midY);
      gfx.lineBetween(midX, midY, point.x, point.y);
      gfx.lineStyle(2, 0xd9f99d, 1);
      gfx.lineBetween(ax, ay, midX, midY);
      gfx.lineBetween(midX, midY, point.x, point.y);
      ax = point.x;
      ay = point.y;
    }
    this.time.delayedCall(340, () => gfx.destroy());

    chain.forEach((point) => {
      point.hit();
      this.spawnBurst(point.x, point.y, 0xa3e635, 5);
    });
    this.triggerShockwave(px, py, 0xa3e635);
    this.showChallengeBanner(
      'ARC WEB',
      chain.length > 0
        ? `${chain.length} target${chain.length === 1 ? '' : 's'} • ${(stats.percentMaxHp * 100).toFixed(0)}% max health`
        : 'No target in reach.',
      1900,
      '#a3e635'
    );
  }

  /**
   * Event Horizon: one collapsing point. It eats enemy fire, drags hulls
   * inward and removes a share of their health.
   */
  private castEventHorizon(px: number, py: number): void {
    const stats = this.abilityStats('eventHorizon');
    const radius = 250 * stats.radiusMult;
    const reach = radius * 1.25;
    const gx = Phaser.Math.Clamp(px, radius * 0.55, this.scale.width - radius * 0.55);
    const gy = Phaser.Math.Clamp(py - 150, radius * 0.5, this.scale.height * 0.62);

    const ring = this.add
      .circle(gx, gy, radius, 0x4c1d95, 0.16)
      .setStrokeStyle(3, 0xc4b5fd, 0.9)
      .setDepth(7);
    this.tweens.add({
      targets: ring,
      scale: { from: 0.35, to: 0.98 },
      alpha: { from: 1, to: 0 },
      duration: 650,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy()
    });
    const core = this.add.circle(gx, gy, 26, 0xede9fe, 0.9).setDepth(7);
    this.tweens.add({
      targets: core,
      scale: { from: 1.6, to: 0.1 },
      alpha: { from: 1, to: 0 },
      duration: 520,
      onComplete: () => core.destroy()
    });

    this.enemyBullets.forEachActive((b) => {
      if (Math.hypot(b.sprite.x - gx, b.sprite.y - gy) <= reach) b.deactivate();
    });

    let hit = 0;
    this.enemies.forEachActive((enemy) => {
      if (!enemy.active) return;
      const dist = Math.hypot(enemy.sprite.x - gx, enemy.sprite.y - gy);
      if (dist > reach) return;
      const pull = (1 - Math.min(1, dist / reach)) * 0.6;
      enemy.sprite.x = Phaser.Math.Clamp(
        enemy.sprite.x + (gx - enemy.sprite.x) * pull,
        18,
        this.scale.width - 18
      );
      enemy.sprite.y = Phaser.Math.Clamp(
        enemy.sprite.y + (gy - enemy.sprite.y) * pull,
        40,
        this.scale.height - 40
      );
      this.damageEnemy(enemy, percentHullDamage(enemy.maxHp, enemy.hp, stats.percentMaxHp), true);
      this.spawnBurst(enemy.sprite.x, enemy.sprite.y, 0x8b5cf6, 4);
      hit += 1;
    });
    this.turrets.forEachActive((turret) => {
      if (!turret.active) return;
      if (Math.hypot(turret.sprite.x - gx, turret.sprite.y - gy) > reach) return;
      this.damageTurret(turret, percentTurretDamage(turret.maxHp, turret.hp, stats.percentMaxHp));
    });
    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (!boss.active) continue;
      if (Math.hypot(boss.sprite.x - gx, boss.sprite.y - gy) > reach + boss.radius) continue;
      this.damageBoss(
        percentBossDamage(boss.maxHp, stats.percentMaxHp, stats.bossPercentFactor),
        boss
      );
      hit += 1;
    }

    this.triggerShockwave(gx, gy, 0x8b5cf6);
    this.showChallengeBanner(
      'EVENT HORIZON',
      hit > 0
        ? `${hit} hull${hit === 1 ? '' : 's'} crushed • enemy fire eaten`
        : 'The point collapses. No hull was inside.',
      2100,
      '#8b5cf6'
    );
  }

  private castVoidTether(): void {
    const stats = this.abilityStats('voidTether');
    const slot = this.abilities.slots.find((s) => s.id === 'voidTether');
    this.tetherRemainingMs =
      slot?.activeRemainingMs ??
      Math.round(getAbilityConfig('voidTether').durationMs * stats.durationMult);
    this.tetherTickMs = 0;
    this.tetherTarget = null;
    this.pickTetherTarget();
    this.triggerShockwave(this.player.sprite.x, this.player.sprite.y, 0x2dd4bf);
    this.showChallengeBanner(
      'VOID TETHER',
      this.tetherTarget
        ? `${(stats.percentMaxHp * 100).toFixed(1)}% max health per tick • shield fed`
        : 'No target. The beam waits for one.',
      2100,
      '#2dd4bf'
    );
  }

  /** Bosses are picked first; otherwise the fattest hull on screen. */
  private pickTetherTarget(): void {
    const boss = this.bossRuntimes.find((rt) => rt.boss.active)?.boss ?? null;
    if (boss) {
      this.tetherTarget = boss;
      this.tetherIsBoss = true;
      return;
    }
    let best: Enemy | null = null;
    let bestHp = -1;
    for (const enemy of this.enemies.getActiveItems()) {
      if (enemy.active && enemy.maxHp > bestHp) {
        best = enemy;
        bestHp = enemy.maxHp;
      }
    }
    this.tetherTarget = best;
    this.tetherIsBoss = false;
  }

  /** Draws and ticks the drain beam. Ticks four times per second. */
  private updateVoidTether(dtMs: number): void {
    const gfx = this.tetherGfx;
    if (!gfx) return;
    gfx.clear();
    if (!this.abilities.isActive('voidTether') || this.tetherRemainingMs <= 0) {
      this.tetherTarget = null;
      return;
    }
    this.tetherRemainingMs = Math.max(0, this.tetherRemainingMs - dtMs);
    const stats = this.abilityStats('voidTether');
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    if (!this.tetherTarget || !this.tetherTarget.active) {
      this.pickTetherTarget();
      this.tetherTickMs = 0;
    }
    const target = this.tetherTarget;
    if (!target || !target.active) return;
    const tx = target.sprite.x;
    const ty = target.sprite.y;

    gfx.lineStyle(6, 0x0f766e, 0.35);
    gfx.lineBetween(px, py, tx, ty);
    gfx.lineStyle(2, 0x2dd4bf, 0.95);
    const segments = 7;
    let lastX = px;
    let lastY = py;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const wobble = i === segments ? 0 : Math.sin(this.time.now / 55 + i * 1.7) * 7;
      const nx = px + (tx - px) * t + wobble;
      const ny = py + (ty - py) * t + Math.cos(this.time.now / 65 + i * 1.3) * 7;
      gfx.lineBetween(lastX, lastY, nx, ny);
      lastX = nx;
      lastY = ny;
    }
    gfx.lineStyle(2, 0x99f6e4, 1);
    gfx.strokeCircle(tx, ty, 9 + Math.sin(this.time.now / 90) * 2);

    this.tetherTickMs -= dtMs;
    if (this.tetherTickMs > 0) return;
    this.tetherTickMs = 500;

    if (this.tetherIsBoss) {
      const boss = target as Boss;
      this.damageBoss(
        percentBossDamage(boss.maxHp, stats.percentMaxHp, stats.bossPercentFactor),
        boss
      );
    } else {
      const enemy = target as Enemy;
      this.damageEnemy(enemy, percentHullDamage(enemy.maxHp, enemy.hp, stats.percentMaxHp), true);
    }
    this.player.shield = Math.min(
      this.player.maxShield,
      this.player.shield + Math.round(this.player.maxShield * 0.02 * stats.powerMult)
    );
    this.spawnBurst(tx, ty, 0x2dd4bf, 4);
  }

  private updatePlayerMovement(dtSec: number): void {
    let dx = 0;
    let dy = 0;

    if (this.isActionDown('left') || this.cursors?.left.isDown || this.keys?.A.isDown) dx -= 1;
    if (this.isActionDown('right') || this.cursors?.right.isDown || this.keys?.D.isDown) dx += 1;
    if (this.isActionDown('up') || this.cursors?.up.isDown || this.keys?.W.isDown) dy -= 1;
    if (this.isActionDown('down') || this.cursors?.down.isDown || this.keys?.S.isDown) dy += 1;

    const speedMult =
      (this.abilities.isActive('overdrive')
        ? 1 + 0.35 * this.abilityStats('overdrive').powerMult
        : 1) *
      (this.abilities.isActive('afterburner')
        ? 1 + 0.45 * this.abilityStats('afterburner').powerMult
        : 1);
    const speed = this.player.moveSpeed * speedMult * this.player.slowFactor;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      this.player.sprite.x += (dx / len) * speed * dtSec;
      this.player.sprite.y += (dy / len) * speed * dtSec;
    } else if (
      this.pointerActive &&
      this.pointerTargetX !== null &&
      this.pointerTargetY !== null
    ) {
      const diffX = this.pointerTargetX - this.player.sprite.x;
      const diffY = this.pointerTargetY - 40 - this.player.sprite.y;
      const dist = Math.hypot(diffX, diffY);
      if (dist > 4) {
        const step = Math.min(dist, speed * 1.1 * dtSec);
        this.player.sprite.x += (diffX / dist) * step;
        this.player.sprite.y += (diffY / dist) * step;
      }
    }

    const padX = 20;
    const topLimit = Math.max(64, this.scale.height * BALANCE.PLAYER_TOP_MARGIN_RATIO);
    const bottomLimit = Math.max(topLimit + 40, this.scale.height - BALANCE.PLAYER_BOTTOM_MARGIN_PX);
    this.player.sprite.x = Phaser.Math.Clamp(this.player.sprite.x, padX, this.scale.width - padX);
    this.player.sprite.y = Phaser.Math.Clamp(this.player.sprite.y, topLimit, bottomLimit);
  }

  private updatePlayerWeapons(_dtMs: number, autoFire: boolean): void {
    const manualFiring =
      this.isActionDown('fire') ||
      Boolean(
        this.keys?.Z.isDown || this.keys?.J.isDown || this.keys?.ENTER.isDown || this.pointerActive
      );
    const shouldFire = autoFire || manualFiring;
    if (!shouldFire || this.player.fireCooldownMs > 0) return;

    const state = saveManager.getState();
    const cosCfg = getCosmeticById(state.selectedCosmeticId);
    const projTint = parseInt(cosCfg.projectileColor.replace('#', ''), 16);
    const projId =
      this.mode === 'training' && this.incomingTraining
        ? this.incomingTraining.projectileId
        : state.selectedProjectileId;
    const projCfg = getProjectileById(projId);

    const overdrivePower = this.abilities.isActive('overdrive')
      ? this.abilityStats('overdrive').powerMult
      : 0;
    const splitRate = this.abilities.isActive('doubleShot')
      ? this.abilityStats('doubleShot').rateMult
      : 1;
    const spreadRate = this.abilities.isActive('tripleSpread')
      ? this.abilityStats('tripleSpread').rateMult
      : 1;
    const rapidMult =
      (this.hasActivePowerUp('rapidFire') ? 1.65 : 1) *
      (this.hasActivePowerUp('overcharge') ? 1.4 : 1) *
      (overdrivePower > 0 ? 1 + 0.35 * overdrivePower : 1) *
      splitRate *
      spreadRate;

    const laserPower = this.abilities.isActive('laserCannon')
      ? this.abilityStats('laserCannon')
      : null;
    const dmgMult =
      (this.hasActivePowerUp('damageBoost') ? 1.55 : 1) *
      (this.hasActivePowerUp('overcharge') ? 1.5 : 1) *
      (laserPower ? 1.55 * laserPower.damageMult : 1);

    const isCrit = this.critChance > 0 && Math.random() < this.critChance;
    const piercingDamage = this.abilities.isActive('piercingRounds')
      ? this.abilityStats('piercingRounds').damageMult
      : 1;
    const baseDmg = Math.round(
      this.player.baseDamage *
        projCfg.damageMult *
        dmgMult *
        piercingDamage *
        (isCrit ? this.critMultiplier : 1)
    );
    const interval = Math.max(
      55,
      (this.player.fireIntervalMs * projCfg.fireRateMult) / rapidMult
    );
    this.player.fireCooldownMs = interval;

    const px = this.player.sprite.x;
    const py = this.player.sprite.y - 20;
    const laserActive = this.abilities.isActive('laserCannon');
    const spreadActive = this.abilities.isActive('tripleSpread');
    const fireActive = this.abilities.isActive('fireBreath');
    const rearActive = this.abilities.isActive('rearGuard');
    const projTex = laserActive ? 'proj_laser' : projCfg.textureKey;
    const finalTint = fireActive
      ? 0xff9a3c
      : laserActive
      ? undefined
      : isCrit
      ? 0xfef08a
      : this.bulletTintHex ?? (projCfg.tint ? parseInt(projCfg.tint.replace('#', ''), 16) : projTint);
    const piercing = laserActive || projCfg.pierce || this.abilities.isActive('piercingRounds');
    const speed = 560 * projCfg.speedMult;
    const scale = laserActive ? 1 : projCfg.scale;
    const explosiveRadius = laserActive ? 0 : projCfg.explosiveRadius;
    const splashMult = laserActive ? 0 : projCfg.splashMult;

    if (spreadActive) {
      const spreadStats = this.abilityStats('tripleSpread');
      const spreadCount = 5 + spreadStats.countAdd;
      const spreadSpan = 0.68;
      const angles = Array.from(
        { length: spreadCount },
        (_, i) => -spreadSpan / 2 + (spreadSpan * i) / Math.max(1, spreadCount - 1)
      );
      const spreadBase = Math.max(1, Math.round(baseDmg * 0.7 * spreadStats.damageMult));
      for (const a of angles) {
        const vx = Math.sin(a) * speed;
        const vy = -Math.cos(a) * speed;
        const spreadCrit =
          spreadStats.critChance > 0 && Math.random() < spreadStats.critChance;
        this.playerBullets.acquire(
          px,
          py,
          vx,
          vy,
          spreadCrit ? Math.round(spreadBase * this.critMultiplier) : spreadBase,
          true,
          projTex,
          spreadCrit ? 0xfef08a : finalTint,
          false,
          undefined,
          undefined,
          1,
          piercing,
          scale,
          explosiveRadius,
          splashMult
        );
      }
    } else if (projCfg.pattern === 'scatter') {
      const angles = [-0.18, 0, 0.18];
      const scatterDmg = Math.max(1, Math.round(baseDmg));
      for (const a of angles) {
        const vx = Math.sin(a) * speed;
        const vy = -Math.cos(a) * speed;
        this.playerBullets.acquire(px, py, vx, vy, scatterDmg, true, projTex, finalTint, false, undefined, undefined, 1, piercing, scale, explosiveRadius, splashMult);
      }
    } else if (this.abilities.isActive('doubleShot') || this.hasActivePowerUp('overcharge')) {
      const splitStats = this.abilities.isActive('doubleShot')
        ? this.abilityStats('doubleShot')
        : null;
      const streams = splitStats ? 2 + splitStats.countAdd : 2;
      for (let i = 0; i < streams; i++) {
        // Level 1 keeps the original ±11 px twin barrels; extra streams sit tighter.
        const offset = (i - (streams - 1) / 2) * (streams <= 2 ? 22 : 12);
        const splitCrit =
          splitStats && splitStats.critChance > 0 && Math.random() < splitStats.critChance;
        const splitDmg = splitStats
          ? Math.round(baseDmg * splitStats.damageMult * (splitCrit ? this.critMultiplier : 1))
          : baseDmg;
        this.playerBullets.acquire(
          px + offset,
          py,
          0,
          -speed,
          splitDmg,
          true,
          projTex,
          splitCrit ? 0xfef08a : finalTint,
          false,
          undefined,
          undefined,
          1,
          piercing,
          scale,
          explosiveRadius,
          splashMult
        );
      }
    } else {
      this.playerBullets.acquire(px, py, 0, -speed, baseDmg, true, projTex, finalTint, false, undefined, undefined, 1, piercing, scale, explosiveRadius, splashMult);
    }

    // Aft Battery: the same volley also leaves the hull backwards.
    if (rearActive) {
      const rearStats = this.abilityStats('rearGuard');
      const barrels = 2 + rearStats.countAdd;
      const rearDmg = Math.max(1, Math.round(baseDmg * 0.85 * rearStats.damageMult));
      const rearSpeed = speed * 0.92;
      for (let i = 0; i < barrels; i++) {
        const offset = (i - (barrels - 1) / 2) * (barrels <= 2 ? 20 : 18);
        this.playerBullets.acquire(px + offset, py + 46, 0, rearSpeed, rearDmg, true, projTex, finalTint, false, undefined, undefined, 1, piercing, scale, explosiveRadius, splashMult);
      }
    }

    this.player.triggerMuzzleFlash();
    soundEngine.playShoot();
  }

  /** Fire Breath: a burning round lights the hull for 5 seconds. */
  private applyBurn(enemy: Enemy, hitDamage: number): void {
    const burnPower = this.abilityStats('fireBreath').powerMult;
    enemy.burnRemainingMs = 5000;
    enemy.burnTickMs = 400;
    enemy.burnDamage = Math.max(2, Math.round(hitDamage * 0.07 * burnPower));
  }

  private applyBossBurn(boss: Boss, hitDamage: number): void {
    const entry = this.bossBurns.get(boss);
    const damage = Math.max(4, Math.round(hitDamage * 0.07 * this.abilityStats('fireBreath').powerMult));
    if (entry) {
      entry.remainingMs = 5000;
      entry.damage = Math.max(entry.damage, damage);
      return;
    }
    this.bossBurns.set(boss, { remainingMs: 5000, tickMs: 400, damage });
  }

  /** Ticks fire damage on burning hulls and bosses. */
  private updateBurns(dtMs: number): void {
    this.enemies.forEachActive((enemy) => {
      if (enemy.burnRemainingMs <= 0) return;
      enemy.burnRemainingMs = Math.max(0, enemy.burnRemainingMs - dtMs);
      enemy.burnTickMs -= dtMs;
      if (enemy.burnTickMs > 0) return;
      enemy.burnTickMs = 400;
      this.spawnBurst(enemy.sprite.x, enemy.sprite.y, 0xfb923c, 2);
      this.damageEnemy(enemy, enemy.burnDamage);
    });

    for (const [boss, burn] of [...this.bossBurns]) {
      if (!boss.active) {
        this.bossBurns.delete(boss);
        continue;
      }
      burn.remainingMs = Math.max(0, burn.remainingMs - dtMs);
      if (burn.remainingMs <= 0) {
        this.bossBurns.delete(boss);
        continue;
      }
      burn.tickMs -= dtMs;
      if (burn.tickMs > 0) continue;
      burn.tickMs = 400;
      const safe = Math.min(Math.max(0, boss.hp + boss.shield - 1), burn.damage);
      if (safe > 0) boss.applyDamage(safe);
      boss.flashHit();
    }
  }

  public triggerAbilitySlot(index: number): void {
    if (this.isPaused || this.isGameOver) return;
    if (this.abilityLockMs > 0) {
      this.showChallengeBanner('SYSTEM JAMMED', 'A Jammer Wraith locked your powers.', 900, '#a78bfa');
      soundEngine.playHit();
      return;
    }
    const activated = this.abilities.tryActivate(index);
    if (!activated) return;

    const state = saveManager.getState();
    if (this.mode === 'classic') {
      state.stats.abilityUsage[activated] = (state.stats.abilityUsage[activated] ?? 0) + 1;
      this.trackDailyAbility();
      saveManager.persistDeferred(state);
    }
    soundEngine.playAbility();

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    if (activated === 'empBlast') {
      const stats = this.abilityStats('empBlast');
      const radius = 280 * stats.radiusMult;
      this.enemyBullets.forEachActive((b) => {
        if (Math.hypot(b.sprite.x - px, b.sprite.y - py) < radius + 50) {
          b.deactivate();
        }
      });
      this.enemies.forEachActive((e) => {
        const dist = Math.hypot(e.sprite.x - px, e.sprite.y - py);
        if (dist < radius) {
          this.damageEnemy(e, Math.round(75 * stats.damageMult));
        }
      });
      this.turrets.forEachActive((t) => {
        const dist = Math.hypot(t.sprite.x - px, t.sprite.y - py);
        if (dist < radius + 40) {
          this.damageTurret(t, Math.round(85 * stats.damageMult));
        }
      });
      for (const rt of this.bossRuntimes) {
        if (rt.boss.active) this.damageBoss(Math.round(140 * stats.damageMult), rt.boss);
      }
      this.triggerShockwave(px, py, 0xa855f7);
      this.spawnBurst(px, py, 0xa855f7, 24);
    } else if (activated === 'nanoRepair') {
      const stats = this.abilityStats('nanoRepair');
      this.player.hp = Math.min(
        this.player.maxHp,
        this.player.hp + Math.round(this.player.maxHp * 0.3 * stats.powerMult)
      );
      this.player.shield = Math.min(
        this.player.maxShield,
        this.player.shield + Math.round(this.player.maxShield * 0.35 * stats.powerMult)
      );
      // Level 7 rebuild also clears nearby enemy fire.
      if (stats.level >= 7) {
        this.enemyBullets.forEachActive((b) => {
          if (Math.hypot(b.sprite.x - px, b.sprite.y - py) < 180) b.deactivate();
        });
      }
      this.triggerShockwave(px, py, 0x4ade80);
      this.spawnBurst(px, py, 0x4ade80, 18);
    } else if (activated === 'bulletEater') {
      const stats = this.abilityStats('bulletEater');
      let absorbed = 0;
      this.enemyBullets.forEachActive((b) => {
        this.spawnBurst(b.sprite.x, b.sprite.y, 0x2dd4bf, 3);
        b.deactivate();
        absorbed++;
      });
      if (absorbed > 0) {
        this.player.shield = Math.min(
          this.player.maxShield,
          this.player.shield + Math.round(absorbed * 3 * stats.powerMult)
        );
        this.grantCoins(Math.max(1, Math.round(absorbed * stats.powerMult)));
      }
      this.triggerShockwave(px, py, 0x2dd4bf);
    } else if (activated === 'chronoField') {
      this.triggerShockwave(px, py, 0x60a5fa);
    } else if (activated === 'starfallRain') {
      const stats = this.abilityStats('starfallRain');
      const count = 8 + stats.countAdd;
      for (let i = 0; i < count; i++) {
        const x = 24 + ((this.scale.width - 48) * i) / (count - 1);
        const meteorCrit = stats.critChance > 0 && Math.random() < stats.critChance;
        this.playerBullets.acquire(
          x,
          this.scale.height - 20,
          Phaser.Math.Between(-24, 24),
          -620,
          Math.round(
            this.player.baseDamage *
              1.9 *
              stats.damageMult *
              (meteorCrit ? this.critMultiplier : 1)
          ),
          true,
          'proj_starfall',
          meteorCrit ? 0xfef08a : undefined,
          false,
          undefined,
          undefined,
          1,
          true
        );
      }
      this.triggerShockwave(px, py, 0xfacc15);
    } else if (activated === 'missileBarrage') {
      const stats = this.abilityStats('missileBarrage');
      const targets: { x: number; y: number }[] = [];
      this.enemies.forEachActive((e) => targets.push({ x: e.sprite.x, y: e.sprite.y }));
      this.turrets.forEachActive((t) => targets.push({ x: t.sprite.x, y: t.sprite.y }));
      const count = 8 + stats.countAdd;
      const missileDmg = Math.max(30, Math.round(this.player.baseDamage * 2.4 * stats.damageMult));
      for (let i = 0; i < count; i++) {
        const target = targets[i % Math.max(1, targets.length)];
        const bossActive = Boolean(this.boss && this.boss.active);
        const tx = bossActive ? this.boss?.sprite.x : target?.x;
        const ty = bossActive ? this.boss?.sprite.y : target?.y;
        const spreadVx = (i - (count - 1) / 2) * Math.max(22, 360 / count);
        const missileCrit = stats.critChance > 0 && Math.random() < stats.critChance;
        this.playerBullets.acquire(
          px + (i - (count - 1) / 2) * 7,
          py - 16,
          spreadVx,
          -440,
          missileCrit ? Math.round(missileDmg * this.critMultiplier) : missileDmg,
          true,
          'proj_missile',
          missileCrit ? 0xfef08a : undefined,
          true,
          typeof tx === 'number' ? tx : undefined,
          typeof ty === 'number' ? ty : undefined
        );
      }
      soundEngine.playMissile();
    } else if (activated === 'phaseDash') {
      const stats = this.abilityStats('phaseDash');
      const targetY = Math.max(70, this.player.sprite.y - 160 * stats.powerMult);
      for (let i = 0; i < 4; i++) {
        this.spawnBurst(
          px,
          py + i * 18,
          0x67e8f9,
          6
        );
      }
      this.player.sprite.y = targetY;
      this.player.invulnTimerMs = Math.max(this.player.invulnTimerMs, 200);
      this.triggerShockwave(px, py, 0x22d3ee);
      soundEngine.playLaser();
    } else if (activated === 'gravityWell') {
      const stats = this.abilityStats('gravityWell');
      const wellRadius = 170 * stats.radiusMult;
      const gx = Phaser.Math.Clamp(px, wellRadius * 0.65, this.scale.width - wellRadius * 0.65);
      const gy = Phaser.Math.Clamp(py - 140, 120, this.scale.height * 0.55);
      const circle = this.add
        .circle(gx, gy, wellRadius, 0x6366f1, 0.1)
        .setStrokeStyle(3, 0x818cf8, 0.8)
        .setDepth(6);
      this.gravityWells.push({
        x: gx,
        y: gy,
        radius: wellRadius,
        remainingMs: 6000 * stats.durationMult,
        tickMs: 0,
        circle
      });
      this.triggerShockwave(gx, gy, 0x818cf8);
      soundEngine.playBossWarning();
      this.showChallengeBanner('GRAVITY WELL DEPLOYED', 'Hostiles are pulled in and damaged.', 2200, '#818cf8');
    } else if (activated === 'shieldSurge') {
      const stats = this.abilityStats('shieldSurge');
      this.player.shield = Math.min(
        this.player.maxShield,
        this.player.shield + Math.round(this.player.maxShield * 0.6 * stats.powerMult)
      );
      this.triggerShockwave(px, py, 0x38bdf8);
      this.spawnBurst(px, py, 0x38bdf8, 18);
    } else if (activated === 'vampiricRounds') {
      const stats = this.abilityStats('vampiricRounds');
      this.triggerShockwave(px, py, 0xe11d48);
      this.spawnBurst(px, py, 0xe11d48, 20);
      this.showChallengeBanner(
        'VAMPIRIC ROUNDS',
        `Every kill repairs ${(3 * stats.powerMult).toFixed(1)}% of your hull.`,
        2400,
        '#e11d48'
      );
    } else if (activated === 'minefield') {
      this.dropMines();
      const mines = 3 + this.abilityStats('minefield').countAdd;
      this.showChallengeBanner('MINEFIELD', `${mines} mines armed. They blast hulls and enemy fire.`, 2400, '#f59e0b');
    } else if (activated === 'charms') {
      const charms = 2 + this.abilityStats('charms').countAdd;
      this.triggerShockwave(px, py, 0xf472b6);
      this.spawnBurst(px, py, 0xf472b6, 20);
      this.showChallengeBanner(
        'WARDING CHARMS',
        `${charms} charms orbit your hull and cut every hull they touch.`,
        2400,
        '#f472b6'
      );
    } else if (activated === 'fireBreath') {
      this.triggerShockwave(px, py, 0xfb923c);
      this.spawnBurst(px, py, 0xfb923c, 22);
      this.showChallengeBanner(
        'FIRE BREATH',
        'Every round burns. Hulls hit by a burning round take damage for 5s.',
        2400,
        '#fb923c'
      );
    } else if (activated === 'rearGuard') {
      const barrels = 2 + this.abilityStats('rearGuard').countAdd;
      this.triggerShockwave(px, py, 0xf472b6);
      this.spawnBurst(px, py, 0xf472b6, 18);
      this.showChallengeBanner('AFT BATTERY', `${barrels} rear barrels online.`, 2200, '#f472b6');
    } else if (activated === 'arcWeb') {
      this.castArcWeb(px, py);
    } else if (activated === 'eventHorizon') {
      this.castEventHorizon(px, py);
    } else if (activated === 'voidTether') {
      this.castVoidTether();
    } else if (activated === 'nuke') {
      this.performNuke();
    }
  }

  private getDailyProgressValue(goal: 'kills' | 'bosses' | 'coins' | 'abilities' | 'wave'): number {
    const d = saveManager.getState().daily;
    switch (goal) {
      case 'kills':
        return d.kills;
      case 'bosses':
        return d.bosses;
      case 'coins':
        return d.coins;
      case 'abilities':
        return d.abilityUses;
      default:
        return d.bestWave;
    }
  }

  private trackDailyKill(): void {
    if (!this.dailyActive) return;
    const state = saveManager.getState();
    state.daily.kills += 1;
    saveManager.persistDeferred(state);
  }

  private trackDailyBoss(): void {
    if (!this.dailyActive) return;
    const state = saveManager.getState();
    state.daily.bosses += 1;
    saveManager.persistDeferred(state);
  }

  private trackDailyCoins(amount: number): void {
    if (!this.dailyActive) return;
    const state = saveManager.getState();
    state.daily.coins += amount;
    saveManager.persistDeferred(state);
  }

  private trackDailyAbility(): void {
    if (!this.dailyActive) return;
    const state = saveManager.getState();
    state.daily.abilityUses += 1;
    saveManager.persistDeferred(state);
  }

  private trackDailyWave(wave: number): void {
    if (!this.dailyActive) return;
    const state = saveManager.getState();
    if (wave > state.daily.bestWave) {
      state.daily.bestWave = wave;
      saveManager.persistDeferred(state);
    }
  }

  private discoverEnemy(id: string): void {
    if (this.mode === 'training') return;
    const state = saveManager.getState();
    if (!state.discoveredEnemies.includes(id)) {
      state.discoveredEnemies.push(id);
      saveManager.persistDeferred(state);
    }
  }

  /** Repairs, EMP pulses and hatches from support hulls. */
  private updateEnemySupport(dtMs: number): void {
    const list = this.enemies.getActiveItems();
    if (list.length === 0) return;

    for (const enemy of list) {
      if (!enemy.active) continue;
      if (enemy.takeDisruptRequest()) {
        this.abilityLockMs = Math.max(this.abilityLockMs, 1400);
        this.spawnBurst(enemy.sprite.x, enemy.sprite.y, 0xa78bfa, 10);
      }
      if (enemy.takeSummonRequest()) {
        for (let i = 0; i < 2; i++) {
          if (this.enemies.getActiveItems().length >= 28) break;
          const cfg = this.waveMgr.configFor('swarm');
          this.enemies.acquire(
            Phaser.Math.Clamp(enemy.sprite.x + Phaser.Math.Between(-40, 40), 30, this.scale.width - 30),
            enemy.sprite.y + 22,
            cfg,
            this.waveMgr.getHpScale(),
            this.waveMgr.getSpeedScale(),
            this.waveMgr.getFireIntervalScale(),
            this.waveMgr.getProjectileSpeedScale(),
            true,
            true
          );
          this.waveMgr.totalEnemiesToSpawn += 1;
          this.waveMgr.spawnedCount += 1;
        }
        this.spawnBurst(enemy.sprite.x, enemy.sprite.y, 0x4ade80, 10);
      }
    }

    this.supportPulseMs = Math.max(0, this.supportPulseMs - dtMs);
    if (this.supportPulseMs > 0) return;
    this.supportPulseMs = 1400;

    for (const healer of list) {
      if (!healer.active || healer.support !== 'repair') continue;
      let best: Enemy | null = null;
      let bestRatio = 0.98;
      for (const ally of list) {
        if (ally === healer || !ally.active) continue;
        if (Math.hypot(ally.sprite.x - healer.sprite.x, ally.sprite.y - healer.sprite.y) > 230) continue;
        const ratio = ally.hp / ally.maxHp;
        if (ratio < bestRatio) {
          bestRatio = ratio;
          best = ally;
        }
      }
      if (best) {
        best.heal(Math.round(best.maxHp * 0.14));
        this.spawnBurst(best.sprite.x, best.sprite.y, 0x86efac, 5);
      }
    }
  }

  /** Schedules boss phase abilities for every mode. */
  private updateBossSpecialTimer(dtMs: number): void {
    this.releaseStaleGuards();
    // Each boss keeps its own ability clock, phase and summons.
    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (!boss.active) continue;

      if (rt.superboss && boss.phase >= 2) {
        rt.turretTimerMs -= dtMs;
        if (rt.turretTimerMs <= 0) {
          // Phase III doubles the deployment rate.
          rt.turretTimerMs = boss.phase >= 3 ? 5000 : 10000;
          this.deploySuperTurret(rt);
        }
      }
      if (rt.superboss && boss.phase >= 5) {
        rt.summonTimerMs -= dtMs;
        if (rt.summonTimerMs <= 0) {
          rt.summonTimerMs = 18000;
          this.summonBossForSuper(rt);
        }
      }

      rt.timerMs -= dtMs;
      if (rt.timerMs > 0) continue;
      const abilities = boss.phaseAbilities.filter((id) => this.bossAbilityAllowed(id));
      if (abilities.length === 0) {
        rt.timerMs = 9000;
        continue;
      }
      const ability = abilities[rt.abilityStep % abilities.length];
      rt.abilityStep += 1;
      rt.timerMs = Math.max(4200, 10800 - (boss.phase - 1) * 1400 - this.sector * 200);
      this.castBossAbility(ability, boss, rt.token);
    }
  }

  /** Superboss turrets belong to it and die when it dies. */
  private deploySuperTurret(runtime: BossRuntime): void {
    const owned = this.turrets
      .getActiveItems()
      .filter((t) => t.ownerToken === runtime.token).length;
    if (owned >= 8) return;
    const pool: TurretTypeId[] = ['pulse', 'spread', 'laser', 'plasma'];
    const kind = pool[Phaser.Math.Between(0, pool.length - 1)];
    const turret = this.turrets.acquire(
      Phaser.Math.Between(56, this.scale.width - 56),
      Phaser.Math.Between(96, Math.round(this.scale.height * 0.36)),
      kind,
      this.waveMgr.getHpScale() * (runtime.boss.phase >= 3 ? 1.25 : 1)
    );
    if (turret) turret.ownerToken = runtime.token;
    this.discoverTurret(kind);
    this.spawnBurst(turret?.sprite.x ?? this.scale.width * 0.5, turret?.sprite.y ?? 120, 0xf0abfc, 12);
  }

  private bossAbilityAllowed(id: BossAbilityId): boolean {
    if (this.mode === 'bossRush') {
      return !['turret', 'escorts', 'kamikaze', 'guards'].includes(id);
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // BOSS ROSTER: simultaneous bosses, minion ownership and the Superboss
  // ---------------------------------------------------------------------------

  private registerBoss(
    boss: Boss,
    opts: { superboss?: boolean; ownerToken?: number | null; timerMs?: number } = {}
  ): BossRuntime {
    const runtime: BossRuntime = {
      boss,
      token: this.bossTokenSeq++,
      ownerToken: opts.ownerToken ?? null,
      timerMs: opts.timerMs ?? 6200,
      abilityStep: 0,
      superboss: Boolean(opts.superboss),
      turretTimerMs: 3600,
      summonTimerMs: 9000,
      phase4Boost: false,
      phase5Applied: false
    };
    boss.onPhaseChange = (change) => this.onBossPhase(runtime, change);
    this.bossRuntimes.push(runtime);
    this.syncPrimaryBoss();
    return runtime;
  }

  private syncPrimaryBoss(): void {
    this.boss = this.bossRuntimes.find((rt) => rt.boss.active)?.boss ?? null;
  }

  private activeBossCount(): number {
    return this.bossRuntimes.reduce((n, rt) => n + (rt.boss.active ? 1 : 0), 0);
  }

  private removeBossRuntime(runtime: BossRuntime): void {
    const idx = this.bossRuntimes.indexOf(runtime);
    if (idx >= 0) this.bossRuntimes.splice(idx, 1);
  }

  private onBossPhase(runtime: BossRuntime, change: BossPhaseChange): void {
    const boss = runtime.boss;
    const accent = boss.config.accentColor;
    this.lastHudBossKey = '';
    runtime.timerMs = Math.min(runtime.timerMs, 1400);
    soundEngine.playBossWarning();
    if (saveManager.getState().settings.shakeLevel !== 'off') {
      this.cameras.main.shake(220, 0.006);
    }

    // A visible ring and burst at the hull sells every phase change.
    this.triggerShockwave(boss.sprite.x, boss.sprite.y, parseInt(accent.replace('#', ''), 16));
    this.spawnBurst(boss.sprite.x, boss.sprite.y, parseInt(accent.replace('#', ''), 16), change.phase >= 4 ? 26 : 16);

    if (!runtime.superboss) {
      this.showChallengeBanner(
        `${boss.displayName} — PHASE ${ROMAN[change.phase - 1] ?? change.phase}`,
        `${change.title}. Its attack pattern changes.`,
        3000,
        accent
      );
      return;
    }

    // Superboss milestones use five scripted phases.
    if (change.phase === 2) {
      runtime.turretTimerMs = 2200;
      this.announcer?.push({ kicker: 'SUPERBOSS', title: 'PHASE II — TURRET DEPLOYMENT', body: 'Hostile turrets are deploying. Destroy them.', accent, ttlMs: 4000 });
    } else if (change.phase === 3) {
      runtime.turretTimerMs = 1000;
      this.announcer?.push({ kicker: 'SUPERBOSS', title: 'PHASE III — TURRET OVERLOAD', body: 'Turret deployment rate is doubled.', accent, ttlMs: 4000 });
    } else if (change.phase === 4) {
      if (!runtime.phase4Boost) {
        runtime.phase4Boost = true;
        boss.attackRateMult *= 0.5;
      }
      this.announcer?.push({ kicker: 'SUPERBOSS', title: 'PHASE IV — RAPID ASSAULT', body: 'Attack rate doubled. Read the gaps.', accent, ttlMs: 4000 });
    } else if (change.phase >= 5) {
      this.enterSuperFinalPhase(runtime);
    }
  }

  private enterSuperFinalPhase(runtime: BossRuntime): void {
    if (runtime.phase5Applied) return;
    runtime.phase5Applied = true;
    const boss = runtime.boss;
    const oldMax = boss.maxHp;
    // The maximum doubles and the current hull gains the same amount, so the
    // transition can never kill the boss or leave it in an exploit state.
    boss.maxHp = oldMax * 2;
    boss.hp = Math.min(boss.maxHp, boss.hp + oldMax);
    boss.radius = 64;
    boss.sprite.setScale(1.95);
    boss.attackRateMult = Math.max(0.4, boss.attackRateMult);
    boss.restoreShield(Math.round(boss.maxShield * 0.5));
    this.triggerShockwave(boss.sprite.x, boss.sprite.y, 0xf0abfc);
    this.spawnBurst(boss.sprite.x, boss.sprite.y, 0xf0abfc, 48);
    this.spawnBurst(boss.sprite.x, boss.sprite.y, 0xffffff, 24);
    this.announcer?.push({
      kicker: 'FINAL PHASE',
      title: 'PHASE V — FINAL ASCENSION',
      body: 'Its hull doubles. It is waking other bosses.',
      accent: '#f0abfc',
      ttlMs: 4000
    });
    this.flashScreen(0xf0abfc, 260);
    this.summonBossForSuper(runtime);
    this.summonBossForSuper(runtime);
  }

  private summonBossForSuper(runtime: BossRuntime): void {
    if (!runtime.boss.active) return;
    const summoned = this.bossRuntimes.filter(
      (rt) => rt.ownerToken === runtime.token && rt.boss.active
    ).length;
    if (summoned >= 2) return;
    const cfg = getBossForWave(Math.max(10, Math.min(40, this.waveMgr.currentWave - 10)));
    const x = Phaser.Math.Clamp(
      runtime.boss.sprite.x + Phaser.Math.Between(-190, 190),
      84,
      this.scale.width - 84
    );
    const boss = new Boss(this, x, cfg, saveManager.getState().settings.reducedFlashing, {
      hpMult: 0.5,
      shield: 0,
      phases: 2,
      displayName: `SUMMONED ${cfg.name.replace(/^THE\s+/i, '').toUpperCase()}`,
      attackRateMult: 1.05,
      bulletSpeedMult: 1.05
    });
    boss.arrivalY = -90;
    boss.sprite.setPosition(x, -90);
    this.registerBoss(boss, { ownerToken: runtime.token, timerMs: 7000 });
    this.discoverBoss(cfg.id);
    this.announcer?.push({
      kicker: 'SUPERBOSS',
      title: 'BOSS SUMMONED',
      body: `${boss.displayName} answers the Leviathan.`,
      accent: '#f43f5e',
      ttlMs: 3000
    });
    this.triggerShockwave(x, 140, 0xf43f5e);
  }

  /** Every token owned by this boss, including bosses it summoned (recursive). */
  private bossHierarchyTokens(root: BossRuntime): Set<number> {
    const tokens = new Set<number>([root.token]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const other of this.bossRuntimes) {
        if (other.ownerToken !== null && tokens.has(other.ownerToken) && !tokens.has(other.token)) {
          tokens.add(other.token);
          changed = true;
        }
      }
    }
    return tokens;
  }

  /** Removes a boss, every boss it summoned, and every minion and turret it owns. */
  private purgeBossHierarchy(root: BossRuntime): void {
    const tokens = this.bossHierarchyTokens(root);
    for (const rt of [...this.bossRuntimes]) {
      if (!tokens.has(rt.token)) continue;
      rt.boss.destroy();
      this.removeBossRuntime(rt);
    }
    // Minions die with their owner. They never award coins, score or kills.
    this.enemies.forEachActive((enemy) => {
      if (enemy.ownerToken > 0 && tokens.has(enemy.ownerToken)) enemy.deactivate();
    });
    this.turrets.forEachActive((turret) => {
      if (turret.ownerToken > 0 && tokens.has(turret.ownerToken)) turret.deactivate();
    });
    if (root.superboss) {
      this.enemyBullets.forEachActive((bullet) => bullet.deactivate());
      this.bossSpecials?.clear();
      this.hazards?.clear();
    }
    this.syncPrimaryBoss();
  }

  private flashScreen(color: number, durationMs: number): void {
    const flash = this.add
      .rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width, this.scale.height, color, 0.35)
      .setDepth(30);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: durationMs,
      ease: 'Cubic.easeOut',
      onComplete: () => flash.destroy()
    });
  }

  private castBossAbility(id: BossAbilityId, boss: Boss, ownerToken = 0): void {
    const bx = boss.sprite.x;
    const by = boss.sprite.y;
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const accent = boss.config.accentColor;
    const power = 1 + (this.sector - 1) * 0.18 + (boss.phase - 1) * 0.18;

    switch (id) {
      case 'lockdown':
        this.bossSpecials.castLockdown(bx, by, power, accent);
        break;
      case 'echo':
      case 'decoys':
        this.bossSpecials.castEcho(bx, by, boss.sprite.texture.key, accent, px, py);
        break;
      case 'rift':
        this.bossSpecials.castRift(accent);
        break;
      case 'guards': {
        let spawned = 0;
        for (let i = 0; i < 2; i++) {
          const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 2;
          if (this.spawnBossGuard(bx + Math.cos(angle) * 96, Phaser.Math.Clamp(by + Math.sin(angle) * 60, 90, this.scale.height * 0.5), ownerToken)) {
            spawned += 1;
          }
        }
        if (spawned > 0) {
          this.bossGuardsAlive += spawned;
          this.showChallengeBanner('ROYAL GUARD', `${spawned} Praetorian shield the boss. Break them.`, 2600, accent);
        }
        break;
      }
      case 'fracture':
        this.bossSpecials.castFracture(accent, px, py, boss.phase >= 4 ? 4 : 3);
        break;
      case 'kamikaze':
        for (let i = 0; i < 3; i++) this.spawnKamikaze(ownerToken);
        this.showChallengeBanner('KAMIKAZE CALL', 'Three suicide darts are closing on your hull.', 2200, '#ef4444');
        break;
      case 'escorts':
        this.spawnBossEscort(bx - 70, by + 26, ownerToken);
        this.spawnBossEscort(bx + 70, by + 26, ownerToken);
        break;
      case 'wall':
        boss.queuePattern('wall');
        break;
      case 'zone':
        this.bossSpecials.castFracture(accent, px, py, 2);
        break;
      case 'gravity': {
        const gx = Phaser.Math.Clamp(px, 110, this.scale.width - 110);
        const gy = Phaser.Math.Clamp(py - 130, 120, this.scale.height * 0.55);
        const circle = this.add.circle(gx, gy, 160, 0x312e81, 0.14).setStrokeStyle(3, 0x818cf8, 0.8).setDepth(6);
        this.gravityWells.push({ x: gx, y: gy, radius: 160, remainingMs: 5200, tickMs: 0, circle });
        break;
      }
      case 'turret': {
        if (this.mode === 'bossRush') break;
        const pool: TurretTypeId[] = ['pulse', 'laser', 'spread', 'plasma'];
        const kind = pool[Phaser.Math.Between(0, pool.length - 1)];
        const turret = this.turrets.acquire(Phaser.Math.Between(60, this.scale.width - 60), Phaser.Math.Between(100, 180), kind, this.waveMgr.getHpScale());
        if (turret) turret.ownerToken = ownerToken;
        this.discoverTurret(kind);
        break;
      }
      case 'teleport': {
        const nx = Phaser.Math.Between(80, this.scale.width - 80);
        const ny = Phaser.Math.Between(110, Math.round(this.scale.height * 0.45));
        this.spawnBurst(bx, by, 0x60a5fa, 14);
        boss.blinkTo(nx, ny);
        this.spawnBurst(nx, ny, 0x60a5fa, 14);
        break;
      }
      case 'rapid':
        boss.rapidFireMs = 2600 + boss.phase * 500;
        break;
      case 'barrier':
        boss.restoreShield(boss.maxShield * 0.22);
        break;
    }
    // Keep the screen quiet in multi-boss fights: only one boss announces its
    // abilities, so the stack never floods the player.
    if (id !== 'wall' && id !== 'rapid' && id !== 'barrier' && this.activeBossCount() === 1) {
      this.showChallengeBanner(
        `${boss.displayName} • ${BOSS_ABILITY_NAMES[id].toUpperCase()}`,
        'Read the arena and move.',
        1700,
        accent
      );
    }
  }

  private spawnKamikaze(ownerToken = 0): void {
    const cfg = this.waveMgr.configFor('kamikaze');
    const x = Phaser.Math.Between(cfg.radius + 20, this.scale.width - cfg.radius - 20);
    const enemy = this.enemies.acquire(
      x,
      70,
      cfg,
      this.waveMgr.getHpScale(),
      this.waveMgr.getSpeedScale(),
      this.waveMgr.getFireIntervalScale(),
      this.waveMgr.getProjectileSpeedScale(),
      true,
      true
    );
    if (enemy) {
      enemy.ownerToken = ownerToken;
      this.discoverEnemy(cfg.codexId ?? cfg.id);
    }
  }

  /** Contact damage is applied once, then the Kamikaze is removed. */
  private checkKamikazeCollisions(): void {
    if (this.player.invulnTimerMs > 0 || this.isGameOver) return;
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    this.enemies.forEachActive((enemy) => {
      if (!enemy.active || !enemy.config.ramDamage) return;
      if (Math.hypot(enemy.sprite.x - px, enemy.sprite.y - py) > enemy.radius + this.player.radius) return;
      const damage = enemy.config.ramDamage;
      const ex = enemy.sprite.x;
      const ey = enemy.sprite.y;
      enemy.deactivate();
      this.spawnBurst(ex, ey, 0xef4444, 18);
      soundEngine.playExplosion(false);
      this.damagePlayer(damage, true);
    });
  }

  private spawnBossGuard(x: number, y: number, ownerToken = 0): boolean {
    if (this.enemies.getActiveItems().length >= 26) return false;
    const cfg = this.waveMgr.configFor('guard');
    const guard = this.enemies.acquire(
      Phaser.Math.Clamp(x, cfg.radius + 16, this.scale.width - cfg.radius - 16),
      Phaser.Math.Clamp(y, 70, this.scale.height * 0.5),
      cfg,
      this.waveMgr.getHpScale() * 1.1,
      this.waveMgr.getSpeedScale(),
      this.waveMgr.getFireIntervalScale(),
      this.waveMgr.getProjectileSpeedScale(),
      true,
      true
    );
    if (guard) guard.ownerToken = ownerToken;
    this.discoverEnemy(cfg.codexId ?? cfg.id);
    return Boolean(guard);
  }

  /** Clears a guard debuff if the guards somehow vanish. */
  private releaseStaleGuards(): void {
    if (this.bossGuardsAlive <= 0) return;
    const guards = this.enemies
      .getActiveItems()
      .some((enemy) => enemy.active && enemy.config.id === 'guard');
    if (!guards) this.bossGuardsAlive = 0;
  }

  private discoverTurret(id: string): void {
    if (this.mode === 'training') return;
    const state = saveManager.getState();
    if (!state.discoveredTurrets.includes(id)) {
      state.discoveredTurrets.push(id);
      saveManager.persistDeferred(state);
    }
  }

  private discoverBoss(id: string): void {
    const state = saveManager.getState();
    if (!state.discoveredBosses.includes(id)) {
      state.discoveredBosses.push(id);
      saveManager.persistDeferred(state);
    }
  }

  private addShipMasteryXp(amount: number): void {
    if (this.mode !== 'classic' || amount <= 0) return;
    const state = saveManager.getState();
    const shipId = state.selectedShipId;
    if (!state.shipMastery[shipId]) state.shipMastery[shipId] = { xp: 0, claimed: [] };
    state.shipMastery[shipId].xp += amount;
    saveManager.persistDeferred(state);
  }

  private explodePlayerBullet(bullet: Projectile, x: number, y: number): void {
    const radius = bullet.explosiveRadius;
    if (radius <= 0) return;
    const splashDmg = Math.max(1, Math.round(bullet.damage * bullet.splashMult));
    this.enemies.forEachActive((enemy) => {
      if (!enemy.active || bullet.hitTargets.has(enemy)) return;
      if (Math.hypot(enemy.sprite.x - x, enemy.sprite.y - y) <= radius + enemy.radius) {
        this.damageEnemy(enemy, splashDmg);
      }
    });
    this.turrets.forEachActive((turret) => {
      if (!turret.active) return;
      if (Math.hypot(turret.sprite.x - x, turret.sprite.y - y) <= radius + turret.radius) {
        this.damageTurret(turret, Math.round(splashDmg * this.bulletBusterMult));
      }
    });
    if (
      this.bossRuntimes.some(
        (rt) =>
          rt.boss.active &&
          Math.hypot(rt.boss.sprite.x - x, rt.boss.sprite.y - y) <= radius + rt.boss.radius
      )
    ) {
      for (const rt of this.bossRuntimes) {
        if (
          rt.boss.active &&
          Math.hypot(rt.boss.sprite.x - x, rt.boss.sprite.y - y) <= radius + rt.boss.radius
        ) {
          this.damageBoss(Math.round(splashDmg * 0.8), rt.boss);
        }
      }
    }

    const ring = this.add
      .circle(x, y, 10, 0xfacc15, 0.22)
      .setStrokeStyle(2, 0xfef08a, 0.8)
      .setDepth(12)
      .setScale(0.4);
    this.tweens.add({
      targets: ring,
      scale: radius / 10,
      alpha: 0,
      duration: 240,
      onComplete: () => ring.destroy()
    });
    this.spawnBurst(x, y, 0xfacc15, 8);
  }

  private performNuke(): void {
    const state = saveManager.getState();
    const stats = this.abilityStats('nuke');
    const nuke = getNukeLevelValues(stats.level);
    const bossSlice = nuke.bossSlice;
    const chainMs = nuke.chainMs;
    const falloutMs = nuke.falloutMs;
    const falloutRadius = 132 * stats.radiusMult;
    if (this.mode === 'classic') {
      state.stats.totalNukesUsed += 1;
      evaluateAchievements(state);
      saveManager.persist(state);
    }

    soundEngine.playNuke();
    soundEngine.playBossWarning();
    const shakeLevel = state.settings.shakeLevel;
    if (shakeLevel !== 'off') {
      this.cameras.main.shake(1400, shakeLevel === 'low' ? 0.012 : 0.03);
    }

    const reducedFlash = state.settings.reducedFlashing;
    if (this.hudRoot) {
      if (this.nukeFlashEl) this.nukeFlashEl.remove();
      const flash = document.createElement('div');
      flash.className = 'nuke-flash' + (reducedFlash ? ' is-reduced' : '');
      this.hudRoot.appendChild(flash);
      this.nukeFlashEl = flash;
      window.setTimeout(() => {
        flash.remove();
        if (this.nukeFlashEl === flash) this.nukeFlashEl = null;
      }, reducedFlash ? 1600 : 3000);
    }

    const centerX = this.scale.width * 0.5;
    const centerY = this.scale.height * 0.42;
    this.detonateNukeCell(centerX, centerY, 1.6);

    // Guaranteed purge. Normal hulls and turrets die whatever their health is.
    this.enemies.getActiveItems().forEach((enemy) =>
      this.damageEnemy(enemy, Math.max(enemy.maxHp, 1) * 8 + 5000)
    );
    this.turrets.getActiveItems().forEach((turret) =>
      this.damageTurret(turret, Math.max(turret.maxHp, 1) * 8 + 5000)
    );
    this.enemyBullets.forEachActive((b) => b.deactivate());

    // Bosses lose a large slice, but a button never ends a boss fight alone.
    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (!boss.active) continue;
      const safe = Math.min(
        Math.max(0, boss.hp + boss.shield - 1),
        Math.round(boss.maxHp * bossSlice)
      );
      if (safe > 0) boss.applyDamage(safe);
      boss.flashHit();
      this.spawnBurst(boss.sprite.x, boss.sprite.y, 0xfef08a, 30);
    }

    // Chained detonations across the whole arena. Levels extend the window.
    this.nukeChainMs = chainMs;
    this.nukeChainTickMs = 0;

    // Radioactive fallout. It never damages the player.
    const zonePoints = [
      { x: this.scale.width * 0.25, y: this.scale.height * 0.32 },
      { x: this.scale.width * 0.5, y: this.scale.height * 0.42 },
      { x: this.scale.width * 0.75, y: this.scale.height * 0.32 },
      { x: this.scale.width * 0.5, y: this.scale.height * 0.62 }
    ];
    for (const pt of zonePoints) {
      const circle = this.add
        .circle(pt.x, pt.y, 132, 0xa3e635, 0.14)
        .setStrokeStyle(3, 0x84cc16, 0.7)
        .setDepth(5);
      this.falloutZones.push({
        x: pt.x,
        y: pt.y,
        radius: falloutRadius,
        remainingMs: falloutMs,
        tickMs: 700,
        circle
      });
    }
    this.falloutTimeMs = falloutMs;
    this.showChallengeBanner(
      'NUKE DEPLOYED',
      `Chain detonations for ${(chainMs / 1000).toFixed(1)}s. Every normal hull is gone. Fallout for ${Math.round(falloutMs / 1000)}s.`,
      3800,
      '#facc15'
    );
  }

  /** Chained detonations for the 5 second NUKE window. */
  private updateNukeChain(dtMs: number): void {
    if (this.nukeChainMs <= 0) return;
    this.nukeChainMs = Math.max(0, this.nukeChainMs - dtMs);
    this.nukeChainTickMs -= dtMs;
    if (this.nukeChainTickMs > 0) return;
    this.nukeChainTickMs = 170;

    const x = Phaser.Math.Between(26, Math.max(32, this.scale.width - 26));
    const y = Phaser.Math.Between(70, Math.max(80, this.scale.height - 80));
    this.detonateNukeCell(x, y, 1);

    // Late spawns and stragglers die the moment the chain touches them.
    this.enemies.getActiveItems().forEach((enemy) =>
      this.damageEnemy(enemy, Math.max(enemy.maxHp, 1) * 8 + 5000)
    );
    this.turrets.getActiveItems().forEach((turret) =>
      this.damageTurret(turret, Math.max(turret.maxHp, 1) * 8 + 5000)
    );
    this.enemyBullets.forEachActive((b) => b.deactivate());

    // Bosses take a chip of their maximum hull per detonation.
    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (!boss.active) continue;
      const safe = Math.min(
        Math.max(0, boss.hp + boss.shield - 1),
        Math.round(boss.maxHp * 0.005)
      );
      if (safe > 0) boss.applyDamage(safe);
      boss.flashHit();
    }

    const state = saveManager.getState();
    if (state.settings.shakeLevel !== 'off') {
      this.cameras.main.shake(200, state.settings.shakeLevel === 'low' ? 0.006 : 0.016);
    }
  }

  /** One chained fireball: flash, ring, sparks and a boom. */
  private detonateNukeCell(x: number, y: number, scale: number): void {
    const blast = this.add
      .circle(x, y, 40 * scale, 0xfef9c3, 0.7)
      .setStrokeStyle(5, 0xffffff, 1)
      .setDepth(14)
      .setScale(0.4);
    this.tweens.add({
      targets: blast,
      scale: 8 * scale,
      alpha: 0,
      duration: 480,
      ease: 'Cubic.easeOut',
      onComplete: () => blast.destroy()
    });
    this.triggerShockwave(x, y, 0xfacc15);
    this.spawnBurst(x, y, 0xfef08a, 16);
    this.spawnBurst(x, y, 0xf97316, 12);
    soundEngine.playExplosion(false);
  }

  /** Minefield: armed mines around the hull. Levels add more mines. */
  private dropMines(): void {
    const count = 3 + this.abilityStats('minefield').countAdd;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * 48;
      const x = Phaser.Math.Clamp(this.player.sprite.x + offset, 30, this.scale.width - 30);
      const y = Phaser.Math.Clamp(
        this.player.sprite.y + (i % 2 === 1 ? 44 : 14),
        80,
        this.scale.height - 60
      );
      const sprite = this.add
        .circle(x, y, 12, 0xf59e0b, 0.28)
        .setStrokeStyle(2, 0xfde68a, 0.9)
        .setDepth(7);
      this.mines.push({ sprite, remainingMs: 9000, armMs: 260 });
    }
    this.triggerShockwave(this.player.sprite.x, this.player.sprite.y, 0xf59e0b);
  }

  private updateMines(dtMs: number): void {
    if (this.mines.length === 0) return;
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mine = this.mines[i];
      mine.remainingMs -= dtMs;
      mine.armMs = Math.max(0, mine.armMs - dtMs);
      mine.sprite.setAlpha(0.2 + Math.abs(Math.sin(this.time.now / 180 + i)) * 0.14);
      if (mine.remainingMs <= 0) {
        mine.sprite.destroy();
        this.mines.splice(i, 1);
        continue;
      }
      if (mine.armMs > 0) continue;
      let trigger = false;
      this.enemies.forEachActive((enemy) => {
        if (Math.hypot(enemy.sprite.x - mine.sprite.x, enemy.sprite.y - mine.sprite.y) < 36) trigger = true;
      });
      if (!trigger) {
        this.enemyBullets.forEachActive((b) => {
          if (Math.hypot(b.sprite.x - mine.sprite.x, b.sprite.y - mine.sprite.y) < 26) trigger = true;
        });
      }
      if (!trigger) {
        for (const rt of this.bossRuntimes) {
          if (rt.boss.active && Math.hypot(rt.boss.sprite.x - mine.sprite.x, rt.boss.sprite.y - mine.sprite.y) < rt.boss.radius + 20) trigger = true;
        }
      }
      if (trigger) {
        this.detonateMine(mine.sprite.x, mine.sprite.y);
        mine.sprite.destroy();
        this.mines.splice(i, 1);
      }
    }
  }

  private detonateMine(x: number, y: number): void {
    const stats = this.abilityStats('minefield');
    const radius = 104 * stats.radiusMult;
    const dmg = Math.max(30, Math.round(this.player.baseDamage * 2.4 * stats.damageMult));
    this.enemies.forEachActive((enemy) => {
      if (Math.hypot(enemy.sprite.x - x, enemy.sprite.y - y) <= radius) this.damageEnemy(enemy, dmg);
    });
    this.turrets.forEachActive((turret) => {
      if (Math.hypot(turret.sprite.x - x, turret.sprite.y - y) <= radius) this.damageTurret(turret, dmg);
    });
    this.enemyBullets.forEachActive((b) => {
      if (Math.hypot(b.sprite.x - x, b.sprite.y - y) <= radius) b.deactivate();
    });
    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (!boss.active) continue;
      if (Math.hypot(boss.sprite.x - x, boss.sprite.y - y) <= radius + boss.radius) {
        this.damageBoss(dmg, boss);
      }
    }
    this.triggerShockwave(x, y, 0xf59e0b);
    this.spawnBurst(x, y, 0xf59e0b, 22);
    soundEngine.playExplosion(false);
  }

  private updateFallout(dtMs: number): void {
    this.falloutTimeMs = Math.max(0, this.falloutTimeMs - dtMs);
    for (let i = this.falloutZones.length - 1; i >= 0; i--) {
      const zone = this.falloutZones[i];
      zone.remainingMs -= dtMs;
      zone.tickMs -= dtMs;
      zone.circle.setAlpha(0.07 + Math.sin(this.time.now / 260 + i) * 0.025);
      if (zone.remainingMs <= 0) {
        zone.circle.destroy();
        this.falloutZones.splice(i, 1);
        continue;
      }
      if (zone.tickMs > 0) continue;
      zone.tickMs = 700;

      this.enemies.forEachActive((enemy) => {
        if (Math.hypot(enemy.sprite.x - zone.x, enemy.sprite.y - zone.y) <= zone.radius) {
          this.damageEnemy(enemy, Math.round(enemy.maxHp * 0.035) + 8);
        }
      });
      this.turrets.forEachActive((turret) => {
        if (Math.hypot(turret.sprite.x - zone.x, turret.sprite.y - zone.y) <= zone.radius) {
          this.damageTurret(turret, Math.round(turret.maxHp * 0.03) + 6);
        }
      });
      for (const rt of this.bossRuntimes) {
        const boss = rt.boss;
        if (!boss.active) continue;
        if (Math.hypot(boss.sprite.x - zone.x, boss.sprite.y - zone.y) > zone.radius + 30) continue;
        const radDmg = Math.round(boss.maxHp * 0.004) + 18;
        boss.hp = Math.max(1, boss.hp - radDmg);
        boss.flashHit();
        this.spawnBurst(boss.sprite.x, boss.sprite.y, 0xa3e635, 2);
      }
    }
  }

  private updateGravityWells(dtMs: number): void {
    const stats = this.abilityStats('gravityWell');
    for (let i = this.gravityWells.length - 1; i >= 0; i--) {
      const well = this.gravityWells[i];
      well.remainingMs -= dtMs;
      well.tickMs -= dtMs;
      const pulse = 1 + Math.sin(this.time.now / 180) * 0.12;
      well.circle.setScale(pulse);
      well.circle.setAlpha(0.16 + Math.sin(this.time.now / 220) * 0.05);

      const dtSec = dtMs / 1000;
      // The pull is stronger than every normal hull's speed so the well is
      // visibly working in every mode (Hardcore included).
      this.enemies.forEachActive((enemy) => {
        const dx = well.x - enemy.sprite.x;
        const dy = well.y - enemy.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4 && dist <= well.radius * 1.25 + enemy.radius) {
          const strength = 330 * (1 - Math.min(0.55, dist / (well.radius * 1.6)));
          enemy.sprite.x += (dx / dist) * strength * dtSec;
          enemy.sprite.y += (dy / dist) * strength * dtSec;
        }
      });
      for (const rt of this.bossRuntimes) {
        const boss = rt.boss;
        if (!boss.active) continue;
        const dx = well.x - boss.sprite.x;
        const dy = well.y - boss.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10 && dist <= well.radius + 60) {
          boss.sprite.x += (dx / dist) * 42 * dtSec;
          boss.sprite.y += (dy / dist) * 24 * dtSec;
        }
      }

      if (well.tickMs <= 0) {
        well.tickMs = 400;
        this.enemies.forEachActive((enemy) => {
          if (Math.hypot(enemy.sprite.x - well.x, enemy.sprite.y - well.y) <= well.radius) {
            this.damageEnemy(enemy, Math.round((enemy.maxHp * 0.04 + 8) * stats.damageMult));
          }
        });
        this.turrets.forEachActive((turret) => {
          if (Math.hypot(turret.sprite.x - well.x, turret.sprite.y - well.y) <= well.radius) {
            this.damageTurret(turret, Math.round(14 * stats.damageMult));
          }
        });
        for (const rt of this.bossRuntimes) {
          const boss = rt.boss;
          if (!boss.active) continue;
          if (Math.hypot(boss.sprite.x - well.x, boss.sprite.y - well.y) <= well.radius + 40) {
            this.damageBoss(Math.round(18 * stats.damageMult), boss);
          }
        }
      }

      if (well.remainingMs <= 0) {
        well.circle.destroy();
        this.gravityWells.splice(i, 1);
      }
    }
  }

  private updateChallengeState(dtMs: number): void {
    if (this.challengeWarningMs > 0) {
      this.challengeWarningMs -= dtMs;
      if (this.challengeWarningMs <= 0 && this.challengeOffer) {
        const kind = this.challengeOffer;
        this.challengeOffer = null;
        this.startChallenge(kind);
      }
    }

    if (this.challengeBannerMs > 0) {
      this.challengeBannerMs = Math.max(0, this.challengeBannerMs - dtMs);
      if (this.challengeBannerMs === 0) {
        const el = this.hudRoot?.querySelector<HTMLElement>('#challenge-banner');
        el?.classList.remove('is-visible');
      }
    }

    if (this.activeChallenge === 'blackout' && this.challengeOverlay) {
      this.challengeOverlay.setSize(this.scale.width, this.scale.height);
      if (this.challengeMarkers) {
        this.challengeMarkers.clear();
        this.challengeMarkers.fillStyle(0xf87171, 0.95);
        this.enemies.forEachActive((enemy) => {
          this.challengeMarkers!.fillTriangle(
            enemy.sprite.x,
            enemy.sprite.y,
            enemy.sprite.x - 7,
            enemy.sprite.y - 15,
            enemy.sprite.x + 7,
            enemy.sprite.y - 15
          );
        });
        if (this.boss && this.boss.active) {
          this.challengeMarkers.fillStyle(0xfacc15, 1);
          this.challengeMarkers.fillCircle(this.boss.sprite.x, this.boss.sprite.y - 70, 9);
        }
        this.turrets.forEachActive((turret) => {
          this.challengeMarkers!.fillStyle(0x38bdf8, 0.9);
          this.challengeMarkers!.fillRect(turret.sprite.x - 5, turret.sprite.y - 22, 10, 10);
        });
      }
    }
  }

  private startChallenge(kind: ChallengeKind): void {
    this.activeChallenge = kind;
    this.challengeRewardMult = kind === 'eliteSquad' ? 1.75 : 1;
    this.enemyArmorMult = kind === 'ironclad' ? 0.62 : 1;
    const info = CHALLENGE_INFO[kind];

    if (kind === 'swarm') {
      this.waveMgr.addExtraSpawns(Math.round(this.waveMgr.totalEnemiesToSpawn * 0.85));
    } else if (kind === 'ambush') {
      const ambushCfg = [ENEMIES.fighter, ENEMIES.tank, ENEMIES.fighter, ENEMIES.weaver, ENEMIES.scout, ENEMIES.fighter];
      this.spawnFormation(ambushCfg.slice(0, 4), 'vee');
      this.spawnFormation(ambushCfg.slice(4), 'flank');
    } else if (kind === 'eliteSquad') {
      this.spawnFormation([ENEMIES.elite, ENEMIES.elite, ENEMIES.elite], 'vee');
    }

    // Existing enemies must also feel speed / fire-rate events immediately.
    if (kind === 'velocity' || kind === 'overdrive') {
      this.enemies.forEachActive((enemy) => {
        enemy.applyLiveModifiers(kind === 'velocity' ? 1.45 : 1, kind === 'overdrive' ? 0.62 : 1);
      });
    }

    if (kind === 'blackout') {
      this.challengeOverlay = this.add
        .rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width, this.scale.height, 0x020617, 0.82)
        .setDepth(7.5)
        .setScrollFactor(0);
      this.challengeMarkers = this.add.graphics().setDepth(14);
    }

    this.showChallengeBanner(info.title, info.subtitle, 3600, info.color);
    soundEngine.playBossWarning();
  }

  private endChallenge(completed: boolean): void {
    if (this.challengeOverlay) {
      this.challengeOverlay.destroy();
      this.challengeOverlay = null;
    }
    if (this.challengeMarkers) {
      this.challengeMarkers.destroy();
      this.challengeMarkers = null;
    }
    if (completed && this.activeChallenge) {
      soundEngine.playWaveClear();
    }
    this.activeChallenge = null;
    this.challengeRewardMult = 1;
    this.enemyArmorMult = 1;
  }

  /**
   * All gameplay announcements go through one compact, dismissible stack.
   * They never live longer than 4 seconds and never cover the boss bar.
   */
  private showChallengeBanner(title: string, subtitle: string, durationMs: number, color: string): void {
    const ttlMs = Math.max(1600, Math.min(3800, durationMs));
    if (!this.announcer) {
      if (this.pendingAnnouncements.length < 4) {
        this.pendingAnnouncements.push({ title, body: subtitle, accent: color, ttlMs });
      }
      return;
    }
    this.announcer.push({ title, body: subtitle, accent: color, ttlMs });
    this.challengeBannerMs = 0;
  }

  private startTrainingArena(): void {
    this.waveMgr.startWave(1);
    this.trainingSpawnTimerMs = 700;
    this.trainingBossSpawned = false;
    if (this.trainingConfig?.spawnBoss) this.spawnTrainingBoss();
  }

  private updateTraining(dtMs: number): void {
    const cfg = this.trainingConfig;
    if (!cfg || !cfg.spawnEnemies) return;
    if (this.enemies.getActiveItems().length >= cfg.enemyCount) return;
    this.trainingSpawnTimerMs -= dtMs;
    if (this.trainingSpawnTimerMs > 0) return;
    this.trainingSpawnTimerMs = Math.max(350, cfg.spawnIntervalMs);
    this.spawnTrainingEnemy();
  }

  private spawnTrainingEnemy(): void {
    const cfg = this.trainingConfig;
    if (!cfg) return;
    const pool: EnemyTypeId[] =
      cfg.enemyTypes.length > 0 ? cfg.enemyTypes : (['fighter'] as EnemyTypeId[]);
    const type = pool[Phaser.Math.Between(0, pool.length - 1)];
    const enemyCfg = ENEMIES[type];
    const margin = enemyCfg.radius + 24;
    const x = Phaser.Math.Between(margin, Math.max(margin + 10, this.scale.width - margin));
    const enemy = this.enemies.acquire(
      x,
      -30,
      enemyCfg,
      1,
      1,
      1,
      1,
      cfg.enemiesMove,
      cfg.enemiesShoot
    );
    if (enemy) {
      enemy.reducedFlashing = saveManager.getState().settings.reducedFlashing;
    }
  }

  private spawnTrainingBoss(): void {
    const bossCfg = getBossForWave(10);
    const boss = new Boss(
      this,
      this.scale.width * 0.5,
      bossCfg,
      saveManager.getState().settings.reducedFlashing
    );
    this.registerBoss(boss, { timerMs: 6200 });
    this.trainingBossSpawned = true;
  }

  private restartTraining(): void {
    this.enemies.releaseAll();
    this.enemyBullets.releaseAll();
    this.playerBullets.releaseAll();
    this.turrets.releaseAll();
    this.powerUps.releaseAll();
    for (const rt of [...this.bossRuntimes]) rt.boss.destroy();
    this.bossRuntimes = [];
    this.boss = null;
    this.falloutZones.forEach((z) => z.circle.destroy());
    this.falloutZones = [];
    this.falloutTimeMs = 0;
    this.gravityWells.forEach((w) => w.circle.destroy());
    this.gravityWells = [];
    this.activePowerUps = [];
    this.player.sprite.x = this.scale.width * 0.5;
    this.player.sprite.y = this.scale.height - 130;
    this.player.hp = this.player.maxHp;
    this.player.shield = this.player.maxShield;
    this.player.invulnTimerMs = 900;
    for (const slot of this.abilities.slots) {
      slot.activeRemainingMs = 0;
      slot.cooldownRemainingMs = 0;
    }
    this.startTrainingArena();
    this.renderModal('paused');
  }

  private toggleTrainingSetting(
    key: keyof Pick<
      TrainingConfig,
      'spawnEnemies' | 'enemiesMove' | 'enemiesShoot' | 'spawnBoss' | 'unlimitedHealth' | 'invulnerableEnemies'
    >
  ): void {
    const cfg = this.trainingConfig;
    if (!cfg) return;
    cfg[key] = !cfg[key];
    if (key === 'spawnBoss' && cfg.spawnBoss && !this.trainingBossSpawned) {
      this.spawnTrainingBoss();
    }
    if (key === 'spawnEnemies' && cfg.spawnEnemies) {
      this.trainingSpawnTimerMs = 400;
    }
    if (key === 'enemiesMove' || key === 'enemiesShoot') {
      this.enemies.forEachActive((enemy) => {
        enemy.movementEnabled = cfg.enemiesMove;
        enemy.shootingEnabled = cfg.enemiesShoot;
      });
    }
    this.renderModal('paused');
  }

  private updatePowerUpsTimers(dtMs: number): void {
    for (let i = this.activePowerUps.length - 1; i >= 0; i--) {
      this.activePowerUps[i].remainingMs -= dtMs;
      if (this.activePowerUps[i].remainingMs <= 0) {
        this.activePowerUps.splice(i, 1);
      }
    }
  }

  private hasActivePowerUp(type: PowerUpType): boolean {
    return this.activePowerUps.some((p) => p.type === type && p.remainingMs > 0);
  }

  private grantPowerUp(type: PowerUpType): void {
    soundEngine.playPowerUp();
    if (type === 'healthCell') {
      this.player.healPercentMissing(BALANCE.POWERUP_CELL_RESTORE_RATIO);
      return;
    }
    if (type === 'shieldCell') {
      this.player.restoreShieldPercentMissing(BALANCE.POWERUP_CELL_RESTORE_RATIO);
      return;
    }

    const duration = BALANCE.POWERUP_DURATIONS_MS[type];
    const existing = this.activePowerUps.find((p) => p.type === type);
    if (existing) {
      existing.remainingMs = duration;
      existing.totalMs = duration;
    } else {
      this.activePowerUps.push({ type, remainingMs: duration, totalMs: duration });
    }
  }

  private rollPowerUpDrop(x: number, y: number, baseChance: number): void {
    const state = saveManager.getState();
    const luckCfg = getUpgradeConfig('powerUpLuck');
    const luckBonus = state.upgrades.powerUpLuck * (luckCfg.perLevelValue / 100);
    // Power-ups are rarer in Phase 4: stronger abilities cost more and drop less.
    const chance = Math.min(0.6, (baseChance + luckBonus) * 0.7);
    if (Math.random() > chance) return;

    const totalWeight = BALANCE.POWERUP_DROP_WEIGHTS.reduce((s, w) => s + w.weight, 0);
    let roll = Math.random() * totalWeight;
    for (const item of BALANCE.POWERUP_DROP_WEIGHTS) {
      roll -= item.weight;
      if (roll <= 0) {
        this.powerUps.acquire(x, y, item.type);
        return;
      }
    }
  }

  private spawnCoins(x: number, y: number, amount: number): void {
    const count = Math.min(5, Math.max(1, Math.ceil(amount / 18)));
    const perCoin = Math.max(1, Math.round(amount / count));

    let spawned = 0;
    for (const c of this.coinsPool) {
      if (!c.active) {
        c.active = true;
        c.value = perCoin;
        c.vy = Phaser.Math.Between(90, 145);
        c.sprite.setPosition(
          x + Phaser.Math.Between(-16, 16),
          y + Phaser.Math.Between(-10, 10)
        );
        c.sprite.setVisible(true);
        c.sprite.setActive(true);
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private updateCoins(dtSec: number, sfxEnabled: boolean): void {
    const magnetActive = this.hasActivePowerUp('coinMagnet') || this.hasActivePowerUp('overcharge');
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    for (const c of this.coinsPool) {
      if (!c.active) continue;

      const dx = px - c.sprite.x;
      const dy = py - c.sprite.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (magnetActive || (this.passiveMagnetRadius > 0 && dist <= this.passiveMagnetRadius)) {
        const pullSpeed = magnetActive ? 360 : 280;
        c.sprite.x += (dx / dist) * pullSpeed * dtSec;
        c.sprite.y += (dy / dist) * pullSpeed * dtSec;
      } else {
        c.sprite.y += c.vy * dtSec;
      }

      if (dist <= this.player.radius + 14) {
        this.grantCoins(c.value);
        if (sfxEnabled) soundEngine.playCoin();
        this.deactivateCoin(c);
        continue;
      }

      if (c.sprite.y > this.scale.height + 24) {
        this.deactivateCoin(c);
      }
    }
  }

  private deactivateCoin(c: CoinPickup): void {
    c.active = false;
    c.sprite.setVisible(false);
    c.sprite.setActive(false);
    c.sprite.setPosition(-120, -120);
  }

  private grantCoins(rawAmount: number): void {
    if (this.mode === 'training') return;
    const state = saveManager.getState();
    const bonusCfg = getUpgradeConfig('coinBonus');
    const mult = 1 + state.upgrades.coinBonus * (bonusCfg.perLevelValue / 100);
    const finalCoins = Math.max(1, Math.round(rawAmount * mult));
    state.coins += finalCoins;
    state.stats.totalCoinsEarned += finalCoins;
    this.runCoinsEarned += finalCoins;
    this.trackDailyCoins(finalCoins);
    saveManager.persistDeferred(state);
  }

  private spawnBurst(x: number, y: number, colorHex: number, count: number): void {
    const state = saveManager.getState();
    if (!state.settings.particlesEnabled) return;

    let spawned = 0;
    for (const p of this.particlesPool) {
      if (!p.active) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Phaser.Math.Between(55, 210);
        p.active = true;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.lifeMs = 0;
        p.maxLifeMs = Phaser.Math.Between(220, 460);
        p.rect.setFillStyle(colorHex, 1);
        p.rect.setPosition(x, y);
        p.rect.setVisible(true);
        p.rect.setActive(true);
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private updateParticles(dtMs: number, enabled: boolean): void {
    const dtSec = dtMs / 1000;
    for (const p of this.particlesPool) {
      if (!p.active) continue;
      if (!enabled) {
        p.active = false;
        p.rect.setVisible(false);
        continue;
      }
      p.lifeMs += dtMs;
      if (p.lifeMs >= p.maxLifeMs) {
        p.active = false;
        p.rect.setVisible(false);
        continue;
      }
      p.rect.x += p.vx * dtSec;
      p.rect.y += p.vy * dtSec;
      p.rect.setAlpha(1 - p.lifeMs / p.maxLifeMs);
    }
  }

  private handleCollisions(): void {
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    // Player bullets vs Enemy Bullets (shootable enemy projectiles with HP!), Enemies, Turrets & Boss
    this.playerBullets.forEachActive((bullet) => {
      let consumed = false;

      // 1. Player bullet vs Destructible Enemy Bullets
      this.enemyBullets.forEachActive((eb) => {
        if (consumed || !eb.active || bullet.hitTargets.has(eb)) return;
        const dist = Math.hypot(bullet.sprite.x - eb.sprite.x, bullet.sprite.y - eb.sprite.y);
        if (dist <= bullet.radius + eb.radius + 4) {
          bullet.hitTargets.add(eb);
          const flakDmg = Math.round(bullet.damage * this.bulletBusterMult);
          const bx = eb.sprite.x;
          const by = eb.sprite.y;
          const destroyed = eb.takeDamage(flakDmg);
          this.spawnBurst(bx, by, destroyed ? 0xfef08a : 0xf97316, destroyed ? 6 : 3);
          if (destroyed) {
            soundEngine.playHit();
          }
          if (!bullet.piercing) {
            consumed = true;
          }
          if (bullet.explosiveRadius > 0) {
            this.explodePlayerBullet(bullet, bx, by);
          }
        }
      });

      // 2. Player bullet vs Stationary Turrets
      if (!consumed) {
        this.turrets.forEachActive((turret) => {
          if (consumed || !turret.active || bullet.hitTargets.has(turret)) return;
          const dist = Math.hypot(
            bullet.sprite.x - turret.sprite.x,
            bullet.sprite.y - turret.sprite.y
          );
          if (dist <= bullet.radius + turret.radius) {
            bullet.hitTargets.add(turret);
            this.damageTurret(turret, Math.round(bullet.damage * this.bulletBusterMult));
            if (this.abilities.isActive('fireBreath')) {
              this.spawnBurst(turret.sprite.x, turret.sprite.y, 0xfb923c, 3);
            }
            if (bullet.explosiveRadius > 0) {
              this.explodePlayerBullet(bullet, bullet.sprite.x, bullet.sprite.y);
            }
            if (!bullet.piercing) {
              consumed = true;
            }
          }
        });
      }

      // 2b. Player bullet vs boss pylons and echo decoys
      if (!consumed && this.bossSpecials) {
        if (this.bossSpecials.hitPylon(bullet.sprite.x, bullet.sprite.y, bullet.radius, bullet.damage)) {
          consumed = !bullet.piercing;
        } else if (this.bossSpecials.absorbEcho(bullet.sprite.x, bullet.sprite.y, bullet.radius)) {
          consumed = !bullet.piercing;
        }
      }

      // 3. Player bullet vs Enemies
      if (!consumed) {
        this.enemies.forEachActive((enemy) => {
          if (consumed || !enemy.active || bullet.hitTargets.has(enemy)) return;
          const dist = Math.hypot(
            bullet.sprite.x - enemy.sprite.x,
            bullet.sprite.y - enemy.sprite.y
          );
          if (dist <= bullet.radius + enemy.radius) {
            bullet.hitTargets.add(enemy);
            this.damageEnemy(enemy, bullet.damage);
            if (this.abilities.isActive('fireBreath')) this.applyBurn(enemy, bullet.damage);
            if (bullet.explosiveRadius > 0) {
              this.explodePlayerBullet(bullet, enemy.sprite.x, enemy.sprite.y);
            }
            if (!bullet.piercing) {
              consumed = true;
            }
          }
        });
      }

      // 4. Player bullet vs every boss in the encounter
      if (!consumed) {
        for (const rt of this.bossRuntimes) {
          const boss = rt.boss;
          if (!boss.active) continue;
          const dist = Math.hypot(bullet.sprite.x - boss.sprite.x, bullet.sprite.y - boss.sprite.y);
          if (dist <= bullet.radius + boss.radius) {
            this.damageBoss(bullet.damage, boss);
            if (boss.active && this.abilities.isActive('fireBreath')) this.applyBossBurn(boss, bullet.damage);
            if (bullet.explosiveRadius > 0) {
              this.explodePlayerBullet(bullet, bullet.sprite.x, bullet.sprite.y);
            }
            consumed = true;
            break;
          }
        }
      }

      if (consumed) {
        bullet.deactivate();
      }
    });

    // Enemy bullets vs Player
    this.enemyBullets.forEachActive((bullet) => {
      if (!bullet.active) return;
      const dist = Math.hypot(bullet.sprite.x - px, bullet.sprite.y - py);
      if (dist <= bullet.radius + this.player.radius * 0.72) {
        bullet.deactivate();
        this.damagePlayer(bullet.damage);
      }
    });

    // Ship-to-ship contact: both hulls take damage. Neither side dies instantly
    // unless it is already near death.
    this.enemies.forEachActive((enemy) => {
      if (!enemy.active) return;
      const dist = Math.hypot(enemy.sprite.x - px, enemy.sprite.y - py);
      if (dist <= enemy.radius + this.player.radius * 0.8) {
        if (this.player.invulnTimerMs > 0) return;
        // A ram costs both hulls. The player loses a slice of max HP plus the
        // enemy's own damage, and the enemy loses a third of its hull.
        const ramToPlayer = Math.round(this.player.maxHp * 0.1) + enemy.ramDamage;
        this.damagePlayer(ramToPlayer);
        this.damageEnemy(enemy, Math.max(6, Math.round(enemy.maxHp * 0.35) + this.player.baseDamage * 0.5));
        this.spawnBurst((enemy.sprite.x + px) * 0.5, (enemy.sprite.y + py) * 0.5, 0xffffff, 12);
        this.triggerShockwave((enemy.sprite.x + px) * 0.5, (enemy.sprite.y + py) * 0.5, 0xf87171);
        this.damageBoss(this.player.baseDamage);
        const state = saveManager.getState();
        if (state.settings.shakeLevel !== 'off') {
          this.cameras.main.shake(120, state.settings.shakeLevel === 'low' ? 0.004 : 0.009);
        }
      }
    });

    // Bosses also ram: contact costs the player and the boss a little hull.
    for (const rt of this.bossRuntimes) {
      const boss = rt.boss;
      if (!boss.active) continue;
      const dist = Math.hypot(boss.sprite.x - px, boss.sprite.y - py);
      if (dist <= boss.radius + this.player.radius * 0.9 && this.player.invulnTimerMs <= 0) {
        const bossRam = Math.max(8, Math.round(this.player.maxHp * 0.15));
        if (this.player.hp > bossRam + 2) {
          this.player.hp = Math.max(1, this.player.hp - bossRam);
        }
        this.player.invulnTimerMs = 650;
        this.damageBoss(Math.round(this.player.baseDamage * 1.5), boss);
      }
    }

    // Turrets vs Player collision
    this.turrets.forEachActive((turret) => {
      if (!turret.active) return;
      const dist = Math.hypot(turret.sprite.x - px, turret.sprite.y - py);
      if (dist <= turret.radius + this.player.radius * 0.8) {
        this.damagePlayer(18);
        this.damageTurret(turret, 45);
      }
    });

    // Power-ups vs Player
    this.powerUps.forEachActive((drop) => {
      if (!drop.active) return;
      const dist = Math.hypot(drop.sprite.x - px, drop.sprite.y - py);
      if (dist <= drop.radius + this.player.radius + 8) {
        const kind = drop.kind;
        drop.deactivate();
        this.grantPowerUp(kind);
      }
    });
  }

  private damageTurret(turret: Turret, amount: number): void {
    if (!turret.active) return;
    turret.hp -= amount * this.enemyArmorMult;
    turret.flashHit();
    soundEngine.playHit();
    this.spawnBurst(turret.sprite.x, turret.sprite.y, 0x38bdf8, 5);

    if (turret.hp <= 0) {
      const tx = turret.sprite.x;
      const ty = turret.sprite.y;
      const reward = turret.coinReward;
      const dropChance = turret.dropChance;

      turret.deactivate();
      this.runEnemiesDefeated += 1;

      if (this.mode === 'classic') {
        const state = saveManager.getState();
        state.stats.totalEnemiesDefeated += 1;
        this.trackDailyKill();
        this.addShipMasteryXp(2);
        evaluateAchievements(state);
        saveManager.persistDeferred(state);
        this.spawnCoins(tx, ty, reward * this.challengeRewardMult);
        this.rollPowerUpDrop(tx, ty, dropChance);
      }

      soundEngine.playExplosion(false);
      this.spawnBurst(tx, ty, 0xf97316, 16);
    }
  }

  private damageEnemy(enemy: Enemy, amount: number, ignoreArmor = false): void {
    if (!enemy.active) return;
    if (this.mode === 'training' && this.trainingConfig?.invulnerableEnemies) {
      enemy.flashHit();
      soundEngine.playHit();
      this.spawnBurst(enemy.sprite.x, enemy.sprite.y, 0xfbbf24, 3);
      return;
    }
    const beforeHp = Math.max(0, enemy.hp);
    const hullDamage = enemy.absorbDamage(amount * (ignoreArmor ? 1 : this.enemyArmorMult));
    enemy.hp -= hullDamage;
    if (this.mode === 'timeAttack') {
      this.taDamageDealt += Math.round(Math.max(0, beforeHp - Math.max(0, enemy.hp)));
    }
    enemy.flashHit();
    soundEngine.playHit();
    this.spawnBurst(enemy.sprite.x, enemy.sprite.y, 0xfbbf24, 5);

    if (enemy.hp <= 0) {
      if (enemy.config.id === 'guard' && this.bossGuardsAlive > 0) {
        this.bossGuardsAlive -= 1;
        if (this.bossGuardsAlive === 0 && this.boss) {
          this.showChallengeBanner('ROYAL GUARD BROKEN', 'The King is exposed. Press the attack.', 2600, '#22c55e');
        }
      }
      const ex = enemy.sprite.x;
      const ey = enemy.sprite.y;
      const reward = enemy.coinReward;
      const dropChance = enemy.dropChance;

      enemy.deactivate();
      this.waveMgr.defeatedCount += 1;
      this.runEnemiesDefeated += 1;
      this.awardKill(enemy);
      if (this.abilities.isActive('vampiricRounds')) {
        const bite = this.abilityStats('vampiricRounds').powerMult;
        this.player.hp = Math.min(
          this.player.maxHp,
          this.player.hp + Math.round(this.player.maxHp * 0.03 * bite)
        );
        this.spawnBurst(ex, ey, 0xe11d48, 4);
      }
      if (this.mode === 'timeAttack') {
        this.taKills[enemy.config.name] = (this.taKills[enemy.config.name] ?? 0) + 1;
        this.taCombo += 1;
        this.taBestCombo = Math.max(this.taBestCombo, this.taCombo);
        this.taComboMs = 2800;
      }

      if (this.mode === 'hardcore') {
        this.spawnCoins(ex, ey, Math.max(1, Math.round(reward * 0.8)));
        this.rollPowerUpDrop(ex, ey, dropChance * 0.8);
        this.saveDeferredProgress();
      } else if (this.mode === 'timeAttack' || this.mode === 'adventure') {
        this.spawnCoins(ex, ey, reward);
        this.rollPowerUpDrop(ex, ey, dropChance);
        this.saveDeferredProgress();
      }

      if (this.mode === 'classic' || this.mode === 'hardcore') {
        const state = saveManager.getState();
        state.stats.totalEnemiesDefeated += 1;
        this.trackDailyKill();
        this.addShipMasteryXp(2);
        evaluateAchievements(state);
        saveManager.persistDeferred(state);
        this.spawnCoins(ex, ey, reward * this.challengeRewardMult);
        this.rollPowerUpDrop(ex, ey, dropChance);
      }

      soundEngine.playExplosion(false);
      this.spawnBurst(ex, ey, 0xf97316, 12);
    }
  }

  private damageBoss(amount: number, target?: Boss): void {
    const runtime =
      this.bossRuntimes.find((rt) => rt.boss === target && rt.boss.active) ??
      this.bossRuntimes.find((rt) => rt.boss.active);
    if (!runtime) return;
    const boss = runtime.boss;
    let mult = this.bossSpecials?.bossDamageMultiplier ?? 1;
    if (this.bossGuardsAlive > 0) mult *= 0.55;
    const bossBefore = Math.max(0, boss.hp + boss.shield);
    boss.applyDamage(amount * mult);
    if (this.mode === 'timeAttack') {
      this.taDamageDealt += Math.round(Math.max(0, bossBefore - Math.max(0, boss.hp + boss.shield)));
    }
    boss.flashHit();
    soundEngine.playHit();
    this.spawnBurst(boss.sprite.x, boss.sprite.y, 0xf43f5e, 6);

    if (boss.hp <= 0) this.killBoss(runtime);
  }

  /** One boss died. Clean its whole summon tree, then pay out once for this boss. */
  private killBoss(runtime: BossRuntime): void {
    const boss = runtime.boss;
    if (!boss.active) return;
    const bx = boss.sprite.x;
    const by = boss.sprite.y;
    const reward = boss.config.coinReward;
    const drops = boss.config.dropCount;
    const bossId = boss.config.id;
    const bossName = boss.displayName;
    const wasSuper = runtime.superboss;

    this.addScore((wasSuper ? 16000 : 4000) + this.waveMgr.currentWave * 200);
    // Removing the encounter tree first guarantees its minions stop firing and
    // cannot award score after their owner is gone.
    this.purgeBossHierarchy(runtime);
    this.bossGuardsAlive = 0;
    this.runBossesDefeated += 1;
    if (this.mode === 'timeAttack') {
      const key = `BOSS • ${bossName}`;
      this.taKills[key] = (this.taKills[key] ?? 0) + 1;
    }

    const state = saveManager.getState();
    if (this.mode !== 'training') {
      state.stats.totalBossesDefeated += 1;
      this.discoverBoss(bossId);
      if (this.mode === 'classic' || this.mode === 'hardcore') this.trackDailyBoss();
      this.addShipMasteryXp(80);
      evaluateAchievements(state);
      saveManager.persist(state);
    }
    if (this.activeBossCount() === 0) this.bossSpecials?.clear();

    const settings = state.settings;
    soundEngine.playExplosion(true);
    if (settings.shakeLevel !== 'off') {
      const strength = settings.shakeLevel === 'low' ? 0.006 : 0.012;
      this.cameras.main.shake(wasSuper ? 520 : 380, wasSuper ? 0.014 : strength);
    }
    this.triggerShockwave(bx, by, wasSuper ? 0xf0abfc : 0xfacc15);
    this.spawnBurst(bx, by, wasSuper ? 0xf0abfc : 0xfacc15, wasSuper ? 56 : 28);
    if (this.mode !== 'training') {
      this.spawnCoins(bx, by, reward * this.challengeRewardMult);
      for (let i = 0; i < Math.min(8, drops); i++) {
        this.rollPowerUpDrop(bx + (i - 3) * 18, by, 1.0);
      }
      this.saveProgressNow();
    }
    if (wasSuper) {
      this.flashScreen(0xf0abfc, 360);
      this.announcer?.push({
        kicker: 'MILESTONE CLEAR',
        title: 'SUPERBOSS DESTROYED',
        body: 'Its fleet is gone. The wave is secure.',
        accent: '#f0abfc',
        ttlMs: 3800
      });
    }
  }

  private damagePlayer(rawAmount: number, ignoreMitigation = false): void {
    const armorBoost = this.hasActivePowerUp('armorBoost') ? 0.65 : 1;
    const incoming = ignoreMitigation ? rawAmount : rawAmount * armorBoost;
    const res = this.player.applyDamage(incoming, ignoreMitigation);
    if (!res.damaged) return;
    if (this.mode === 'timeAttack') this.taDamageReceived += Math.round(incoming);

    if (this.mode === 'training' && this.trainingConfig?.unlimitedHealth) {
      this.player.hp = this.player.maxHp;
      this.player.shield = this.player.maxShield;
      this.player.invulnTimerMs = Math.max(this.player.invulnTimerMs, 320);
      soundEngine.playPlayerHit();
      return;
    }

    const state = saveManager.getState();
    soundEngine.playExplosion(res.died);
    if (!res.died) soundEngine.playPlayerHit();
    if (state.settings.shakeLevel !== 'off') {
      const low = state.settings.shakeLevel === 'low';
      this.cameras.main.shake(
        res.died ? 260 : 110,
        (res.died ? 0.015 : 0.006) * (low ? 0.5 : 1)
      );
    }

    if (res.died) {
      this.onPlayerDied();
    }
  }

  /** Mode-aware death handling: Hardcore and Adventure end the run right away. */
  private onPlayerDied(): void {
    this.isGameOver = true;
    this.pointerActive = false;
    this.showModalKind = 'gameover';
    this.saveModeResult();
    if (this.mode === 'adventure') {
      const state = saveManager.getState();
      const bossFight =
        this.adventureWave > ADVENTURE_WAVES_PER_SECTOR || Boolean(this.boss && this.boss.active);
      this.diedOnBoss = bossFight;
      state.adventure.sector = this.sector;
      // Death on a normal wave restarts the sector; death on a boss lets you retry it.
      state.adventure.wave = bossFight ? ADVENTURE_WAVES_PER_SECTOR + 1 : 1;
      state.adventure.totalDeaths += 1;
      saveManager.persist(state);
    }
    this.saveProgressNow();
    soundEngine.setMusicMode('hub');
  }

  private saveDeferredProgress(): void {
    if (this.mode === 'training') return;
    const state = saveManager.getState();
    const wave = this.mode === 'adventure' ? this.adventureWave : this.waveMgr.currentWave;
    if (this.mode === 'classic' || this.mode === 'hardcore') {
      if (wave > state.stats.highestWave) state.stats.highestWave = wave;
    }
    saveManager.persistDeferred(state);
  }

  private saveProgressNow(): void {
    if (this.mode === 'training') return;
    const state = saveManager.getState();
    const elapsedSec = Math.floor(this.runDurationMs / 1000);
    if (elapsedSec > this.creditedPlaytimeSec) {
      state.stats.totalPlaytimeSec += elapsedSec - this.creditedPlaytimeSec;
      this.creditedPlaytimeSec = elapsedSec;
    }
    const wave = this.mode === 'adventure' ? this.adventureWave : this.waveMgr.currentWave;
    if ((this.mode === 'classic' || this.mode === 'hardcore') && wave > state.stats.highestWave) {
      state.stats.highestWave = wave;
    }
    evaluateAchievements(state);
    saveManager.persist(state);
  }

  private showModalKind: 'none' | 'paused' | 'gameover' | 'timeUp' | 'sectorClear' = 'none';

  private toggleMusicMute(): void {
    const state = saveManager.getState();
    state.settings.musicEnabled = !state.settings.musicEnabled;
    saveManager.persist(state);
    soundEngine.configure(state.settings);
    this.renderHud();
  }

  private toggleSfxMute(): void {
    const state = saveManager.getState();
    state.settings.sfxEnabled = !state.settings.sfxEnabled;
    saveManager.persist(state);
    soundEngine.configure(state.settings);
    if (state.settings.sfxEnabled) {
      soundEngine.playClick();
    }
    this.renderHud();
  }

  private togglePause(): void {
    if (this.isGameOver) return;
    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      this.pointerActive = false;
      this.activePointerId = null;
      this.pointerTargetX = null;
      this.pointerTargetY = null;
      this.saveProgressNow();
    }
    soundEngine.setMusicPaused(this.isPaused);
    this.renderHud();
  }

  private exitToHub(): void {
    this.saveProgressNow();
    // Quitting still counts as a run so records and best scores stay honest.
    if (!this.isGameOver) this.saveModeResult();
    this.scene.start('HubScene');
  }

  private attemptRevive(): void {
    if (this.reviveUsed || !this.canRevive()) return;
    const cost = calculateReviveCost(this.waveMgr.currentWave);
    const state = saveManager.getState();
    if (state.coins < cost) return;

    state.coins -= cost;
    saveManager.persist(state);

    this.reviveUsed = true;
    this.isGameOver = false;
    this.showModalKind = 'none';
    this.player.revive();
    this.enemyBullets.forEachActive((b) => b.deactivate());
    soundEngine.playPurchase();
    this.renderHud();
  }

  private stopUiPropagation(el: HTMLElement): void {
    const halt = (e: Event) => {
      e.stopPropagation();
      soundEngine.unlock();
    };
    el.addEventListener('pointerdown', halt);
    el.addEventListener('mousedown', halt);
    el.addEventListener('touchstart', halt, { passive: true });
  }

  private createHudOverlay(): void {
    const layer = document.getElementById('ui-layer');
    if (!layer) return;
    layer.innerHTML = '';

    this.hudRoot = document.createElement('div');
    this.hudRoot.className = 'hud-shell';

    const abilityButtonsHtml = this.abilities.slots
      .map((slot, idx) => {
        const cfg = getAbilityConfig(slot.id);
        const boundCode = this.bindings[SLOT_ACTIONS[idx]];
        const keyLabel = boundCode ? formatKeyLabel(boundCode) : SLOT_KEYS[idx] ?? String(idx + 1);
        const level = Math.max(1, this.abilityLevels[slot.id] ?? 1);
        return `<button type="button" class="ability-btn is-ready" data-slot="${idx}" style="--ab-accent:${cfg.accentColor}" title="${cfg.name} LV ${level} (${keyLabel})">
          <span class="ability-key">${keyLabel}</span>
          <span class="ability-lv">LV${level}</span>
          <span class="ability-icon">${ABILITY_ICONS[slot.id]}</span>
          <span class="ability-name">${cfg.shortName ?? cfg.name}</span>
          <span class="ability-status">READY</span>
        </button>`;
      })
      .join('');

    this.hudRoot.innerHTML = `
      <div class="hud-header">
        <div class="hud-top">
          <div id="hud-wave-badge" class="hud-wave-badge">
            <span id="hud-countdown" class="hud-countdown" hidden></span>
            <span class="wave-tag">W<strong id="hud-wave">1</strong></span>
            <span class="hostile-sep">•</span>
            <span class="hostile-count" title="Remaining Hostiles"><strong id="hud-remaining">0</strong></span>
          </div>
          <div class="hud-right-group">
            <span id="hud-score" class="hud-score-mini" hidden>0</span>
            <div class="hud-coin-mini">${UI_ICONS.coin}<strong id="hud-coins">0</strong></div>
            <button type="button" id="hud-fs-btn" class="hud-icon-btn" title="Fullscreen (F)" aria-label="Fullscreen">${isFullscreen() ? FULLSCREEN_ICONS.exit : FULLSCREEN_ICONS.enter}</button>
            <button type="button" id="hud-pause-btn" class="hud-icon-btn" title="Pause (ESC)" aria-label="Pause">${UI_ICONS.pause}</button>
          </div>
        </div>
        <div class="hud-event-row">
          <span id="hud-mode" class="hud-mode-chip" hidden>TRAINING</span>
          <span id="hud-challenge" class="hud-event-chip" hidden></span>
          <span id="hud-daily" class="hud-event-chip is-daily" hidden></span>
          <span id="hud-fallout" class="hud-event-chip is-fallout" hidden></span>
        </div>
        <div id="hud-announce" class="hud-announce" hidden></div>
        <div id="challenge-banner" class="challenge-banner" hidden></div>
        <div class="hud-status">
          <div class="meter-line">
            ${UI_ICONS.hp}
            <div class="bar-track"><div id="hud-hp-fill" class="bar-fill hp-fill" style="width:100%"></div></div>
            <span id="hud-hp-label" class="meter-val">100</span>
          </div>
          <div class="meter-line">
            ${UI_ICONS.shield}
            <div class="bar-track"><div id="hud-shd-fill" class="bar-fill shd-fill" style="width:100%"></div></div>
            <span id="hud-shd-label" class="meter-val">100</span>
          </div>
          <div id="hud-powerups" class="powerup-row"></div>
        </div>
        <div id="hud-boss" class="boss-hud" hidden>
          <div id="hud-boss-title" class="boss-hud-title"></div>
          <div class="bar-track boss-track">
            <div id="hud-boss-fill" class="bar-fill boss-fill" style="width:100%"></div>
          </div>
          <div id="hud-boss-extra" class="boss-extra-row" hidden></div>
        </div>
      </div>
      <div class="hud-bottom-wrap">
        <div class="hud-bottom">${abilityButtonsHtml}</div>
        <div class="hud-credit">Made by ncstemlabs.</div>
      </div>
      <div id="hud-modal-host"></div>
    `;

    layer.appendChild(this.hudRoot);
    this.announcer = new Announcer(this.hudRoot);
    for (const pending of this.pendingAnnouncements) this.announcer.push(pending);
    this.pendingAnnouncements = [];

    if (this.mode === 'training') {
      this.showChallengeBanner(
        'TRAINING ARENA',
        'Free play active. No coins, stats, mastery or achievements are awarded.',
        5200,
        '#22d3ee'
      );
    }

    const pauseBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-pause-btn')!;
    this.stopUiPropagation(pauseBtn);
    pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePause();
    });

    const fsBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-fs-btn');
    if (fsBtn) {
      this.stopUiPropagation(fsBtn);
      const syncFs = (): void => {
        const on = isFullscreen();
        fsBtn.innerHTML = on ? FULLSCREEN_ICONS.exit : FULLSCREEN_ICONS.enter;
        fsBtn.classList.toggle('is-on', on);
        fsBtn.setAttribute('aria-pressed', String(on));
        fsBtn.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
        fsBtn.title = on ? 'Exit fullscreen (F)' : 'Fullscreen (F)';
      };
      syncFs();
      fsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        void toggleFullscreen().then(syncFs);
      });
      this.fullscreenUnsub = subscribeFullscreen(syncFs);
    }

    const abilityBtns: HudElements['abilityBtns'] = [];
    this.hudRoot.querySelectorAll<HTMLButtonElement>('.ability-btn').forEach((btn) => {
      const idx = Number(btn.dataset.slot);
      const status = btn.querySelector<HTMLElement>('.ability-status')!;
      this.stopUiPropagation(btn);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.triggerAbilitySlot(idx);
      });
      abilityBtns.push({
        btn,
        status,
        lastClass: 'ability-btn is-ready',
        lastStatus: 'READY'
      });
    });

    this.hudEls = {
      wave: this.hudRoot.querySelector<HTMLElement>('#hud-wave')!,
      waveBadge: this.hudRoot.querySelector<HTMLElement>('#hud-wave-badge')!,
      remaining: this.hudRoot.querySelector<HTMLElement>('#hud-remaining')!,
      coins: this.hudRoot.querySelector<HTMLElement>('#hud-coins')!,
      hpLabel: this.hudRoot.querySelector<HTMLElement>('#hud-hp-label')!,
      hpFill: this.hudRoot.querySelector<HTMLElement>('#hud-hp-fill')!,
      shdLabel: this.hudRoot.querySelector<HTMLElement>('#hud-shd-label')!,
      shdFill: this.hudRoot.querySelector<HTMLElement>('#hud-shd-fill')!,
      powerUps: this.hudRoot.querySelector<HTMLElement>('#hud-powerups')!,
      bossBox: this.hudRoot.querySelector<HTMLElement>('#hud-boss')!,
      bossTitle: this.hudRoot.querySelector<HTMLElement>('#hud-boss-title')!,
      bossFill: this.hudRoot.querySelector<HTMLElement>('#hud-boss-fill')!,
      announce: this.hudRoot.querySelector<HTMLElement>('#hud-announce')!,
      modalHost: this.hudRoot.querySelector<HTMLElement>('#hud-modal-host')!,
      countdownEl: this.hudRoot.querySelector<HTMLElement>('#hud-countdown'),
      scoreEl: this.hudRoot.querySelector<HTMLElement>('#hud-score'),
      bossExtra: this.hudRoot.querySelector<HTMLElement>('#hud-boss-extra'),
      abilityBtns
    };

    if (this.hudEls.countdownEl && this.mode === 'timeAttack') {
      this.hudEls.countdownEl.hidden = false;
    }
    if (this.hudEls.scoreEl && this.mode !== 'classic' && this.mode !== 'training') {
      this.hudEls.scoreEl.hidden = false;
    }

    this.renderHud();
  }

  private renderHud(): void {
    if (!this.hudRoot || !this.hudEls) return;
    const els = this.hudEls;
    const state = saveManager.getState();

    // Chrono field visual tint on HUD frame
    const chronoOn = this.abilities.isActive('chronoField');
    if (chronoOn !== this.lastChronoOn) {
      this.lastChronoOn = chronoOn;
      this.hudRoot.classList.toggle('is-chrono', chronoOn);
    }

    // 1. Top wave & counters
    const wave = this.waveMgr.currentWave;
    if (this.mode === 'training') {
      if (this.lastHudWave !== -2) {
        this.lastHudWave = -2;
        els.wave.textContent = '∞';
      }
    } else if (this.mode === 'timeAttack') {
      // Time Attack has no waves, so the badge shows an endless marker.
      if (this.lastHudWave !== -3) {
        this.lastHudWave = -3;
        els.wave.textContent = '∞';
      }
    } else {
      const shownWave = this.mode === 'adventure' ? this.adventureWave : wave;
      if (shownWave !== this.lastHudWave) {
        this.lastHudWave = shownWave;
        els.wave.textContent = String(shownWave);
      }
    }
    els.waveBadge.classList.toggle('is-pulse', this.wavePulseTimerMs > 0);
    els.waveBadge.classList.toggle('is-time-attack', this.mode === 'timeAttack');

    // Time Attack shows a big countdown where the wave badge sits.
    if (els.countdownEl) {
      if (this.mode === 'timeAttack') {
        const txt = this.countdownText;
        if (els.countdownEl.textContent !== txt) els.countdownEl.textContent = txt;
        els.countdownEl.classList.toggle('is-critical', this.countdownCritical);
      }
    }

    if (els.scoreEl) {
      const showScore = this.mode !== 'classic' && this.mode !== 'training';
      els.scoreEl.hidden = !showScore;
      if (showScore) {
        const sc = String(this.getScore());
        if (els.scoreEl.textContent !== sc) els.scoreEl.textContent = sc;
      }
    }

    // Classic mode is a pure wave survival mode: no sector or location labels.
    // Routine wave changes are not announced: the wave badge already shows them.
    els.announce.hidden = true;

    this.renderEventChips();

    // Turrets count as hostiles: the wave cannot end until they are gone.
    const remaining = this.waveMgr.getRemainingCount(
      this.enemies.getActiveItems().length +
        this.turrets.getActiveItems().length +
        Math.max(0, this.activeBossCount() - 1),
      Boolean(this.boss && this.boss.active)
    );
    if (remaining !== this.lastHudRemaining) {
      this.lastHudRemaining = remaining;
      els.remaining.textContent = String(remaining);
    }

    if (state.coins !== this.lastHudCoins) {
      this.lastHudCoins = state.coins;
      els.coins.textContent = String(state.coins);
    }

    // 2. HP & Shield bars with icons
    const hpText = `${Math.ceil(this.player.hp)}/${this.player.maxHp}`;
    if (hpText !== this.lastHudHpText) {
      this.lastHudHpText = hpText;
      els.hpLabel.textContent = hpText;
    }
    const hpPct =
      Math.round(Math.max(0, Math.min(100, (this.player.hp / this.player.maxHp) * 100)) * 10) / 10;
    if (hpPct !== this.lastHudHpPct) {
      this.lastHudHpPct = hpPct;
      els.hpFill.style.width = `${hpPct}%`;
    }

    const shdText = `${Math.ceil(this.player.shield)}/${this.player.maxShield}`;
    if (shdText !== this.lastHudShdText) {
      this.lastHudShdText = shdText;
      els.shdLabel.textContent = shdText;
    }
    const shPct =
      this.player.maxShield > 0
        ? Math.round(
            Math.max(0, Math.min(100, (this.player.shield / this.player.maxShield) * 100)) * 10
          ) / 10
        : 0;
    if (shPct !== this.lastHudShdPct) {
      this.lastHudShdPct = shPct;
      els.shdFill.style.width = `${shPct}%`;
    }

    // 3. Boss bar
    if (this.boss && this.boss.active) {
      const bossKey = `${this.boss.displayName}|${this.boss.phase}`;
      if (bossKey !== this.lastHudBossKey) {
        this.lastHudBossKey = bossKey;
        const phaseTag = `PHASE ${ROMAN[this.boss.phase - 1] ?? this.boss.phase}/${ROMAN[this.boss.maxPhases - 1] ?? this.boss.maxPhases}`;
        const phaseName = this.boss.phaseTitle;
        // Two clean parts: the name may wrap, the phase label never breaks.
        els.bossTitle.textContent = '';
        const nameSpan = document.createElement('span');
        nameSpan.className = 'boss-hud-name';
        nameSpan.textContent = `${this.boss.displayName} — ${phaseName}`;
        const tagSpan = document.createElement('span');
        tagSpan.className = 'boss-hud-phase';
        tagSpan.textContent = phaseTag;
        els.bossTitle.append(nameSpan, tagSpan);
        els.bossBox.hidden = false;
      }
      if (els.bossExtra) {
        const parts: string[] = [];
        if (this.mode === 'bossRush') {
          parts.push(`BOSSES ${this.activeBossCount()}/${this.bossWaveTotal}`);
        }
        if (this.boss.maxShield > 0) {
          parts.push(`SHD ${Math.ceil(this.boss.shield)}/${this.boss.maxShield}`);
        }
        if (this.boss.phase > 1) parts.push(`PHASE ${ROMAN[this.boss.phase - 1] ?? this.boss.phase}`);
        const extra = parts.join(' • ');
        if (els.bossExtra.textContent !== extra) els.bossExtra.textContent = extra;
        els.bossExtra.hidden = extra.length === 0;
      }
      const bossPct = Math.round(Math.max(0, (this.boss.hp / this.boss.maxHp) * 100) * 10) / 10;
      if (bossPct !== this.lastHudBossPct) {
        this.lastHudBossPct = bossPct;
        els.bossFill.style.width = `${bossPct}%`;
      }
    } else if (this.lastHudBossKey !== '') {
      this.lastHudBossKey = '';
      this.lastHudBossPct = -1;
      els.bossBox.hidden = true;
    }

    // 4. Power-up chips with crisp pixel icons
    const powerUpSig = this.activePowerUps
      .map((p) => `${p.type}:${(p.remainingMs / 1000).toFixed(1)}`)
      .join('|');
    if (powerUpSig !== this.lastHudPowerUpSig) {
      this.lastHudPowerUpSig = powerUpSig;
      els.powerUps.innerHTML = this.activePowerUps
        .map((p) => {
          const info = POWERUP_META[p.type];
          return `<span class="chip ${info.cls}">${POWERUP_ICONS[p.type]}<span>${info.label} ${(p.remainingMs / 1000).toFixed(1)}s</span></span>`;
        })
        .join('');
    }

    // 5. Ability buttons
    for (let i = 0; i < this.abilities.slots.length; i++) {
      const slot = this.abilities.slots[i];
      const uiSlot = els.abilityBtns[i];
      if (!uiSlot) continue;

      const onCd = slot.cooldownRemainingMs > 0;
      const active = slot.activeRemainingMs > 0;
      const nextClass = `ability-btn ${active ? 'is-active' : onCd ? 'is-cd' : 'is-ready'}`;
      const nextStatus = active
        ? `${(slot.activeRemainingMs / 1000).toFixed(1)}s`
        : onCd
        ? `${(slot.cooldownRemainingMs / 1000).toFixed(1)}s`
        : 'READY';

      if (nextClass !== uiSlot.lastClass) {
        uiSlot.lastClass = nextClass;
        uiSlot.btn.className = nextClass;
      }
      if (nextStatus !== uiSlot.lastStatus) {
        uiSlot.lastStatus = nextStatus;
        uiSlot.status.textContent = nextStatus;
      }
    }

    // 6. Modal
    const desiredModalMode = this.isGameOver
      ? this.showModalKind === 'timeUp' || this.showModalKind === 'sectorClear'
        ? this.showModalKind
        : 'gameover'
      : this.isPaused
      ? 'paused'
      : 'none';

    if (desiredModalMode !== this.renderedModalMode) {
      this.renderedModalMode = desiredModalMode;
      this.renderModal(desiredModalMode);
    }
  }

  private renderEventChips(): void {
    if (!this.hudRoot) return;
    const setChip = (el: HTMLElement | null, text: string): void => {
      if (!el) return;
      if (el.dataset.sig !== text) {
        el.dataset.sig = text;
        el.textContent = text;
      }
      el.hidden = text.length === 0;
    };

    const modeEl = this.hudRoot.querySelector<HTMLElement>('#hud-mode');
    let modeChip = '';
    if (this.mode === 'training') modeChip = 'TRAINING';
    else if (this.mode === 'timeAttack') modeChip = 'TIME ATTACK';
    else if (this.mode === 'bossRush') {
      modeChip = `BOSSES LEFT: ${this.activeBossCount()}/${this.bossWaveTotal}`;
    } else if (this.mode === 'adventure') {
      modeChip = `SECTOR ${this.sector}/${5} • ${getSectorDef(this.sector).name}`;
    } else if (this.mode === 'hardcore') {
      modeChip = 'HARDCORE • NO REVIVES';
    }
    setChip(modeEl, modeChip);
    if (modeEl) modeEl.classList.toggle('is-hardcore-chip', this.mode === 'hardcore');

    const challengeEl = this.hudRoot.querySelector<HTMLElement>('#hud-challenge');
    let challengeText = '';
    if (this.challengeOffer) {
      const info = CHALLENGE_INFO[this.challengeOffer];
      challengeText = `⚠ ${info.title} • T-${Math.ceil(this.challengeWarningMs / 1000)}s`;
    } else if (this.activeChallenge) {
      challengeText = `EVENT: ${CHALLENGE_INFO[this.activeChallenge].title}`;
    }
    setChip(challengeEl, challengeText);
    if (challengeEl && this.activeChallenge) {
      challengeEl.style.setProperty('--chip-color', CHALLENGE_INFO[this.activeChallenge].color);
    }

    const dailyEl = this.hudRoot.querySelector<HTMLElement>('#hud-daily');
    const state = saveManager.getState();
    let dailyText = '';
    if (this.mode === 'classic' && this.dailyActive) {
      const def = getDailyForDate(state.daily.dateKey);
      const progress = this.getDailyProgressValue(def.goal);
      dailyText = `DAILY: ${def.name.toUpperCase()} ${Math.min(progress, def.target)}/${def.target}`;
    }
    setChip(dailyEl, dailyText);

    const falloutEl = this.hudRoot.querySelector<HTMLElement>('#hud-fallout');
    setChip(
      falloutEl,
      this.falloutTimeMs > 0 ? `☢ RADIATION FALLOUT • ${Math.ceil(this.falloutTimeMs / 1000)}s` : ''
    );
  }

  private renderTrainingPausePanel(): string {
    const cfg = this.trainingConfig;
    if (!cfg) return '';
    const toggle = (key: string, label: string, on: boolean): string =>
      `<button type="button" class="toggle-btn ${on ? 'on' : ''}" data-training-toggle="${key}">${label}: ${on ? 'ON' : 'OFF'}</button>`;
    return `
      <div class="training-pause-panel">
        <h3>TRAINING CONTROLS</h3>
        <div class="toggle-grid">
          ${toggle('spawnEnemies', 'ENEMIES', cfg.spawnEnemies)}
          ${toggle('enemiesMove', 'ENEMY MOVEMENT', cfg.enemiesMove)}
          ${toggle('enemiesShoot', 'ENEMY FIRE', cfg.enemiesShoot)}
          ${toggle('spawnBoss', 'BOSS', cfg.spawnBoss)}
          ${toggle('unlimitedHealth', 'GOD MODE', cfg.unlimitedHealth)}
          ${toggle('invulnerableEnemies', 'ENEMY ARMOR', cfg.invulnerableEnemies)}
        </div>
        <div class="modal-actions">
          <button type="button" id="training-spawn-btn" class="btn-secondary">SPAWN 5 HOSTILES</button>
          <button type="button" id="training-clear-btn" class="btn-secondary">CLEAR HOSTILES</button>
          <button type="button" id="training-restart-btn" class="btn-secondary">RESTART ARENA</button>
          <button type="button" id="training-hub-btn" class="btn-secondary">STOP TRAINING</button>
        </div>
      </div>
    `;
  }

  private renderModal(mode: 'none' | 'paused' | 'gameover' | 'timeUp' | 'sectorClear'): void {
    if (!this.hudEls) return;
    const host = this.hudEls.modalHost;

    if (mode === 'none') {
      host.innerHTML = '';
      return;
    }

    if (mode === 'paused') {
      const set = saveManager.getState().settings;
      host.innerHTML = `<div class="overlay-modal">
        <div class="modal-card">
          <h2>PAUSED</h2>
          <p class="muted-text">${this.modeLabel()} • Coins +${this.runCoinsEarned}</p>
          <div class="modal-audio-row">
            <button type="button" id="modal-music-btn" class="toggle-btn ${set.musicEnabled ? 'on' : ''}">${set.musicEnabled ? UI_ICONS.musicOn : UI_ICONS.musicOff} Music</button>
            <button type="button" id="modal-sfx-btn" class="toggle-btn ${set.sfxEnabled ? 'on' : ''}">${set.sfxEnabled ? UI_ICONS.sfxOn : UI_ICONS.sfxOff} Sound</button>
          </div>
          ${this.mode === 'training' ? this.renderTrainingPausePanel() : ''}
          <div class="modal-actions">
            <button type="button" id="hud-resume-btn" class="btn-primary">RESUME</button>
            <button type="button" id="hud-hub-btn" class="btn-secondary">RETURN TO HUB</button>
          </div>
        </div>
      </div>`;

      const modal = host.querySelector<HTMLElement>('.overlay-modal');
      if (modal) this.stopUiPropagation(modal);

      host.querySelector<HTMLButtonElement>('#modal-music-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleMusicMute();
        this.renderModal('paused');
      });

      host.querySelector<HTMLButtonElement>('#modal-sfx-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleSfxMute();
        this.renderModal('paused');
      });

      host.querySelector<HTMLButtonElement>('#hud-resume-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.togglePause();
      });

      host.querySelector<HTMLButtonElement>('#hud-hub-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.exitToHub();
      });

      host.querySelectorAll<HTMLButtonElement>('[data-training-toggle]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const key = btn.dataset.trainingToggle as
            | 'spawnEnemies'
            | 'enemiesMove'
            | 'enemiesShoot'
            | 'spawnBoss'
            | 'unlimitedHealth'
            | 'invulnerableEnemies'
            | undefined;
          if (key) this.toggleTrainingSetting(key);
        });
      });

      host.querySelector<HTMLButtonElement>('#training-spawn-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        for (let i = 0; i < 5; i++) this.spawnTrainingEnemy();
      });

      host.querySelector<HTMLButtonElement>('#training-clear-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.enemies.releaseAll();
      });

      host.querySelector<HTMLButtonElement>('#training-restart-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.restartTraining();
      });

      host.querySelector<HTMLButtonElement>('#training-hub-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.exitToHub();
      });
      return;
    }

    if (mode === 'timeUp' || mode === 'sectorClear') {
      host.innerHTML = this.renderModeResult(mode);
      this.bindModeResultButtons(host);
      return;
    }

    host.innerHTML = this.renderGameOverModal();
    this.bindModeResultButtons(host);
  }

  private modeLabel(): string {
    switch (this.mode) {
      case 'timeAttack':
        return `TIME ATTACK • ${this.getScore()}`;
      case 'bossRush':
        return `BOSS RUSH • WAVE ${this.waveMgr.currentWave}`;
      case 'adventure': {
        const def = getSectorDef(this.sector);
        return `SECTOR ${this.sector}: ${def.name} • WAVE ${this.adventureWave}/${ADVENTURE_WAVES_PER_SECTOR + 1}`;
      }
      case 'hardcore':
        return `HARDCORE • WAVE ${this.waveMgr.currentWave} • NO REVIVES`;
      case 'training':
        return 'TRAINING ARENA';
      default:
        return `Wave ${this.waveMgr.currentWave}`;
    }
  }

  private getScore(): number {
    const survival = Math.floor(this.runDurationMs / 1000) * (this.mode === 'timeAttack' ? 5 : 2);
    return this.runScore + survival;
  }

  private renderGameOverModal(): string {
    const state = saveManager.getState();
    const summary: RunSummary = {
      waveReached: this.mode === 'adventure' ? this.adventureWave : this.waveMgr.currentWave,
      enemiesDefeated: this.runEnemiesDefeated,
      bossesDefeated: this.runBossesDefeated,
      coinsEarned: this.runCoinsEarned,
      reviveUsed: this.reviveUsed,
      durationSec: Math.floor(this.runDurationMs / 1000)
    };
    const reviveCost = calculateReviveCost(this.waveMgr.currentWave);
    const canRevive = this.canRevive();
    const canAffordRevive = canRevive && state.coins >= reviveCost;
    const waveLabel = this.mode === 'adventure' ? 'Sector Wave' : 'Wave Reached';
    const record = state.modeRecords[this.mode];

    let title = 'HULL BREACHED';
    if (this.mode === 'hardcore') title = 'PERMADEATH';
    if (this.mode === 'timeAttack') title = 'RUN OVER';

    const extra = this.mode === 'hardcore'
      ? `<p class="mode-note mode-note-hardcore">Hardcore allows no revives. This run is gone for good.</p>`
      : this.mode === 'adventure'
      ? `<p class="mode-note">Sector ${this.sector}: ${getSectorDef(this.sector).name}. Died on wave ${this.adventureWave}. ${
          this.adventureWave > ADVENTURE_WAVES_PER_SECTOR ? 'You can retry the boss.' : 'The sector restarts from wave 1.'
        } You can change your loadout in the hub first.</p>`
      : '';

    return `<div class="overlay-modal">
      <div class="modal-card ${this.mode === 'hardcore' ? 'is-hardcore' : ''}">
        <h2>${title}</h2>
        ${extra}
        <div class="summary-grid">
          <div>${waveLabel}: <strong>${summary.waveReached}</strong></div>
          <div>Hostiles Down: <strong>${summary.enemiesDefeated}</strong></div>
          <div>Bosses Defeated: <strong>${summary.bossesDefeated}</strong></div>
          ${this.mode !== 'classic' ? `<div>Score: <strong>${this.getScore().toLocaleString()}</strong></div>` : ''}
          <div>Coins Earned: <strong>+${summary.coinsEarned}</strong></div>
          <div>Bank Balance: <strong>${state.coins}</strong></div>
          ${record && record.bestScore > 0 ? `<div>Best Score: <strong>${record.bestScore.toLocaleString()}</strong></div>` : ''}
        </div>
        <div class="modal-actions">
          ${
            canRevive
              ? !this.reviveUsed
                ? `<button type="button" id="hud-revive-btn" class="btn-primary" ${canAffordRevive ? '' : 'disabled'}>
                    REVIVE (${reviveCost} COINS)
                   </button>`
                : `<span class="muted-note">Revival already used this run</span>`
              : this.mode === 'hardcore'
              ? `<span class="muted-note">No revives in Hardcore</span>`
              : ''
          }
          ${this.renderModeActions()}
        </div>
      </div>
    </div>`;
  }

  private canRevive(): boolean {
    return this.mode === 'classic' && !this.reviveUsed;
  }

  private renderModeActions(): string {
    const restartLabel =
      this.mode === 'adventure' ? (this.diedOnBoss ? 'RETRY BOSS' : 'RETRY SECTOR') : 'RESTART RUN';
    return `<button type="button" id="hud-restart-btn" class="btn-primary">${restartLabel}</button>
      <button type="button" id="hud-finish-btn" class="btn-secondary">RETURN TO HUB</button>${this.renderLoadoutHint()}`;
  }

  private renderLoadoutHint(): string {
    return this.mode === 'adventure' || this.mode === 'hardcore'
      ? `<p class="mode-note">Tip: return to the hub to change your ship, weapons and powers before retrying.</p>`
      : '';
  }

  private renderModeResult(mode: 'timeUp' | 'sectorClear'): string {
    const score = this.getScore();
    const kills = this.runEnemiesDefeated;
    const accuracyNote = kills > 0 ? `${Math.round(score / Math.max(1, kills))} pts / kill` : '—';

    if (mode === 'timeUp') {
      const isRecord = score > this.previousBestScore && score > 0;
      const survival = Math.floor(this.runDurationMs / 1000);
      const killRows = Object.entries(this.taKills)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name, count]) => `<li><span>${name}</span><strong>${count}</strong></li>`)
        .join('');
      const accuracy = this.taDamageDealt > 0
        ? `${Math.round((score / this.taDamageDealt) * 100) / 100} pts / damage`
        : accuracyNote;
      return `<div class="overlay-modal">
        <div class="modal-card is-timeup">
          <h2>TIME EXPIRED</h2>
          <p class="mode-note">The clock hit zero. Final score locked.</p>
          <div class="score-hero">${score.toLocaleString()}</div>
          <div class="summary-grid ta-summary">
            <div>Hostiles Destroyed: <strong>${kills}</strong></div>
            <div>Bosses Defeated: <strong>${this.runBossesDefeated}</strong></div>
            <div>Damage Dealt: <strong>${this.taDamageDealt.toLocaleString()}</strong></div>
            <div>Damage Taken: <strong>${this.taDamageReceived.toLocaleString()}</strong></div>
            <div>Best Combo: <strong>${this.taBestCombo}x</strong></div>
            <div>Survival Time: <strong>${survival}s</strong></div>
            <div>Coins Earned: <strong>+${this.runCoinsEarned}</strong></div>
            <div>Efficiency: <strong>${accuracy}</strong></div>
            <div>Personal Best: <strong>${Math.max(this.previousBestScore, score).toLocaleString()}</strong></div>
          </div>
          <div class="ta-kills">
            <p class="ta-kills-title">HOSTILES BY TYPE</p>
            ${killRows ? `<ul>${killRows}</ul>` : '<p class="muted-note">No hostiles destroyed.</p>'}
          </div>
          ${isRecord ? '<p class="mode-note mode-note-gold">NEW PERSONAL BEST</p>' : ''}
          <div class="modal-actions">${this.renderModeActions()}</div>
        </div>
      </div>`;
    }    const finalSector = this.sector >= 5;
    return `<div class="overlay-modal">
      <div class="modal-card is-sectorclear">
        <h2>SECTOR ${this.sector} CLEAR</h2>
        <p class="mode-note">${finalSector ? 'THE ANCIENT ONE has fallen.' : `${getSectorDef(this.sector).clearText}`}</p>
        <div class="summary-grid">
          <div>Score: <strong>${score.toLocaleString()}</strong></div>
          <div>Hostiles Down: <strong>${kills}</strong></div>
          <div>Bosses Defeated: <strong>${this.runBossesDefeated}</strong></div>
          <div>Coins Earned: <strong>+${this.runCoinsEarned}</strong></div>
        </div>
        <p class="mode-note">Progress saved. ${finalSector ? '' : `Next: SECTOR ${this.sector + 1}.`}</p>
        <div class="modal-actions">
          ${
            finalSector
              ? '<button type="button" id="hud-finish-btn" class="btn-primary">RETURN TO HUB</button>'
              : '<button type="button" id="hud-next-sector-btn" class="btn-primary">START NEXT SECTOR</button>'
          }
          ${finalSector ? '' : '<button type="button" id="hud-finish-btn" class="btn-secondary">RETURN TO HUB</button>'}
        </div>
      </div>
    </div>`;
  }

  private bindModeResultButtons(host: HTMLElement): void {
    const modal = host.querySelector<HTMLElement>('.overlay-modal');
    if (modal) this.stopUiPropagation(modal);

    const on = (id: string, fn: () => void) => {
      host.querySelector<HTMLButtonElement>(`#${id}`)?.addEventListener('click', (e) => {
        e.stopPropagation();
        fn();
      });
    };

    on('hud-revive-btn', () => this.attemptRevive());
    on('hud-restart-btn', () => this.restartRun());
    on('hud-finish-btn', () => this.exitToHub());
    on('hud-next-sector-btn', () => {
      const nextSector = Math.min(5, this.sector + 1);
      const state = saveManager.getState();
      state.adventure.sector = nextSector;
      state.adventure.wave = 1;
      saveManager.persist(state);
      this.scene.restart({ mode: 'adventure', adventure: { sector: nextSector, wave: 1 } });
    });
  }

  private cleanupScene(): void {
    saveManager.flush();
    if (this.fullscreenUnsub) {
      this.fullscreenUnsub();
      this.fullscreenUnsub = null;
    }
    this.charmSprites = [];
    this.droneSprites = [];
    if (this.keydownGuard) {
      window.removeEventListener('keydown', this.keydownGuard);
      this.keydownGuard = null;
    }
    if (this.keyupGuard) {
      window.removeEventListener('keyup', this.keyupGuard);
      this.keyupGuard = null;
    }
    if (this.blurGuard) {
      window.removeEventListener('blur', this.blurGuard);
      this.blurGuard = null;
    }
    this.pressedKeys.clear();
    this.justPressedKeys.clear();
    this.pointerActive = false;
    this.activePointerId = null;
    this.pointerTargetX = null;
    this.pointerTargetY = null;
    this.hudEls = null;
    this.renderedModalMode = 'none';
    this.player?.destroy();
    for (const rt of this.bossRuntimes) rt.boss.destroy();
    this.bossRuntimes = [];
    this.boss = null;
    this.shockwaveRing?.destroy();
    this.shockwaveRing = null;
    this.playerLaserGfx?.destroy();
    this.playerLaserGfx = null;
    this.falloutZones.forEach((z) => z.circle.destroy());
    this.falloutZones = [];
    this.falloutTimeMs = 0;
    this.gravityWells.forEach((w) => w.circle.destroy());
    this.gravityWells = [];
    this.challengeOverlay?.destroy();
    this.challengeOverlay = null;
    this.challengeMarkers?.destroy();
    this.challengeMarkers = null;
    this.nukeFlashEl?.remove();
    this.nukeFlashEl = null;
    this.nukeChainMs = 0;
    this.nukeChainTickMs = 0;
    this.bossBurns.clear();
    for (const mine of this.mines) mine.sprite.destroy();
    this.mines = [];
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    for (const d of this.droneSprites) d.destroy();
    this.droneSprites = [];
    this.playerBullets?.releaseAll();
    this.enemyBullets?.releaseAll();
    this.enemies?.releaseAll();
    this.turrets?.releaseAll();
    this.powerUps?.releaseAll();
    this.announcer?.dispose();
    this.announcer = null;
    this.pendingAnnouncements = [];
    const layer = document.getElementById('ui-layer');
    if (layer) layer.innerHTML = '';
  }

  // ---------------------------------------------------------------------------
  // ADVENTURE CAMPAIGN
  // ---------------------------------------------------------------------------

  private initAdventureRun(): void {
    const state = saveManager.getState();
    const saved = state.adventure;
    const requested = this.incomingAdventure;
    if (requested) {
      this.sector = Phaser.Math.Clamp(requested.sector, 1, 5);
      this.adventureWave = Phaser.Math.Clamp(requested.wave, 1, ADVENTURE_WAVES_PER_SECTOR + 1);
    } else {
      this.sector = Phaser.Math.Clamp(saved.sector, 1, 5);
      this.adventureWave = Phaser.Math.Clamp(saved.wave, 1, ADVENTURE_WAVES_PER_SECTOR + 1);
    }
    this.incomingAdventure = null;
    this.adventureCleared = false;
    this.taKills = {};
    this.taDamageDealt = 0;
    this.taDamageReceived = 0;
    this.taCombo = 0;
    this.taBestCombo = 0;
    this.taComboMs = 0;
  }

  private saveAdventureCheckpoint(wave: number): void {
    const state = saveManager.getState();
    state.adventure.sector = this.sector;
    state.adventure.wave = Phaser.Math.Clamp(wave, 1, ADVENTURE_WAVES_PER_SECTOR + 1);
    saveManager.persist(state);
  }

  private initHazards(): void {
    this.hazards?.clear();
    this.hazards = new Hazards(this, {
      width: this.scale.width,
      height: this.scale.height,
      damagePlayer: (amount) => this.damagePlayer(amount)
    });
    const effects = this.getSectorEffects();
    this.hazards.setEffects(effects);
  }

  private getSectorEffects(): ('comet' | 'blackHole')[] {
    if (this.mode !== 'adventure') return [];
    const def = getSectorDef(this.sector);
    const effects: ('comet' | 'blackHole')[] = [];
    if (def.effect === 'comet') effects.push('comet');
    if (def.effect === 'blackHole' || def.index >= 5) effects.push('blackHole');
    return effects;
  }

  private beginAdventureWave(wave: number): void {
    const def = getSectorDef(this.sector);
    this.endChallenge(false);
    this.adventureWave = wave;
    this.waveMgr.startWave(wave, modeWaveRules('adventure', wave, this.sector));
    this.waveMgr.rules.enemyPool = def.enemyPool
      .map((id) => ENEMIES[id])
      .filter((cfg): cfg is EnemyConfig => Boolean(cfg));
    this.bg.setTheme(def.theme);
    this.wavePulseTimerMs = 1400;
    this.trackDailyWave(wave);

    const state = saveManager.getState();
    if (isSectorBossWave(wave)) {
      this.spawnAdventureBoss();
      this.saveAdventureCheckpoint(ADVENTURE_WAVES_PER_SECTOR + 1);
      if (state.settings.shakeLevel !== 'off') this.cameras.main.shake(260, 0.004);
    } else {
      soundEngine.setMusicMode('combat');
      // Checkpoints are saved on every wave start so a death restarts the sector.
      this.saveAdventureCheckpoint(wave <= 1 ? 1 : wave);
      if (wave === 1) {
        this.showChallengeBanner(
          `SECTOR ${def.index}: ${def.name}`,
          `${def.mission} ${def.story[0] ?? ''}`,
          4200,
          def.accent
        );
      } else if (wave === Math.floor(ADVENTURE_WAVES_PER_SECTOR / 2)) {
        this.showChallengeBanner(def.story[1] ?? 'Hostiles closing.', 'Halfway to the sector boss.', 2800, def.accent);
      } else if (wave === ADVENTURE_WAVES_PER_SECTOR) {
        this.showChallengeBanner(def.story[2] ?? 'The boss is close.', 'One wave left before the sector boss.', 2800, def.accent);
      }
    }
    if (wave > state.stats.highestWave) {
      state.stats.highestWave = wave;
      evaluateAchievements(state);
      saveManager.persist(state);
    }
  }

  private spawnAdventureBoss(): void {
    for (const rt of [...this.bossRuntimes]) rt.boss.destroy();
    this.bossRuntimes = [];
    this.boss = null;
    const def = getSectorDef(this.sector);
    const cfg = getBossForWave(10); // placeholder, replaced below
    const base = BOSSES.find((b) => b.id === def.bossId) ?? cfg;
    const isAncient = def.bossId === 'ancientOne';
    // Campaign walls are long multi-phase fights: every phase is a full 15k+ hull.
    const boss = new Boss(this, this.scale.width * 0.5, base, saveManager.getState().settings.reducedFlashing, {
      phases: base.phases ?? 4,
      hpMult: 1,
      shield: Math.round(base.baseHp * 0.06),
      attackRateMult: isAncient ? 0.86 : 0.95,
      bulletSpeedMult: 1.1 + def.index * 0.04,
      slowAura: isAncient,
      extraPatterns: ['cross', 'burst', 'wall']
    });
    boss.onSpawnEscort = (x, y) => this.spawnSectorEscort(x, y, def.index);
    boss.onTeleport = (x, y) => {
      this.spawnBurst(x, y, 0x60a5fa, 14);
    };
    boss.onSlowPulse = () => {
      this.aimSlowMs = 1600;
      this.showChallengeBanner(
        'TIME DILATION',
        'The Ancient One bends time around you. Movement slowed.',
        1600,
        '#a78bfa'
      );
    };
    this.registerBoss(boss, { timerMs: 6200 });
    this.bossWaveTotal = 1;
    this.bossGuardsAlive = 0;
    this.bossSpecials.clear();
    this.discoverBoss(base.id);
    if (isAncient) {
      const state = saveManager.getState();
      if (!state.adventure.finalBossRevealed) {
        state.adventure.finalBossRevealed = true;
        saveManager.persist(state);
      }
    }
    soundEngine.setModeForGame(this.mode);
    // Campaign bosses use the loudest boss set: these fights run five phases.
    soundEngine.setMusicMode('campaignBoss');
    soundEngine.playBossWarning();
    this.showChallengeBanner(
      `SECTOR ${this.sector} BOSS • ${base.name}`,
      `${def.bossAbility}: ${def.bossIntel}`,
      4200,
      def.accent
    );
  }

  private spawnSectorEscort(x: number, y: number, sector: number): void {
    if (this.enemies.getActiveItems().length >= 18) return;
    const pool: EnemyTypeId[] = sector >= 5 ? ['tank', 'sentinel'] : sector >= 4 ? ['swarm', 'fighter', 'scout'] : ['elite'];
    for (const id of pool) {
      const cfg = ENEMIES[id];
      const margin = cfg.radius + 16;
      const enemy = this.enemies.acquire(
        Phaser.Math.Clamp(x, margin, Math.max(margin + 10, this.scale.width - margin)),
        Phaser.Math.Clamp(y, 60, this.scale.height * 0.42),
        cfg,
        this.waveMgr.getHpScale(),
        this.waveMgr.getSpeedScale(),
        this.waveMgr.getFireIntervalScale(),
        this.waveMgr.getProjectileSpeedScale(),
        true,
        true
      );
      if (enemy) {
        enemy.ownerToken = this.bossRuntimes.find((rt) => rt.boss.active)?.token ?? 0;
        if (ANCIENT_HULLS[id]) enemy.displayName = ANCIENT_HULLS[id]!.name;
      }
      this.discoverEnemy(id);
    }
  }

  private onAdventureWaveCleared(): void {
    const def = getSectorDef(this.sector);
    const state = saveManager.getState();
    const bonus = 60 + this.sector * 25 + this.adventureWave * 12;
    this.grantCoins(bonus);
    this.runScore += 500 + this.sector * 100;
    this.addShipMasteryXp(35);

    if (isSectorBossWave(this.adventureWave)) {
      state.adventure.sector = Math.min(5, this.sector + 1);
      state.adventure.wave = 1;
      state.adventure.completed = this.sector >= 5;
      if (this.sector >= 5) state.stats.totalBossesDefeated += 1;
      evaluateAchievements(state);
      saveManager.persist(state);
      this.adventureCleared = true;
      soundEngine.playFanfare(this.sector >= 5);
      if (this.sector >= 5) {
        this.startEndingSequence();
      } else {
        this.showModalKind = 'sectorClear';
        this.isGameOver = true;
        this.renderHud();
      }
      return;
    }

    this.saveAdventureCheckpoint(this.adventureWave + 1);
    this.waveTransitionTimerMs = 2000;
    soundEngine.playWaveClear();
    this.showChallengeBanner(
      `SECTOR ${this.sector}: WAVE ${this.adventureWave} CLEAR`,
      `Sector progress saved. ${ADVENTURE_WAVES_PER_SECTOR - this.adventureWave} waves to the boss.`,
      2400,
      def.accent
    );
  }

  // ---------------------------------------------------------------------------
  // BOSS RUSH
  // ---------------------------------------------------------------------------

  private beginBossRushWave(wave: number): void {
    this.endChallenge(false);
    this.waveMgr.startWave(wave, modeWaveRules('bossRush', wave, 1));
    this.wavePulseTimerMs = 1400;
    this.bossWaveTotal = bossRushCount(wave);
    this.bossQueue = [];
    this.bossSpawnDelayMs = 0;
    // Every boss enters the arena together. No queue means no window where
    // killing one boss can complete the wave while another is still alive.
    for (let i = 0; i < this.bossWaveTotal; i += 1) this.spawnRushBoss(i);
    soundEngine.setMusicMode('boss');
    soundEngine.playBossWarning();
    this.showChallengeBanner(
      `BOSS RUSH • ${this.bossWaveTotal} BOSS${this.bossWaveTotal > 1 ? 'ES' : ''}`,
      'Every boss is active. Destroy them all.',
      3200,
      '#f43f5e'
    );
    const state = saveManager.getState();
    if (state.settings.shakeLevel !== 'off') this.cameras.main.shake(260, 0.004);
  }

  private spawnRushBoss(index: number): void {
    const info = bossRushBoss(this.waveMgr.currentWave, index);
    const total = this.bossWaveTotal;
    const x =
      total <= 1
        ? this.scale.width * 0.5
        : this.scale.width * (0.22 + (0.56 * index) / (total - 1));
    const boss = new Boss(this, x, info.cfg, saveManager.getState().settings.reducedFlashing, {
      hpMult: info.hpMult,
      shield: Math.round(info.cfg.baseHp * info.shieldMult),
      attackRateMult: this.waveMgr.currentWave > 10 ? 0.85 : 1,
      bulletSpeedMult: this.waveMgr.currentWave > 10 ? 1.1 : 1
    });
    // Staggered entrance height, but every boss is active from frame one.
    boss.arrivalY = -70 - index * 90;
    boss.sprite.setPosition(x, boss.arrivalY);
    this.registerBoss(boss, { timerMs: 5200 + index * 500 });
    this.discoverBoss(info.cfg.id);
  }

  // ---------------------------------------------------------------------------
  // TIME ATTACK
  // ---------------------------------------------------------------------------

  private updateTimeAttack(dtMs: number): void {
    const before = this.timeAttackRemainingMs;
    this.timeAttackRemainingMs = Math.max(0, this.timeAttackRemainingMs - dtMs);
    const sec = Math.ceil(this.timeAttackRemainingMs / 1000);
    if (sec !== this.lastTimerSecond) {
      this.lastTimerSecond = sec;
      if (sec <= 15 && sec > 0 && Math.round(before / 1000) !== sec) soundEngine.playTimerTick();
    }
    if (this.timeAttackRemainingMs <= 0) {
      this.endTimeAttack();
    }
  }

  /** Continuous spawning: no waves, no wave-clear screen, no wave numbers. */
  private beginTimeAttackRun(): void {
    this.waveMgr.startWave(1, modeWaveRules('timeAttack', 1, 1));
    this.waveMgr.totalEnemiesToSpawn = 0;
    this.waveMgr.waveClearTriggered = true;
    this.bg.setTheme(this.waveMgr.getSectorTheme());
    this.taSpawnTimerMs = 500;
    soundEngine.setMusicMode('combat');
    this.showChallengeBanner(
      'TIME ATTACK • 3 MINUTES',
      'Continuous hostiles. Bank the highest score.',
      3200,
      '#38bdf8'
    );
  }

  private updateTimeAttackSpawns(dtMs: number): void {
    const elapsed = TIME_ATTACK_MS - this.timeAttackRemainingMs;
    const progress = Math.max(0, Math.min(1, elapsed / TIME_ATTACK_MS));
    // Scaling rises smoothly; the wave counter is internal only.
    const targetWave = 1 + Math.floor(progress * 49);
    if (targetWave > this.waveMgr.currentWave) {
      this.waveMgr.currentWave = targetWave;
      // Time Attack has no displayed waves, but its difficulty must keep rising.
      this.waveMgr.rules.scaleWave = targetWave;
    }

    // Escaped hulls loop back in and are never counted as kills or score.
    this.enemies.forEachActive((enemy) => {
      if (enemy.escapeCount > 0) {
        this.taEscaped += enemy.escapeCount;
        enemy.escapeCount = 0;
      }
    });

    this.taSpawnTimerMs -= dtMs;
    if (this.taSpawnTimerMs > 0) return;
    const active = this.enemies.getActiveItems().length;
    const cap = 6 + Math.floor(progress * 10);
    if (active >= cap) {
      this.taSpawnTimerMs = 300;
      return;
    }
    this.taSpawnTimerMs = Math.max(320, 1250 - progress * 820);
    this.spawnTimeAttackEnemy(progress);
  }

  private spawnTimeAttackEnemy(progress: number): void {
    const early: EnemyTypeId[] = ['fighter', 'scout', 'weaver'];
    const mid: EnemyTypeId[] = ['fighter', 'tank', 'sniper', 'swarm', 'bomber', 'skirmisher'];
    const late: EnemyTypeId[] = ['elite', 'sentinel', 'kamikaze', 'bomber', 'weaver', 'sniper'];
    const pool = progress < 0.34 ? early : progress < 0.68 ? mid : late;
    const id = pool[Phaser.Math.Between(0, pool.length - 1)];
    const cfg = this.waveMgr.configFor(id);
    const x = Phaser.Math.Between(cfg.radius + 20, Math.max(cfg.radius + 30, this.scale.width - cfg.radius - 20));
    const enemy = this.enemies.acquire(
      x,
      54,
      cfg,
      this.waveMgr.getHpScale(),
      this.waveMgr.getSpeedScale(),
      this.waveMgr.getFireIntervalScale(),
      this.waveMgr.getProjectileSpeedScale(),
      true,
      true
    );
    if (enemy) {
      enemy.reducedFlashing = saveManager.getState().settings.reducedFlashing;
      enemy.damage = Math.max(1, Math.round(enemy.damage * this.waveMgr.getDamageScale()));
      this.discoverEnemy(cfg.codexId ?? cfg.id);
    }
  }

  private endTimeAttack(): void {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.showModalKind = 'timeUp';
    this.saveModeResult();
    this.saveProgressNow();
    this.pointerActive = false;
    soundEngine.setMusicMode('hub');
    this.renderHud();
  }

  /** Boss waves differ per mode: 10 in Classic, 5 in Hardcore, 11 in Adventure. */
  private isModeBossWave(wave: number): boolean {
    if (this.mode === 'bossRush') return true;
    if (this.mode === 'adventure') return isSectorBossWave(wave);
    return this.waveMgr.isBossWave(wave);
  }

  private get countdownText(): string {
    const total = Math.max(0, Math.ceil(this.timeAttackRemainingMs / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  /** Shared slow effect for THE ANCIENT ONE and the timeSlow pickup. */
  private applyEnemyTimeScale(scale: number): void {
    if (this.mode !== 'adventure' && scale === 1) return;
    this.enemies.forEachActive((e) => {
      e.slowFactor = scale;
    });
  }

  private get countdownCritical(): boolean {
    return this.mode === 'timeAttack' && this.timeAttackRemainingMs <= 15000;
  }


  private restartRun(): void {
    saveManager.flush();
    if (this.mode === 'adventure') {
      // Dying on the boss retries the boss; dying on a wave restarts the sector.
      const wave = this.diedOnBoss ? ADVENTURE_WAVES_PER_SECTOR + 1 : 1;
      const state = saveManager.getState();
      state.adventure.sector = this.sector;
      state.adventure.wave = wave;
      saveManager.persist(state);
      this.scene.restart({ mode: 'adventure', adventure: { sector: this.sector, wave } });
    } else {
      this.scene.restart({ mode: this.mode });
    }
  }


  private saveModeResult(): void {
    const state = saveManager.getState();
    const rec = state.modeRecords[this.mode];
    if (!rec) return;
    rec.runs += 1;
    rec.lastPlayedAt = Date.now();
    const finalScore = this.getScore();
    if (finalScore > rec.bestScore) rec.bestScore = finalScore;
    const value = this.mode === 'bossRush' || this.mode === 'hardcore' ? this.waveMgr.currentWave : finalScore;
    if (value > rec.bestValue) rec.bestValue = value;
    saveManager.persist(state);
  }

  /** Time Attack uses its own per-kill value with a live combo bonus. */
  private awardKill(enemy: Enemy): void {
    if (this.mode !== 'timeAttack') {
      this.addScore(enemy.scoreValue);
      return;
    }
    const variant = enemy.config.variant ?? 1;
    const comboBonus = 1 + Math.min(this.taCombo, 20) * 0.04;
    const points = Math.round(enemy.scoreValue * (0.9 + variant * 0.1) * comboBonus);
    this.addScore(points);
  }

  private addScore(amount: number): void {
    this.runScore += Math.max(0, Math.round(amount));
  }

  /** Boss Rush: queue the next boss, heal 50 HP after a cleared wave, and save the record. */
  private onBossRushWaveCleared(wave: number): void {
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + BOSS_RUSH_WAVE_HEAL);
    this.player.shield = Math.min(
      this.player.maxShield,
      this.player.shield + Math.round(BOSS_RUSH_WAVE_HEAL * 0.6)
    );
    this.grantCoins(120 + wave * 60);
    this.addScore(1500 + wave * 400);
    this.saveProgressNow();
    this.waveTransitionTimerMs = 2200;
    soundEngine.playWaveClear();
    this.showChallengeBanner(
      `BOSS WAVE ${wave} CLEAR`,
      `Hull repaired +${BOSS_RUSH_WAVE_HEAL} HP. ${bossRushCount(wave + 1)} boss(es) next.`,
      2400,
      '#f43f5e'
    );
  }

  /** Per-frame mode logic: boss queues, sector boss summons, sector events. */
  private updateModeWaves(dtMs: number): void {
    // Boss Rush spawns every boss at wave start, so there is no spawn queue.
    if (this.mode !== 'adventure') return;
    const haz = this.hazards;
    if (!haz) return;

    // THE STAR NEBULA calls comets; THE ANCIENT ONE calls black holes too.
    this.sectorSummonTimerMs -= dtMs;
    if (this.boss && this.boss.active && this.sectorSummonTimerMs <= 0) {
      const def = getSectorDef(this.sector);
      const isBoss = def.bossId === this.boss.config.id || this.adventureWave > ADVENTURE_WAVES_PER_SECTOR;
      if (isBoss && (def.effect === 'comet' || def.index >= 5)) {
        this.sectorSummonTimerMs = this.sector === 2 ? 3400 : 4200;
        haz.spawnCometToward(this.player.sprite.x, this.player.sprite.y);
        if (this.sector >= 2) haz.spawnCometToward(this.player.sprite.x + 70, this.player.sprite.y);
        this.showChallengeBanner(
          def.bossId === 'starNebula' ? 'COMET BARRAGE' : 'ANCIENT HAZARDS',
          'Environmental hazards launched into the lane.',
          1600,
          def.accent
        );
      } else {
        this.sectorSummonTimerMs = 3000;
      }
    }
  }
  /** Time Attack countdown and the 15 second warning state. */
  private updateModeTimers(dtMs: number): void {
    if (this.mode !== 'timeAttack') return;
    this.updateTimeAttack(dtMs);
  }

  // ---------------------------------------------------------------------------
  // CAMPAIGN ENDING (cinematic, DOM driven, skippable)
  // ---------------------------------------------------------------------------

  private startEndingSequence(): void {
    this.isGameOver = true;
    this.adventureCleared = true;
    this.showModalKind = 'none';
    this.renderedModalMode = 'none';
    this.isPaused = false;
    this.pointerActive = false;
    this.enemies.releaseAll();
    this.enemyBullets.releaseAll();
    this.playerBullets.releaseAll();
    this.turrets.releaseAll();
    if (this.boss) {
      this.boss.destroy();
      this.boss = null;
    }
    soundEngine.setMusicMode('none');
    soundEngine.playFanfare(true);
    const state = saveManager.getState();
    const record = state.modeRecords.adventure;
    if (record) {
      record.runs += 1;
      record.lastPlayedAt = Date.now();
      if (this.getScore() > record.bestScore) record.bestScore = this.getScore();
      if (5 > record.bestValue) record.bestValue = 5;
    }
    state.adventure.completed = true;
    state.adventure.sector = 5;
    state.adventure.wave = 1;
    evaluateAchievements(state);
    saveManager.persist(state);
    EndingSequence.play(this.hudRoot, () => this.exitToHub());
  }


}
