import Phaser from 'phaser';
import { EnemyConfig } from '../../types/game';
import { Poolable } from '../systems/ObjectPool';

export interface EnemyShotRequest {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  textureKey?: 'proj_enemy' | 'proj_heavy_orb';
  bulletHp?: number;
}

export class Enemy implements Poolable {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public active = false;
  public config!: EnemyConfig;

  public hp = 20;
  public maxHp = 20;
  public speed = 100;
  public damage = 10;
  public coinReward = 10;
  public dropChance = 0.1;
  public radius = 16;
  public reducedFlashing = false;
  public movementEnabled = true;
  public shootingEnabled = true;
  /** Damage dealt when the player hull touches this enemy (never an instant kill). */
  public ramDamage = 24;
  public slowFactor = 1;
  public displayName = '';
  public scoreValue = 100;
  /** Elite Squad cruisers fly sideways across the stage instead of looping down. */
  public cruise = false;
  /** Hull tier, used for the Codex and the health bar. */
  public variant: 1 | 2 | 3 | 4 = 1;
  /** Barrier that absorbs damage before the hull. */
  public shieldHp = 0;
  public maxShieldHp = 0;
  /** Support role handled by the scene (heal, EMP, hatch). */
  public support: 'repair' | 'disrupt' | 'summon' | null = null;
  /** Boss token that summoned this minion (0 = normal wave spawn). */
  public ownerToken = 0;
  /** How many times this hull left the arena and looped back. Never a kill. */
  public escapeCount = 0;
  /** Fire Breath burn: time left and damage per tick. */
  public burnRemainingMs = 0;
  public burnTickMs = 0;
  public burnDamage = 0;

