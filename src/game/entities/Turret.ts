import Phaser from 'phaser';
import { TurretTypeId } from '../../types/game';
import { Poolable } from '../systems/ObjectPool';

export interface TurretShotRequest {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  textureKey: 'proj_enemy' | 'proj_heavy_orb';
  bulletHp: number;
}

export interface TurretLaserHitCheck {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  damage: number;
}

const TURRET_STATS: Record<
  TurretTypeId,
  { hp: number; cooldownMs: number; coinReward: number; dropChance: number; radius: number }
> = {
  pulse: { hp: 78, cooldownMs: 1700, coinReward: 34, dropChance: 0.24, radius: 19 },
  laser: { hp: 94, cooldownMs: 2300, coinReward: 48, dropChance: 0.3, radius: 20 },
  spread: { hp: 88, cooldownMs: 2050, coinReward: 42, dropChance: 0.26, radius: 20 },
  plasma: { hp: 112, cooldownMs: 2350, coinReward: 52, dropChance: 0.32, radius: 21 }
};

export class Turret implements Poolable {
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly hpBg: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  // Use Graphics for exact world-space coordinates (avoids Phaser Line origin shift bug)
  private readonly laserGfx: Phaser.GameObjects.Graphics;

  public active = false;
  public kind: TurretTypeId = 'pulse';
  public hp = 70;
  public maxHp = 70;
  public radius = 19;
  public coinReward = 34;
  public dropChance = 0.24;
  public reducedFlashing = false;

  private fireTimerMs = 1200;
  private burstRemaining = 0;
  private burstGapMs = 0;
  private deployTimerMs = 0;
  private hitFlashMs = 0;
  /** Turrets retreat after this long so a wave can always finish. */
  private lifetimeMs = 0;

