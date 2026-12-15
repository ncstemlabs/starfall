import Phaser from 'phaser';
import { BossConfig, BossId } from '../../types/game';
import { BossAbilityId, BOSS_KITS } from '../../data/bossKits';
import { EnemyShotRequest } from './Enemy';

export type BossPattern = 'fan' | 'aimed' | 'ring' | 'spiral' | 'wall' | 'cross' | 'burst' | 'stream';

const BOSS_PATTERNS: Record<BossId, BossPattern[]> = {
  harbinger: ['fan', 'aimed', 'ring', 'fan'],
  devourer: ['spiral', 'fan', 'ring', 'wall'],
  eclipse: ['wall', 'aimed', 'fan', 'ring'],
  voidWarden: ['spiral', 'cross', 'aimed', 'ring'],
  starbreaker: ['ring', 'wall', 'spiral', 'burst', 'aimed'],
  finalFrontier: ['fan', 'aimed', 'ring', 'wall'],
  starNebula: ['ring', 'spiral', 'wall', 'fan'],
  voidRegent: ['burst', 'aimed', 'cross', 'ring', 'stream'],
  alienKing: ['fan', 'cross', 'wall', 'spiral'],
  ancientOne: ['ring', 'spiral', 'wall', 'burst', 'cross', 'aimed'],
  seraph: ['ring', 'stream', 'wall', 'burst'],
  chronarch: ['cross', 'spiral', 'burst', 'wall', 'ring'],
  leviathan: ['fan', 'wall', 'ring', 'spiral', 'burst', 'cross']
};

type MoveStyle = 'sine' | 'orbit' | 'figure8' | 'lissajous' | 'sweep' | 'strafe' | 'dash' | 'retreat';

interface BossMovement {
  style: MoveStyle;
  amp: number;
  freq: number;
  hover: number;
  bob: number;
  bobFreq: number;
  /** Vertical travel as a fraction of the arena height. 0 = fixed hover line. */
  yAmp: number;
}

interface BossMoveProfile {
  /** 0 = evasive and distant, 1 = aggressive and close. */
  aggression: number;
  /** Baseline movement speed multiplier. */
  speed: number;
  /** Movement patterns this boss rotates through. */
  patterns: MoveStyle[];
}

const DEFAULT_MOVE_PROFILE: BossMoveProfile = {
  aggression: 0.5,
  speed: 1,
  patterns: ['sine', 'strafe', 'orbit']
};

const BOSS_MOVE_PROFILES: Record<BossId, BossMoveProfile> = {
  harbinger: { aggression: 0.35, speed: 1, patterns: ['sine', 'strafe', 'orbit'] },
  devourer: { aggression: 0.55, speed: 0.95, patterns: ['lissajous', 'strafe', 'retreat', 'orbit'] },
  eclipse: { aggression: 0.45, speed: 1.05, patterns: ['orbit', 'figure8', 'sine', 'dash'] },
  voidWarden: { aggression: 0.6, speed: 1, patterns: ['figure8', 'dash', 'lissajous', 'retreat'] },
  starbreaker: { aggression: 0.9, speed: 1.1, patterns: ['sweep', 'dash', 'strafe', 'figure8'] },
  finalFrontier: { aggression: 0.5, speed: 1, patterns: ['sweep', 'strafe', 'figure8'] },
  starNebula: { aggression: 0.2, speed: 1.25, patterns: ['lissajous', 'retreat', 'orbit', 'sine'] },
  voidRegent: { aggression: 0.85, speed: 1.15, patterns: ['figure8', 'dash', 'sweep', 'strafe'] },
  alienKing: { aggression: 0.55, speed: 1, patterns: ['sine', 'strafe', 'orbit', 'dash'] },
  ancientOne: { aggression: 0.3, speed: 1.15, patterns: ['lissajous', 'retreat', 'figure8', 'orbit', 'dash'] },
  seraph: { aggression: 0.5, speed: 1.05, patterns: ['figure8', 'sweep', 'orbit', 'dash'] },
  chronarch: { aggression: 0.35, speed: 1, patterns: ['lissajous', 'orbit', 'retreat', 'sine'] },
  leviathan: { aggression: 0.8, speed: 0.8, patterns: ['sweep', 'strafe', 'dash', 'retreat'] }
};

