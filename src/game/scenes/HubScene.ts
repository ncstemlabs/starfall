import Phaser from 'phaser';
import { soundEngine } from '../../audio/soundEngine';
import { getSectorForWave } from '../../config/balance';
import { getCosmeticById } from '../../data/cosmetics';
import { getShipById } from '../../data/ships';
import { saveManager } from '../../storage/saveManager';
import { HubController } from '../../ui/HubController';
import { IntroScreen } from '../../ui/IntroScreen';
import { getModeDef } from '../../data/modes';
import { getShipCosmeticTextureKey } from '../art/pixelTextures';
import { getTrailById } from '../../data/trails';
import { BackgroundRenderer } from '../systems/BackgroundRenderer';

/** The cinematic opening plays once per page load. */
let introSeen = false;

export class HubScene extends Phaser.Scene {
  private bg!: BackgroundRenderer;
  private previewShip!: Phaser.GameObjects.Sprite;
  private previewThruster!: Phaser.GameObjects.Sprite;
  private hangarPadOuter!: Phaser.GameObjects.Ellipse;
  private hangarPadInner!: Phaser.GameObjects.Ellipse;
  private ui!: HubController;
  private thrusterAnimMs = 0;
  private thrusterFrame = 0;
  private readonly thumbCache = new Map<string, string | null>();
  private intro: IntroScreen | null = null;

  constructor() {
    super({ key: 'HubScene' });
  }

