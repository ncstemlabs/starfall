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
  ancientOne: ['ring', 'spiral', 'wall', 'burst', 'cross', 'aimed']
};

type MoveStyle = 'sine' | 'orbit' | 'figure8' | 'lissajous' | 'sweep';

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
  ancientOne: { style: 'lissajous', amp: 0.36, freq: 0.9, hover: 138, bob: 16, bobFreq: 1.4, yAmp: 0.16 }
};

/** Base tint applied per phase. Phase 1 uses no tint. */
const PHASE_TINTS = [0xffffff, 0xffc4c4, 0xffe0b0, 0xe0b0ff, 0xb0f0ff, 0xfff0b0];

export interface BossPhaseChange {
  phase: number;
  maxPhases: number;
  title: string;
}

export class Boss {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly config: BossConfig;
  public readonly radius = 36;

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
    this.maxPhases = Math.max(1, Math.min(5, modifiers?.phases ?? config.phases ?? 2));
    this.displayName = modifiers?.displayName ?? config.name;
    this.displayTitle = modifiers?.displayTitle ?? config.title;
    this.attackRateMult = modifiers?.attackRateMult ?? 1;
    this.bulletSpeedMult = modifiers?.bulletSpeedMult ?? 1;
    this.extraPatterns = modifiers?.extraPatterns ?? [];
    this.slowAura = modifiers?.slowAura ?? false;
    this.reducedFlashing = reducedFlashing;
    this.baseTint = PHASE_TINTS[0];
    this.sprite = scene.add.sprite(x, this.arrivalY, modifiers?.textureKey ?? `boss_${config.id}`).setDepth(9);
    this.sprite.setTint(this.baseTint);
  }

  /** Legacy flag used by older HUD code. */
  public get isFinalPhase(): boolean {
    return this.phase >= this.maxPhases;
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
    this.onPhaseChange?.({
      phase: this.phase,
      maxPhases: this.maxPhases,
      title: this.phaseTitle
    });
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
    const speedMul = 1 + (this.phase - 1) * 0.14;
    const arenaH = this.sprite.scene.scale.height;
    const floorY = Math.max(215, Math.round(arenaH * 0.29));
    const hoverY = Math.max(floorY, move.hover);
    if (this.sprite.y < hoverY) {
      this.sprite.y = Math.min(hoverY, this.sprite.y + 145 * speedMul * dtSec);
    } else {
      this.entered = true;
    }

    const span = Math.max(80, boundsWidth * move.amp);
    const centerX = boundsWidth * 0.5;
    const f = move.freq * speedMul;
    const t = this.elapsedSec;
    let targetX = centerX;
    let targetY = hoverY + Math.sin(t * move.bobFreq) * move.bob;

    switch (move.style) {
      case 'orbit':
        targetX = centerX + Math.cos(t * f) * span;
        targetY = hoverY + Math.sin(t * f) * (arenaH * move.yAmp);
        break;
      case 'figure8':
        targetX = centerX + Math.sin(t * f) * span;
        targetY = hoverY + Math.sin(t * f * 2) * (arenaH * move.yAmp);
        break;
      case 'lissajous':
        targetX = centerX + Math.sin(t * f) * span;
        targetY = hoverY + Math.sin(t * f * 1.6 + 0.8) * (arenaH * move.yAmp);
        break;
      case 'sweep':
        targetX = centerX + Math.sin(t * f * 0.55) * span;
        targetY = hoverY + Math.abs(Math.sin(t * f * 0.8)) * (arenaH * move.yAmp);
        break;
      default:
        targetX = centerX + Math.sin(t * f) * span;
        break;
    }

    // Smooth the vertical offset so no boss snaps between lines.
    if (this.entered) {
      this.sprite.y += (targetY - this.sprite.y) * Math.min(1, dtSec * 3.2);
    }
    this.sprite.x += (targetX - this.sprite.x) * Math.min(1, dtSec * 5.5);
    this.sprite.x = Phaser.Math.Clamp(this.sprite.x, 56, boundsWidth - 56);
    this.sprite.y = Phaser.Math.Clamp(this.sprite.y, floorY, arenaH * 0.62);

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
