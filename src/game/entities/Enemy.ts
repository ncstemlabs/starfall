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
    this.fireIntervalScale = Math.max(0.42, fireIntervalScale);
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

    this.sprite.setTexture(`enemy_${config.id}`);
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
    const effDtMs = dtMs * timeScale;
    const dtSec = effDtMs / 1000;
    const moveDt = this.movementEnabled ? dtSec : 0;
    this.elapsedSec += dtSec;

    switch (this.config.movement) {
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
      case 'straight':
      default: {
        this.sprite.y += this.baseVy * 0.78 * moveDt;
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
      this.sprite.y = -24;
      this.sprite.x = Phaser.Math.Clamp(
        playerX + Phaser.Math.Between(-120, 120),
        margin,
        boundsWidth - margin
      );
      this.spawnX = this.sprite.x;
    }

    // Firing logic
    if (!this.shootingEnabled) return;
    this.fireTimerMs -= effDtMs;
    if (this.fireTimerMs <= 0 && this.sprite.y > 20 && this.sprite.y < boundsHeight * 0.82) {
      this.fireTimerMs =
        this.config.fireIntervalMs *
        this.fireIntervalScale *
        Phaser.Math.FloatBetween(0.88, 1.12);
      this.fireWeapon(playerX, playerY, playerVx, playerVy, onShoot);
    }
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

    switch (this.config.id) {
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
    this.sprite.clearTint();
    this.sprite.setVisible(false);
    this.sprite.setActive(false);
    this.sprite.setPosition(-140, -140);
  }
}
