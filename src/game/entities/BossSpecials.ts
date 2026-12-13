import Phaser from 'phaser';

interface Pylon {
  sprite: Phaser.GameObjects.Sprite;
  ring: Phaser.GameObjects.Arc;
  bg: Phaser.GameObjects.Rectangle;
  fill: Phaser.GameObjects.Rectangle;
  hp: number;
  maxHp: number;
  active: boolean;
}

interface EchoClone {
  sprite: Phaser.GameObjects.Sprite;
  phase: number;
}

interface Rift {
  entry: Phaser.GameObjects.Arc;
  exit: Phaser.GameObjects.Arc;
  telegraphMs: number;
  activeMs: number;
  fireMs: number;
  active: boolean;
}

interface FractureZone {
  circle: Phaser.GameObjects.Arc;
  warn: Phaser.GameObjects.Arc;
  telegraphMs: number;
  activeMs: number;
  active: boolean;
}

export interface BossSpecialHooks {
  /** Emits an enemy projectile from a rift exit. */
  onRiftShot: (x: number, y: number, angle: number, damage: number) => void;
  /** Small visual burst. */
  onBurst: (x: number, y: number, color: number) => void;
  /** Screen-space warning text. */
  onToast: (title: string, body: string, accent: string) => void;
}

/**
 * Manages the five Adventure boss set-pieces. Everything lives here so the
 * scene only needs to pump `update`, forward bullet hits and read the damage
 * multiplier while a barrier is up.
 */
export class BossSpecialSet {
  private readonly scene: Phaser.Scene;
  private readonly hooks: BossSpecialHooks;
  private pylons: Pylon[] = [];
  private echoes: EchoClone[] = [];
  private rifts: Rift[] = [];
  private zones: FractureZone[] = [];
  private echoActiveMs = 0;
  private barrier: Phaser.GameObjects.Arc | null = null;
  private veil: Phaser.GameObjects.Rectangle | null = null;
  private accent = '#38bdf8';

  constructor(scene: Phaser.Scene, hooks: BossSpecialHooks) {
    this.scene = scene;
    this.hooks = hooks;
  }

  public get barrierActive(): boolean {
    return this.pylons.some((p) => p.active);
  }

  public get echoRunning(): boolean {
    return this.echoActiveMs > 0;
  }

  public get bossDamageMultiplier(): number {
    if (this.barrierActive) return 0.3;
    if (this.echoRunning) return 1;
    return 1;
  }

  public clear(): void {
    for (const p of this.pylons) {
      p.sprite.destroy();
      p.ring.destroy();
      p.bg.destroy();
      p.fill.destroy();
    }
    for (const e of this.echoes) e.sprite.destroy();
    for (const r of this.rifts) {
      r.entry.destroy();
      r.exit.destroy();
    }
    for (const z of this.zones) {
      z.circle.destroy();
      z.warn.destroy();
    }
    this.pylons = [];
    this.echoes = [];
    this.rifts = [];
    this.zones = [];
    this.echoActiveMs = 0;
    this.barrier?.destroy();
    this.barrier = null;
    this.veil?.destroy();
    this.veil = null;
  }

