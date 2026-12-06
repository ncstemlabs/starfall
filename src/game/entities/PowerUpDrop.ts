import Phaser from 'phaser';
import { PowerUpType } from '../../types/game';
import { Poolable } from '../systems/ObjectPool';

const POWERUP_COLORS: Record<PowerUpType, number> = {
  healthCell: 0x22c55e,
  shieldCell: 0x38bdf8,
  rapidFire: 0xfacc15,
  damageBoost: 0xef4444,
  coinMagnet: 0xa855f7,
  overcharge: 0xf97316
};

export class PowerUpDrop implements Poolable {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public active = false;
  public kind: PowerUpType = 'healthCell';
  public readonly radius = 15;
  private vy = 115;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.sprite(-120, -120, 'powerup_crate').setDepth(8).setVisible(false);
  }

  public reset(x: number, y: number, kind: PowerUpType): void {
    this.kind = kind;
    this.vy = 115;
    this.sprite.setPosition(x, y);
    this.sprite.setTint(POWERUP_COLORS[kind]);
    this.sprite.setVisible(true);
    this.sprite.setActive(true);
  }

  public update(dtSec: number, boundsHeight: number): void {
    if (!this.active) return;
    this.sprite.y += this.vy * dtSec;
    if (this.sprite.y > boundsHeight + 28) {
      this.deactivate();
    }
  }

  public deactivate(): void {
    this.active = false;
    this.sprite.setVisible(false);
    this.sprite.setActive(false);
    this.sprite.setPosition(-120, -120);
  }
}
