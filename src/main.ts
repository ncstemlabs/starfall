import Phaser from 'phaser';
import './styles/main.css';
import { BootScene } from './game/scenes/BootScene';
import { GameScene } from './game/scenes/GameScene';
import { HubScene } from './game/scenes/HubScene';
import { saveManager } from './storage/saveManager';

const initialState = saveManager.getState();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#050814',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: window.innerWidth,
    height: window.innerHeight
  },
  render: {
    pixelArt: initialState.settings.pixelScaleMode === 'sharp',
    antialias: initialState.settings.pixelScaleMode !== 'sharp',
    roundPixels: true
  },
  scene: [BootScene, HubScene, GameScene]
};

new Phaser.Game(config);
