import Phaser from 'phaser';
import { soundEngine } from '../../audio/soundEngine';
import { getSectorForWave } from '../../config/balance';
import { getCosmeticById } from '../../data/cosmetics';
import { getShipById } from '../../data/ships';
import { saveManager } from '../../storage/saveManager';
import { HubController } from '../../ui/HubController';
import { getShipCosmeticTextureKey } from '../art/pixelTextures';
import { BackgroundRenderer } from '../systems/BackgroundRenderer';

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
    const padY = height * 0.22;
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
    const shipTexKey = getShipCosmeticTextureKey(this, shipCfg, cosCfg);

    this.previewThruster = this.add
      .sprite(padX, padY + 40, 'thruster_0')
      .setScale(1.7)
      .setTint(parseInt(cosCfg.trailColor.replace('#', ''), 16))
      .setDepth(4);

    this.previewShip = this.add
      .sprite(padX, padY, shipTexKey)
      .setScale(1.7)
      .setDepth(5);

    this.ui = new HubController(
      () => {
        this.scene.start('GameScene', { mode: 'classic' });
      },
      (training) => {
        this.scene.start('GameScene', { mode: 'training', training });
      },
      (key) => this.textureDataUrl(key),
      (shipId, cosmeticId) => {
        const ship = getShipById(shipId);
        const cosmetic = getCosmeticById(cosmeticId);
        const key = getShipCosmeticTextureKey(this, ship, cosmetic);
        return this.textureDataUrl(key);
      }
    );
    this.ui.mount();

    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.bg?.resize(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', onResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', onResize);
      this.ui.unmount();
    });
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
    const baseY = this.scale.height * 0.22;
    const bob = Math.sin(this.time.now * 0.0032) * 5;

    if (this.previewShip && this.previewShip.active) {
      const shipCfg = getShipById(state.selectedShipId);
      const cosCfg = getCosmeticById(this.ui?.getPreviewCosmeticId() ?? state.selectedCosmeticId);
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
        this.previewThruster.setTint(parseInt(cosCfg.trailColor.replace('#', ''), 16));
        this.previewThruster.setPosition(cx, baseY + bob + 40);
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
