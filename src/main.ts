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

/**
 * Sets the height of the part of the page the user can actually see.
 *
 * iPhone Safari puts the URL box over the layout viewport, and 100vh/100%
 * include that hidden strip. visualViewport.height excludes it, so the cabinet
 * never slides under the top box or the bottom bar.
 */
function syncViewportHeight(): void {
  const vv = window.visualViewport;
  const height = Math.max(240, Math.round(vv?.height ?? window.innerHeight));
  document.documentElement.style.setProperty('--app-h', `${height}px`);
}

/** Keeps the Phaser canvas matched to the DOM frame after any resize. */
function resizeGame(): void {
  syncViewportHeight();
  const w = Math.max(240, Math.round(container?.clientWidth || window.innerWidth));
  const h = Math.max(400, Math.round(container?.clientHeight || window.innerHeight));
  if (w > 0 && h > 0 && (game.scale.width !== w || game.scale.height !== h)) {
    game.scale.resize(w, h);
  }
}

syncViewportHeight();

// A home-screen launch is already edge-to-edge. The class lets CSS know.
const standaloneQuery = window.matchMedia('(display-mode: standalone)');
const syncStandalone = (): void => {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  document.documentElement.classList.toggle(
    'is-standalone',
    standaloneQuery.matches || nav.standalone === true
  );
};
syncStandalone();
standaloneQuery.addEventListener?.('change', syncStandalone);

if (container && typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(resizeGame);
  ro.observe(container);
}

// Fullscreen and mobile browser chrome change the viewport without a DOM resize.
window.addEventListener('resize', resizeGame);
window.addEventListener('orientationchange', () => window.setTimeout(resizeGame, 120));
document.addEventListener('fullscreenchange', () => window.setTimeout(resizeGame, 60));
document.addEventListener('webkitfullscreenchange', () => window.setTimeout(resizeGame, 60));
// The immersive CSS fullscreen (iPhone and other browsers without the API)
// changes the viewport without a window resize event.
window.addEventListener('starfall-fullscreenchange', () => window.setTimeout(resizeGame, 80));
window.visualViewport?.addEventListener('resize', resizeGame);
window.visualViewport?.addEventListener('scroll', syncViewportHeight);
