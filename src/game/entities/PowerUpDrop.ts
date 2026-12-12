import Phaser from 'phaser';
import { PowerUpType } from '../../types/game';
import { Poolable } from '../systems/ObjectPool';

export class PowerUpDrop implements Poolable {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public active = false;
  public kind: PowerUpType = 'healthCell';
  public readonly radius = 15;
  private vy = 115;
  private pulseSec = 0;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add
      .sprite(-120, -120, 'powerup_healthCell')
      .setDepth(8)
      .setVisible(false);
  }

  public reset(x: number, y: number, kind: PowerUpType): void {
    this.kind = kind;
    this.vy = 115;
    this.pulseSec = 0;
    this.sprite.setTexture(`powerup_${kind}`);
    this.sprite.clearTint();
    this.sprite.setScale(1);
    this.sprite.setPosition(x, y);
    this.sprite.setVisible(true);
    this.sprite.setActive(true);
  }

  public update(dtSec: number, boundsHeight: number): void {
    if (!this.active) return;
    this.pulseSec += dtSec;
    this.sprite.y += this.vy * dtSec;
    const pulse = 1 + Math.sin(this.pulseSec * 7) * 0.08;
    this.sprite.setScale(pulse);
    if (this.sprite.y > boundsHeight + 28) {
      this.deactivate();
    }
  }

  public deactivate(): void {
    this.active = false;
    this.sprite.setScale(1);
    this.sprite.setVisible(false);
    this.sprite.setActive(false);
    this.sprite.setPosition(-120, -120);
  }
}
