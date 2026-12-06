import Phaser from 'phaser';
import { SectorThemeId } from '../../types/game';

interface StarLayerItem {
  rect: Phaser.GameObjects.Rectangle;
  speedY: number;
}

interface DriftBody {
  circle: Phaser.GameObjects.Arc;
  speedY: number;
  speedX: number;
}

const SECTOR_PALETTES: Record<
  SectorThemeId,
  { bg: number; nebulaA: number; nebulaB: number; accent: number }
> = {
  deepSpace: { bg: 0x050814, nebulaA: 0x1e1b4b, nebulaB: 0x0f172a, accent: 0x38bdf8 },
  nebulaSector: { bg: 0x0c071d, nebulaA: 0x581c87, nebulaB: 0x1d4ed8, accent: 0xc084fc },
  asteroidBelt: { bg: 0x0b0d12, nebulaA: 0x334155, nebulaB: 0x1e293b, accent: 0xf59e0b },
  frozenPlanet: { bg: 0x061322, nebulaA: 0x0369a1, nebulaB: 0x164e63, accent: 0x67e8f9 },
  solarFrontier: { bg: 0x180707, nebulaA: 0x9a3412, nebulaB: 0x7f1d1d, accent: 0xfb923c },
  unknownSector: { bg: 0x090b16, nebulaA: 0x0f766e, nebulaB: 0x6b21a8, accent: 0x2dd4bf }
};

export class BackgroundRenderer {
  private readonly _scene: Phaser.Scene;
  private readonly width: number;
  private readonly height: number;
  private readonly bgRect: Phaser.GameObjects.Rectangle;
  private readonly nebulaOne: Phaser.GameObjects.Arc;
  private readonly nebulaTwo: Phaser.GameObjects.Arc;
  private readonly planet: Phaser.GameObjects.Arc;
  private readonly stars: StarLayerItem[] = [];
  private readonly drifters: DriftBody[] = [];
  private currentTheme: SectorThemeId = 'deepSpace';

  constructor(scene: Phaser.Scene, width: number, height: number) {
    this.scene = scene;
    this.width = width;
    this.height = height;

    this.bgRect = scene.add
      .rectangle(width / 2, height / 2, width, height, 0x050814)
      .setDepth(-30);

    this.nebulaOne = scene.add
      .circle(width * 0.25, height * 0.28, Math.max(width, height) * 0.34, 0x1e1b4b, 0.26)
      .setDepth(-28);

    this.nebulaTwo = scene.add
      .circle(width * 0.78, height * 0.68, Math.max(width, height) * 0.3, 0x0f172a, 0.28)
      .setDepth(-27);

    this.planet = scene.add
      .circle(width * 0.82, height * 0.18, 34, 0x38bdf8, 0.16)
      .setDepth(-25);

    // Three parallax star layers
    for (let i = 0; i < 65; i++) {
      const layer = i % 3;
      const size = layer === 0 ? 2 : layer === 1 ? 3 : 4;
      const speedY = layer === 0 ? 26 : layer === 1 ? 58 : 105;
      const alpha = layer === 0 ? 0.35 : layer === 1 ? 0.6 : 0.85;
      const rect = scene.add
        .rectangle(
          Phaser.Math.Between(0, width),
          Phaser.Math.Between(0, height),
          size,
          size,
          0xe2e8f0,
          alpha
        )
        .setDepth(-24 + layer);

      this.stars.push({ rect, speedY });
    }

    // Subtle asteroids / cosmic debris
    for (let i = 0; i < 6; i++) {
      const radius = Phaser.Math.Between(5, 11);
      const circle = scene.add
        .circle(
          Phaser.Math.Between(20, width - 20),
          Phaser.Math.Between(0, height),
          radius,
          0x475569,
          0.22
        )
        .setDepth(-20);

      this.drifters.push({
        circle,
        speedY: Phaser.Math.Between(35, 75),
        speedX: Phaser.Math.Between(-12, 12)
      });
    }
  }

  public setTheme(theme: SectorThemeId): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    const p = SECTOR_PALETTES[theme];
    this.bgRect.setFillStyle(p.bg, 1);
    this.nebulaOne.setFillStyle(p.nebulaA, 0.28);
    this.nebulaTwo.setFillStyle(p.nebulaB, 0.3);
    this.planet.setFillStyle(p.accent, 0.2);
  }

  public update(dtSec: number, speedMultiplier = 1): void {
    const mult = Math.max(0.4, speedMultiplier);

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      s.rect.y += s.speedY * mult * dtSec;
      if (s.rect.y > this.height + 8) {
        s.rect.y = -8;
        s.rect.x = Phaser.Math.Between(0, this.width);
      }
    }

    for (let i = 0; i < this.drifters.length; i++) {
      const d = this.drifters[i];
      d.circle.y += d.speedY * mult * dtSec;
      d.circle.x += d.speedX * dtSec;

      if (d.circle.x < 10) d.circle.x = this.width - 10;
      if (d.circle.x > this.width - 10) d.circle.x = 10;

      if (d.circle.y > this.height + 24) {
        d.circle.y = -24;
        d.circle.x = Phaser.Math.Between(20, this.width - 20);
      }
    }

    this.nebulaOne.y += 9 * mult * dtSec;
    if (this.nebulaOne.y > this.height + 160) {
      this.nebulaOne.y = -160;
    }

    this.nebulaTwo.y += 14 * mult * dtSec;
    if (this.nebulaTwo.y > this.height + 160) {
      this.nebulaTwo.y = -160;
    }
  }
}
