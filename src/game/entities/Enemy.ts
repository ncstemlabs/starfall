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

  private spawnX = 0;
  private elapsedSec = 0;
  private fireTimerMs = 1500;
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
    speedScale: number
  ): void {
    this.config = config;
    this.maxHp = Math.max(1, Math.round(config.hp * hpScale));
    this.hp = this.maxHp;
    this.speed = config.speed * speedScale;
    this.damage = config.damage;
    this.coinReward = config.coinReward;
    this.dropChance = config.dropChance;
    this.radius = config.radius;

    this.spawnX = x;
    this.elapsedSec = 0;
    this.fireTimerMs = Phaser.Math.Between(700, config.fireIntervalMs);
    this.baseVx = Phaser.Math.Between(-45, 45);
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
    this.sprite.setTintFill(0xffffff);
  }

  public update(
    dtMs: number,
    boundsWidth: number,
    boundsHeight: number,
    playerX: number,
    playerY: number,
    onShoot: (shot: EnemyShotRequest) => void,
    timeScale = 1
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
    this.elapsedSec += dtSec;

    switch (this.config.movement) {
      case 'zigzag': {
        this.sprite.y += this.speed * 0.72 * dtSec;
        this.sprite.x = this.spawnX + Math.sin(this.elapsedSec * 3.6) * 72;
        break;
      }
      case 'circle': {
        this.sprite.y += this.speed * 0.52 * dtSec;
        this.sprite.x += Math.cos(this.elapsedSec * 2.8) * this.speed * 1.15 * dtSec;
        break;
      }
      case 'dive': {
        const diveFactor = this.elapsedSec > 1.2 ? 1.65 : 0.75;
        this.sprite.y += this.speed * diveFactor * dtSec;
        this.sprite.x += Math.sin(this.elapsedSec * 2.2) * 55 * dtSec;
        break;
      }
      case 'swarm': {
        this.sprite.y += this.speed * 0.85 * dtSec;
        this.sprite.x += Math.sin(this.elapsedSec * 6.5) * 115 * dtSec;
        break;
      }
      case 'track': {
        this.sprite.y += this.speed * 0.58 * dtSec;
        const dx = playerX - this.sprite.x;
        this.sprite.x += Math.sign(dx) * Math.min(Math.abs(dx), this.speed * 0.75 * dtSec);
        break;
      }
      case 'straight':
      default: {
        this.sprite.y += this.baseVy * 0.75 * dtSec;
        this.sprite.x += this.baseVx * dtSec;
        break;
      }
    }

    // Intelligent boundary handling: keep inside horizontal playfield and re-enter from top if past bottom
    const margin = this.radius + 14;
    if (this.sprite.x < margin) {
      this.sprite.x = margin;
      this.baseVx = Math.abs(this.baseVx) || 40;
    } else if (this.sprite.x > boundsWidth - margin) {
      this.sprite.x = boundsWidth - margin;
      this.baseVx = -(Math.abs(this.baseVx) || 40);
    }

    if (this.sprite.y > boundsHeight + 28) {
      this.sprite.y = -24;
      this.sprite.x = Phaser.Math.Clamp(
        playerX + Phaser.Math.Between(-120, 120),
        margin,
        boundsWidth - margin
      );
      this.spawnX = this.sprite.x;
    }

    // Firing logic
    this.fireTimerMs -= effDtMs;
    if (this.fireTimerMs <= 0 && this.sprite.y > 24 && this.sprite.y < boundsHeight * 0.72) {
      this.fireTimerMs = this.config.fireIntervalMs;
      const dx = playerX - this.sprite.x;
      const dy = Math.max(40, playerY - this.sprite.y);
      const len = Math.hypot(dx, dy) || 1;
      const spd = this.config.projectileSpeed;
      onShoot({
        x: this.sprite.x,
        y: this.sprite.y + this.radius * 0.7,
        vx: (dx / len) * spd,
        vy: (dy / len) * spd,
        damage: this.damage
      });
    }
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