  private readonly shieldRing: Phaser.GameObjects.Ellipse;
  private readonly barBg: Phaser.GameObjects.Rectangle;
  private readonly barFill: Phaser.GameObjects.Rectangle;
  private disruptRequested = false;
  private summonRequested = false;
  private chargeMs = 0;
  private healFlashMs = 0;
  private spawnX = 0;
  private elapsedSec = 0;
  private fireTimerMs = 1500;
  private fireIntervalScale = 1;
  private projectileSpeedScale = 1;
  private baseVx = 0;
  private baseVy = 100;
  private hitFlashMs = 0;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.sprite(-140, -140, 'enemy_scout').setDepth(7).setVisible(false);
    this.shieldRing = scene.add
      .ellipse(-160, -160, 60, 60, 0x22d3ee, 0.12)
      .setStrokeStyle(2, 0x67e8f9, 0.9)
      .setDepth(8)
      .setVisible(false);
    this.barBg = scene.add
      .rectangle(-160, -160, 30, 3, 0x0f172a, 0.9)
      .setDepth(9)
      .setVisible(false);
    this.barFill = scene.add
      .rectangle(-160, -160, 30, 3, 0xf97316, 1)
      .setOrigin(0, 0.5)
      .setDepth(9)
      .setVisible(false);
  }

  public reset(
    x: number,
    y: number,
    config: EnemyConfig,
    hpScale: number,
    speedScale: number,
    fireIntervalScale = 1,
    projectileSpeedScale = 1,
    movementEnabled = true,
    shootingEnabled = true
  ): void {
    this.config = config;
    this.maxHp = Math.max(1, Math.round(config.hp * hpScale));
    this.hp = this.maxHp;
    this.speed = config.speed * speedScale;
    this.damage = config.damage;
    this.coinReward = config.coinReward;
    this.dropChance = config.dropChance;
    this.radius = config.radius;
    this.fireIntervalScale = Math.max(0.14, fireIntervalScale);
    this.projectileSpeedScale = Math.max(1, projectileSpeedScale);
    this.movementEnabled = movementEnabled;
    this.shootingEnabled = shootingEnabled;

    this.spawnX = x;
    this.elapsedSec = 0;
    this.fireTimerMs = Phaser.Math.Between(
      600,
      Math.round(config.fireIntervalMs * this.fireIntervalScale)
    );
    this.baseVx = Phaser.Math.Between(-55, 55);
    this.baseVy = this.speed;
    this.hitFlashMs = 0;
    this.burnRemainingMs = 0;
    this.burnTickMs = 0;
    this.burnDamage = 0;
    this.slowFactor = 1;
    this.cruise = false;
    this.variant = config.variant ?? 1;
    this.support = config.support ?? null;
    this.maxShieldHp = Math.max(0, Math.round(config.shieldHp ?? 0));
    this.shieldHp = this.maxShieldHp;
    this.disruptRequested = false;
    this.summonRequested = false;
    this.chargeMs = 0;
    this.healFlashMs = 0;
    this.ownerToken = 0;
    this.escapeCount = 0;
    this.shieldRing.setSize(config.radius * 2.6, config.radius * 2.6);
    this.shieldRing.setStrokeStyle(2, this.variant >= 3 ? 0xfb7185 : 0x67e8f9, 0.9);
    this.shieldRing.setVisible(this.shieldHp > 0);
    const showBar = this.variant > 1 || this.maxHp >= 80 || this.shieldHp > 0;
    this.barBg.setVisible(showBar);
    this.barFill.setVisible(showBar);
    this.barBg.setSize(Math.max(24, config.radius * 1.6), 3);
    this.barFill.setSize(Math.max(24, config.radius * 1.6), 3);
    this.barBg.setPosition(x, y - config.radius - 8);
    this.barFill.setPosition(x - Math.max(12, config.radius * 0.8), y - config.radius - 8);
    // Tougher hulls hit harder on contact, weak ones only chip the player.
    this.ramDamage = Math.round(
      Phaser.Math.Clamp(8 + this.maxHp * 0.035, 10, 30) + config.damage * 0.5
    );
    this.displayName = config.name;
    this.scoreValue = config.scoreValue;

    this.sprite.setTexture(config.textureKey ?? `enemy_${config.id}`);
    this.sprite.clearTint();
    this.sprite.setPosition(x, y);
    this.sprite.setVisible(true);
    this.sprite.setActive(true);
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
    boundsHeight: number,
    playerX: number,
    playerY: number,
    onShoot: (shot: EnemyShotRequest) => void,
    timeScale = 1,
    playerVx = 0,
    playerVy = 0
  ): void {
    if (!this.active) return;
    if (this.hitFlashMs > 0) {
      this.hitFlashMs -= dtMs;
      if (this.hitFlashMs <= 0) {
        this.sprite.clearTint();
      }
    }
    const effDtMs = dtMs * timeScale * this.slowFactor;
    const dtSec = effDtMs / 1000;
    const moveDt = this.movementEnabled ? dtSec : 0;
    this.elapsedSec += dtSec;

    switch (this.cruise ? 'straight' : this.config.movement) {
      case 'zigzag': {
        this.sprite.y += this.speed * 0.72 * moveDt;
        this.sprite.x = this.spawnX + Math.sin(this.elapsedSec * 3.9) * 74;
        break;
      }
      case 'circle': {
        this.sprite.y += this.speed * 0.5 * moveDt;
        this.sprite.x += Math.cos(this.elapsedSec * 3.1) * this.speed * 1.25 * moveDt;
        break;
      }
      case 'dive': {
        const diveFactor = this.elapsedSec > 1.1 ? 1.8 : 0.72;
        this.sprite.y += this.speed * diveFactor * moveDt;
        this.sprite.x += Math.sin(this.elapsedSec * 2.4) * 62 * moveDt;
        break;
      }
      case 'swarm': {
        this.sprite.y += this.speed * 0.9 * moveDt;
        this.sprite.x += Math.sin(this.elapsedSec * 7.2) * 125 * moveDt;
        break;
      }
      case 'track': {
        this.sprite.y += this.speed * 0.55 * moveDt;
        const dx = playerX - this.sprite.x;
        this.sprite.x += Math.sign(dx) * Math.min(Math.abs(dx), this.speed * 0.9 * moveDt);
        break;
      }
      case 'skirmish': {
        // Short dashes with pauses: hard to lead, still readable.
        const cycle = this.elapsedSec % 2.2;
        const dash = cycle < 0.42 ? 2.4 : cycle < 0.7 ? 0 : cycle < 1.12 ? -2.4 : 0;
        this.sprite.y += this.speed * 0.5 * moveDt;
        this.sprite.x += dash * this.speed * moveDt;
        break;
      }
      case 'hover': {
        const holdY = boundsHeight * 0.24;
        if (this.sprite.y < holdY) {
          this.sprite.y += this.speed * 0.85 * moveDt;
        } else {
          this.sprite.y = holdY + Math.sin(this.elapsedSec * 1.4) * 12;
          this.sprite.x += Math.sin(this.elapsedSec * 0.9) * this.speed * 0.7 * moveDt;
        }
        break;
      }
      case 'hunt': {
        const hdx = playerX - this.sprite.x;
        const hdy = playerY - this.sprite.y;
        const dist = Math.max(1, Math.hypot(hdx, hdy));
        this.sprite.x += (hdx / dist) * this.speed * 0.85 * moveDt;
        this.sprite.y += (hdy / dist) * this.speed * 0.55 * moveDt;
        break;
      }
      case 'flee': {
        this.sprite.y += this.speed * 0.45 * moveDt;
        const away = this.sprite.x < playerX ? -1 : 1;
        this.sprite.x += away * this.speed * 0.75 * moveDt;
        break;
      }
      case 'straight':
      default: {
        this.sprite.y += this.baseVy * 0.78 * moveDt * (this.cruise ? 0.15 : 1);
        this.sprite.x += this.baseVx * moveDt;
        break;
      }
    }

    // Keep inside the horizontal playfield. Re-enter from the top when leaving the bottom.
    const margin = this.radius + 14;
    if (this.sprite.x < margin) {
      this.sprite.x = margin;
      this.baseVx = Math.abs(this.baseVx) || 60;
    } else if (this.sprite.x > boundsWidth - margin) {
      this.sprite.x = boundsWidth - margin;
      this.baseVx = -(Math.abs(this.baseVx) || 60);
    }

    if (this.movementEnabled && this.sprite.y > boundsHeight + 28) {
      this.escapeCount += 1;
      if (this.cruise) {
        // Cruise missiles loop: they flash off the stage and fly back in from
        // the sides. The hull keeps the damage it already took.
        this.sprite.y = boundsHeight * 0.46;
        const fromLeft = this.sprite.x < boundsWidth * 0.5;
        this.sprite.x = fromLeft ? -20 : boundsWidth + 20;
        this.baseVx = (fromLeft ? 1 : -1) * 200;
        this.flashHit();
      } else {
        // Passed the player: re-enter from the top but keep the hull damage it
        // already took. Only `hp` matters here; maxHp is never restored.
        this.sprite.y = -24;
        this.sprite.x = Phaser.Math.Clamp(
          playerX + Phaser.Math.Between(-120, 120),
          margin,
          boundsWidth - margin
        );
        this.spawnX = this.sprite.x;
      }
    }

    this.updateIndicators();

    if (this.healFlashMs > 0) {
      this.healFlashMs -= dtMs;
      if (this.healFlashMs <= 0) this.sprite.clearTint();
    }

    if (!this.shootingEnabled) return;

    const canFire = this.sprite.y > 20 && this.sprite.y < boundsHeight * 0.82;

    // The Arc Charger announces its lance before it fires.
    if (this.chargeMs > 0) {
      this.chargeMs -= effDtMs;
      this.sprite.setTint(this.chargeMs % 120 < 60 ? 0xfff7d6 : 0xfbbf24);
      if (this.chargeMs <= 0) {
        this.sprite.clearTint();
        if (canFire) this.fireWeapon(playerX, playerY, playerVx, playerVy, onShoot);
        this.resetFireTimer();
      }
      return;
    }

    this.fireTimerMs -= effDtMs;
    if (this.fireTimerMs <= 0 && canFire) {
      if (this.config.id === 'charger') {
        this.chargeMs = 900;
        return;
      }
      this.resetFireTimer();
      this.fireWeapon(playerX, playerY, playerVx, playerVy, onShoot);
    }
  }

  private resetFireTimer(): void {
    this.fireTimerMs =
      (this.config.fireIntervalMs * this.fireIntervalScale * Phaser.Math.FloatBetween(0.88, 1.12)) /
      Math.max(0.2, this.slowFactor);
  }

  private updateIndicators(): void {
    const x = this.sprite.x;
    const y = this.sprite.y;
    if (this.shieldHp > 0) {
      this.shieldRing.setPosition(x, y);
      this.shieldRing.setVisible(true);
      const pulse = 1 + Math.sin(this.elapsedSec * 6) * 0.04;
      this.shieldRing.setScale(pulse);
    } else if (this.shieldRing.visible) {
      this.shieldRing.setVisible(false);
    }
    if (this.barFill.visible) {
      const ratio = Math.max(0, Math.min(1, this.hp / this.maxHp));
      const width = Math.max(24, this.config.radius * 1.6);
      this.barFill.setSize(width * ratio, 3);
      this.barBg.setPosition(x, y - this.config.radius - 8);
      this.barFill.setPosition(x - width / 2, y - this.config.radius - 8);
      this.barFill.setFillStyle(ratio > 0.5 ? 0xf97316 : ratio > 0.25 ? 0xfbbf24 : 0xf43f5e, 1);
    }
  }

  /** Soaks damage with the barrier first. Returns the damage left for the hull. */
  public absorbDamage(amount: number): number {
    if (this.shieldHp <= 0) return amount;
    const absorbed = Math.min(this.shieldHp, amount);
    this.shieldHp -= absorbed;
    if (this.shieldHp <= 0) {
      this.shieldHp = 0;
      this.shieldRing.setVisible(false);
      this.flashHit();
    }
    return amount - absorbed;
  }

  public heal(amount: number): void {
    if (this.hp >= this.maxHp) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    this.healFlashMs = 140;
    this.sprite.setTint(0x86efac);
  }

  public takeDisruptRequest(): boolean {
    const value = this.disruptRequested;
    this.disruptRequested = false;
    return value;
  }

  public takeSummonRequest(): boolean {
    const value = this.summonRequested;
    this.summonRequested = false;
    return value;
  }

  private fireWeapon(
    playerX: number,
    playerY: number,
    playerVx: number,
    playerVy: number,
    onShoot: (shot: EnemyShotRequest) => void
  ): void {
    const speed = this.config.projectileSpeed * this.projectileSpeedScale;
    const dx = playerX - this.sprite.x;
    const dy = Math.max(40, playerY - this.sprite.y);
    const travelSec = Math.hypot(dx, dy) / Math.max(120, speed);

    // Faster enemies lead their shots; slower bombers mostly fire straight at the player.
    const leadFactor =
      this.config.id === 'sniper' || this.config.id === 'lancer'
        ? 0.9
        : this.config.id === 'elite' || this.config.id === 'weaver'
        ? 0.6
        : this.config.id === 'tank' || this.config.id === 'sentinel'
        ? 0.35
        : 0.18;

    const aimX = playerX + playerVx * travelSec * leadFactor;
    const aimY = playerY + playerVy * travelSec * leadFactor;
    const aimDx = aimX - this.sprite.x;
    const aimDy = Math.max(40, aimY - this.sprite.y);
    const baseAngle = Math.atan2(aimDy, aimDx);
    const x = this.sprite.x;
    const y = this.sprite.y + this.radius * 0.7;

    const shoot = (angle: number, spd: number, dmg = this.damage, heavy = false): void => {
      onShoot({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        damage: dmg,
        textureKey: heavy ? 'proj_heavy_orb' : 'proj_enemy',
        bulletHp: heavy ? 32 : undefined
      });
    };

    if (this.support === 'disrupt') this.disruptRequested = true;
    if (this.support === 'summon' && Math.random() < 0.7) this.summonRequested = true;

    const id = this.config.id;
    switch (id) {
      case 'skirmisher': {
        shoot(baseAngle, speed * 1.1, this.damage);
        shoot(baseAngle + 0.05, speed * 1.1, this.damage);
        break;
      }
      case 'artillery': {
        for (const offset of [-0.34, 0, 0.34]) {
          shoot(baseAngle + offset, speed * 0.78, this.damage + 4, true);
        }
        break;
      }
      case 'charger': {
        shoot(baseAngle, speed * 1.5, this.damage + 6, true);
        break;
      }
      case 'carrier': {
        shoot(baseAngle - 0.1, speed, this.damage);
        shoot(baseAngle + 0.1, speed, this.damage);
        break;
      }
      case 'sower': {
        for (let i = 0; i < 6; i++) {
          const angle = baseAngle + (Math.PI * 2 * i) / 6;
          shoot(angle, speed * 0.85, this.damage);
        }
        break;
      }
      case 'hunter': {
        shoot(baseAngle, speed * 1.2, this.damage);
        break;
      }
      case 'guard': {
        shoot(baseAngle - 0.09, speed * 1.05, this.damage + 3, true);
        shoot(baseAngle + 0.09, speed * 1.05, this.damage + 3, true);
        break;
      }
      case 'summoner': {
        shoot(baseAngle, speed * 0.95, this.damage + 3, true);
        break;
      }
      case 'disruptor': {
        for (const offset of [-0.16, 0.16]) {
          shoot(baseAngle + offset, speed * 1.05, this.damage);
        }
        break;
      }
      case 'sniper': {
        shoot(baseAngle, speed * 1.35, this.damage + 2, true);
        break;
      }
      case 'lancer': {
        shoot(baseAngle, speed * 1.15, this.damage + 4, true);
        break;
      }
      case 'bomber': {
        for (const offset of [-0.2, 0, 0.2]) {
          shoot(baseAngle + offset, speed, this.damage);
        }
        break;
      }
      case 'tank': {
        for (const offset of [-0.28, 0, 0.28]) {
          shoot(baseAngle + offset, speed * 0.95, this.damage);
        }
        break;
      }
      case 'sentinel': {
        for (const offset of [-0.34, -0.17, 0, 0.17, 0.34]) {
          shoot(baseAngle + offset, speed, this.damage);
        }
        break;
      }
      case 'weaver': {
        for (const offset of [-0.24, 0, 0.24]) {
          shoot(baseAngle + offset, speed * 1.05, this.damage);
        }
        break;
      }
      case 'elite': {
        shoot(baseAngle - 0.12, speed * 1.1, this.damage);
        shoot(baseAngle + 0.12, speed * 1.1, this.damage);
        break;
      }
      case 'swarm': {
        shoot(baseAngle, speed * 1.2, this.damage);
        break;
      }
      case 'fighter':
      case 'scout':
      default: {
        shoot(baseAngle, speed, this.damage);
        break;
      }
    }
  }

  /** Applies a live challenge modifier to an enemy that is already on screen. */
  public applyLiveModifiers(speedMult: number, fireMult: number): void {
    this.speed *= Math.max(0.5, Math.min(2, speedMult));
    this.fireIntervalScale *= Math.max(0.5, Math.min(2, fireMult));
  }

  public deactivate(): void {
    this.active = false;
    this.hitFlashMs = 0;
    this.shieldHp = 0;
    this.maxShieldHp = 0;
    this.chargeMs = 0;
    this.disruptRequested = false;
    this.summonRequested = false;
    this.shieldRing.setVisible(false);
    this.barBg.setVisible(false);
    this.barFill.setVisible(false);
    this.sprite.clearTint();
    this.sprite.setVisible(false);
    this.sprite.setActive(false);
    this.sprite.setPosition(-140, -140);
  }
}
