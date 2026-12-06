import Phaser from 'phaser';
import { soundEngine } from '../../audio/soundEngine';
import { saveManager } from '../../storage/saveManager';
import { generateAllPixelTextures } from '../art/pixelTextures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public create(): void {
    const state = saveManager.getState();
    soundEngine.configure(state.settings);
    generateAllPixelTextures(this);
    this.scene.start('HubScene');
  }
}
