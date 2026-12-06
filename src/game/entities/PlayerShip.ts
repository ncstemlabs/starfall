import Phaser from 'phaser';
import { BALANCE } from '../../config/balance';
import { ShipConfig } from '../../types/game';

export class PlayerShip {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly shieldAura: Phaser.GameObjects.Arc;
  public readonly radius = 17;

  public hp: number;
  public maxHp: number;
  public shield: number;
  public maxShield: number;
  public moveSpeed: number;
  public baseDamage: number;
  public fireIntervalMs: number;
  public armor: number;

  public invulnTimerMs = 0;
  public fireCooldownMs = 0;
  private regenAccumulatorMs = 0;
  private barrierActive = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    ship: ShipConfig,
    maxHp: number,
    maxShield: number,
    moveSpeed: number,
    damage: number,
    fireIntervalMs: number
  ) {
    this.maxHp = Math.max(1, Math.round(maxHp));
    this.hp = this.maxHp;
    this.maxShield = Math.max(0, Math.round(maxShield));
    this.shield = this.maxShield;
    this.moveSpeed = moveSpeed;
    this.baseDamage = damage;
    this.fireIntervalMs = Math.max(60, fireIntervalMs);
    this.armor = ship.armor;

    this.sprite = scene.add.sprite(x, y, `ship_${ship.id}`).setDepth(10);
    this.shieldAura = scene.add
      .circle(x, y, 26, 0x22d3ee, 0.16)
      .setStrokeStyle(2, 0x67e8f9, 0.85)
      .setDepth(11)
      .setVisible(false);
  }

  public setBarrierActive(active: boolean): void {
    this.barrierActive = active;
    this.shieldAura.setVisible(active);
  }

  public updateTimersAndRegen(dtMs: number): void {
    if (this.invulnTimerMs > 0) {
      this.invulnTimerMs = Math.max(0, this.invulnTimerMs - dtMs);
      this.sprite.setAlpha(Math.floor(this.invulnTimerMs / 80) % 2 === 0 ? 0.45 : 1);
    } else {
      this.sprite.setAlpha(1);
    }

    if (this.fireCooldownMs > 0) {
      this.fireCooldownMs = Math.max(0, this.fireCooldownMs - dtMs);
    }

    if (this.hp > 0 && this.hp < this.maxHp) {
      this.regenAccumulatorMs += dtMs;
      while (this.regenAccumulatorMs >= BALANCE.HP_REGEN_INTERVAL_MS && this.hp < this.maxHp) {
        this.regenAccumulatorMs -= BALANCE.HP_REGEN_INTERVAL_MS;
        this.hp = Math.min(this.maxHp, this.hp + BALANCE.HP_REGEN_AMOUNT);
      }
    } else {
      this.regenAccumulatorMs = 0;
    }

    this.shieldAura.setPosition(this.sprite.x, this.sprite.y);
  }

  public healPercentMissing(ratio: number): void {
    if (this.hp <= 0 || this.hp >= this.maxHp) return;
    const missing = this.maxHp - this.hp;
    const amount = Math.max(1, Math.round(missing * ratio));
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  public restoreShieldPercentMissing(ratio: number): void {
    if (this.maxShield <= 0 || this.shield >= this.maxShield) return;
    const missing = this.maxShield - this.shield;
    const amount = Math.max(1, Math.round(missing * ratio));
    this.shield = Math.min(this.maxShield, this.shield + amount);
  }

  public applyDamage(rawDamage: number): { damaged: boolean; absorbedByShield: boolean; died: boolean } {
    if (this.hp <= 0 || this.invulnTimerMs > 0 || this.barrierActive) {
      return { damaged: false, absorbedByShield: false, died: false };
    }

    const mitigated = Math.max(1, rawDamage * (1 - this.armor));
    let remaining = mitigated;
    let absorbedByShield = false;

    if (this.shield > 0) {
      absorbedByShield = true;
      if (this.shield >= remaining) {
        this.shield -= remaining;
        remaining = 0;
      } else {
        remaining -= this.shield;
        this.shield = 0;
      }
    }

    if (remaining > 0) {
      this.hp = Math.max(0, this.hp - remaining);
    }

    this.invulnTimerMs = BALANCE.INVULN_ON_HIT_MS;
    return {
      damaged: true,
      absorbedByShield,
      died: this.hp <= 0
    };
  }

  public revive(): void {
    this.hp = Math.max(1, Math.round(this.maxHp * BALANCE.REVIVE_HP_RESTORE_RATIO));
    this.shield = Math.round(this.maxShield * BALANCE.REVIVE_SHIELD_RESTORE_RATIO);
    this.invulnTimerMs = BALANCE.INVULN_ON_REVIVE_MS;
    this.regenAccumulatorMs = 0;
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shieldAura.destroy();
  }
}