const BOSS_MOVEMENT: Record<BossId, BossMovement> = {
  harbinger: { style: 'sine', amp: 0.32, freq: 1.15, hover: 128, bob: 16, bobFreq: 2.1, yAmp: 0.03 },
  devourer: { style: 'lissajous', amp: 0.4, freq: 0.8, hover: 140, bob: 14, bobFreq: 1.6, yAmp: 0.1 },
  eclipse: { style: 'orbit', amp: 0.3, freq: 1.35, hover: 122, bob: 22, bobFreq: 1.9, yAmp: 0.07 },
  voidWarden: { style: 'figure8', amp: 0.38, freq: 0.95, hover: 132, bob: 10, bobFreq: 2.6, yAmp: 0.11 },
  starbreaker: { style: 'sweep', amp: 0.34, freq: 1.55, hover: 142, bob: 18, bobFreq: 3.1, yAmp: 0.05 },
  finalFrontier: { style: 'sine', amp: 0.34, freq: 1.05, hover: 130, bob: 14, bobFreq: 1.8, yAmp: 0.04 },
  starNebula: { style: 'lissajous', amp: 0.4, freq: 0.85, hover: 136, bob: 18, bobFreq: 1.5, yAmp: 0.12 },
  voidRegent: { style: 'figure8', amp: 0.42, freq: 1.4, hover: 126, bob: 12, bobFreq: 2.4, yAmp: 0.14 },
  alienKing: { style: 'sine', amp: 0.3, freq: 1.15, hover: 132, bob: 20, bobFreq: 2.0, yAmp: 0.05 },
  ancientOne: { style: 'lissajous', amp: 0.36, freq: 0.9, hover: 138, bob: 16, bobFreq: 1.4, yAmp: 0.16 },
  seraph: { style: 'figure8', amp: 0.32, freq: 1.15, hover: 126, bob: 22, bobFreq: 2.4, yAmp: 0.12 },
  chronarch: { style: 'lissajous', amp: 0.34, freq: 0.8, hover: 134, bob: 14, bobFreq: 1.3, yAmp: 0.14 },
  leviathan: { style: 'sweep', amp: 0.26, freq: 0.75, hover: 150, bob: 10, bobFreq: 1.2, yAmp: 0.06 }
};

/** Base tint applied per phase. Phase 1 uses no tint. */
const PHASE_TINTS = [
  0xffffff,
  0xffc4c4,
  0xffe0b0,
  0xe0b0ff,
  0xb0f0ff,
  0xfff0b0,
  0xfda4af,
  0xa7f3d0
];

export interface BossPhaseChange {
  phase: number;
  maxPhases: number;
  title: string;
}

export class Boss {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly config: BossConfig;
  public radius = 36;

  public hp: number;
  public maxHp: number;
  public shield: number;
  public maxShield: number;
  public active = true;
  /** Current phase, 1-based. */
  public phase = 1;
  public maxPhases: number;
  public displayName: string;
  public displayTitle: string;
  public attackRateMult = 1;
  public bulletSpeedMult = 1;
  public extraPatterns: BossPattern[] = [];
  public arrivalY = -70;
  public slowAura = false;
  public onPhaseChange: ((change: BossPhaseChange) => void) | null = null;
  public onSpawnEscort: ((x: number, y: number) => void) | null = null;
  public onTeleport: ((x: number, y: number) => void) | null = null;
  public rapidFireMs = 0;

  private elapsedSec = 0;
  private attackTimerMs = 1100;
  private patternStep = 0;
  private queuedPattern: BossPattern | null = null;
  private hitFlashMs = 0;
  private escortTimerMs = 9000;
  private slowAuraPulseMs = 1600;
  public onSlowPulse: (() => void) | null = null;
  private entered = false;
  private readonly reducedFlashing: boolean;
  private baseTint: number;

