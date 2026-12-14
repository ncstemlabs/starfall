import Phaser from 'phaser';
import { BALANCE } from '../../config/balance';
import { ShipConfig } from '../../types/game';

export class PlayerShip {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly thruster: Phaser.GameObjects.Sprite;
  public readonly muzzleFlash: Phaser.GameObjects.Sprite;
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
  public shieldReduction: number;

  public invulnTimerMs = 0;
  public fireCooldownMs = 0;
  /** Movement multiplier used by time-dilation effects (1 = normal). */
  public slowFactor = 1;
  private regenAccumulatorMs = 0;
  private shieldRegenPerSec = 0;
  private timeSinceDamageMs = 0;
  private barrierActive = false;
  private barrierScale = 1;
  private thrusterAnimMs = 0;
  private thrusterFrame = 0;
  private thrusterScaleX = 1;
  private thrusterScaleY = 2.2;
  private muzzleTimerMs = 0;
  private auraPulseSec = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    ship: ShipConfig,
    maxHp: number,
    maxShield: number,
    moveSpeed: number,
    damage: number,
    fireIntervalMs: number,
    shieldRegenPerSec = 0,
    shieldReduction = 0
  ) {
    this.maxHp = Math.max(1, Math.round(maxHp));
    this.hp = this.maxHp;
    this.maxShield = Math.max(0, Math.round(maxShield));
    this.shield = this.maxShield;
    this.moveSpeed = moveSpeed;
    this.baseDamage = damage;
    this.fireIntervalMs = Math.max(60, fireIntervalMs);
    this.armor = ship.armor;
    this.shieldReduction = Math.max(0, Math.min(0.75, shieldReduction));
    this.shieldRegenPerSec = Math.max(0, shieldRegenPerSec);

    this.thruster = scene.add
      .sprite(x, y + 22, 'thruster_0')
      .setOrigin(0.5, 0.12)
      .setTint(parseInt(ship.engineColor.replace('#', ''), 16))
      .setDepth(9);
    this.sprite = scene.add.sprite(x, y, `ship_${ship.id}`).setDepth(10);
    this.muzzleFlash = scene.add
      .sprite(x, y - 24, 'muzzle_flash')
      .setDepth(11)
      .setVisible(false);
    this.shieldAura = scene.add
      .circle(x, y, 28, 0x22d3ee, 0.16)
      .setStrokeStyle(2, 0x67e8f9, 0.85)
      .setDepth(11)
      .setVisible(false);
  }

  public setThrusterColor(hex: string): void {
    this.thruster.setTint(parseInt(hex.replace('#', ''), 16));
  }

  /** Trail style comes from the equipped trail, so each one reads differently. */
  public setThrusterStyle(scale: number, length = 3.4): void {
    this.thrusterScaleX = Math.max(0.6, Math.min(1.8, scale));
    this.thrusterScaleY = Math.max(2, Math.min(7, length));
    this.thruster.setScale(this.thrusterScaleX, this.thrusterScaleY);
  }

  /** Backwards-compatible width-only call. */
  public setThrusterScale(scale: number): void {
    this.setThrusterStyle(scale, this.thrusterScaleY);
  }

  public triggerMuzzleFlash(): void {
    this.muzzleTimerMs = 45;
    this.muzzleFlash.setPosition(this.sprite.x, this.sprite.y - 24);
    this.muzzleFlash.setVisible(true);
  }

  public setBarrierActive(active: boolean): void {
    this.barrierActive = active;
    this.shieldAura.setVisible(active);
  }

  /** Phase Barrier level upgrades widen the visible barrier. */
  public setBarrierScale(scale: number): void {
    this.barrierScale = Math.max(1, Math.min(2, scale));
  }

  public updateTimersAndRegen(dtMs: number, overdriveActive = false): void {
    if (this.invulnTimerMs > 0) {
      this.invulnTimerMs = Math.max(0, this.invulnTimerMs - dtMs);
      const alpha = Math.floor(this.invulnTimerMs / 80) % 2 === 0 ? 0.45 : 1;
      this.sprite.setAlpha(alpha);
      this.thruster.setAlpha(alpha);
    } else {
      this.sprite.setAlpha(1);
      this.thruster.setAlpha(1);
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

    // Shield Recharger upgrade passive regen after 3s out of combat damage
    this.timeSinceDamageMs += dtMs;
    if (
      this.shieldRegenPerSec > 0 &&
      this.hp > 0 &&
      this.shield < this.maxShield &&
      this.timeSinceDamageMs >= 3000
    ) {
      this.shield = Math.min(this.maxShield, this.shield + this.shieldRegenPerSec * (dtMs / 1000));
    }

    // Animated pixel engine flame
    this.thrusterAnimMs += dtMs;
    const frameInterval = overdriveActive ? 55 : 90;
    if (this.thrusterAnimMs >= frameInterval) {
      this.thrusterAnimMs = 0;
      this.thrusterFrame = 1 - this.thrusterFrame;
      this.thruster.setTexture(this.thrusterFrame === 0 ? 'thruster_0' : 'thruster_1');
    }
    // Keep the equipped trail length. Overdrive stretches it without losing it.
    this.thruster.setScale(
      this.thrusterScaleX * (overdriveActive ? 1.15 : 1),
      this.thrusterScaleY * (overdriveActive ? 1.25 : 1)
    );
    this.thruster.setPosition(this.sprite.x, this.sprite.y + (overdriveActive ? 24 : 22));

    if (this.muzzleTimerMs > 0) {
      this.muzzleTimerMs -= dtMs;
      this.muzzleFlash.setPosition(this.sprite.x, this.sprite.y - 24);
      if (this.muzzleTimerMs <= 0) {
        this.muzzleFlash.setVisible(false);
      }
    }

    this.shieldAura.setPosition(this.sprite.x, this.sprite.y);
    if (this.barrierActive) {
      this.auraPulseSec += dtMs / 1000;
      const pulse = 1 + Math.sin(this.auraPulseSec * 10) * 0.06;
      this.shieldAura.setScale(pulse * this.barrierScale);
    } else if (this.shieldAura.scaleX !== 1) {
      this.shieldAura.setScale(1);
    }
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

  public applyDamage(rawDamage: number, ignoreMitigation = false): { damaged: boolean; absorbedByShield: boolean; died: boolean } {
    if (this.hp <= 0 || this.invulnTimerMs > 0 || this.barrierActive) {
      return { damaged: false, absorbedByShield: false, died: false };
    }

    const mitigated = ignoreMitigation ? rawDamage : Math.max(1, rawDamage * (1 - this.armor));
    let remaining = mitigated;
    let absorbedByShield = false;

    if (this.shield > 0) {
      absorbedByShield = true;
      const shieldDamage = ignoreMitigation ? remaining : remaining * (1 - this.shieldReduction);
      if (this.shield >= shieldDamage) {
        this.shield -= shieldDamage;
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
    this.timeSinceDamageMs = 0;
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
    this.thruster.destroy();
    this.muzzleFlash.destroy();
    this.shieldAura.destroy();
  }
}
