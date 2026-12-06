import Phaser from 'phaser';
import { Poolable } from '../systems/ObjectPool';

export class Projectile implements Poolable {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public active = false;
  public fromPlayer = true;
  public vx = 0;
  public vy = 0;
  public damage = 10;
  public radius = 6;
  public homing = false;
  public targetX: number | null = null;
  public targetY: number | null = null;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.sprite(-100, -100, 'proj_player').setDepth(8).setVisible(false);
  }

  public reset(
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    fromPlayer: boolean,
    textureKey = 'proj_player',
    tintHex?: number,
    homing = false,
    targetX?: number,
    targetY?: number
  ): void {
    this.sprite.setTexture(textureKey);
    this.sprite.setPosition(x, y);
    this.sprite.setVisible(true);
    this.sprite.setActive(true);
    if (typeof tintHex === 'number') {
      this.sprite.setTint(tintHex);
    } else {
      this.sprite.clearTint();
    }
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.fromPlayer = fromPlayer;
    this.radius = textureKey === 'proj_missile' ? 8 : 6;
    this.homing = homing;
    this.targetX = typeof targetX === 'number' ? targetX : null;
    this.targetY = typeof targetY === 'number' ? targetY : null;
  }

  public update(dtSec: number, boundsWidth: number, boundsHeight: number): void {
    if (!this.active) return;

    if (this.homing && this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.sprite.x;
      const dy = this.targetY - this.sprite.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const speed = Math.hypot(this.vx, this.vy) || 460;
        const desiredVx = (dx / dist) * speed;
        const desiredVy = (dy / dist) * speed;
        this.vx = Phaser.Math.Linear(this.vx, desiredVx, Math.min(1, dtSec * 8));
        this.vy = Phaser.Math.Linear(this.vy, desiredVy, Math.min(1, dtSec * 8));
      }
    }

    this.sprite.x += this.vx * dtSec;
    this.sprite.y += this.vy * dtSec;

    if (
      this.sprite.y < -30 ||
      this.sprite.y > boundsHeight + 30 ||
      this.sprite.x < -30 ||
      this.sprite.x > boundsWidth + 30
    ) {
      this.deactivate();
    }
  }

  public deactivate(): void {
    this.active = false;
    this.homing = false;
    this.targetX = null;
    this.targetY = null;
    this.sprite.setVisible(false);
    this.sprite.setActive(false);
    this.sprite.setPosition(-120, -120);
  }
}