  // Movement state. Every instance gets its own seed, so two bosses of the
  // same type never trace the same line or switch patterns at the same time.
  private readonly seed = Math.random() * 1000;
  private readonly patternOffset = Phaser.Math.Between(0, 5);
  private movePattern: MoveStyle;
  private movePatternTimerMs = 4200;
  private moveTargetX = 0;
  private moveTargetY = 0;
  private moveTargetPending = true;
  private velX = 0;
  private velY = 0;
  private dashMs = 0;
  private dashCooldownMs = 0;
  private edgeMs = 0;
  private stuckMs = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    config: BossConfig,
    reducedFlashing = false,
    modifiers?: {
      hpMult?: number;
      shield?: number;
      displayName?: string;
      displayTitle?: string;
      attackRateMult?: number;
      bulletSpeedMult?: number;
      extraPatterns?: BossPattern[];
      slowAura?: boolean;
      textureKey?: string;
      phases?: number;
    }
  ) {
    this.config = config;
    this.maxHp = Math.max(1, Math.round(config.baseHp * (modifiers?.hpMult ?? 1)));
    this.hp = this.maxHp;
    this.maxShield = Math.max(0, Math.round(modifiers?.shield ?? 0));
    this.shield = this.maxShield;
    this.maxPhases = Math.max(1, Math.min(8, modifiers?.phases ?? config.phases ?? 2));
    this.displayName = modifiers?.displayName ?? config.name;
    this.displayTitle = modifiers?.displayTitle ?? config.title;
    this.attackRateMult = modifiers?.attackRateMult ?? 1;
    this.bulletSpeedMult = modifiers?.bulletSpeedMult ?? 1;
    this.extraPatterns = modifiers?.extraPatterns ?? [];
    this.slowAura = modifiers?.slowAura ?? false;
    this.reducedFlashing = reducedFlashing;
    this.baseTint = PHASE_TINTS[0];
    this.movePattern = this.initialMovePattern();
    this.sprite = scene.add.sprite(x, this.arrivalY, modifiers?.textureKey ?? `boss_${config.id}`).setDepth(9);
    this.sprite.setTint(this.baseTint);
  }

  private initialMovePattern(): MoveStyle {
    const profile = BOSS_MOVE_PROFILES[this.config.id] ?? DEFAULT_MOVE_PROFILE;
    return profile.patterns[this.patternOffset % profile.patterns.length] ?? 'sine';
  }

  /** Legacy flag used by older HUD code. */
  public get isFinalPhase(): boolean {
    return this.phase >= this.maxPhases;
  }

  /** Current movement pattern name, for HUD/debug. */
  public get movementMode(): string {
    return this.movePattern;
  }

  public get phaseTitle(): string {
    const kit = BOSS_KITS[this.config.id];
    return kit?.[Math.min(kit.length - 1, this.phase - 1)]?.title ?? 'THE UNKNOWN';
  }

  public get phaseAbilities(): BossAbilityId[] {
    const kit = BOSS_KITS[this.config.id];
    return kit?.[Math.min(kit.length - 1, this.phase - 1)]?.abilities ?? [];
  }

  public get shieldPercent(): number {
    return this.maxShield > 0 ? Math.max(0, this.shield / this.maxShield) : 0;
  }

  /** Applies damage to the shield first, then the hull. Returns true if a phase started. */
  public applyDamage(amount: number): boolean {
    let remaining = amount;
    if (this.shield > 0) {
      if (this.shield >= remaining) {
        this.shield -= remaining;
        remaining = 0;
      } else {
        remaining -= this.shield;
        this.shield = 0;
      }
    }
    if (remaining > 0) this.hp -= remaining;
    return this.checkPhase();
  }

  private checkPhase(): boolean {
    if (this.maxPhases <= 1 || this.phase >= this.maxPhases) return false;
    let changed = false;
    // At most one new phase per hit keeps transitions readable.
    while (this.phase < this.maxPhases && this.hp <= this.maxHp * (1 - this.phase / this.maxPhases)) {
      this.phase += 1;
      changed = true;
      break;
    }
    if (!changed) return false;
    this.onPhaseEnter();
    return true;
  }

  private onPhaseEnter(): void {
    this.attackTimerMs = Math.max(320, 900 - this.phase * 120);
    this.escortTimerMs = Math.max(2500, 7000 - this.phase * 800);
    this.baseTint = PHASE_TINTS[Math.min(PHASE_TINTS.length - 1, this.phase - 1)];
    this.sprite.setTint(this.baseTint);
    this.queuedPattern = null;
    this.movePatternTimerMs = 0;
    this.moveTargetPending = true;
    this.dashCooldownMs = 0;
    this.onPhaseChange?.({
      phase: this.phase,
      maxPhases: this.maxPhases,
      title: this.phaseTitle
    });
  }

  /**
   * Forces a phase. Used by phase-scripted encounters such as the Superboss.
   * doubleHealth keeps the current health percentage instead of healing to full.
   */
  public setPhase(phase: number, opts?: { doubleHealth?: boolean }): void {
    const next = Phaser.Math.Clamp(Math.round(phase), 1, this.maxPhases);
    if (opts?.doubleHealth) {
      this.maxHp = Math.max(1, Math.round(this.maxHp * 2));
      this.hp = Math.min(this.maxHp, Math.max(1, Math.round(this.hp * 2)));
    }
    this.phase = next;
    this.onPhaseEnter();
  }

  /** Raises or lowers the phase count. Existing phase is clamped. */
  public setMaxPhases(n: number): void {
    this.maxPhases = Phaser.Math.Clamp(Math.round(n), 1, 8);
    if (this.phase > this.maxPhases) this.phase = this.maxPhases;
  }

  public flashHit(): void {
    this.hitFlashMs = 55;
    if (this.reducedFlashing) {
      this.sprite.setTint(0xffd6d6);
    } else {
      this.sprite.setTintFill(0xffffff);
    }
  }

  /** Forces the next attack to use a specific pattern (boss ability hooks). */
  public queuePattern(pattern: BossPattern): void {
    this.queuedPattern = pattern;
  }

  public restoreShield(amount: number): void {
    this.shield = Math.min(this.maxShield, this.shield + Math.max(1, amount));
  }

  public blinkTo(x: number, y: number): void {
    this.sprite.setPosition(x, y);
    this.elapsedSec = 0;
    this.velX = 0;
    this.velY = 0;
    this.moveTargetPending = true;
  }

  private chooseMovePattern(profile: BossMoveProfile): void {
    const pool: MoveStyle[] =
      this.phase >= 3 ? [...profile.patterns, 'dash', 'orbit'] : [...profile.patterns];
    let next = pool[Phaser.Math.Between(0, pool.length - 1)];
    if (pool.length > 1 && next === this.movePattern) {
      next = pool[(pool.indexOf(next) + 1) % pool.length];
    }
    this.movePattern = next;
    this.moveTargetPending = true;
    this.movePatternTimerMs =
      Phaser.Math.Between(3800, 6400) * (this.phase >= 3 ? 0.85 : 1);
    this.dashMs = 0;
  }

  private pickMovementTarget(width: number, floorY: number, maxY: number): void {
    const minX = 64;
    const maxX = Math.max(minX + 20, width - 64);
    const minY = Math.min(floorY, maxY);
    for (let i = 0; i < 4; i++) {
      const x = Phaser.Math.Between(minX, maxX);
      const y = Phaser.Math.Between(minY, Math.max(minY + 10, maxY));
      if (Math.hypot(x - this.sprite.x, y - this.sprite.y) > 80) {
        this.moveTargetX = x;
        this.moveTargetY = y;
        return;
      }
    }
    // Fallback: cross to the far side so the boss never idles in one spot.
    this.moveTargetX = this.sprite.x < width * 0.5 ? maxX - 30 : minX + 30;
    this.moveTargetY = Phaser.Math.Between(minY, Math.max(minY + 10, maxY));
  }

  /**
   * Smooth, velocity-limited steering. Prevents corner camping and instant
   * reversals, and keeps a small baseline drift so bosses never stall.
   */
  private updateMovement(
    dtSec: number,
    width: number,
    floorY: number,
    hoverY: number,
    move: BossMovement,
    profile: BossMoveProfile
  ): void {
    const maxY = Math.max(floorY + 24, this.sprite.scene.scale.height * 0.62);
    const aggr = profile.aggression;

    this.movePatternTimerMs -= dtSec * 1000;
    if (this.movePatternTimerMs <= 0) this.chooseMovePattern(profile);
    if (this.moveTargetPending) {
      this.pickMovementTarget(width, floorY, maxY);
      this.moveTargetPending = false;
    }
    if (this.dashCooldownMs > 0) this.dashCooldownMs = Math.max(0, this.dashCooldownMs - dtSec * 1000);
    if (this.dashMs > 0) this.dashMs = Math.max(0, this.dashMs - dtSec * 1000);

    const speedScale = profile.speed * (1 + (this.phase - 1) * 0.08) * (1 + aggr * 0.2);
    const span = Math.max(70, width * move.amp * (0.9 + aggr * 0.25));
    const centerX = width * 0.5;
    const f = move.freq * (0.9 + (this.phase - 1) * 0.07) * profile.speed;
    const t = this.elapsedSec + this.seed;
    const lowBand = Math.min(maxY, floorY + (maxY - floorY) * (0.18 + (1 - aggr) * 0.22));

    let targetX = centerX + Math.sin(t * f) * span;
    let targetY = hoverY + Math.sin(t * move.bobFreq) * move.bob;
    let dashActive = false;

    switch (this.movePattern) {
      case 'orbit':
        targetX = centerX + Math.cos(t * f) * span;
        targetY = hoverY + Math.sin(t * f) * (maxY - hoverY) * 0.8;
        break;
      case 'figure8':
        targetX = centerX + Math.sin(t * f) * span;
        targetY = hoverY + Math.sin(t * f * 2) * Math.min(move.yAmp * 2.4 + 0.05, 0.22) * (maxY - hoverY);
        break;
      case 'lissajous':
        targetX = centerX + Math.sin(t * f) * span;
        targetY = hoverY + Math.sin(t * f * 1.6 + 0.8) * Math.min(move.yAmp * 2.2 + 0.04, 0.2) * (maxY - hoverY);
        break;
      case 'sweep':
        targetX = centerX + Math.sin(t * f * 0.55) * span;
        targetY = hoverY + Math.abs(Math.sin(t * f * 0.8)) * Math.min(move.yAmp * 2.2 + 0.04, 0.16) * (maxY - hoverY);
        break;
      case 'strafe': {
        targetX = this.moveTargetX;
        targetY = lowBand + Math.sin(t * 1.7) * Math.min(move.bob, 26);
        if (Math.hypot(targetX - this.sprite.x, targetY - this.sprite.y) < 46) {
          this.pickMovementTarget(width, floorY, maxY);
        }
        break;
      }
      case 'dash': {
        targetX = this.moveTargetX;
        targetY = this.moveTargetY;
        const dist = Math.hypot(targetX - this.sprite.x, targetY - this.sprite.y);
        if (dist < 30) this.pickMovementTarget(width, floorY, maxY);
        if (this.dashCooldownMs <= 0 && dist > 70) {
          this.dashMs = 320;
          this.dashCooldownMs = 2600;
        }
        dashActive = this.dashMs > 0;
        break;
      }
      case 'retreat':
        targetX = centerX + Math.sin(t * f * 0.5) * span * 0.35;
        targetY = floorY + (maxY - floorY) * 0.1;
        break;
      case 'sine':
      default:
        targetX = centerX + Math.sin(t * f) * span;
        targetY = hoverY + Math.sin(t * move.bobFreq) * move.bob;
        break;
    }

    targetX = Phaser.Math.Clamp(targetX, 56, Math.max(57, width - 56));
    targetY = Phaser.Math.Clamp(targetY, floorY, maxY);

    const dx = targetX - this.sprite.x;
    const dy = targetY - this.sprite.y;
    const dist = Math.hypot(dx, dy);
    const maxSpeed = (118 + aggr * 96) * speedScale * (dashActive ? 2.5 : 1);
    const desiredSpeed = Math.min(maxSpeed, dist * 2.4 + (dashActive ? 190 : 26));
    const targetVx = dist > 0.001 ? (dx / dist) * desiredSpeed : 0;
    const targetVy = dist > 0.001 ? (dy / dist) * desiredSpeed : 0;
    const accel = dashActive ? 9 : 3.2;
    const blend = 1 - Math.exp(-accel * dtSec);
    this.velX += (targetVx - this.velX) * blend;
    this.velY += (targetVy - this.velY) * blend;

    this.sprite.x += this.velX * dtSec;
    this.sprite.y += this.velY * dtSec;

    const rawX = this.sprite.x;
    const rawY = this.sprite.y;
    const clampedX = Phaser.Math.Clamp(rawX, 56, Math.max(57, width - 56));
    const clampedY = Phaser.Math.Clamp(rawY, floorY, maxY);
    const hitX = Math.abs(clampedX - rawX) > 0.01;
    const hitY = Math.abs(clampedY - rawY) > 0.01;
    const hitEdge = hitX || hitY;
    this.sprite.x = clampedX;
    this.sprite.y = clampedY;
    if (hitEdge) {
      this.edgeMs += dtSec * 1000;
      // Bounce only the axis that reached the wall; the other keeps its motion.
      if (hitX) this.velX *= -0.4;
      if (hitY) this.velY *= -0.4;
      if (this.edgeMs > 600) {
        this.edgeMs = 0;
        this.pickMovementTarget(width, floorY, maxY);
        this.chooseMovePattern(profile);
      }
    } else {
      this.edgeMs = 0;
    }

    // A boss must never stall. If it is not moving and has no errand, give it one.
    if (Math.hypot(this.velX, this.velY) < 9) {
      this.stuckMs += dtSec * 1000;
      if (this.stuckMs > 900) {
        this.stuckMs = 0;
        this.pickMovementTarget(width, floorY, maxY);
        this.velX += Phaser.Math.Between(-40, 40);
      }
    } else {
      this.stuckMs = 0;
    }
  }

  public update(
    dtMs: number,
    boundsWidth: number,
    playerX: number,
    playerY: number,
    onShoot: (shot: EnemyShotRequest) => void,
    onSpawnEscort?: (x: number, y: number) => void,
    timeScale = 1
  ): void {
    if (!this.active) return;
    const effDtMs = dtMs * timeScale;
    const dtSec = effDtMs / 1000;
    this.elapsedSec += dtSec;

    if (this.hitFlashMs > 0) {
      this.hitFlashMs -= dtMs;
      if (this.hitFlashMs <= 0) {
        this.sprite.setTint(this.baseTint);
      }
    }

    if (this.slowAura) {
      this.slowAuraPulseMs -= dtMs;
      if (this.slowAuraPulseMs <= 0) {
        this.slowAuraPulseMs = 2200;
        this.onSlowPulse?.();
      }
    }

    const move = BOSS_MOVEMENT[this.config.id] ?? BOSS_MOVEMENT.harbinger;
    const profile = BOSS_MOVE_PROFILES[this.config.id] ?? DEFAULT_MOVE_PROFILE;
    const arenaH = this.sprite.scene.scale.height;
    const floorY = Math.max(200, Math.round(arenaH * 0.27));
    const hoverY = Phaser.Math.Clamp(move.hover, floorY, Math.max(floorY + 12, arenaH * 0.4));
    const entranceSpeed = 145 * (1 + (this.phase - 1) * 0.14);

    if (this.sprite.y < hoverY) {
      this.sprite.y = Math.min(hoverY, this.sprite.y + entranceSpeed * dtSec);
      // Slide toward the middle while entering, then hand over to the AI.
      this.sprite.x += (boundsWidth * 0.5 - this.sprite.x) * Math.min(1, dtSec * 2.2);
      this.entered = false;
    } else if (!this.entered) {
      this.entered = true;
      this.velX = 0;
      this.velY = 0;
      this.movePatternTimerMs = 900;
      this.moveTargetPending = true;
    }

    if (this.entered) {
      this.updateMovement(dtSec, boundsWidth, floorY, hoverY, move, profile);
    }

    const escorts = onSpawnEscort ?? this.onSpawnEscort;
    if (this.phase >= 2 && escorts) {
      this.escortTimerMs -= effDtMs;
      if (this.escortTimerMs <= 0) {
        this.escortTimerMs = Math.max(4200, 13000 - this.phase * 1600);
        escorts(this.sprite.x - 60, this.sprite.y + 26);
        escorts(this.sprite.x + 60, this.sprite.y + 26);
      }
    }

    if (this.rapidFireMs > 0) this.rapidFireMs = Math.max(0, this.rapidFireMs - effDtMs);

    this.attackTimerMs -= effDtMs;
    if (this.attackTimerMs <= 0 && this.entered) {
      const base = BOSS_PATTERNS[this.config.id] ?? BOSS_PATTERNS.harbinger;
      const patterns = this.extraPatterns.length > 0 ? [...base, ...this.extraPatterns] : base;
      const pattern =
        this.queuedPattern ??
        (this.rapidFireMs > 0 ? base[this.patternStep % base.length] : patterns[this.patternStep % patterns.length]);
      this.queuedPattern = null;
      this.patternStep += 1;
      const phaseSpeed = 1 - (this.phase - 1) * 0.1;
      this.attackTimerMs =
        Math.max(420, 1250 - (this.phase - 1) * 150) *
        Phaser.Math.FloatBetween(0.92, 1.08) *
        (this.rapidFireMs > 0 ? 0.4 : 1) *
        this.attackRateMult *
        Math.max(0.62, phaseSpeed);
      this.firePattern(pattern, boundsWidth, playerX, playerY, onShoot);
    }
  }

  private firePattern(
    pattern: BossPattern,
    boundsWidth: number,
    playerX: number,
    playerY: number,
    onShoot: (shot: EnemyShotRequest) => void
  ): void {
    const x = this.sprite.x;
    const y = this.sprite.y + 26;
    const baseAngle = Math.atan2(playerY - this.sprite.y, playerX - this.sprite.x);
    const damage = 16 + (this.phase - 1) * 2;
    const speedMult = this.bulletSpeedMult * (this.rapidFireMs > 0 ? 1.25 : 1) * (1 + (this.phase - 1) * 0.04);
    const tier = this.phase;

    const shoot = (
      sx: number,
      sy: number,
      angle: number,
      speed: number,
      dmg = damage,
      heavy = false
    ): void => {
      onShoot({
        x: sx,
        y: sy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        damage: dmg,
        textureKey: heavy ? 'proj_heavy_orb' : undefined,
        bulletHp: heavy ? 40 : undefined
      });
    };

    switch (pattern) {
      case 'fan': {
        const count = 7 + (tier - 1) * 2;
        const spread = 1.15 + (tier - 1) * 0.08;
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1) - 0.5;
          shoot(x, y, baseAngle + t * spread, 270 * speedMult);
        }
        break;
      }
      case 'aimed': {
        for (const offset of [-0.1, 0.1]) {
          shoot(x, y, baseAngle + offset, 360 * speedMult, damage + 2, true);
        }
        if (tier >= 2) {
          for (const offset of [-1.4, 1.4]) {
            shoot(x, y, Math.PI / 2 + offset * 0.5, 280 * speedMult);
          }
        }
        break;
      }
      case 'ring': {
        const count = 10 + tier * 2;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + this.elapsedSec * 0.4;
          shoot(x, y, angle, 230 * speedMult);
        }
        break;
      }
      case 'spiral': {
        const arms = 3 + tier;
        for (let i = 0; i < arms; i++) {
          const angle = this.elapsedSec * 2.8 + (Math.PI * 2 * i) / arms;
          shoot(x, y, angle, 255 * speedMult);
        }
        break;
      }
      case 'wall': {
        const count = 8 + tier;
        const gapOne = Phaser.Math.Between(1, count - 2);
        const gapTwo = Math.min(count - 2, gapOne + 1);
        for (let i = 0; i < count; i++) {
          if (i === gapOne || i === gapTwo) continue;
          const sx = boundsWidth * (0.08 + (0.84 * i) / (count - 1));
          const angle = Math.atan2(playerY - y, playerX - sx);
          shoot(sx, y, angle, 245 * speedMult);
        }
        break;
      }
      case 'cross': {
        for (let i = 0; i < 4; i++) {
          const spread = 0.28 + i * 0.2;
          shoot(x, y, Math.PI / 2 - spread, 265 * speedMult);
          shoot(x, y, Math.PI / 2 + spread, 265 * speedMult);
        }
        break;
      }
      case 'burst': {
        const shots = 2 + tier;
        for (let i = 0; i < shots; i++) {
          shoot(x + (i - 1) * 12, y, baseAngle + (i - 1) * 0.08, (340 + i * 25) * speedMult, damage + 2, true);
        }
        break;
      }
      case 'stream': {
        const count = 5 + tier * 2;
        for (let i = 0; i < count; i++) {
          shoot(x, y, baseAngle + (i - (count - 1) / 2) * 0.055, 390 * speedMult, damage);
        }
        break;
      }
    }
  }

  public destroy(): void {
    this.active = false;
    this.sprite.destroy();
  }
}
