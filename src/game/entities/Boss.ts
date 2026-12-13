import Phaser from 'phaser';
import { BossConfig, BossId } from '../../types/game';
import { EnemyShotRequest } from './Enemy';

type BossPattern = 'fan' | 'aimed' | 'ring' | 'spiral' | 'wall' | 'cross' | 'burst';

const BOSS_PATTERNS: Record<BossId, BossPattern[]> = {
  harbinger: ['fan', 'aimed', 'ring', 'fan'],
  devourer: ['spiral', 'fan', 'ring', 'wall'],
  eclipse: ['wall', 'aimed', 'fan', 'ring'],
  voidWarden: ['spiral', 'cross', 'aimed', 'ring'],
  starbreaker: ['ring', 'wall', 'spiral', 'burst', 'aimed']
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
  starbreaker: { amp: 0.34, freq: 1.55, hover: 142, bob: 18, bobFreq: 3.1 }
};

export class Boss {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly config: BossConfig;
  public readonly radius = 36;

  public hp: number;
  public maxHp: number;
  public active = true;
  public phase2 = false;

  private elapsedSec = 0;
  private attackTimerMs = 1100;
  private patternStep = 0;
  private hitFlashMs = 0;
  private escortTimerMs = 9000;
  private entered = false;
  private readonly reducedFlashing: boolean;

  constructor(scene: Phaser.Scene, x: number, config: BossConfig, reducedFlashing = false) {
    this.config = config;
    this.maxHp = config.baseHp;
    this.hp = this.maxHp;
    this.reducedFlashing = reducedFlashing;
    this.sprite = scene.add.sprite(x, -70, `boss_${config.id}`).setDepth(9);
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

    // Phase shift at half health: faster attacks, faster movement, escorts.
    if (!this.phase2 && this.hp <= this.maxHp * 0.5) {
      this.phase2 = true;
      this.attackTimerMs = 420;
      this.escortTimerMs = 4000;
      this.sprite.setTint(0xffd0d0);
      if (onSpawnEscort) {
        onSpawnEscort(this.sprite.x - 70, this.sprite.y + 20);
        onSpawnEscort(this.sprite.x + 70, this.sprite.y + 20);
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
    if (this.phase2 && onSpawnEscort) {
      this.escortTimerMs -= effDtMs;
      if (this.escortTimerMs <= 0) {
        this.escortTimerMs = 12000;
        onSpawnEscort(this.sprite.x - 60, this.sprite.y + 26);
        onSpawnEscort(this.sprite.x + 60, this.sprite.y + 26);
      }
    }

    this.attackTimerMs -= effDtMs;
    if (this.attackTimerMs <= 0 && this.entered) {
      const patterns = BOSS_PATTERNS[this.config.id] ?? BOSS_PATTERNS.harbinger;
      const pattern = patterns[this.patternStep % patterns.length];
      this.patternStep += 1;
      this.attackTimerMs = (this.phase2 ? 780 : 1250) * Phaser.Math.FloatBetween(0.92, 1.08);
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
          shoot(x, y, baseAngle + t * spread, 270);
        }
        break;
      }
      case 'aimed': {
        for (const offset of [-0.1, 0.1]) {
          shoot(x, y, baseAngle + offset, 360, damage + 2, true);
        }
        if (this.phase2) {
          for (const offset of [-1.4, 1.4]) {
            shoot(x, y, Math.PI / 2 + offset * 0.5, 280);
          }
        }
        break;
      }
      case 'ring': {
        const count = this.phase2 ? 16 : 12;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + this.elapsedSec * 0.4;
          shoot(x, y, angle, 230);
        }
        break;
      }
      case 'spiral': {
        const arms = this.phase2 ? 6 : 5;
        for (let i = 0; i < arms; i++) {
          const angle = this.elapsedSec * 2.8 + (Math.PI * 2 * i) / arms;
          shoot(x, y, angle, 255);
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
          shoot(sx, y, angle, 245);
        }
        break;
      }
      case 'cross': {
        for (let i = 0; i < 4; i++) {
          const spread = 0.28 + i * 0.2;
          shoot(x, y, Math.PI / 2 - spread, 265);
          shoot(x, y, Math.PI / 2 + spread, 265);
        }
        break;
      }
      case 'burst': {
        for (let i = 0; i < 3; i++) {
          shoot(x + (i - 1) * 12, y, baseAngle + (i - 1) * 0.08, 340 + i * 25, damage + 2, true);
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
