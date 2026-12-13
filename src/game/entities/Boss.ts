import Phaser from 'phaser';
import { BossConfig, BossId } from '../../types/game';
import { EnemyShotRequest } from './Enemy';

export type BossPattern = 'fan' | 'aimed' | 'ring' | 'spiral' | 'wall' | 'cross' | 'burst';

const BOSS_PATTERNS: Record<BossId, BossPattern[]> = {
  harbinger: ['fan', 'aimed', 'ring', 'fan'],
  devourer: ['spiral', 'fan', 'ring', 'wall'],
  eclipse: ['wall', 'aimed', 'fan', 'ring'],
  voidWarden: ['spiral', 'cross', 'aimed', 'ring'],
  starbreaker: ['ring', 'wall', 'spiral', 'burst', 'aimed'],
  finalFrontier: ['fan', 'aimed', 'ring', 'wall'],
  starNebula: ['ring', 'spiral', 'wall', 'fan'],
  voidRegent: ['burst', 'aimed', 'cross', 'ring'],
  alienKing: ['fan', 'cross', 'wall', 'spiral'],
  ancientOne: ['ring', 'spiral', 'wall', 'burst', 'cross', 'aimed']
};

interface BossMovement {
  amp: number;
  freq: number;
  hover: number;
  bob: number;
  bobFreq: number;
}

const BOSS_MOVEMENT: Record<BossId, BossMovement> = {
  harbinger: { amp: 0.32, freq: 1.15, hover: 128, bob: 16, bobFreq: 2.1 },
  devourer: { amp: 0.4, freq: 0.8, hover: 140, bob: 14, bobFreq: 1.6 },
  eclipse: { amp: 0.3, freq: 1.35, hover: 122, bob: 22, bobFreq: 1.9 },
  voidWarden: { amp: 0.38, freq: 0.95, hover: 132, bob: 10, bobFreq: 2.6 },
  starbreaker: { amp: 0.34, freq: 1.55, hover: 142, bob: 18, bobFreq: 3.1 },
  finalFrontier: { amp: 0.34, freq: 1.05, hover: 130, bob: 14, bobFreq: 1.8 },
  starNebula: { amp: 0.4, freq: 0.85, hover: 136, bob: 18, bobFreq: 1.5 },
  voidRegent: { amp: 0.42, freq: 1.4, hover: 126, bob: 12, bobFreq: 2.4 },
  alienKing: { amp: 0.3, freq: 1.15, hover: 132, bob: 20, bobFreq: 2.0 },
  ancientOne: { amp: 0.36, freq: 0.9, hover: 138, bob: 16, bobFreq: 1.4 }
};

export class Boss {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly config: BossConfig;
  public readonly radius = 36;

  public hp: number;
  public maxHp: number;
  public shield: number;
  public maxShield: number;
  public active = true;
  public phase2 = false;
  /** Display name, may be customised (e.g. "THE ANCIENT ONE"). */
  public displayName: string;
  public displayTitle: string;
  /** Custom attack multipliers used by Adventure bosses. */
  public attackRateMult = 1;
  public bulletSpeedMult = 1;
  public extraPatterns: BossPattern[] = [];
  public arrivalY = -70;
  public slowAura = false;
  public onPhaseChange: (() => void) | null = null;
  public onSpawnEscort: ((x: number, y: number) => void) | null = null;
  public onTeleport: ((x: number, y: number) => void) | null = null;
  public rapidFireMs = 0;

