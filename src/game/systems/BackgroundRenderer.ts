import Phaser from 'phaser';
import { SectorThemeId } from '../../types/game';

type PlanetKind = 'gas' | 'rock' | 'ice' | 'lava' | 'banded';

interface StaticStar {
  rect: Phaser.GameObjects.Rectangle;
  normX: number;
  normY: number;
  /** Downward drift in px per second. Slow, so stars still read as background. */
  speed: number;
}

interface CelestialBody {
  sprite: Phaser.GameObjects.Sprite;
  kind: PlanetKind;
  frame: number;
  frameTimerSec: number;
  rotateStepSec: number; // Very slow rotation cadence per planet
  rotateDir: 1 | -1;
  driftY: number;
  driftX: number;
  swayAmp: number;
  swayFreq: number;
  baseX: number;
  orbitMoon?: Phaser.GameObjects.Rectangle;
  orbitAngle: number;
}

interface DistantMeteor {
  sprite: Phaser.GameObjects.Sprite;
  active: boolean;
  vx: number;
  vy: number;
  lifeSec: number;
  maxLifeSec: number;
}

const PLANET_BEHAVIORS: Record<
  PlanetKind,
  { scale: number; alpha: number; rotateStepSec: number; driftY: number; driftX: number; swayAmp: number }
> = {
  gas: { scale: 1.28, alpha: 0.72, rotateStepSec: 1.45, driftY: 3.4, driftX: 0, swayAmp: 2.5 },
  rock: { scale: 0.72, alpha: 0.58, rotateStepSec: 2.35, driftY: 6.2, driftX: 1.8, swayAmp: 0 },
  ice: { scale: 1.05, alpha: 0.68, rotateStepSec: 1.7, driftY: 4.5, driftX: -1.2, swayAmp: 1.5 },
  lava: { scale: 0.94, alpha: 0.74, rotateStepSec: 2.0, driftY: 5.1, driftX: 0.9, swayAmp: 0 },
  banded: { scale: 1.18, alpha: 0.7, rotateStepSec: 1.55, driftY: 3.8, driftX: 0, swayAmp: 3.0 }
};

const ALL_PLANET_KINDS: PlanetKind[] = ['gas', 'rock', 'ice', 'lava', 'banded'];

const SECTOR_PALETTES: Record<
  SectorThemeId,
  {
    bg: number;
    nebulaA: number;
    nebulaB: number;
    meteorTint: number;
    primaryKind: PlanetKind;
    secondaryKind: PlanetKind;
  }
> = {
  deepSpace: {
    bg: 0x050814,
    nebulaA: 0x312e81,
    nebulaB: 0x0c4a6e,
    meteorTint: 0x7dd3fc,
    primaryKind: 'gas',
    secondaryKind: 'rock'
  },
  nebulaSector: {
    bg: 0x0c061c,
    nebulaA: 0x7e22ce,
    nebulaB: 0x1d4ed8,
    meteorTint: 0xf0abfc,
    primaryKind: 'banded',
    secondaryKind: 'ice'
  },
  asteroidBelt: {
    bg: 0x0b0d12,
    nebulaA: 0x475569,
    nebulaB: 0x78350f,
    meteorTint: 0xfbbf24,
    primaryKind: 'rock',
    secondaryKind: 'lava'
  },
  frozenPlanet: {
    bg: 0x051322,
    nebulaA: 0x0284c7,
    nebulaB: 0x155e75,
    meteorTint: 0xa5f3fc,
    primaryKind: 'ice',
    secondaryKind: 'gas'
  },
  solarFrontier: {
    bg: 0x180707,
    nebulaA: 0xc2410c,
    nebulaB: 0x991b1b,
    meteorTint: 0xfde047,
    primaryKind: 'lava',
    secondaryKind: 'rock'
  },
  unknownSector: {
    bg: 0x070c16,
    nebulaA: 0x0f766e,
    nebulaB: 0x6b21a8,
    meteorTint: 0x5eead4,
    primaryKind: 'banded',
    secondaryKind: 'gas'
  }
};

export class BackgroundRenderer {
  private width: number;
  private height: number;
  private readonly bgRect: Phaser.GameObjects.Rectangle;
  private readonly nebulaOne: Phaser.GameObjects.Sprite;
  private readonly nebulaTwo: Phaser.GameObjects.Sprite;
  private readonly staticStars: StaticStar[] = [];
  private readonly planets: CelestialBody[] = [];
  private readonly meteors: DistantMeteor[] = [];

  private currentTheme: SectorThemeId = 'deepSpace';
  private elapsedSec = 0;
  private meteorSpawnTimerSec = 1.6;