  /** Frontier Lockdown: pylons project a barrier until they are destroyed. */
  public castLockdown(x: number, y: number, power: number, accent: string): void {
    this.clearPylons();
    this.accent = accent;
    const count = 3;
    const radius = 132;
    const hp = Math.round(150 * power);
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * i) / count;
      const px = Phaser.Math.Clamp(x + Math.cos(angle) * radius, 40, this.scene.scale.width - 40);
      const py = Phaser.Math.Clamp(y + Math.sin(angle) * radius * 0.7, 90, this.scene.scale.height * 0.6);
      const sprite = this.scene.add.sprite(px, py, 'turret_pulse').setDepth(9).setScale(0.9);
      sprite.setTint(0x38bdf8);
      const ring = this.scene.add
        .circle(px, py, 30, 0x38bdf8, 0.1)
        .setStrokeStyle(2, 0x7dd3fc, 0.9)
        .setDepth(8);
      const bg = this.scene.add.rectangle(px, py + 26, 40, 4, 0x0f172a, 0.9).setDepth(10);
      const fill = this.scene.add
        .rectangle(px - 20, py + 26, 40, 4, 0x38bdf8, 1)
        .setOrigin(0, 0.5)
        .setDepth(10);
      this.pylons.push({ sprite, ring, bg, fill, hp, maxHp: hp, active: true });
    }
    this.barrier?.destroy();
    this.barrier = this.scene.add
      .circle(x, y, 92, 0x38bdf8, 0.1)
      .setStrokeStyle(3, 0x7dd3fc, 0.85)
      .setDepth(8);
    this.hooks.onToast('FRONTIER LOCKDOWN', 'Destroy the pylons to drop the barrier.', accent);
  }

  /** Star Nebula Echo: fakes plus one real hull. */
  public castEcho(
    x: number,
    y: number,
    textureKey: string,
    accent: string,
    playerX: number,
    playerY: number
  ): void {
    this.clearEchoes();
    this.accent = accent;
    this.echoActiveMs = 9000;
    for (let i = 0; i < 3; i++) {
      const angle = (Math.PI * 2 * i) / 3 + Math.random() * 0.6;
      const ex = Phaser.Math.Clamp(x + Math.cos(angle) * 120, 60, this.scene.scale.width - 60);
      const ey = Phaser.Math.Clamp(y + Math.sin(angle) * 90, 90, this.scene.scale.height * 0.55);
      const sprite = this.scene.add
        .sprite(ex, ey, textureKey)
        .setDepth(7)
        .setAlpha(0.82)
        .setTint(0xc4b5fd);
      this.echoes.push({ sprite, phase: angle });
      void playerX;
      void playerY;
    }
    this.hooks.onToast('NEBULA ECHO', 'One hull is real. The pale copies are not.', accent);
  }

  /** Void Regent Phase Rift: paired portals that spit fire. */
  public castRift(accent: string): void {
    this.clearRifts();
    this.accent = accent;
    for (let i = 0; i < 2; i++) {
      const ex = i === 0 ? 70 : this.scene.scale.width - 70;
      const ey = this.scene.scale.height * (0.34 + i * 0.24);
      const ox = i === 0 ? this.scene.scale.width - 70 : 70;
      const oy = this.scene.scale.height * (0.56 - i * 0.18);
      const entry = this.scene.add
        .circle(ex, ey, 34, 0x6366f1, 0.14)
        .setStrokeStyle(2, 0xa5b4fc, 0.8)
        .setDepth(5);
      const exit = this.scene.add
        .circle(ox, oy, 34, 0x6366f1, 0.14)
        .setStrokeStyle(2, 0xa5b4fc, 0.8)
        .setDepth(5);
      this.rifts.push({ entry, exit, telegraphMs: 1000, activeMs: 7000, fireMs: 500, active: true });
    }
    this.hooks.onToast('PHASE RIFT', 'Watch both portals. Fire comes out of the far one.', accent);
  }

  /** Reality Fracture: unstable ground that hurts. */
  public castFracture(accent: string, playerX: number, playerY: number, count = 3): void {
    this.clearZones();
    this.accent = accent;
    this.veil?.destroy();
    this.veil = this.scene.add
      .rectangle(0, 0, this.scene.scale.width * 2, this.scene.scale.height * 2, 0x7c3aed, 1)
      .setOrigin(0, 0)
      .setAlpha(0)
      .setDepth(3)
      .setVisible(false);
    for (let i = 0; i < count; i++) {
      const rx =
        i === 0
          ? Phaser.Math.Clamp(playerX + Phaser.Math.Between(-70, 70), 60, this.scene.scale.width - 60)
          : Phaser.Math.Between(60, Math.max(70, this.scene.scale.width - 60));
      const ry =
        i === 0
          ? Phaser.Math.Clamp(playerY + Phaser.Math.Between(-90, -20), 120, this.scene.scale.height * 0.8)
          : Phaser.Math.Between(140, Math.max(160, this.scene.scale.height - 90));
      const warn = this.scene.add
        .circle(rx, ry, 46, 0xf43f5e, 0.08)
        .setStrokeStyle(2, 0xfb7185, 0.85)
        .setDepth(4);
      const circle = this.scene.add
        .circle(rx, ry, 46, 0x7c3aed, 0.22)
        .setStrokeStyle(2, 0xe9d5ff, 0.9)
        .setDepth(4)
        .setVisible(false);
      this.zones.push({ circle, warn, telegraphMs: 900, activeMs: 4200, active: true });
    }
    this.hooks.onToast('REALITY FRACTURE', 'Unstable ground. Leave the marked areas.', accent);
  }

  public update(dtMs: number, playerX: number, playerY: number, bossX: number, bossY: number): void {
    // Pylons orbit slightly so they read as active machinery.
    const now = this.scene.time.now;
    if (this.barrier) {
      if (this.barrierActive) {
        this.barrier.setPosition(bossX, bossY);
        this.barrier.setScale(1 + Math.sin(now * 0.004) * 0.04);
        this.barrier.setVisible(true);
      } else {
        this.barrier.setVisible(false);
      }
    }
    for (const p of this.pylons) {
      if (!p.active) continue;
      const pulse = 1 + Math.sin(now * 0.004 + p.sprite.x) * 0.08;
      p.ring.setScale(pulse);
      const ratio = Math.max(0, p.hp / p.maxHp);
      p.fill.setSize(40 * ratio, 4);
      p.fill.setFillStyle(ratio > 0.4 ? 0x38bdf8 : 0xf43f5e, 1);
      // Tether the barrier to the boss.
      void bossX;
      void bossY;
    }

    // Echo clones drift and fade out at the end of the window.
    if (this.echoActiveMs > 0) {
      this.echoActiveMs -= dtMs;
      const fade = this.echoActiveMs < 900 ? Math.max(0.1, this.echoActiveMs / 900) : 1;
      for (const e of this.echoes) {
        e.sprite.x = Phaser.Math.Clamp(
          e.sprite.x + Math.cos(now * 0.001 + e.phase) * 26 * (dtMs / 1000),
          46,
          this.scene.scale.width - 46
        );
        e.sprite.y = Phaser.Math.Clamp(
          e.sprite.y + Math.sin(now * 0.0013 + e.phase) * 18 * (dtMs / 1000),
          80,
          this.scene.scale.height * 0.62
        );
        e.sprite.setAlpha(0.82 * fade);
      }
      if (this.echoActiveMs <= 0) this.clearEchoes();
    }

    for (const r of this.rifts) {
      if (!r.active) continue;
      if (r.telegraphMs > 0) {
        r.telegraphMs -= dtMs;
        const flash = Math.sin(now * 0.02) > 0 ? 0.45 : 0.15;
        r.entry.setFillStyle(0x818cf8, flash);
        r.exit.setFillStyle(0x818cf8, flash);
        continue;
      }
      r.activeMs -= dtMs;
      r.fireMs -= dtMs;
      if (r.fireMs <= 0) {
        r.fireMs = 620;
        const angle = Math.atan2(playerY - r.exit.y, playerX - r.exit.x);
        this.hooks.onRiftShot(r.exit.x, r.exit.y, angle, 16);
        this.hooks.onRiftShot(r.exit.x, r.exit.y, angle + 0.22, 14);
      }
      if (r.activeMs <= 0) {
        r.active = false;
        this.scene.tweens.add({ targets: [r.entry, r.exit], alpha: 0, duration: 260, onComplete: () => {
          r.entry.setVisible(false);
          r.exit.setVisible(false);
        }});
      }
    }

    const liveZones = this.zones.filter((z) => z.active && z.telegraphMs <= 0 && z.activeMs > 0).length;
    if (this.veil) {
      const target = liveZones > 0 ? 0.08 + Math.sin(now * 0.006) * 0.03 : 0;
      this.veil.setAlpha(Phaser.Math.Linear(this.veil.alpha, Math.max(0, target), 0.12));
      this.veil.setVisible(this.veil.alpha > 0.003);
    }

    for (const z of this.zones) {
      if (!z.active) continue;
      if (z.telegraphMs > 0) {
        z.telegraphMs -= dtMs;
        const flash = Math.sin(now * 0.022) > 0 ? 0.2 : 0.06;
        z.warn.setFillStyle(0xf43f5e, flash);
        if (z.telegraphMs <= 0) {
          z.warn.setVisible(false);
          z.circle.setVisible(true);
        }
        continue;
      }
      z.activeMs -= dtMs;
      if (z.activeMs <= 0) {
        z.active = false;
        z.circle.setVisible(false);
      }
    }
  }

  /** True while the player stands in a live fracture zone. */
  public playerInFracture(x: number, y: number): boolean {
    return this.zones.some(
      (z) => z.active && z.telegraphMs <= 0 && z.activeMs > 0 && Math.hypot(x - z.circle.x, y - z.circle.y) <= 46 + 12
    );
  }

  /** Handles a player bullet hitting a pylon. Returns true when it was consumed. */
  public hitPylon(x: number, y: number, radius: number, damage: number): boolean {
    for (const p of this.pylons) {
      if (!p.active) continue;
      if (Math.hypot(x - p.sprite.x, y - p.sprite.y) <= 26 + radius) {
        p.hp -= damage;
        this.hooks.onBurst(p.sprite.x, p.sprite.y, 0x7dd3fc);
        if (p.hp <= 0) {
          p.active = false;
          p.sprite.destroy();
          p.ring.destroy();
          p.bg.destroy();
          p.fill.destroy();
          this.hooks.onBurst(p.sprite.x, p.sprite.y, 0x38bdf8);
          if (!this.barrierActive) {
            this.hooks.onToast('BARRIER DOWN', 'The lockdown is broken. Hit the boss now.', this.accent);
          }
        }
        return true;
      }
    }
    return false;
  }

  /** Moves an enemy bullet that touches a rift entry to its paired exit. */
  public teleportBullet(x: number, y: number, radius: number): { x: number; y: number } | null {
    if (this.rifts.length === 0) return null;
    for (const r of this.rifts) {
      if (!r.active || r.telegraphMs > 0 || r.activeMs <= 0) continue;
      if (Math.hypot(x - r.exit.x, y - r.exit.y) < 46) continue;
      if (Math.hypot(x - r.entry.x, y - r.entry.y) <= 30 + radius) {
        return { x: r.exit.x, y: r.exit.y + 8 };
      }
    }
    return null;
  }

  /** Player bullets fizzle on echoes and pass through the real hull. */
  public absorbEcho(x: number, y: number, radius: number): boolean {
    if (this.echoActiveMs <= 0) return false;
    for (const e of this.echoes) {
      if (Math.hypot(x - e.sprite.x, y - e.sprite.y) <= 44 + radius) {
        this.hooks.onBurst(e.sprite.x, e.sprite.y, 0xc4b5fd);
        return true;
      }
    }
    return false;
  }

  private clearPylons(): void {
    for (const p of this.pylons) {
      p.sprite.destroy();
      p.ring.destroy();
      p.bg.destroy();
      p.fill.destroy();
    }
    this.pylons = [];
  }

  private clearEchoes(): void {
    for (const e of this.echoes) e.sprite.destroy();
    this.echoes = [];
    this.echoActiveMs = 0;
  }

  private clearRifts(): void {
    for (const r of this.rifts) {
      r.entry.destroy();
      r.exit.destroy();
    }
    this.rifts = [];
  }

  private clearZones(): void {
    for (const z of this.zones) {
      z.circle.destroy();
      z.warn.destroy();
    }
    this.zones = [];
    this.veil?.destroy();
    this.veil = null;
  }
}
