import Phaser from 'phaser';
import { soundEngine } from '../../audio/soundEngine';
import { getSectorForWave } from '../../config/balance';
import { getCosmeticById } from '../../data/cosmetics';
import { getShipById } from '../../data/ships';
import { saveManager } from '../../storage/saveManager';
import { HubController } from '../../ui/HubController';
import { BackgroundRenderer } from '../systems/BackgroundRenderer';

export class HubScene extends Phaser.Scene {
  private bg!: BackgroundRenderer;
  private previewShip!: Phaser.GameObjects.Sprite;
  private hangarPad!: Phaser.GameObjects.Ellipse;
  private ui!: HubController;

  constructor() {
    super({ key: 'HubScene' });
  }

  public create(): void {
    const { width, height } = this.scale;
    const state = saveManager.getState();
    soundEngine.configure(state.settings);
    soundEngine.setMusicMode('hub');

    const sector = getSectorForWave(state.stats.highestWave);
    this.bg = new BackgroundRenderer(this, width, height);
    this.bg.setTheme(sector);

    const padX = width * 0.5;
    const padY = height * 0.44;
    this.hangarPad = this.add
      .ellipse(padX, padY + 28, 130, 34, 0x0ea5e9, 0.22)
      .setStrokeStyle(2, 0x38bdf8, 0.7)
      .setDepth(2);

    const shipCfg = getShipById(state.selectedShipId);
    const cosCfg = getCosmeticById(state.selectedCosmeticId);
    this.previewShip = this.add
      .sprite(padX, padY, `ship_${shipCfg.id}`)
      .setScale(2.1)
      .setTint(parseInt(cosCfg.hullColor.replace('#', ''), 16))
      .setDepth(5);

    this.ui = new HubController(() => {
      this.scene.start('GameScene');
    });
    this.ui.mount();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ui.unmount();
    });
  }

  public update(_time: number, delta: number): void {
    const dtMs = Math.min(delta, 50);
    const dtSec = dtMs / 1000;
    const state = saveManager.getState();

    this.bg.update(dtSec, 0.75);

    if (this.previewShip && this.previewShip.active) {
      const shipCfg = getShipById(state.selectedShipId);
      const cosCfg = getCosmeticById(state.selectedCosmeticId);
      const texKey = `ship_${shipCfg.id}`;
      if (this.previewShip.texture.key !== texKey) {
        this.previewShip.setTexture(texKey);
      }
      this.previewShip.setTint(parseInt(cosCfg.hullColor.replace('#', ''), 16));
      this.previewShip.y = this.scale.height * 0.44 + Math.sin(this.time.now * 0.0032) * 7;
    }

    if (this.hangarPad && this.hangarPad.active) {
      this.hangarPad.setPosition(this.scale.width * 0.5, this.scale.height * 0.44 + 28);
    }
  }
}