  constructor(scene: Phaser.Scene, width: number, height: number) {
    this.width = width;
    this.height = height;

    this.bgRect = scene.add
      .rectangle(width / 2, height / 2, width, height, 0x050814)
      .setDepth(-30);

    // Subtle dithered nebula clouds
    this.nebulaOne = scene.add
      .sprite(width * 0.24, height * 0.28, 'nebula_pixel')
      .setScale(2.4)
      .setTint(0x312e81)
      .setAlpha(0.46)
      .setDepth(-28);

    this.nebulaTwo = scene.add
      .sprite(width * 0.78, height * 0.68, 'nebula_pixel')
      .setScale(2.1)
      .setFlipX(true)
      .setTint(0x0c4a6e)
      .setAlpha(0.42)
      .setDepth(-27);

    // Slow deep-space star drift. The stars never blink and stay dim, so a
    // moving star can not be mistaken for an enemy bullet.
    const starColors = [0xcbd5e1, 0x94a3b8, 0xbae6fd, 0xd8b4fe];
    for (let i = 0; i < 68; i++) {
      const normX = Math.random();
      const normY = Math.random();
      const size = i % 4 === 0 ? 2 : 1;
      const alpha = i % 4 === 0 ? 0.38 : 0.24;
      const color = starColors[i % starColors.length];
      const speed = 7 + Math.random() * 15;
      const rect = scene.add
        .rectangle(Math.round(normX * width), Math.round(normY * height), size, size, color, alpha)
        .setDepth(-29);
      this.staticStars.push({ rect, normX, normY, speed });
    }

    // Two distinct slowly-rotating planets with different looks, speeds, and behaviors
    const p1 = this.createPlanetBody(scene, 'gas', width * 0.78, height * 0.22, -25, 1, false);
    const p2 = this.createPlanetBody(scene, 'rock', width * 0.2, height * 0.64, -26, -1, true);
    this.planets.push(p1, p2);

    // Pool of distant flying & vanishing shooting meteors
    for (let i = 0; i < 5; i++) {
      const sprite = scene.add
        .sprite(-100, -100, 'bg_meteor')
        .setDepth(-23)
        .setVisible(false);
      this.meteors.push({
        sprite,
        active: false,
        vx: 0,
        vy: 0,
        lifeSec: 0,
        maxLifeSec: 0.8
      });
    }
  }

  private createPlanetBody(
    scene: Phaser.Scene,
    kind: PlanetKind,
    x: number,
    y: number,
    depth: number,
    rotateDir: 1 | -1,
    withMoonlet: boolean
  ): CelestialBody {
    const cfg = PLANET_BEHAVIORS[kind];
    const startFrame = Phaser.Math.Between(0, 7);
    const sprite = scene.add
      .sprite(x, y, `planet_${kind}_${startFrame}`)
      .setScale(cfg.scale)
      .setAlpha(cfg.alpha)
      .setDepth(depth);

    const orbitMoon = withMoonlet
      ? scene.add.rectangle(x + 28, y, 4, 4, 0xe2e8f0, 0.7).setDepth(depth + 1)
      : undefined;

    return {
      sprite,
      kind,
      frame: startFrame,
      frameTimerSec: 0,
      rotateStepSec: cfg.rotateStepSec,
      rotateDir,
      driftY: cfg.driftY,
      driftX: cfg.driftX,
      swayAmp: cfg.swayAmp,
      swayFreq: Phaser.Math.FloatBetween(0.14, 0.24),
      baseX: x,
      orbitMoon,
      orbitAngle: Phaser.Math.FloatBetween(0, Math.PI * 2)
    };
  }

  private assignPlanetKind(body: CelestialBody, kind: PlanetKind): void {
    const cfg = PLANET_BEHAVIORS[kind];
    body.kind = kind;
    body.rotateStepSec = cfg.rotateStepSec;
    body.driftY = cfg.driftY;
    body.driftX = cfg.driftX;
    body.swayAmp = cfg.swayAmp;
    body.sprite.setTexture(`planet_${kind}_${body.frame}`);
    body.sprite.setScale(cfg.scale);
    body.sprite.setAlpha(cfg.alpha);
    if (body.orbitMoon) {
      body.orbitMoon.setVisible(kind === 'banded' || kind === 'ice');
    }
  }

  public resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.bgRect.setPosition(width / 2, height / 2);
    this.bgRect.setSize(width, height);

    for (let i = 0; i < this.staticStars.length; i++) {
      const s = this.staticStars[i];
      s.rect.setPosition(Math.round(s.normX * width), Math.round(s.normY * height));
    }