  private elapsedSec = 0;
  private attackTimerMs = 1100;
  private patternStep = 0;
  private hitFlashMs = 0;
  private escortTimerMs = 9000;
  private escortsSpawned = false;
  private slowAuraPulseMs = 1600;
  public onSlowPulse: (() => void) | null = null;
  private entered = false;
  private readonly reducedFlashing: boolean;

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
    }
  ) {
    this.config = config;
    this.maxHp = Math.max(1, Math.round(config.baseHp * (modifiers?.hpMult ?? 1)));
    this.hp = this.maxHp;
    this.maxShield = Math.max(0, Math.round(modifiers?.shield ?? 0));
    this.shield = this.maxShield;
    this.displayName = modifiers?.displayName ?? config.name;
    this.displayTitle = modifiers?.displayTitle ?? config.title;
    this.attackRateMult = modifiers?.attackRateMult ?? 1;
    this.bulletSpeedMult = modifiers?.bulletSpeedMult ?? 1;
    this.extraPatterns = modifiers?.extraPatterns ?? [];
    this.slowAura = modifiers?.slowAura ?? false;
    this.reducedFlashing = reducedFlashing;
    this.sprite = scene.add.sprite(x, this.arrivalY, modifiers?.textureKey ?? `boss_${config.id}`).setDepth(9);
  }

  public get shieldPercent(): number {
    return this.maxShield > 0 ? Math.max(0, this.shield / this.maxShield) : 0;
  }

  /** Applies damage to the shield first, then the hull. Returns true if a wider phase started. */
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
    if (!this.phase2 && this.hp <= this.maxHp * 0.5) {
      this.triggerPhaseTwo();
      return true;
    }
    return false;
  }

  private triggerPhaseTwo(): void {
    this.phase2 = true;
    this.attackTimerMs = 420;
    this.escortTimerMs = 4000;
    this.sprite.setTint(0xffd0d0);
    this.onPhaseChange?.();
  }

  public flashHit(): void {
    this.hitFlashMs = 55;
    if (this.reducedFlashing) {
      this.sprite.setTint(0xffd6d6);
    } else {
      this.sprite.setTintFill(0xffffff);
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
        this.sprite.clearTint();
      }
    } else if (this.phase2 && !this.reducedFlashing) {
      // Brief phase-2 warning strobe, never a constant flashing effect.
      if (Math.floor(this.elapsedSec * 10) % 2 === 0) {
        this.sprite.setTint(0xffb4b4);
      } else {
        this.sprite.clearTint();
      }
    }

    // Phase shift at half health was applied in applyDamage(); spawn escorts once.
    if (this.phase2 && !this.escortsSpawned) {
      this.escortsSpawned = true;
      const spawn = onSpawnEscort ?? this.onSpawnEscort;
      spawn?.(this.sprite.x - 70, this.sprite.y + 20);
      spawn?.(this.sprite.x + 70, this.sprite.y + 20);
    }

    if (this.slowAura) {
      this.slowAuraPulseMs -= dtMs;
      if (this.slowAuraPulseMs <= 0) {
        this.slowAuraPulseMs = 2200;
        this.onSlowPulse?.();
      }
    }

    // Entrance, then a boss-specific hover path.
    const move = BOSS_MOVEMENT[this.config.id] ?? BOSS_MOVEMENT.harbinger;
    const speedMul = this.phase2 ? 1.25 : 1;
    if (this.sprite.y < move.hover) {
      this.sprite.y = Math.min(move.hover, this.sprite.y + 145 * speedMul * dtSec);
    } else {
      this.entered = true;
      this.sprite.y = move.hover + Math.sin(this.elapsedSec * move.bobFreq) * move.bob;
    }

    const span = Math.max(80, boundsWidth * move.amp);
    const centerX = boundsWidth * 0.5;
    this.sprite.x = centerX + Math.sin(this.elapsedSec * move.freq * speedMul) * span;
    this.sprite.x = Phaser.Math.Clamp(this.sprite.x, 56, boundsWidth - 56);

    // Summon one escort pair per cycle in phase 2 so the arena stays busy.
    const escorts = onSpawnEscort ?? this.onSpawnEscort;
    if (this.phase2 && escorts) {
      this.escortTimerMs -= effDtMs;
      if (this.escortTimerMs <= 0) {
        this.escortTimerMs = 12000;
        escorts(this.sprite.x - 60, this.sprite.y + 26);
        escorts(this.sprite.x + 60, this.sprite.y + 26);
      }
    }

    if (this.rapidFireMs > 0) this.rapidFireMs = Math.max(0, this.rapidFireMs - effDtMs);

    this.attackTimerMs -= effDtMs;
    if (this.attackTimerMs <= 0 && this.entered) {
      const base = BOSS_PATTERNS[this.config.id] ?? BOSS_PATTERNS.harbinger;
      const patterns = this.extraPatterns.length > 0 ? [...base, ...this.extraPatterns] : base;
      const pattern = patterns[this.patternStep % patterns.length];
      this.patternStep += 1;
      this.attackTimerMs =
        (this.phase2 ? 780 : 1250) *
        Phaser.Math.FloatBetween(0.92, 1.08) *
        (this.rapidFireMs > 0 ? 0.4 : 1) *
        this.attackRateMult;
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
    const damage = this.phase2 ? 20 : 16;
    const speedMult = this.bulletSpeedMult * (this.rapidFireMs > 0 ? 1.25 : 1);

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
        const count = this.phase2 ? 9 : 7;
        const spread = 1.25;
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
        if (this.phase2) {
          for (const offset of [-1.4, 1.4]) {
            shoot(x, y, Math.PI / 2 + offset * 0.5, 280 * speedMult);
          }
        }
        break;
      }
      case 'ring': {
        const count = this.phase2 ? 16 : 12;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + this.elapsedSec * 0.4;
          shoot(x, y, angle, 230 * speedMult);
        }
        break;
      }
      case 'spiral': {
        const arms = this.phase2 ? 6 : 5;
        for (let i = 0; i < arms; i++) {
          const angle = this.elapsedSec * 2.8 + (Math.PI * 2 * i) / arms;
          shoot(x, y, angle, 255 * speedMult);
        }
        break;
      }
      case 'wall': {
        const count = this.phase2 ? 11 : 9;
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
        for (let i = 0; i < 3; i++) {
          shoot(x + (i - 1) * 12, y, baseAngle + (i - 1) * 0.08, (340 + i * 25) * speedMult, damage + 2, true);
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
