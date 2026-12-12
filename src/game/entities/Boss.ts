import Phaser from 'phaser';
import { BossConfig } from '../../types/game';
import { EnemyShotRequest } from './Enemy';

export class Boss {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly config: BossConfig;
  public readonly radius = 36;

  public hp: number;
  public maxHp: number;
  public active = true;

  private elapsedSec = 0;
  private attackTimerMs = 1400;
  private patternStep = 0;
  private hitFlashMs = 0;

  constructor(scene: Phaser.Scene, x: number, config: BossConfig) {
    this.config = config;
    this.maxHp = config.baseHp;
    this.hp = this.maxHp;
    this.sprite = scene.add.sprite(x, -70, `boss_${config.id}`).setDepth(9);
  }

  public flashHit(): void {
    this.hitFlashMs = 55;
    this.sprite.setTintFill(0xffffff);
  }

  public update(
    dtMs: number,
    boundsWidth: number,
    playerX: number,
    playerY: number,
    onShoot: (shot: EnemyShotRequest) => void,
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
    } else if (this.hp < this.maxHp * 0.45) {
      // Enraged phase retro blink cue
      if (Math.floor(this.elapsedSec * 10) % 2 === 0) {
        this.sprite.setTint(0xffb4b4);
      } else {
        this.sprite.clearTint();
      }
    }

    // Entrance & hover movement
    const targetY = 128;
    if (this.sprite.y < targetY) {
      this.sprite.y = Math.min(targetY, this.sprite.y + 115 * dtSec);
    } else {
      this.sprite.y = targetY + Math.sin(this.elapsedSec * 2.1) * 16;
    }

    const span = Math.max(80, boundsWidth * 0.34);
    this.sprite.x = boundsWidth * 0.5 + Math.sin(this.elapsedSec * 1.15) * span;

    // Multi-pattern boss attacks
    this.attackTimerMs -= effDtMs;
    if (this.attackTimerMs <= 0 && this.sprite.y >= targetY - 12) {
      this.patternStep = (this.patternStep + 1) % 3;
      this.attackTimerMs = this.hp < this.maxHp * 0.45 ? 1050 : 1450;

      if (this.patternStep === 0) {
        // Fan spread
        const count: number = 5;
        const spreadRad = 0.65;
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0 : i / (count - 1) - 0.5;
          const angle = Math.PI / 2 + t * spreadRad;
          const spd = 250;
          onShoot({
            x: this.sprite.x,
            y: this.sprite.y + 26,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            damage: 16
          });
        }
      } else if (this.patternStep === 1) {
        // Aimed twin volley
        const dx = playerX - this.sprite.x;
        const dy = Math.max(60, playerY - this.sprite.y);
        const len = Math.hypot(dx, dy) || 1;
        const spd = 330;
        for (const offset of [-14, 14]) {
          onShoot({
            x: this.sprite.x + offset,
            y: this.sprite.y + 24,
            vx: (dx / len) * spd,
            vy: (dy / len) * spd,
            damage: 18,
            textureKey: 'proj_heavy_orb',
            bulletHp: 32
          });
        }
      } else {
        // Radial burst
        const count = 8;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + this.elapsedSec * 0.5;
          const spd = 215;
          onShoot({
            x: this.sprite.x,
            y: this.sprite.y + 12,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            damage: 15
          });
        }
      }
    }
  }

  public destroy(): void {
    this.active = false;
    this.sprite.destroy();
  }
}