  // Laser turret state (laser beam is unshootable and deals heavy damage)
  private laserState: 'idle' | 'charging' | 'firing' = 'idle';
  private laserStateTimerMs = 0;
  private laserTargetX = 0;
  private laserTargetY = 0;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.sprite(-160, -160, 'turret_pulse').setDepth(7).setVisible(false);
    this.hpBg = scene.add.rectangle(-160, -160, 34, 4, 0x0f172a, 0.92).setDepth(8).setVisible(false);
    this.hpFill = scene.add
      .rectangle(-160, -160, 34, 4, 0xf97316, 1)
      .setOrigin(0, 0.5)
      .setDepth(8)
      .setVisible(false);
    this.laserGfx = scene.add.graphics().setDepth(9);
  }

  public reset(x: number, y: number, kind: TurretTypeId, hpScale: number): void {
    const cfg = TURRET_STATS[kind];
    this.kind = kind;
    this.maxHp = Math.max(20, Math.round(cfg.hp * hpScale));
    this.hp = this.maxHp;
    this.radius = cfg.radius;
    this.coinReward = cfg.coinReward;
    this.dropChance = cfg.dropChance;

    this.fireTimerMs = 950;
    this.burstRemaining = 0;
    this.burstGapMs = 0;
    this.deployTimerMs = 280;
    this.hitFlashMs = 0;
    this.lifetimeMs = 16000;
    this.laserState = 'idle';
    this.laserStateTimerMs = 0;

    this.sprite.setTexture(`turret_${kind}`);
    this.sprite.clearTint();
    this.sprite.setPosition(x, y);
    this.sprite.setScale(0.25);
    this.sprite.setVisible(true);
    this.sprite.setActive(true);

    this.hpBg.setPosition(x, y + this.radius + 7).setVisible(true);
    this.hpFill.setSize(34, 4).setPosition(x - 17, y + this.radius + 7).setVisible(true);
    this.laserGfx.clear();
  }

  public flashHit(): void {
    this.hitFlashMs = 55;
    this.sprite.setTintFill(0xffffff);
    const ratio = Math.max(0, this.hp / this.maxHp);
    this.hpFill.setSize(34 * ratio, 4);
  }

  public update(
    dtMs: number,
    boundsHeight: number,
    playerX: number,
    playerY: number,
    hpScale: number,
    timeScale: number,
    onShoot: (shot: TurretShotRequest) => void,
    onLaserBeam: (beam: TurretLaserHitCheck) => void,
    onLaserStart: () => void
  ): void {
    if (!this.active) return;

    if (this.hitFlashMs > 0) {
      this.hitFlashMs -= dtMs;
      if (this.hitFlashMs <= 0) {
        this.sprite.clearTint();
      }
    }

    this.lifetimeMs -= dtMs;
    if (this.lifetimeMs <= 0) {
      this.deactivate();
      return;
    }

    if (this.deployTimerMs > 0) {
      this.deployTimerMs = Math.max(0, this.deployTimerMs - dtMs);
      const t = 1 - this.deployTimerMs / 280;
      this.sprite.setScale(0.25 + 0.75 * t);
      return;
    }

    const effDtMs = dtMs * timeScale;
    const sx = this.sprite.x;
    const sy = this.sprite.y;

    const ratio = Math.max(0, this.hp / this.maxHp);
    this.hpFill.setSize(34 * ratio, 4);

    if (this.kind === 'laser') {
      this.updateLaserTurret(effDtMs, boundsHeight, playerX, playerY, onLaserBeam, onLaserStart);
      return;
    }

    // Pulse burst continuation
    if (this.burstRemaining > 0) {
      this.burstGapMs -= effDtMs;
      if (this.burstGapMs <= 0) {
        this.burstRemaining--;
        this.burstGapMs = 155;
        const dx = playerX - sx;
        const dy = Math.max(40, playerY - sy);
        const len = Math.hypot(dx, dy) || 1;
        const spd = 250;
        onShoot({
          x: sx,
          y: sy + 14,
          vx: (dx / len) * spd,
          vy: (dy / len) * spd,
          damage: 13,
          textureKey: 'proj_enemy',
          bulletHp: Math.round(14 * Math.min(2.2, hpScale))
        });
      }
      return;
    }

    this.fireTimerMs -= effDtMs;
    if (this.fireTimerMs > 0) return;

    this.fireTimerMs = TURRET_STATS[this.kind].cooldownMs;

    if (this.kind === 'pulse') {
      this.burstRemaining = 3;
      this.burstGapMs = 0;
    } else if (this.kind === 'spread') {
      const count = 5;
      const spread = 0.85;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1) - 0.5;
        const angle = Math.PI / 2 + t * spread;
        const spd = 215;
        onShoot({
          x: sx,
          y: sy + 14,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          damage: 12,
          textureKey: 'proj_enemy',
          bulletHp: Math.round(14 * Math.min(2.2, hpScale))
        });
      }
    } else if (this.kind === 'plasma') {
      const dx = playerX - sx;
      const dy = Math.max(60, playerY - sy);
      const len = Math.hypot(dx, dy) || 1;
      const spd = 148;
      onShoot({
        x: sx,
        y: sy + 16,
        vx: (dx / len) * spd,
        vy: (dy / len) * spd,
        damage: 24,
        textureKey: 'proj_heavy_orb',
        bulletHp: Math.round(36 * Math.min(2.4, hpScale))
      });
    }
  }

  private updateLaserTurret(
    effDtMs: number,
    boundsHeight: number,
    playerX: number,
    playerY: number,
    onLaserBeam: (beam: TurretLaserHitCheck) => void,
    onLaserStart: () => void
  ): void {
    const sx = this.sprite.x;
    const sy = this.sprite.y + 16;

    this.laserGfx.clear();

    if (this.laserState === 'idle') {
      this.fireTimerMs -= effDtMs;
      if (this.fireTimerMs <= 0) {
        this.laserState = 'charging';
        this.laserStateTimerMs = 1050;
        const dx = playerX - sx;
        const dy = Math.max(80, playerY - sy);
        const len = Math.hypot(dx, dy) || 1;
        const reach = boundsHeight + 140;
        this.laserTargetX = sx + (dx / len) * reach;
        this.laserTargetY = sy + (dy / len) * reach;
      }
      return;
    }

    if (this.laserState === 'charging') {
      this.laserStateTimerMs -= effDtMs;
      const blink = this.reducedFlashing ? true : Math.floor(this.laserStateTimerMs / 75) % 2 === 0;
      const progress = 1 - Math.max(0, this.laserStateTimerMs / 1050);

      // Pulsing telegraph lock-on laser sightline
      this.laserGfx.lineStyle(2, 0xf87171, blink ? 0.9 : 0.3);
      this.laserGfx.lineBetween(sx, sy, this.laserTargetX, this.laserTargetY);

      // Charging energy orb at turret nozzle
      this.laserGfx.fillStyle(0xef4444, 0.75);
      this.laserGfx.fillCircle(sx, sy, 3 + progress * 5);
      this.laserGfx.fillStyle(0xffffff, 0.95);
      this.laserGfx.fillCircle(sx, sy, 1.5 + progress * 2.5);

      if (this.laserStateTimerMs <= 0) {
        this.laserState = 'firing';
        this.laserStateTimerMs = 740;
        onLaserStart();
      }
      return;
    }

    // Firing full high-damage unshootable laser beam (exact world coordinates)
    this.laserStateTimerMs -= effDtMs;
    const flicker = this.reducedFlashing ? true : Math.floor(this.laserStateTimerMs / 45) % 2 === 0;

    // Outer crimson aura
    this.laserGfx.lineStyle(flicker ? 16 : 13, 0xef4444, 0.38);
    this.laserGfx.lineBetween(sx, sy, this.laserTargetX, this.laserTargetY);

    // Mid blazing red-orange beam
    this.laserGfx.lineStyle(flicker ? 9 : 7, 0xf43f5e, 0.92);
    this.laserGfx.lineBetween(sx, sy, this.laserTargetX, this.laserTargetY);

    // Hot white core
    this.laserGfx.lineStyle(4, 0xfef9c3, 1);
    this.laserGfx.lineBetween(sx, sy, this.laserTargetX, this.laserTargetY);

    // Emitter flare
    this.laserGfx.fillStyle(0xffffff, 0.95);
    this.laserGfx.fillCircle(sx, sy, flicker ? 7 : 5);

    // Check laser damage EVERY frame while firing (34 dmg — much higher than normal attacks!)
    onLaserBeam({
      x1: sx,
      y1: sy,
      x2: this.laserTargetX,
      y2: this.laserTargetY,
      damage: 34
    });

    if (this.laserStateTimerMs <= 0) {
      this.laserState = 'idle';
      this.fireTimerMs = TURRET_STATS.laser.cooldownMs;
      this.laserGfx.clear();
    }
  }

  public deactivate(): void {
    this.active = false;
    this.hitFlashMs = 0;
    this.burstRemaining = 0;
    this.laserState = 'idle';
    this.laserGfx.clear();
    this.sprite.clearTint();
    this.sprite.setVisible(false);
    this.sprite.setActive(false);
    this.sprite.setPosition(-160, -160);
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
  }
}
