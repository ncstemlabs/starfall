import Phaser from 'phaser';
import './styles/main.css';
import { BootScene } from './game/scenes/BootScene';
import { GameScene } from './game/scenes/GameScene';
import { HubScene } from './game/scenes/HubScene';
import { saveManager } from './storage/saveManager';

const initialState = saveManager.getState();
const container = document.getElementById('game-container');
const initW = Math.max(240, container?.clientWidth || Math.round(window.innerHeight * (9 / 16)));
const initH = Math.max(400, container?.clientHeight || window.innerHeight);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#050814',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: initW,
    height: initH
  },
  render: {
    pixelArt: initialState.settings.pixelScaleMode === 'sharp',
    antialias: initialState.settings.pixelScaleMode !== 'sharp',
    roundPixels: true
  },
  input: {
    activePointers: 3
  },
  scene: [BootScene, HubScene, GameScene]
};

const game = new Phaser.Game(config);

// Expose the running game so automated tests and the console can inspect scenes.
(window as unknown as { game?: Phaser.Game }).game = game;

if (container && typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => {
    const w = Math.max(240, Math.round(container.clientWidth));
    const h = Math.max(400, Math.round(container.clientHeight));
    if (w > 0 && h > 0 && (game.scale.width !== w || game.scale.height !== h)) {
      game.scale.resize(w, h);
    }
  });
  ro.observe(container);
}
