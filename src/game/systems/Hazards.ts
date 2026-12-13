import Phaser from 'phaser';
import { AdventureEffect } from '../../types/game';

interface CometItem {
  sprite: Phaser.GameObjects.Sprite;
  vx: number;
  vy: number;
  active: boolean;
}

interface HoleItem {
  core: Phaser.GameObjects.Arc;
  ring: Phaser.GameObjects.Arc;
  x: number;
  y: number;
  radius: number;
  lifeMs: number;
  active: boolean;
}

export interface HazardHost {
  /** Area outside this rectangle lets comets pass without hitting the player. */
  width: number;
  height: number;
  damagePlayer: (amount: number) => void;
}

/**
 * Campaign-only environmental hazards: comets that cross the lane and
 * miniature black holes that pull the player and drag enemy fire.
 */
export class Hazards {
  private readonly scene: Phaser.Scene;
  private readonly host: HazardHost;
  private comets: CometItem[] = [];
  private holes: HoleItem[] = [];
  private cometTimerMs = 3200;
  private holeTimerMs = 6000;
  private effects: AdventureEffect[] = [];
  private paused = false;

  constructor(scene: Phaser.Scene, host: HazardHost) {
    this.scene = scene;
    this.host = host;
  }

  public setEffects(effects: AdventureEffect[]): void {
    this.effects = effects;
    this.cometTimerMs = 1800;
    this.holeTimerMs = 4000;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    for (const c of this.comets) c.sprite.setVisible(!paused);
    for (const h of this.holes) {
      h.core.setVisible(!paused);
      h.ring.setVisible(!paused);
    }
  }

  /** Black holes currently pulling: used to steer the player. */
  public getHoles(): readonly { x: number; y: number; radius: number; active: boolean }[] {
    return this.holes;
  }

  public getPull(x: number, y: number): { x: number; y: number } {
    let px = 0;
    let py = 0;
    for (const h of this.holes) {
      if (!h.active) continue;
      const dx = h.x - x;
      const dy = h.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4 && dist < h.radius * 1.6) {
        const force = (1 - dist / (h.radius * 1.6)) * 70;
        px += (dx / dist) * force;
        py += (dy / dist) * force;
      }
    }
    return { x: px, y: py };
  }

  public update(
    dtMs: number,
    playerX: number,
    playerY: number,
    playerRadius: number,
    enabled: boolean
  ): void {
    const dtSec = dtMs / 1000;
    if (!this.paused) {
      this.updateComets(dtSec, playerX, playerY, playerRadius);
      this.updateHoles(dtMs);
    }
    if (!enabled) return;

    if (this.effects.includes('comet')) {
      this.cometTimerMs -= dtMs;
      if (this.cometTimerMs <= 0) {
        this.cometTimerMs = Phaser.Math.Between(2400, 4200);
        this.spawnComet();
      }
    }
    if (this.effects.includes('blackHole')) {
      this.holeTimerMs -= dtMs;
      if (this.holeTimerMs <= 0) {
        this.holeTimerMs = Phaser.Math.Between(8000, 12000);
        this.spawnHole();
      }
    }
  }

  /** A comet aimed at a point (also used by THE STAR NEBULA). */
  public spawnCometToward(targetX: number, targetY: number): void {
    const w = this.host.width;
    const h = this.host.height;
    const startX = Phaser.Math.Between(40, Math.max(60, w - 40));
    const dx = targetX - startX;
    const dy = targetY - -40;
    const len = Math.hypot(dx, dy) || 1;
    const speed = 260;
    const item = this.comets.find((c) => !c.active);
    const sprite = item?.sprite ?? this.scene.add.sprite(-100, -100, 'bg_meteor').setDepth(8);
    sprite.setVisible(true).setActive(true).setTint(0xfca5a5);
    sprite.setPosition(startX, -30);
    const entry: CometItem = item ?? { sprite, vx: 0, vy: 0, active: false };
    entry.vx = (dx / len) * speed;
    entry.vy = Math.max(80, (dy / len) * speed);
    entry.active = true;
    sprite.setRotation(Math.atan2(entry.vy, entry.vx) - Math.PI / 2);
    if (!item) this.comets.push(entry);
    void h;
  }

  public clear(): void {
    for (const c of this.comets) {
      c.active = false;
      c.sprite.destroy();
    }
    this.comets = [];
    for (const h of this.holes) {
      h.core.destroy();
      h.ring.destroy();
    }
    this.holes = [];
  }

  private spawnComet(): void {
    const w = this.host.width;
    this.spawnCometToward(Phaser.Math.Between(60, Math.max(80, w - 60)), this.host.height * 0.75);
  }

  private updateComets(dtSec: number, px: number, py: number, playerRadius: number): void {
    for (const c of this.comets) {
      if (!c.active) continue;
      c.sprite.x += c.vx * dtSec;
      c.sprite.y += c.vy * dtSec;
      const hit =
        Math.hypot(c.sprite.x - px, c.sprite.y - py) <= playerRadius + 15;
      if (hit) {
        this.host.damagePlayer(16);
        this.burst(c.sprite.x, c.sprite.y, 0xfca5a5);
        c.active = false;
        c.sprite.setVisible(false);
        continue;
      }
      if (c.sprite.y > this.host.height + 40 || c.sprite.x < -60 || c.sprite.x > this.host.width + 60) {
        c.active = false;
        c.sprite.setVisible(false);
      }
    }
  }

  private updateHoles(dtMs: number): void {
    for (const h of this.holes) {
      if (!h.active) continue;
      h.lifeMs -= dtMs;
      const t = 1 - h.lifeMs / 5000;
      h.ring.setScale(0.6 + t * 0.7);
      h.ring.setAlpha(0.7 - t * 0.4);
      h.core.setScale(1 + Math.sin(h.lifeMs / 180) * 0.08);
      if (h.lifeMs <= 0) {
        h.active = false;
        h.core.setVisible(false);
        h.ring.setVisible(false);
      }
    }
  }

  private spawnHole(): void {
    const w = this.host.width;
    const h = this.host.height;
    const x = Phaser.Math.Between(70, Math.max(90, w - 70));
    const y = Phaser.Math.Between(Math.round(h * 0.3), Math.round(h * 0.62));
    const x2 = Phaser.Math.Clamp(x, 70, w - 70);
    let item = this.holes.find((hole) => !hole.active);
    if (!item) {
      const core = this.scene.add.circle(x2, y, 18, 0x020617, 0.9).setStrokeStyle(2, 0xa78bfa, 0.9).setDepth(7);
      const ring = this.scene.add
        .circle(x2, y, 46, 0x7c3aed, 0.1)
        .setStrokeStyle(2, 0xc4b5fd, 0.6)
        .setDepth(6);
      item = { core, ring, x: x2, y, radius: 90, lifeMs: 5000, active: true };
      this.holes.push(item);
    } else {
      item.x = x2;
      item.y = y;
      item.lifeMs = 5000;
      item.active = true;
      item.core.setPosition(x2, y).setVisible(true);
      item.ring.setPosition(x2, y).setVisible(true);
    }
  }

  private burst(x: number, y: number, color: number): void {
    const ring = this.scene.add.circle(x, y, 8, color, 0.4).setDepth(13);
    this.scene.tweens.add({
      targets: ring,
      scale: 4,
      alpha: 0,
      duration: 260,
      onComplete: () => ring.destroy()
    });
  }
}