  public create(): void {
    const { width, height } = this.scale;
    saveManager.ensureDailyFresh();
    const state = saveManager.getState();
    this.cameras.main.fadeIn(200, 2, 4, 14);
    soundEngine.configure(state.settings);
    soundEngine.setMusicMode('hub');

    const sector = getSectorForWave(state.stats.highestWave);
    this.bg = new BackgroundRenderer(this, width, height);
    this.bg.setTheme(sector);

    const padX = width * 0.5;
    const padY = height * 0.82;
    this.hangarPadOuter = this.add
      .ellipse(padX, padY + 34, 146, 34, 0x0ea5e9, 0.14)
      .setStrokeStyle(2, 0x38bdf8, 0.78)
      .setDepth(2);

    this.hangarPadInner = this.add
      .ellipse(padX, padY + 34, 92, 20, 0x38bdf8, 0.18)
      .setStrokeStyle(1, 0xbae6fd, 0.9)
      .setDepth(3);

    const shipCfg = getShipById(state.selectedShipId);
    const cosCfg = getCosmeticById(state.selectedCosmeticId);
    const trailCfg = getTrailById(state.selectedTrailId);
    const shipTexKey = getShipCosmeticTextureKey(this, shipCfg, cosCfg);

    this.previewThruster = this.add
      .sprite(padX, padY + 40, 'thruster_0')
      .setOrigin(0.5, 0.12)
      .setTint(parseInt(trailCfg.color.replace('#', ''), 16))
      .setScale(1.7 * trailCfg.size, 1.7 * trailCfg.length)
      .setDepth(4);

    this.previewShip = this.add
      .sprite(padX, padY, shipTexKey)
      .setScale(1.7)
      .setDepth(5);

    this.ui = new HubController(
      () => {
        this.playLaunch(getModeDef('classic').accent, () => this.scene.start('GameScene', { mode: 'classic' }));
      },
      (training) => {
        this.playLaunch(getModeDef('training').accent, () =>
          this.scene.start('GameScene', { mode: 'training', training })
        );
      },
      (key) => this.textureDataUrl(key),
      (shipId, cosmeticId) => {
        const ship = getShipById(shipId);
        const cosmetic = getCosmeticById(cosmeticId);
        const key = getShipCosmeticTextureKey(this, ship, cosmetic);
        return this.textureDataUrl(key);
      },
      (mode, adventure) => {
        const launch = (): void => {
          if (mode === 'adventure' && adventure) {
            this.scene.start('GameScene', { mode: 'adventure', adventure });
          } else {
            this.scene.start('GameScene', { mode });
          }
        };
        this.playLaunch(getModeDef(mode).accent, launch);
      }
    );
    this.ui.mount();

    if (!introSeen) {
      introSeen = true;
      this.intro = new IntroScreen({
        onComplete: () => {
          this.intro = null;
          this.ui?.openModeSelect();
        }
      });
      this.intro.mount();
    }

    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.bg?.resize(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', onResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', onResize);
      this.intro?.unmount();
      this.intro = null;
      this.ui.unmount();
    });
  }

  /** Ship-fly-away transition before a mode starts. */
  private playLaunch(accent: string, done: () => void): void {
    const overlay = document.createElement('div');
    overlay.className = 'launch-fx is-on';
    overlay.style.setProperty('--launch-accent', accent);
    overlay.innerHTML =
      '<div class="launch-flash"></div><div class="launch-streak"></div><div class="launch-ship"></div>';
    const state = saveManager.getState();
    const ship = getShipById(state.selectedShipId);
    const cosmetic = getCosmeticById(state.selectedCosmeticId);
    const art = this.textureDataUrl(getShipCosmeticTextureKey(this, ship, cosmetic));
    if (art) {
      const el = overlay.querySelector<HTMLElement>('.launch-ship');
      if (el) {
        el.classList.add('has-art');
        el.style.backgroundImage = `url(${art})`;
        el.style.setProperty('--launch-accent', accent);
      }
    }
    document.body.appendChild(overlay);
    window.setTimeout(() => {
      done();
      window.setTimeout(() => overlay.remove(), 320);
    }, 620);
  }

  /** Exports a generated pixel texture as a PNG data URL for Codex/shop thumbnails. */
  private textureDataUrl(key: string): string | null {
    if (this.thumbCache.has(key)) return this.thumbCache.get(key) ?? null;
    try {
      const texture = this.textures.get(key);
      if (!texture || texture.key === '__MISSING') return null;
      const source = texture.getSourceImage() as CanvasImageSource & {
        width?: number;
        height?: number;
      };
      const width = source.width || 96;
      const height = source.height || 96;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(source, 0, 0, width, height);
      const url = canvas.toDataURL('image/png');
      this.thumbCache.set(key, url);
      return url;
    } catch {
      this.thumbCache.set(key, null);
      return null;
    }
  }

  public update(_time: number, delta: number): void {
    const dtMs = Math.min(delta, 50);
    const dtSec = dtMs / 1000;
    const state = saveManager.getState();

    this.bg.update(dtSec, 0.75);

    const cx = this.scale.width * 0.5;
    const baseY = this.scale.height * 0.82;
    const bob = Math.sin(this.time.now * 0.0032) * 5;

    // The hub stays clean: the ship only appears in the intro and briefings.
    const hangarOpen = false;
    this.previewShip?.setVisible(hangarOpen);
    this.previewThruster?.setVisible(hangarOpen);
    this.hangarPadOuter?.setVisible(hangarOpen);
    this.hangarPadInner?.setVisible(hangarOpen);

    if (this.previewShip && this.previewShip.active) {
      const shipCfg = getShipById(state.selectedShipId);
      const cosCfg = getCosmeticById(this.ui?.getPreviewCosmeticId() ?? state.selectedCosmeticId);
      const trailCfg = getTrailById(state.selectedTrailId);
      const texKey = getShipCosmeticTextureKey(this, shipCfg, cosCfg);
      if (this.previewShip.texture.key !== texKey) {
        this.previewShip.setTexture(texKey);
      }
      this.previewShip.clearTint();
      this.previewShip.setPosition(cx, baseY + bob);

      if (this.previewThruster && this.previewThruster.active) {
        this.thrusterAnimMs += dtMs;
        if (this.thrusterAnimMs >= 95) {
          this.thrusterAnimMs = 0;
          this.thrusterFrame = 1 - this.thrusterFrame;
          this.previewThruster.setTexture(this.thrusterFrame === 0 ? 'thruster_0' : 'thruster_1');
        }
        this.previewThruster.setTint(parseInt(trailCfg.color.replace('#', ''), 16));
        this.previewThruster.setScale(
          this.previewThruster.scaleX,
          1.7 * trailCfg.length
        );
        this.previewThruster.setPosition(cx, baseY + bob + 30);
      }
    }

    const pulse = 1 + Math.sin(this.time.now * 0.004) * 0.05;
    if (this.hangarPadOuter && this.hangarPadOuter.active) {
      this.hangarPadOuter.setPosition(cx, baseY + 34);
      this.hangarPadOuter.setScale(pulse);
    }
    if (this.hangarPadInner && this.hangarPadInner.active) {
      this.hangarPadInner.setPosition(cx, baseY + 34);
      this.hangarPadInner.setScale(1 / pulse);
    }
  }
}
