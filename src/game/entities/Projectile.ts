import Phaser from 'phaser';
import { BALANCE } from '../../config/balance';
import { Poolable } from '../systems/ObjectPool';

const MISSILE_TEXTURE = 'proj_missile';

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
  public explosiveRadius = 0;
  public splashMult = 0;
  /** Targets already damaged by this piercing/bullet instance. */
  public readonly hitTargets = new Set<object>();

  private hitFlashMs = 0;
  private homingAgeMs = 0;
  private homingSpeed = 520;
  private readonly homingTurnRate = 7.5; // radians per second
  private isMissile = false;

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
    piercing = false,
    scale = 1,
    explosiveRadius = 0,
    splashMult = 0
  ): void {
    this.sprite.setTexture(textureKey);
    this.sprite.setPosition(x, y);
    this.sprite.setScale(scale);
    this.explosiveRadius = explosiveRadius;
    this.splashMult = splashMult;
    this.hitTargets.clear();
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
    this.homingAgeMs = 0;
    this.homingSpeed = Math.max(300, Math.hypot(vx, vy));
    this.isMissile = textureKey === MISSILE_TEXTURE;
    this.sprite.setRotation(this.isMissile ? Math.atan2(vy, vx) + Math.PI / 2 : 0);
    this.hitFlashMs = 0;
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
  }

  public setHomingTarget(x: number, y: number): void {
    this.targetX = x;
    this.targetY = y;
  }

  public clearHomingTarget(): void {
    this.targetX = null;
    this.targetY = null;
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

    if (this.homing) {
      this.homingAgeMs += effDt * 1000;
      // Safety net: a missile that has no target must not float forever.
      if (this.homingAgeMs >= BALANCE.HOMING_MISSILE_LIFE_MS) {
        this.deactivate();
        return;
      }

      if (this.targetX !== null && this.targetY !== null) {
        const dx = this.targetX - this.sprite.x;
        const dy = this.targetY - this.sprite.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 2) {
          const desiredAngle = Math.atan2(dy, dx);
          const currentAngle = Math.atan2(this.vy, this.vx);
          const angleDelta = Phaser.Math.Angle.Wrap(desiredAngle - currentAngle);
          // Snap onto close targets so missiles cannot orbit them forever.
          const maxTurn = dist < 160 ? Math.PI * 2 : this.homingTurnRate * effDt;
          const turn = Phaser.Math.Clamp(angleDelta, -maxTurn, maxTurn);
          const nextAngle = currentAngle + turn;
          this.vx = Math.cos(nextAngle) * this.homingSpeed;
          this.vy = Math.sin(nextAngle) * this.homingSpeed;
        }
      }
    }

    this.sprite.x += this.vx * effDt;
    this.sprite.y += this.vy * effDt;

    if (this.isMissile) {
      this.sprite.setRotation(Math.atan2(this.vy, this.vx) + Math.PI / 2);
    }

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
    this.homingAgeMs = 0;
    this.isMissile = false;
    this.explosiveRadius = 0;
    this.splashMult = 0;
    this.hitTargets.clear();
    this.sprite.clearTint();
    this.sprite.setRotation(0);
    this.sprite.setVisible(false);
    this.sprite.setActive(false);
    this.sprite.setPosition(-120, -120);
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
  }
}
