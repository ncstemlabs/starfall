import Phaser from 'phaser';
import { Poolable } from '../systems/ObjectPool';

export class Projectile implements Poolable {
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly hpBg: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;

  public active = false;
  public fromPlayer = true;
  public vx = 0;
  public vy = 0;
  public damage = 10;
  public radius = 6;
  public hp = 15;
  public maxHp = 15;
  public piercing = false;
  public homing = false;
  public targetX: number | null = null;
  public targetY: number | null = null;
  private hitFlashMs = 0;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.sprite(-100, -100, 'proj_player').setDepth(8).setVisible(false);
    this.hpBg = scene.add
      .rectangle(-100, -100, 16, 3, 0x0f172a, 0.9)
      .setDepth(9)
      .setVisible(false);
    this.hpFill = scene.add
      .rectangle(-100, -100, 16, 3, 0xf97316, 1)
      .setOrigin(0, 0.5)
      .setDepth(9)
      .setVisible(false);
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
    targetY?: number,
    bulletHp = 16,
    piercing = false
  ): void {
    this.sprite.setTexture(textureKey);
    this.sprite.setPosition(x, y);
    this.sprite.setScale(1);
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
    this.radius =
      textureKey === 'proj_heavy_orb'
        ? 11
        : textureKey === 'proj_missile' || textureKey === 'proj_laser'
        ? 8
        : fromPlayer
        ? 6
        : 7;
    this.maxHp = Math.max(1, Math.round(bulletHp));
    this.hp = this.maxHp;
    this.piercing = piercing;
    this.homing = homing;
    this.targetX = typeof targetX === 'number' ? targetX : null;
    this.targetY = typeof targetY === 'number' ? targetY : null;
    this.hitFlashMs = 0;
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
  }

  public takeDamage(amount: number): boolean {
    if (!this.active || this.fromPlayer) return false;
    this.hp -= amount;
    this.hitFlashMs = 60;
    this.sprite.setTintFill(0xffffff);
    if (this.hp <= 0) {
      this.deactivate();
      return true;
    }
    const barW = this.radius >= 10 ? 22 : 16;
    const ratio = Math.max(0.08, this.hp / this.maxHp);
    this.hpBg.setSize(barW, 3);
    this.hpBg.setPosition(this.sprite.x, this.sprite.y - this.radius - 5);
    this.hpBg.setVisible(true);
    this.hpFill.setSize(barW * ratio, 3);
    this.hpFill.setPosition(this.sprite.x - barW / 2, this.sprite.y - this.radius - 5);
    this.hpFill.setVisible(true);
    return false;
  }

  public update(dtSec: number, boundsWidth: number, boundsHeight: number, timeScale = 1): void {
    if (!this.active) return;

    const effDt = dtSec * timeScale;

    if (this.hitFlashMs > 0) {
      this.hitFlashMs -= dtSec * 1000;
      if (this.hitFlashMs <= 0) {
        this.sprite.clearTint();
      }
    }

    if (this.homing && this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.sprite.x;
      const dy = this.targetY - this.sprite.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const speed = Math.hypot(this.vx, this.vy) || 460;
        const desiredVx = (dx / dist) * speed;
        const desiredVy = (dy / dist) * speed;
        this.vx = Phaser.Math.Linear(this.vx, desiredVx, Math.min(1, effDt * 8));
        this.vy = Phaser.Math.Linear(this.vy, desiredVy, Math.min(1, effDt * 8));
      }
    }

    this.sprite.x += this.vx * effDt;
    this.sprite.y += this.vy * effDt;

    if (this.hpBg.visible) {
      const barW = this.radius >= 10 ? 22 : 16;
      this.hpBg.setPosition(this.sprite.x, this.sprite.y - this.radius - 5);
      this.hpFill.setPosition(this.sprite.x - barW / 2, this.sprite.y - this.radius - 5);
    }

    if (
      this.sprite.y < -36 ||
      this.sprite.y > boundsHeight + 36 ||
      this.sprite.x < -36 ||
      this.sprite.x > boundsWidth + 36
    ) {
      this.deactivate();
    }
  }

  public deactivate(): void {
    this.active = false;
    this.homing = false;
    this.piercing = false;
    this.targetX = null;
    this.targetY = null;
    this.hitFlashMs = 0;
    this.sprite.clearTint();
    this.sprite.setVisible(false);
    this.sprite.setActive(false);
    this.sprite.setPosition(-120, -120);
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
  }
}