    for (const p of this.planets) {
      p.baseX = Phaser.Math.Clamp(p.baseX, 42, Math.max(46, width - 42));
      p.sprite.x = Phaser.Math.Clamp(p.sprite.x, 42, Math.max(46, width - 42));
    }
  }

  public setTheme(theme: SectorThemeId): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    const p = SECTOR_PALETTES[theme];
    this.bgRect.setFillStyle(p.bg, 1);
    this.nebulaOne.setTint(p.nebulaA);
    this.nebulaTwo.setTint(p.nebulaB);
    if (this.planets[0]) this.assignPlanetKind(this.planets[0], p.primaryKind);
    if (this.planets[1]) this.assignPlanetKind(this.planets[1], p.secondaryKind);
  }

  private spawnDistantMeteor(): void {
    const slot = this.meteors.find((m) => !m.active);
    if (!slot) return;

    const palette = SECTOR_PALETTES[this.currentTheme];
    const fromLeft = Math.random() < 0.58;
    const startX = fromLeft
      ? Phaser.Math.Between(-10, Math.round(this.width * 0.65))
      : Phaser.Math.Between(Math.round(this.width * 0.35), this.width + 10);
    const startY = Phaser.Math.Between(-10, Math.round(this.height * 0.55));
    const speed = Phaser.Math.Between(270, 460);

    slot.active = true;
    slot.vx = (fromLeft ? 1 : -1) * speed * 0.72;
    slot.vy = speed * 0.72;
    slot.lifeSec = 0;
    slot.maxLifeSec = Phaser.Math.FloatBetween(0.55, 1.0);

    slot.sprite
      .setPosition(startX, startY)
      .setFlipX(!fromLeft)
      .setScale(Phaser.Math.FloatBetween(0.7, 1.2))
      .setTint(palette.meteorTint)
      .setAlpha(0.1)
      .setVisible(true);
  }

  public update(dtSec: number, speedMultiplier = 1): void {
    const mult = Math.max(0.4, speedMultiplier);
    this.elapsedSec += dtSec;

    // 1. Really slow, varied rotation & drift for each distinct planet
    for (let i = 0; i < this.planets.length; i++) {
      const p = this.planets[i];
      p.frameTimerSec += dtSec;
      if (p.frameTimerSec >= p.rotateStepSec) {
        p.frameTimerSec = 0;
        p.frame = (p.frame + p.rotateDir + 8) % 8;
        p.sprite.setTexture(`planet_${p.kind}_${p.frame}`);
      }

      p.sprite.y += p.driftY * mult * dtSec;
      p.baseX += p.driftX * dtSec;
      p.sprite.x = p.baseX + Math.sin(this.elapsedSec * p.swayFreq) * p.swayAmp;

      // Subtle orbiting tiny moonlet on select planets
      if (p.orbitMoon && p.orbitMoon.visible) {
        p.orbitAngle += dtSec * 0.35;
        p.orbitMoon.setPosition(
          p.sprite.x + Math.cos(p.orbitAngle) * 34,
          p.sprite.y + Math.sin(p.orbitAngle) * 12
        );
      }

      // Wrap off bottom with a different planet archetype so every planet feels unique
      if (p.sprite.y > this.height + 90) {
        p.sprite.y = -90;
        p.baseX = Phaser.Math.Between(56, Math.max(60, this.width - 56));
        p.sprite.x = p.baseX;
        const otherKind = this.planets[1 - i]?.kind;
        const candidates = ALL_PLANET_KINDS.filter((k) => k !== p.kind && k !== otherKind);
        const nextKind =
          candidates[Phaser.Math.Between(0, Math.max(0, candidates.length - 1))] ?? 'gas';
        this.assignPlanetKind(p, nextKind);
      }
    }

    // 1b. The map itself drifts: every star slides down and wraps at the top.
    for (let i = 0; i < this.staticStars.length; i++) {
      const s = this.staticStars[i];
      s.rect.y += s.speed * mult * dtSec;
      if (s.rect.y > this.height + 2) {
        s.rect.y = -2;
        s.normX = Math.random();
        s.rect.x = Math.round(s.normX * this.width);
      }
      s.normY = s.rect.y / this.height;
    }

    // 2. Distant flying & vanishing shooting meteors
    this.meteorSpawnTimerSec -= dtSec;
    if (this.meteorSpawnTimerSec <= 0) {
      this.meteorSpawnTimerSec = Phaser.Math.FloatBetween(1.2, 2.8);
      this.spawnDistantMeteor();
    }

    for (let i = 0; i < this.meteors.length; i++) {
      const m = this.meteors[i];
      if (!m.active) continue;
      m.lifeSec += dtSec;
      if (m.lifeSec >= m.maxLifeSec) {
        m.active = false;
        m.sprite.setVisible(false);
        continue;
      }
      m.sprite.x += m.vx * dtSec;
      m.sprite.y += m.vy * dtSec;
      const t = m.lifeSec / m.maxLifeSec;
      const alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      m.sprite.setAlpha(alpha * 0.78);
    }

    // 3. Slow nebula cloud drift
    this.nebulaOne.y += 6 * mult * dtSec;
    if (this.nebulaOne.y > this.height + 220) {
      this.nebulaOne.y = -220;
    }

    this.nebulaTwo.y += 9 * mult * dtSec;
    if (this.nebulaTwo.y > this.height + 220) {
      this.nebulaTwo.y = -220;
    }
  }
}
