import Phaser from 'phaser';
import { BOSSES } from '../../data/bosses';
import { ENEMY_LIST } from '../../data/enemies';
import { SHIPS } from '../../data/ships';
import { CosmeticPalette, ShipConfig } from '../../types/game';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToInt(r: number, g: number, b: number): number {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return (cr << 16) | (cg << 8) | cb;
}

function shadeHex(hex: string, factor: number): number {
  const [r, g, b] = hexToRgb(hex);
  if (factor >= 1) {
    const t = Math.min(1, factor - 1);
    return rgbToInt(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t);
  }
  return rgbToInt(r * factor, g * factor, b * factor);
}

function hexToInt(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

function drawPixelGrid(
  scene: Phaser.Scene,
  key: string,
  grid: string[],
  palette: Record<string, number>,
  pixelSize: number
): void {
  if (scene.textures.exists(key)) return;
  const rows = grid.length;
  const cols = Math.max(1, ...grid.map((row) => row.length));
  const g = scene.make.graphics({ x: 0, y: 0 }, false);

  for (let y = 0; y < rows; y++) {
    const row = grid[y];
    // Center shorter rows so asymmetrical grids keep a straight silhouette.
    const offset = Math.floor((cols - row.length) / 2);
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const colorInt = palette[ch];
      if (colorInt === undefined) continue;
      g.fillStyle(colorInt, 1);
      g.fillRect((offset + x) * pixelSize, y * pixelSize, pixelSize, pixelSize);
    }
  }

  g.generateTexture(key, cols * pixelSize, rows * pixelSize);
  g.destroy();
}

function generateDitheredNebula(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const size = 48;
  const px = 4;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - cx) / (size * 0.48);
      const dy = (y - cy) / (size * 0.42);
      const wave =
        Math.sin(x * 0.25) * 0.12 +
        Math.cos(y * 0.22 + x * 0.1) * 0.12;
      const d = Math.hypot(dx, dy) + wave;

      if (d < 0.45) {
        g.fillStyle(0xffffff, 0.34);
        g.fillRect(x * px, y * px, px, px);
      } else if (d < 0.72) {
        if ((x + y) % 2 === 0) {
          g.fillStyle(0xffffff, 0.24);
          g.fillRect(x * px, y * px, px, px);
        }
      } else if (d < 0.94) {
        if (x % 2 === 0 && y % 2 === 0) {
          g.fillStyle(0xffffff, 0.14);
          g.fillRect(x * px, y * px, px, px);
        }
      }
    }
  }

  g.generateTexture(key, size * px, size * px);
  g.destroy();
}

type PlanetStyle = 'gas' | 'rock' | 'ice' | 'lava' | 'banded';

function generatePixelPlanetFrame(
  scene: Phaser.Scene,
  key: string,
  style: PlanetStyle,
  phase: number
): void {
  if (scene.textures.exists(key)) return;
  const ringed = style === 'gas';
  const cols = ringed ? 58 : 38;
  const rows = 38;
  const px = 2;
  const cx = cols / 2;
  const cy = rows / 2;
  const r = style === 'rock' ? 11.5 : style === 'banded' ? 14.5 : 13.5;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);

  // Back ring half (for ringed gas giant only)
  if (ringed) {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const rx = (x - cx) / 26;
        const ry = (y - cy + 1) / 5.5;
        const rd = Math.hypot(rx, ry);
        if (rd >= 0.7 && rd <= 1.0 && y < cy) {
          const band = rd > 0.86 ? 0xe2e8f0 : rd > 0.78 ? 0x94a3b8 : 0x64748b;
          g.fillStyle(band, (x + y) % 2 === 0 ? 0.52 : 0.28);
          g.fillRect(x * px, y * px, px, px);
        }
      }
    }
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > r) continue;

      const nx = dx / r;
      const ny = dy / r;
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      const lon = Math.atan2(nx, nz) + phase;
      const lat = Math.asin(Math.max(-1, Math.min(1, ny)));
      const light = -nx * 0.62 - ny * 0.44 + nz * 0.36;

      let col = 0x1e293b;
      let alpha = 0.88;

      if (style === 'gas') {
        const stripe = Math.sin(lat * 9.0) * 0.25;
        const spot = Math.hypot((Math.sin(lon - 0.5)) * 1.4, lat - 0.22) < 0.25 ? 0.32 : 0;
        const shade = light + stripe + spot;
        if (shade > 0.56) col = 0xe0f2fe;
        else if (shade > 0.24) col = (x + y) % 2 === 0 ? 0x7dd3fc : 0x38bdf8;
        else if (shade > -0.1) col = (x + y) % 2 === 0 ? 0x0284c7 : 0x0369a1;
        else col = 0x082f49;
      } else if (style === 'rock') {
        const c1 = Math.hypot(Math.sin(lon - 0.7), lat - 0.2) < 0.26;
        const c2 = Math.hypot(Math.sin(lon + 1.1), lat + 0.32) < 0.22;
        const c3 = Math.hypot(Math.sin(lon - 2.2), lat - 0.38) < 0.18;
        const craterDip = c1 || c2 || c3 ? -0.36 : 0;
        const shade = light + craterDip;
        if (shade > 0.5) col = 0xe2e8f0;
        else if (shade > 0.18) col = (x + y) % 2 === 0 ? 0x94a3b8 : 0x64748b;
        else if (shade > -0.16) col = (x + y) % 2 === 0 ? 0x475569 : 0x334155;
        else col = 0x0f172a;
      } else if (style === 'ice') {
        const polarCap = Math.abs(lat) > 0.85;
        const continent = Math.sin(lon * 2.4 + lat * 2.0) * Math.cos(lat * 3.1 - lon) > 0.28;
        if (polarCap) {
          col = light > -0.1 ? 0xf8fafc : 0x94a3b8;
        } else if (continent) {
          col = light > 0.2 ? 0x67e8f9 : light > -0.15 ? 0x06b6d4 : 0x155e75;
        } else {
          col = light > 0.3 ? 0x38bdf8 : light > -0.1 ? 0x0369a1 : 0x0c2444;
        }
      } else if (style === 'lava') {
        const fissure =
          Math.abs(Math.sin(lon * 3.2 + Math.sin(lat * 4.5) * 0.9)) < 0.14 &&
          Math.abs(lat) < 1.1;
        if (fissure) {
          col = light > 0 ? 0xfef08a : 0xf97316;
          alpha = 0.95;
        } else if (light > 0.35) {
          col = (x + y) % 2 === 0 ? 0x7c2d12 : 0x451a03;
        } else {
          col = 0x1c1012;
        }
      } else {
        // Banded purple/amber nebula giant
        const bands = Math.sin(lat * 11 + Math.cos(lon * 2) * 0.4);
        if (light < -0.15) col = 0x1e1038;
        else if (bands > 0.45) col = 0xf5d0fe;
        else if (bands > 0) col = (x + y) % 2 === 0 ? 0xc084fc : 0x9333ea;
        else if (bands > -0.45) col = (x + y) % 2 === 0 ? 0x6b21a8 : 0x4c1d95;
        else col = 0x3b0764;
      }

      if (dist > r - 1.0 && light > 0.25) {
        col = style === 'lava' ? 0xfb923c : 0xe0f2fe;
      }

      g.fillStyle(col, alpha);
      g.fillRect(x * px, y * px, px, px);
    }
  }

  // Front ring half
  if (ringed) {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const rx = (x - cx) / 26;
        const ry = (y - cy + 1) / 5.5;
        const rd = Math.hypot(rx, ry);
        if (rd >= 0.7 && rd <= 1.0 && y >= cy) {
          const band = rd > 0.86 ? 0xf8fafc : rd > 0.78 ? 0xcbd5e1 : 0x94a3b8;
          g.fillStyle(band, (x + y) % 2 === 0 ? 0.78 : 0.45);
          g.fillRect(x * px, y * px, px, px);
        }
      }
    }
  }

  g.generateTexture(key, cols * px, rows * px);
  g.destroy();
}

function generateMeteorTexture(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const px = 2;
  // Diagonal shooting meteor streak (top-left tail to bottom-right blazing head)
  const pts: [number, number, number, number][] = [
    [0, 0, 0x38bdf8, 0.18],
    [1, 1, 0x38bdf8, 0.25],
    [2, 2, 0x7dd3fc, 0.35],
    [3, 3, 0x7dd3fc, 0.45],
    [4, 4, 0xbae6fd, 0.58],
    [5, 5, 0xbae6fd, 0.72],
    [6, 6, 0xfef08a, 0.85],
    [7, 7, 0xfef08a, 0.95],
    [8, 8, 0xffffff, 1],
    [9, 8, 0xffffff, 1],
    [8, 9, 0xffffff, 1],
    [9, 9, 0xfef08a, 1]
  ];
  for (const [x, y, col, alpha] of pts) {
    g.fillStyle(col, alpha);
    g.fillRect(x * px, y * px, px, px);
  }
  g.generateTexture(key, 11 * px, 11 * px);
  g.destroy();
}

export function getShipCosmeticTextureKey(
  scene: Phaser.Scene,
  ship: ShipConfig,
  cosmetic: CosmeticPalette
): string {
  if (cosmetic.id === 'default_cyan') {
    return `ship_${ship.id}`;
  }
  const key = `ship_${ship.id}_${cosmetic.id}`;
  if (!scene.textures.exists(key)) {
    const grid = SHIP_GRIDS[ship.id] ?? SHIP_GRIDS.vanguard;
    drawPixelGrid(
      scene,
      key,
      grid,
      {
        O: shadeHex(cosmetic.accentColor, 0.24),
        D: shadeHex(cosmetic.accentColor, 0.62),
        P: hexToInt(cosmetic.accentColor),
        H: shadeHex(cosmetic.accentColor, 1.38),
        A: hexToInt(cosmetic.hullColor),
        W: 0xffffff,
        G: hexToInt(cosmetic.projectileColor),
        E: hexToInt(cosmetic.trailColor),
        F: 0xfef08a
      },
      3
    );
  }
  return key;
}

// Distinct 16x16 90s arcade pixel-art silhouettes for each player ship
const SHIP_GRIDS: Record<string, string[]> = {
  vanguard: [
    '.......OO.......',
    '......OHHO......',
    '......OPHO......',
    '.....OOPPOO.....',
    '.....OPGGPO.....',
    '....OAPWWPAO....',
    '...OAPPGGPPAO...',
    '..OAOPPPPPPOAO..',
    '.OAPOPPPPPPOPAO.',
    'OAPPOOPDDPOOPPAO',
    'OAO.OAPDDPAO.OAO',
    'OO..OOD..DOO..OO',
    '....OEE..EEO....',
    '....OFE..EFO....',
    '.....OO..OO.....',
    '................'
  ],
  interceptor: [
    '.......OO.......',
    '......OHHO......',
    '......OPHO......',
    '......OPHO......',
    '.....OOGGOO.....',
    '.....OPWWPO.....',
    '....OAPGGPAO....',
    '..OOOOPPPPOOOO..',
    '.OAHPPPPPPHPAO..',
    'OAPPOOPPPPOOPAO.',
    'OAO..OPDDPO..OAO',
    'OO...OPDDPO...OO',
    '....OOE..EOO....',
    '.....OFEFO......',
    '......OOO.......',
    '................'
  ],
  bulwark: [
    '....OO....OO....',
    '...OAAO..OAAO...',
    '...OPHOOOOHPO...',
    '..OOPPHHHHPPOO..',
    '..OPPPGGGGPPPO..',
    '.OOPPPWWWWPPPOO.',
    'OAHPPPGGGGPPPHAO',
    'OAPPPPPPPPPPPPAO',
    'OAPPDDPPPPDDPPAO',
    'OAPPDDPPPPDDPPAO',
    'OADDDDDDDDDDDDAO',
    '.OODDOODDOODDOO.',
    '..OEEO.OO.OEEO..',
    '..OFEFO..OFEFO..',
    '...OOO....OOO...',
    '................'
  ],
  phantom: [
    '.......OO.......',
    '......OAAO......',
    '.....OHPPHO.....',
    '....OOPGGPOO....',
    '...OAPPWWPPAO...',
    '..OAPPPGGPPPAO..',
    '.OAHPPPPPPPPHAO.',
    'OAPPPPOOOOPPPPAO',
    'OAPPO.OPDO.OPPAO',
    'OAO...OPDO...OAO',
    'OAO..OOPPOO..OAO',
    '.OO..OEEOEO..OO.',
    '.....OF..FO.....',
    '......OOOO......',
    '................',
    '................'
  ],
  striker: [
    '.......OO.......',
    '......OAAO......',
    '......OHHO......',
    '..OO..OPPO..OO..',
    '.OAAO.OPPO.OAAO.',
    '.OPPOOPGGPOOPPO.',
    '.OPPPOPWWPOPPPO.',
    'OAHPPPGGGGPPPHAO',
    'OAPPPPPPPPPPPPAO',
    'OAPPDOPPPODPPPAO',
    '.OODDOOPDOODDOO.',
    '...OODDDDDDOO...',
    '...OEEO..OEEO...',
    '...OFE....EFO...',
    '....OO....OO....',
    '................'
  ],
  nova: [
    '.......OO.......',
    '..OO..OHHO..OO..',
    '.OAAO.OPHO.OAAO.',
    '.OPPOOOPPOOOPPO.',
    'OAPPPOPGGPOPPPAO',
    'OAHPPOPWWPOPPHAO',
    'OAPPPPGGGGPPPPAO',
    'OAPPPPPPPPPPPPAO',
    'OAPDDPPPPPPDDPAO',
    '.OODDOPDDPODDOO.',
    '..OO.OPDDPO.OO..',
    '....OEE..EEO....',
    '...OFEFOOFEFO...',
    '....OOO..OOO....',
    '................',
    '................'
  ],
  aegis: [
    '......OOOO......',
    '....OOHHHHOO....',
    '...OAPPPPPPAO...',
    '..OAPPGGGGPPAO..',
    '.OAHPPWWWWPPHAO.',
    'OAPPPPGGGGPPPPAO',
    'OAPPPPPPPPPPPPAO',
    'OAOPPPDDDDPPPOAO',
    'OAO.OOPPPPOO.OAO',
    'OAO..OPDDPO..OAO',
    '.OO.OOPDDPOO.OO.',
    '....OEE..EEO....',
    '....OFE..EFO....',
    '.....OO..OO.....',
    '................',
    '................'
  ],
  singularity: [
    '.......OO.......',
    '..OO..OAAO..OO..',
    '.OAAO.OHHO.OAAO.',
    '.OHPOOOPPOOOPHO.',
    '.OPPPOPGGPOPPPO.',
    'OAHPPOPWWPOPPHAO',
    'OAPPPPGGGGPPPPAO',
    'OAPPPPWWWWPPPPAO',
    'OAPPPPGDDGPPPPAO',
    'OAPPDOPPPODPPPAO',
    'OAO.OOPDDPOO.OAO',
    'OO..OEEOEEEO..OO',
    '...OFE.OF.EFO...',
    '....OO.OO.OO....',
    '................',
    '................'
  ],
  valkyrie: [
    '...OO......OO...',
    '..OAAO....OAAO..',
    '..OHHO....OHHO..',
    '..OPPOOOOOOPPO..',
    '.OAPPPGGGGPPPAO.',
    '.OAHPPWWWWPPHAO.',
    'OAPPPPGGGGPPPPAO',
    'OAPPOOPPPPOOPPAO',
    'OAO..OPDDPO..OAO',
    'OAO..OPDDPO..OAO',
    '.OO..OEEOEO..OO.',
    '.....OFEFO......',
    '......OOO.......',
    '................',
    '................',
    '................'
  ],
  tempest: [
    '.......OO.......',
    '......OHHO......',
    '.OO..OAPPAO..OO.',
    'OAAO.OPGGPO.OAAO',
    'OAPPOOPWWPOOPPAO',
    '.OAPPPPGGPPPPAO.',
    '..OAHPPPPPPPHAO.',
    '.OAPPPDDDDPPPAO.',
    'OAPPOOPPPPOOPPAO',
    'OAO..OPDDPO..OAO',
    '.OO..OEE.EEO.OO.',
    '.....OF...FO....',
    '......O...O.....',
    '................',
    '................',
    '................'
  ],
  reaper: [
    '.......OO.......',
    '......OAAO......',
    '.....OHPPHO.....',
    '.OO..OPGGPO..OO.',
    'OAAO.OPWWPO.OAAO',
    'OAPOOOPGGPOOOPAO',
    'OAPPPOOPPPOPPPAO',
    'OAPPO.OPDO.OPPAO',
    '.OAO..OPDO..OAO.',
    '..OO.OOPPOO.OO..',
    '.....OEE.EEO....',
    '......OFEFO.....',
    '.......OOO......',
    '................',
    '................',
    '................'
  ],
  titan: [
    '..OOO......OOO..',
    '.OAAAO.OO.OAAAO.',
    '.OHPPOOHHOOPPOHO'.slice(0, 16),
    'OAPPPPHHHHPPPPPO'.slice(0, 16),
    'OAPPPPGGGGPPPPAO',
    'OAHPPPWWWWPPPHAO',
    'OAPPPPGGGGPPPPAO',
    'OAPDDDDDDDDDDPAO',
    'OAPDDPPPPPPDDPAO',
    'OAPDDDDDDDDDDPAO',
    'OADDDDDDDDDDDDAO',
    '.OODDOODDOODDOO.',
    '..OEEO.OO.OEEO..',
    '..OFEFO..OFEFO..',
    '...OOO....OOO...',
    '................'
  ],
  hyperion: [
    '.......OO.......',
    '......OAAO......',
    '.....OAHHAO.....',
    '...OOOPGGPOOO...',
    '..OAAOPWWPOAAO..',
    '.OAPPOPGGPOPPAO.',
    'OAHPPOPPPPOPPHAO',
    'OAPPPPOOOOPPPPAO',
    'OAPPPDDDDDDPPPAO',
    '.OAPPOOPPPOPPAO.',
    '..OAO.OPDO.OAO..',
    '...OO.OEEO.OO...',
    '......OFEFO.....',
    '.......OOO......',
    '................',
    '................'
  ],
  celestial: [
    '.......OO.......',
    '......OWWO......',
    '.....OAHHAO.....',
    '.OO..OPGGPO..OO.',
    'OWWO.OPWWPO.OWWO',
    'OAHPOOPGGPOOPHAO',
    'OAPPPPWWWWPPPPAO',
    'OAPPPPGGGGPPPPAO',
    'OAHPPOPPPPOPPHAO',
    '.OAPPOOPPPOPPAO.',
    '..OAO.OPDO.OAO..',
    '..OO.OEEOEEO.OO.',
    '.....OF.OF.FO...',
    '......O.OO.O....',
    '................',
    '................'
  ],
  corsair: [
    '.......OO.......',
    '......OAAO......',
    '......OPPO......',
    '.....OPPPPO.....',
    '..OO.OPWPPO.OO..',
    '.OAAOOPPPPOOAAO.',
    'OAPPPPPPPPPPPPAO',
    'OAPPPWWGGWWPPPAO',
    '.OAPPPPPPPPPPAO.',
    '..OAPPPPPPPPAO..',
    '...OAPPPPPPAO...',
    '....OODPDDOO....',
    '.....OPPPO......',
    '......OOO.......',
    '.......O........',
    '................'
  ],
  warden: [
    '......OOOO......',
    '....OOPPPPOO....',
    '...OAPPPPPPPAO..',
    '..OAPPPPPPPPPAO.',
    '.OAPPPPPPPPPPPAO',
    'OAPPPPPPPPPPPPAO',
    'OAPPPWWGGWWPPPAO',
    'OAPPPPPPPPPPPPAO',
    '.OAPPPPPPPPPPPAO',
    '..OAPPPPPPPPPAO.',
    '...OAPPPPPPPAO..',
    '....OODPPDOO....',
    '.....OPPPPO.....',
    '......OOOO......',
    '................',
    '................'
  ]
};

// Distinct 14x14 / 16x16 pixel-art silhouettes for every enemy archetype
const ENEMY_GRIDS: Record<string, string[]> = {
  scout: [
    '..............',
    '.OO........OO.',
    'OAAO......OAAO',
    'OAPPO....OPPAO',
    '.OAPPO..OPPAO.',
    '..OAPPOOPPAO..',
    '...OPPPPPPO...',
    '...OPWGGWPO...',
    '....OPWWPO....',
    '....OODDOO....',
    '.....OPHO.....',
    '......OO......',
    '..............',
    '..............'
  ],
  fighter: [
    '..............',
    'OO..........OO',
    'OAO..OOOO..OAO',
    'OAPOOHHHHOOPAO',
    'OAPPPPPPPPPPAO',
    '.OAPPWGGWPPAO.',
    '.OAPPWWWWPPAO.',
    '..OAPPPPPPAO..',
    '..OODPDDPDOO..',
    '...OOPPPPOO...',
    '....OAPPAO....',
    '.....OAAO.....',
    '......OO......',
    '..............'
  ],
  swarm: [
    '............',
    '.OO......OO.',
    'OAAO.OO.OAAO',
    '.OAPOHHOPAO.',
    '..OPWWWWPO..',
    '..OPWGGWPO..',
    '...OPPPPO...',
    '..OAPDDPAO..',
    '.OAO.OO.OAO.',
    '.OO..OO..OO.',
    '............',
    '............'
  ],
  sniper: [
    '......OO......',
    '.....OAAO.....',
    '....OAPPAO....',
    '...OAPPPPAO...',
    '..OAPWGGWPAO..',
    '.OAHPPWWPPHAO.',
    'OAPPPPGPPPPPPO',
    'OAO.OOPPOO.OAO',
    'OO...OPPO...OO',
    '.....OPPO.....',
    '.....OAAO.....',
    '.....OAAO.....',
    '......OO......',
    '..............'
  ],
  bomber: [
    '....OOOOOO....',
    '..OOHHHHHHOO..',
    '.OAPPPPPPPPAO.',
    'OAPPPWGGWPPPAO',
    'OAPPPWWWWPPPAO',
    'OAPDDDDDDDDPAO',
    'OAPDDAAAAADPAO',
    'OAPDDAAAAADPAO',
    '.OAPPPPPPPPAO.',
    '.OODDOOOODDOO.',
    '..OAAO..OAAO..',
    '...OO....OO...',
    '..............',
    '..............'
  ],
  tank: [
    '...OOOOOOOOOO...',
    '..OOHHHHHHHHOO..',
    '.OAPPPPPPPPPPAO.',
    'OAPPPDDDDDDPPPAO',
    'OAPPDWGGGGWDPPAO',
    'OAPPDWWWWWWDPPAO',
    'OAPPPPPPPPPPPPAO',
    'OAPDDPPPPPPDDPAO',
    'OAPDDPAAAAPDDPAO',
    'OAPDDPAAAAPDDPAO',
    'OADDDDDDDDDDDDAO',
    '.OODDOOOOOODDOO.',
    '..OAAO....OAAO..',
    '..OAAO....OAAO..',
    '...OO......OO...',
    '................'
  ],
  elite: [
    '......OOOO......',
    '.OO..OAAAAO..OO.',
    'OAAOOHPPPPHOOAAO',
    'OAPPPPPPPPPPPPAO',
    'OAHPPWGGGGWPPHAO',
    '.OAPPWWWWWWPPAO.',
    '.OAPPPGGGGPPPAO.',
    '..OAPPPDDPPPAO..',
    '.OAO.OPPPPO.OAO.',
    'OAO..OAPPAO..OAO',
    'OAO...OAAO...OAO',
    '.OO...OAAO...OO.',
    '.......OO.......',
    '................',
    '................',
    '................'
  ],
  weaver: [
    '......OOOO......',
    '.....OHHHHO.....',
    '..OO.OPPPPO.OO..',
    '.OAAOOPPPPOOAAO.',
    '.OAPPPGGGGPPPAO.',
    '..OAPPPWWPPPAO..',
    '...OAPPPPPPAO...',
    '....OOGGGGOO....',
    '.....OAAAAO.....',
    '....OAPPPPAO....',
    '...OAPO..OPAO...',
    '..OAO......OAO..',
    '..OO........OO..',
    '................',
    '................',
    '................'
  ],
  lancer: [
    '.......OO.....',
    '......OAAO....',
    '.....OAHHAO...',
    '....OAPPPPAO..',
    '...OAPWGGWPAO.',
    '...OAPPPPPPAO.',
    '...OAPPPPGGPO.',
    '..OAPPPPPPPPAO',
    '..OAOPPDDPPOAO',
    '..OAO.OPPPOAO.',
    '..OO..OPPO.OO.',
    '......OAAO....',
    '.....OAPPAO...',
    '....OAAOOAAO..',
    '.....OO..OO...',
    '..............'
  ],
  sentinel: [
    '...OOOOOOOOOO...',
    '..OOHHHHHHHHOO..',
    '.OAPPPPPPPPPPAO.',
    'OAPPPPPPPPPPPPAO',
    'OAPPGGGGGGGGPPAO',
    'OAPPDDWWWWDPPPAO',
    'OAPPDWGGGWDPPPAO',
    'OAPPDWWWWWDPPPAO',
    'OAPPPPPPPPPPPPAO',
    'OAPDDPPPPPPDDPAO',
    '.OAPPPPPPPPPPAO.',
    '.OODDOOOODDOO...',
    '..OAO....OAO....',
    '..OAO....OAO....',
    '...OO.....OO....',
    '................'
  ],
  skirmisher: [
    '..............',
    '.OO........OO.',
    '.OAO......OAO.',
    '..OAO.OO.OAO..',
    '...OAPPPPAO...',
    '...OPWGGWPO...',
    '..OAPPPPPPAO..',
    '..OAO.OPPO.OAO',
    '..OO..OPPO..OO',
    '......OAAO....',
    '.......OO.....',
    '..............'
  ],
  artillery: [
    '..............',
    '.OOOOOOOOOOOO.',
    'OAHHHHHHHHHHAO',
    'OAPPPPPPPPPPAO',
    '.OAPPWWWWPPAO.',
    '..OAPWGGWWPAO.',
    '..OAPPPPPPPAO.',
    '...OAPDDDPAO..',
    '..OAPPPPPPPAO.',
    '..OAO.OO.OAO..',
    '...O..OO..O...',
    '..............'
  ],
  charger: [
    '......OO......',
    '.....OAAO.....',
    '....OAHHAO....',
    '...OAPPPPAO...',
    '..OAPWGGWPAO..',
    '..OAPWWWWPAO..',
    '.OAPPPPPPPPPAO',
    '.OAO.OPPPO.OAO',
    '.OO..OPPPO..OO',
    '.....OPPO.....',
    '......OO......',
    '..............'
  ],
  carrier: [
    '...OO....OO...',
    '..OAAO..OAAO..',
    '.OAPPPOOPPPAO.',
    'OAPPPPPPPPPPAO',
    'OAPPDWWWWDPPAO',
    'OAPPDWGGWDPPAO',
    '.OAPPPPPPPPPAO',
    '..OAPPPPPPPAO.',
    '...OAPDDDPAO..',
    '...OAO.OOAO...',
    '....O...O.....',
    '..............'
  ],
  sower: [
    '..............',
    '..O..OOOO..O..',
    '.OADOAPPAODAO.',
    '.OAPPPPPPPPPO.',
    '..OAPWGGWPAO..',
    '.OAPPPPPPPPPO.',
    '.OADOAPPAODAO.',
    '..O..OOOO..O..',
    '.....OPPO.....',
    '.....OAAO.....',
    '......OO......',
    '..............'
  ],
  repair: [
    '..............',
    '...OO....OO...',
    '..OAAO..OAAO..',
    '..OAPPOOPPAO..',
    '.OAPPPWWPPPAO.',
    '.OAPPWGGWPPAO.',
    '.OAPPWWWWPPAO.',
    '..OAPPPPPPAO..',
    '...OAPPPPAO...',
    '....OAAAAO....',
    '.....OOOO.....',
    '..............'
  ],
  disruptor: [
    '...O......O...',
    '..OAO....OAO..',
    '..OAPOOOOOAPO.',
    '.OAPPPPPPPPPO.',
    '.OAPPDWWWDPPO.',
    '.OAPPDWGWDPPO.',
    '.OAPPDWWWDPPO.',
    '..OAPPPPPPPO..',
    '...OAPPDDPO...',
    '....OAPPPO....',
    '.....OAAO.....',
    '......OO......'
  ],
  summoner: [
    '..OOO....OOO..',
    '.OAAAO..OAAAO.',
    'OAPPPPPPPPPPAO',
    'OAPPPDDDDPPPAO',
    'OAPPDWGGWDPPAO',
    'OAPPDWWWWDPPAO',
    'OAPPPDDDDPPPAO',
    '.OAPPPPPPPPPO.',
    '..OAPPPPPPAO..',
    '..OAO.OO.OAO..',
    '...O..OO..O...',
    '..............'
  ],
  hunter: [
    '......OO......',
    '.....OAAO.....',
    '....OAPPAO....',
    '...OAPPPPAO...',
    '..OAPWGGWPAO..',
    '.OAPPPPPPPPPO.',
    'OAPO.OPPPO.OAO',
    'OAO..OPPPO..AO',
    'OO...OPPO...OO',
    '.....OAAO.....',
    '......OO......',
    '..............'
  ],
  guard: [
    '..OOOOOOOOOO..',
    '.OAHHHHHHHHAO.',
    '.OAPPPPPPPPAO.',
    'OAPPDWWWDPPPAO',
    'OAPPDWGGWDPPAO',
    'OAPPDWWWDPPPAO',
    '.OAPPPPPPPPAO.',
    '.OAPPDDDDPPAO.',
    '..OAPPPPPPAO..',
    '..OAO.OO.OAO..',
    '...O..OO..O...',
    '..............'
  ],
  kamikaze: [
    '......OO......',
    '.....OAAO.....',
    '....OAPPAO....',
    '...OAPPPPAO...',
    '..OAPWCCWPAO..',
    '.OAPPPWWPPPAO.',
    'OAPPPDCCDPPPAO',
    '.OAPPDCCDPPAO.',
    '..OAPDDDDPAO..',
    '...OADDDDAO...',
    '..OAAO..OAAO..',
    '..OOO....OOO..',
    '..............',
    '..............'
  ],
  // Sector signature hulls. Each one reads differently at a glance.
  picket: [
    '..............',
    '.....OO.......',
    '....OPAO......',
    '...OPPPAO.....',
    '..OPPWWPPAO...',
    '.OPPWWGGWWPPO.',
    'OPPWWPPPPWWPPO',
    '.OOPPPPPPPPOO.',
    '...OPPDDPPO...',
    '....OPPPPO....',
    '.....OAO......',
    '......O.......',
    '..............',
    '..............'
  ],
  wisp: [
    '..............',
    '....OOOOOO....',
    '...OAAAAAAO...',
    '..OAPPPPPPAO..',
    '..OAPWGGWPAO..',
    '.OAPWGGGGWPAO.',
    '.OAPWWGGWWPAO.',
    '..OAPPPPPPAO..',
    '..OODPPPPDOO..',
    '...OODDDOO....',
    '....OO.OO.....',
    '..............',
    '..............',
    '..............'
  ],
  riftling: [
    '..............',
    '.......O......',
    '......OPO.....',
    '.....OPPO.....',
    '....OPPPPO....',
    '...OPAWWAPO...',
    '..OPAPWWPAPO..',
    '.OOPAPPPAPOO..',
    '..OOPPPOOPP...',
    '...OODOODO....',
    '....O.O.O.....',
    '..............',
    '..............',
    '..............'
  ],
  spitter: [
    '..............',
    '..O........O..',
    '.OAO..OO..OAO.',
    '.OAPPPPPPPPAO.',
    '.OAPWGGGGWPAO.',
    '..OPWWGGWWPO..',
    '..OPPPPPPPPO..',
    '..OODPPPPDOO..',
    '...OODDDOO....',
    '..OAO.OO.OAO..',
    '...OO....OO...',
    '..............',
    '..............',
    '..............'
  ],
  relic: [
    '..............',
    '....OOOOOO....',
    '...OAAAAAAO...',
    '..OAPPPPPPAO..',
    '..OAPWGWWPAO..',
    '.OAPWGWWGWWPAO',
    '.OAPWGWWGWWPAO',
    '..OAPWGWWPAO..',
    '..OAPPPPPPAO..',
    '...OAPPPPAO...',
    '....OODOO.....',
    '.....OOO......',
    '..............',
    '..............'
  ]
};

// Distinct 24x20 pixel-art sprites for every Boss milestone
const BOSS_GRIDS: Record<string, string[]> = {
  // Superboss: a wider (26 px), heavier siege hull than the regular 24 px bosses.
  leviathan: [
    'OOO..................OOO',
    'OAAAO..OOOOOOOOOO..OAAAO',
    'OAPPAOOHHHHHHHHHHOOAPPAO',
    'OAPPPAHPPPPPPPPPPHAPPPAO',
    'OAPPPPHPPDDDDDDDPHPPPPAO',
    'OAPPPPHPDCCCCCCCCDPHPPPAO',
    'OAPPPPHPDCCWWWWCCDPHPPPAO',
    'OAPPPPHPDCCWWWWCCDPHPPPAO',
    'OAPPPPHPDCCCCCCCCDPHPPPAO',
    'OAPPPPHPPDDDDDDDPHPPPPAO',
    'OAPPPAHPPPPPPPPPPHAPPPAO',
    'OAPPAOOHHHHHHHHHHOOAPPAO',
    'OAAAO..OOAPPPPPPAOO..OAAAO',
    '.OO...OAPPAOOOOAPPAO...OO.',
    '......OAAO.OAAO.OAAO......',
    '.......OO...OO...OO.......',
    '..........................',
    '..........................',
    '..........................',
    '..........................'
  ],
  harbinger: [
    '....OOO..........OOO....',
    '...OAAAO........OAAAO...',
    '..OAPPPAO......OAPPPAO..',
    '.OAPPPPPAO....OAPPPPPAO.',
    'OAHPPPPPPPOOOOPPPPPPPHAO',
    'OAPPPPDDPPHHHHPPDDPPPPAO',
    'OAPPPDCCPPCCCCPPCCDPPPAO',
    'OAPPPDWWPPWCCWPPWWDPPPAO',
    '.OAPPPDDPPCCCCPPDDPPPAO.',
    '.OAPPPPPPPCCCCPPPPPPPAO.',
    '..OAPPPDDDDDDDDDDPPPAO..',
    '...OAPPPPAOOOOAPPPPAO...',
    '...OAPPAO.OAAO.OAPPAO...',
    '..OAPPAO..OAAO..OAPPAO..',
    '..OAAO....OAAO....OAAO..',
    '...OO......OO......OO...',
    '........................',
    '........................',
    '........................',
    '........................'
  ],
  devourer: [
    '..OOO..............OOO..',
    '.OAAAO....OOOO....OAAAO.',
    'OAPPPAO.OOHHHHOO.OAPPPAO',
    'OAPPPPPOAPPPPPPAOPPPPPAO',
    'OAPPPPDPPPCCCCPPDPPPPPAO',
    '.OAPPPDPPWCCCCWPPDPPPAO.',
    '.OAPPPDPPCWWWWCPPDPAAPO.',
    '..OAPPPPPPCCCCPPPPPPAO..',
    '..OAPPDDPPPPPPPPDDPPAO..',
    '.OAPPOODDPAAAAPPDDOPPAO.',
    'OAPPO..OODDDDDDOO..OPPAO',
    'OAPO....OAPPPPAO....OPAO',
    'OAO....OAO.OO.OAO....OAO',
    '.OO....OO..OO..OO....OO.',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................'
  ],
  eclipse: [
    '........OOOOOOOO........',
    '.....OOOHHHHHHHHOOO.....',
    '...OOAPPPPPPPPPPPPAOO...',
    '..OAPPPDDDDDDDDDDPPPAO..',
    '.OAPPPDPPPCCCCPPPDPAAPO.',
    'OAHPPDPPPCWWWWCPPPDPPHAO',
    'OAPPPDPPCWWCCWWCPPDPPPAO',
    'OAPPPDPPCWWCCWWCPPDPPPAO',
    'OAHPPDPPPCWWWWCPPPDPPHAO',
    '.OAPPPDPPPCCCCPPPDPAAPO.',
    '..OAPPPDDDDDDDDDDPPPAO..',
    '...OOAPPPPOOOOPPPPAOO...',
    '..OAAO.OAAO..OAAO.OAAO..',
    '.OAAO..OAAO..OAAO..OAAO.',
    '..OO....OO....OO....OO..',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................'
  ],
  voidWarden: [
    '.OOO....OOOOOOOO....OOO.',
    'OAAAO..OOHHHHHHOO..OAAAO',
    'OAPAO.OAPPPPPPPPAO.OAPAO',
    'OAPAO.OAPPCCCCPPAO.OAPAO',
    'OAPAO.OAPPCWWCPPAO.OAPAO',
    'OAPAO.OAPPCWWCPPAO.OAPAO',
    'OAPAO.OAPPCCCCPPAO.OAPAO',
    'OAPAO.OAPDDDDDDPAO.OAPAO',
    'OAPAO.OAPPPPPPPPAO.OAPAO',
    'OAPAO..OAPPPPPPAO..OAPAO',
    '.OAO....OAPPPPAO....OAO.',
    '.OAO....OADDDDAO....OAO.',
    '..O......OAAAAO......O..',
    '..........OAAO..........',
    '...........OO...........',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................'
  ],
  starbreaker: [
    '....OOO...OOOO...OOO....',
    '...OAAAO.OAAAAO.OAAAO...',
    '..OAPPPAOOHHHHOOAPPPAO..',
    '.OAPPPPPPPPPPPPPPPPPPAO.',
    'OAHPPPDDPPCCCCPPDDPPPHAO',
    'OAPPPDWWPCWWWWCPWWDPPPAO',
    'OAPPPDWWPCWWWWCPWWDPPPAO',
    'OAPPPPDDPPCCCCPPDDPPPPAO',
    'OAPPPPPPPPPPPPPPPPPPPPAO',
    '.OAPPDDPPDDDDDDPPDDPPAO.',
    '.OAPPOODDPAAAAPPDDOPPAO.',
    '..OAO..OAPPPPPPAO..OAO..',
    '..OAO..OAAO..OAAO..OAO..',
    '...O...OAAO..OAAO...O...',
    '........OO....OO........',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................'
  ],
  finalFrontier: [
    'OO....................OO',
    'OAAO................OAAO',
    'OAPO................OPAO',
    'OAPO................OPAO',
    'OAPO...OOOOOOOOOO...OPAO',
    'OAPO..OAPPPPPPPPAO..OPAO',
    'OAPO.OAPPPPPPPPPPAO.OPAO',
    'OAPOOOAPPPCCCCPPPAOOOAPO',
    'OAPPPPPPPPCCCCPPPPPPPAO.',
    'OAPPDDPPPPCCCCPPPPDPPAO.',
    'OAPPDDPPPPPPPPPPPPDDPPAO',
    'OAPPPPPPPPPPPPPPPPPPPPAO',
    'OAPPPPDDDDDDDDDDDDPPPAO.',
    'OAPOAPPPPPPPPPPPPPPAOPAO',
    'OAPOOAAPPAAAAAAPPAOOOPAO',
    '.OOO.OOOAPPPPPPAOOO.OOO.',
    '.......OAPPPPPPAO.......',
    '........OAAAAAAO........',
    '.........OOOOOO.........',
    '........................'
  ],
  starNebula: [
    '........OOOOOOOO........',
    '........OOHHHHOO........',
    '.......OHPPPPPPHO.......',
    '......OHPPDDDDPPHO......',
    '.....OHPDCCCCCCDPHO.....',
    '.....OPDCWWWWWWCDPO.....',
    '....OPDCWCCCCCCWCDPO....',
    '....OPDCWCCCCCCWCDPO....',
    '.....OPDCWWWWWWCDPO.....',
    '.....OHPDCCCCCCDPHO.....',
    '......OHPPDDDDPPHO......',
    '.......OHPPPPPPHO.......',
    '........OOHHHHOO........',
    '........OOOOOOOO........',
    '.....OAAO......OAAO.....',
    '.....OAO........OAO.....',
    '.....OO..........OO.....',
    '........................',
    '........................',
    '........................'
  ],
  voidRegent: [
    'OO....................OO',
    'OAAO..................OA',
    'OAPO..................OP',
    'OAPO...OOOOOOOOOO...OAPO',
    'OAPO..OAPPPPPPPPAO..OAPO',
    'OAPO.OAPPPPPPPPPPAO.OAPO',
    'OAPO.OAPPPCCCCCCPPPAO.OA',
    'OAPO.OAPPCWWWWWWCPPAO.OA',
    'OAPO.OAPPCWCCCCWCPPAO.OA',
    'OAPO.OAPPCWWWWWWCPPAO.OA',
    'OAPO.OAPPPCCCCCCPPPAO.OA',
    'OAPO.OAPPPPPPPPPPPPAO.OA',
    'OAPO..OAPPPPPPPPPPAO..OA',
    'OAPO...OOAPPPPPPAOO...OA',
    'OAAO.....OOAAAAOO.....OA',
    'OOO.......OAAAAO.......O',
    '..........OAAAAO........',
    '...........OAO..........',
    '............O...........',
    '........................'
  ],
  alienKing: [
    '..OO....OO....OO....OO..',
    '.OAAO..OAAO..OAAO..OAAO.',
    '.OAPO..OAPO..OAPO..OAPO.',
    '.OAPO.OAPPO..OPPAO.OPAO.',
    '.OAPOOOAPPPPPPPPPPAOOOAP',
    '.OAPPPPPPPCCCCPPPPPPPAO.',
    '.OAPPDDPPPCCCCPPPDDPPAO.',
    '.OAPPDDPPPPPPPPPPDDPPAO.',
    '.OAPPPPPPPPPPPPPPPPPPAO.',
    '..OAPPPPDDDDDDDDOPPPPAO.',
    '...OAPPPPPPPPPPPPPPAO...',
    '....OOAAPPAAAAAAPPAOO...',
    '.....OOOAPPPPPPAOOO.....',
    '......OAAO....OAAO......',
    '.....OAAO......OAAO.....',
    '....OOO..........OOO....',
    '........................',
    '........................',
    '........................',
    '........................'
  ],
  ancientOne: [
    '....OOOOOOOOOOOOOOOO....',
    '....OOHHHHHHHHHHHHOO....',
    '...OHPPPPPPPPPPPPPPHO...',
    '..OHPPDDDDDDDDDDDPPHO...',
    '..OHPDDCCCCCCCCCCDDPHO..',
    '..OPDCCWWWWWWWWWWCCDPO..',
    '..OPDCWWWCCCCCCWWWCDPO..',
    '..OPDCWWCCCCCCCCWWCDPO..',
    '..OPDCWWCCCCCCCCWWCDPO..',
    '..OPDCWWWCCCCCCWWWCDPO..',
    '..OPDCCWWWWWWWWWWCCDPO..',
    '..OHPDDCCCCCCCCCCDDPHO..',
    '..OHPPDDDDDDDDDDDPPHO...',
    '...OHPPPPPPPPPPPPPPHO...',
    '....OOHHHHHHHHHHHHOO....',
    '....OOOOOOOOOOOOOOOO....',
    '...OAAO...OAAO...OAAO...',
    '....OAO...OAO...OAO.....',
    '.....O.....O.....O......',
    '........................'
  ],
  seraph: [
    '........OOOOOOOO........',
    '.......AAAAAAAAAA.......',
    '.........HHHHHH.........',
    'AA......PPPPPPPP......AA',
    'OAOOO....PCCCCP....OOOAO',
    'OAOOO...PPCCCCPP...OOOAO',
    'OAOOO....PPWWPP....OOOAO',
    'AAOOOA....PAAP....AOOOAA',
    'AAOOOAA...AAAA...AAOOOAA',
    '...........AA...........',
    '...........AA...........',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................'
  ],
  chronarch: [
    '....OOOOOOOOOOOOOOOO....',
    '.....AAAAAAAAAAAAAA.....',
    '.......PPPPPPPPPP.......',
    '........PCCCCCCP........',
    '........PPCCCCPP........',
    '.........PPWWPP.........',
    '..........PWWP..........',
    'OO.........AA.........OO',
    '.OO.......OOOO.......OO.',
    '.OO.......PPPP.......OO.',
    '.........PPCCPP.........',
    '........PPCCCCPP........',
    '.......PPPPPPPPPP.......',
    '.......AAAAAAAAAA.......',
    '.....OOOOOOOOOOOOOO.....',
    '....AAAAAAAAAAAAAAAA....',
    '........................',
    '........................',
    '........................',
    '........................'
  ]
};

export function generateAllPixelTextures(scene: Phaser.Scene): void {
  // 1. Player ships (distinct 16x16 shaded pixel sprites at 3px = 48x48px)
  for (const ship of SHIPS) {
    const grid = SHIP_GRIDS[ship.id] ?? SHIP_GRIDS.vanguard;
    drawPixelGrid(
      scene,
      `ship_${ship.id}`,
      grid,
      {
        O: shadeHex(ship.primaryColor, 0.25),
        D: shadeHex(ship.primaryColor, 0.65),
        P: hexToInt(ship.primaryColor),
        H: shadeHex(ship.primaryColor, 1.38),
        A: hexToInt(ship.accentColor),
        W: 0xffffff,
        G: 0xbae6fd,
        E: hexToInt(ship.engineColor),
        F: 0xfef08a
      },
      3
    );
  }

  // 2. Enemy sprites (distinct silhouettes per enemy archetype)
  for (const enemy of ENEMY_LIST) {
    const grid = ENEMY_GRIDS[enemy.id] ?? ENEMY_GRIDS.scout;
    drawPixelGrid(
      scene,
      `enemy_${enemy.id}`,
      grid,
      {
        O: shadeHex(enemy.primaryColor, 0.25),
        D: shadeHex(enemy.primaryColor, 0.62),
        P: hexToInt(enemy.primaryColor),
        H: shadeHex(enemy.primaryColor, 1.35),
        A: hexToInt(enemy.accentColor),
        W: 0xffffff,
        G: 0xfef08a
      },
      3
    );
  }

  // 2b. Variant tiers reuse the hull silhouette with a rank marker and hotter palette
  for (const enemy of ENEMY_LIST) {
    const baseGrid = ENEMY_GRIDS[enemy.id] ?? ENEMY_GRIDS.scout;
    const tiers: Array<{ v: number; accent: number; hull: number }> = [
      { v: 2, accent: 0xfde047, hull: 1.14 },
      { v: 3, accent: 0xfb7185, hull: 1.28 },
      { v: 4, accent: 0xffffff, hull: 1.45 }
    ];
    for (const tier of tiers) {
      const grid = baseGrid.map((row, i) => {
        if (i !== 0) return row;
        const mid = Math.max(1, Math.floor(row.length / 2) - 1);
        return `${row.slice(0, mid)}AA${row.slice(mid + 2)}`;
      });
      drawPixelGrid(
        scene,
        `enemy_${enemy.id}_v${tier.v}`,
        grid,
        {
          O: shadeHex(enemy.primaryColor, 0.2),
          D: shadeHex(enemy.primaryColor, 0.55),
          P: shadeHex(enemy.primaryColor, tier.hull),
          H: shadeHex(enemy.primaryColor, tier.hull + 0.2),
          A: tier.accent,
          W: 0xffffff,
          G: 0xfef08a
        },
        3
      );
    }
  }

  // 3. Boss sprites (distinct 24x20 pixel warships at 4px = 96x80px)
  for (const boss of BOSSES) {
    const grid = BOSS_GRIDS[boss.id] ?? BOSS_GRIDS.harbinger;
    drawPixelGrid(
      scene,
      `boss_${boss.id}`,
      grid,
      {
        O: shadeHex(boss.primaryColor, 0.22),
        D: shadeHex(boss.primaryColor, 0.6),
        P: hexToInt(boss.primaryColor),
        H: shadeHex(boss.primaryColor, 1.35),
        A: hexToInt(boss.accentColor),
        C: hexToInt(boss.coreColor),
        W: 0xffffff
      },
      4
    );
  }

  // 4. Projectiles (crisp glowing 90s arcade bolts & orbs)
  drawPixelGrid(
    scene,
    'proj_player',
    [
      '..W..',
      '.WCW.',
      'CCWCC',
      '.CWC.',
      '.CCC.',
      '..C..',
      '..D..'
    ],
    { W: 0xffffff, C: 0x7dd3fc, D: 0x0284c7 },
    2
  );

  drawPixelGrid(
    scene,
    'proj_laser',
    [
      '..WWW..',
      '.WCCWW.',
      'WCWWWCW',
      'WCWWWCW',
      'WCWWWCW',
      'WCWWWCW',
      '.WCCWW.',
      '.CCCCC.',
      '..CCC..',
      '...C...'
    ],
    { W: 0xffffff, C: 0xf43f5e },
    2
  );

  drawPixelGrid(
    scene,
    'proj_enemy',
    [
      '.OOOO.',
      'OORROO',
      'ORWWRO',
      'ORWWRO',
      'OORROO',
      '.OOOO.'
    ],
    { O: 0x7f1d1d, R: 0xf97316, W: 0xfef08a },
    2
  );

  drawPixelGrid(
    scene,
    'proj_heavy_orb',
    [
      '...OOOO...',
      '.OORRRROO.',
      '.ORPPPPPO.',
      'ORPWWWWPRO',
      'ORPWCCWPRO',
      'ORPWCCWPRO',
      'ORPWWWWPRO',
      '.ORPPPPPO.',
      '.OORRRROO.',
      '...OOOO...'
    ],
    { O: 0x3b0764, R: 0xd946ef, P: 0xf97316, W: 0xfef08a, C: 0xffffff },
    2
  );

  drawPixelGrid(
    scene,
    'proj_starfall',
    [
      '..WW..',
      '.WYYW.',
      'WYYYYW',
      'WYOOWW',
      '.YOOY.',
      '.ROOR.',
      '..RR..',
      '..R...'
    ],
    { W: 0xffffff, Y: 0xfef08a, O: 0xf97316, R: 0xef4444 },
    2
  );

  drawPixelGrid(
    scene,
    'proj_rapid',
    [
      '..W..',
      '.WCW.',
      '.WCW.',
      '..C..',
      '..C..'
    ],
    { W: 0xffffff, C: 0x7dd3fc },
    2
  );

  drawPixelGrid(
    scene,
    'proj_slug',
    [
      '..OOO..',
      '.OWWWO.',
      'OWWCCWO',
      'OWCCCCW',
      'OWWCCWO',
      '.OCCCO.',
      '..OOO..'
    ],
    { O: 0x7c2d12, W: 0xfff7ed, C: 0xf97316 },
    2
  );

  drawPixelGrid(
    scene,
    'proj_rail',
    [
      '..W..',
      '.WCW.',
      '.WCW.',
      '.WCW.',
      '.WCW.',
      '.WCW.',
      '..W..'
    ],
    { W: 0xffffff, C: 0xc084fc },
    2
  );

  drawPixelGrid(
    scene,
    'proj_boom',
    [
      '..OOO..',
      '.OYYYO.',
      'OYWWWYO',
      'OYWCCWY',
      'OYWWWYO',
      '.OYYYO.',
      '..OOO..'
    ],
    { O: 0x713f12, Y: 0xfacc15, W: 0xfef9c3, C: 0xef4444 },
    2
  );

  drawPixelGrid(
    scene,
    'proj_scatter',
    [
      '.W...W.',
      '.CW.CW.',
      '.CW.CW.',
      '..C.C..',
      '..CCC..',
      '...C...'
    ],
    { W: 0xffffff, C: 0xfb7185 },
    2
  );

  drawPixelGrid(
    scene,
    'charm_orb',
    [
      '...WW...',
      '..WCCW..',
      '.WCPPCW.',
      'WCPPPPcW',
      'WCPPPPcW',
      '.WCPPCW.',
      '..WCCW..',
      '...WW...'
    ],
    { W: 0xffffff, C: 0xf472b6, P: 0xfbcfe8, c: 0xbe185d },
    3
  );

  drawPixelGrid(
    scene,
    'orbital_drone',
    [
      '..OOOO..',
      '.OCCCCO.',
      'OCWWWWCO',
      'OCWPPWCO',
      'OCWWWWCO',
      '.OCCCCO.',
      '..OOOO..'
    ],
    { O: 0x1e1b4b, C: 0xc084fc, W: 0xffffff, P: 0x38bdf8 },
    2
  );

  // Stationary space turret variations (14x14 at 3px = 42x42)
  drawPixelGrid(
    scene,
    'turret_pulse',
    [
      '...OOOOOOOO...',
      '..OOHHHHHHOO..',
      '.OHPPPPPPPPHO.',
      'OHPPDDDDDDPPPO',
      'OPPDDAAAAADPPO',
      'OPPDAAWWAAADPO',
      'OPPDAAWWAAADPO',
      'OPPDDAAAAADPPO',
      'OHPPDDDDDDPPPO',
      '.OHPPPPPPPPHO.',
      '..OODDOODDOO..',
      '....OO..OO....',
      '....OA..AO....',
      '....OO..OO....'
    ],
    { O: 0x1e293b, D: 0x475569, P: 0x64748b, H: 0x94a3b8, A: 0xef4444, W: 0xfef08a },
    3
  );

  drawPixelGrid(
    scene,
    'turret_laser',
    [
      '....OOOOOO....',
      '..OOHHHHHHOO..',
      '.OHPPDDDDPPHO.',
      '.OPPDAAAAADPO.',
      'OPPDAAWWWWADPO',
      'OPPDAAWCCWADPO',
      'OPPDAAWWWWADPO',
      '.OPPDAAAAADPO.',
      '.OHPPDDDDPPHO.',
      '..OOOPPPPOOO..',
      '....OAAAAO....',
      '....OAWWAO....',
      '.....OAAO.....',
      '......OO......'
    ],
    { O: 0x2e1065, D: 0x4c1d95, P: 0x7c3aed, H: 0xc4b5fd, A: 0xef4444, W: 0xffffff, C: 0xfef08a },
    3
  );

  drawPixelGrid(
    scene,
    'turret_spread',
    [
      '...OOOOOOOO...',
      '.OOHHHHHHHHOO.',
      'OHPPPPPPPPPPPO',
      'OPPDDWWWWDDPPO',
      'OPPDWAAAAWDPPO',
      'OPPDDAAAAADPPO',
      'OPPPPPPPPPPPPO',
      '.ODDDPPPPDDDO.',
      'OAAO.OPPO.OAAO',
      'OAAO.OAAO.OAAO',
      '.OO..OAAO..OO.',
      '......OO......',
      '..............',
      '..............'
    ],
    { O: 0x1e293b, D: 0x334155, P: 0x0f766e, H: 0x5eead4, A: 0xf59e0b, W: 0xfef08a },
    3
  );

  drawPixelGrid(
    scene,
    'turret_plasma',
    [
      '..OOOOOOOOOO..',
      '.OOHHHHHHHHOO.',
      'OHPPDDDDDDPPPO',
      'OPPDAAAAAAADPO',
      'OPPDAAWWWWADPO',
      'OPPDAWWCCWWAPO',
      'OPPDAWWCCWWAPO',
      'OPPDAAWWWWADPO',
      'OPPDAAAAAAADPO',
      'OHPPDDDDDDPPPO',
      '.OODDDDDDDDOO.',
      '...OOAAAAOO...',
      '....OAAAAO....',
      '.....OOOO.....'
    ],
    { O: 0x3b0764, D: 0x581c87, P: 0x9333ea, H: 0xe9d5ff, A: 0xf97316, W: 0xfef08a, C: 0xffffff },
    3
  );

  drawPixelGrid(
    scene,
    'proj_missile',
    [
      '..OO..',
      '.OWWO.',
      '.ORRO.',
      'OORROO',
      'ORRRRO',
      '.OYYO.',
      '..FF..',
      '..Y...'
    ],
    { O: 0x451a03, W: 0xffffff, R: 0xf97316, Y: 0xfde047, F: 0xef4444 },
    2
  );

  // 5. Faceted retro arcade coin
  drawPixelGrid(
    scene,
    'coin_token',
    [
      '..OOOO..',
      '.OYYYYO.',
      'OYWWYYYO',
      'OYWYDYYO',
      'OYWYDYYO',
      'OYYDDYYO',
      '.OYYYYO.',
      '..OOOO..'
    ],
    { O: 0x713f12, Y: 0xfacc15, W: 0xfef9c3, D: 0xca8a04 },
    2
  );

  // 6. Distinct 12x12 pixel-art Power-Up capsules
  const powerUpDefs: { key: string; grid: string[]; palette: Record<string, number> }[] = [
    {
      key: 'powerup_healthCell',
      grid: [
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        'OBDDDDDDDDBO',
        'OBDDWWWWDDDO',
        'OBDDWWWWDDDO',
        'OBWWWWWWWWBO',
        'OBWWWWWWWWBO',
        'OBDDWWWWDDDO',
        'OBDDWWWWDDDO',
        'OBDDDDDDDDBO',
        '.OBBBBBBBBO.',
        '..OOOOOOOO..'
      ],
      palette: { O: 0x052e16, B: 0x4ade80, D: 0x15803d, W: 0xffffff }
    },
    {
      key: 'powerup_shieldCell',
      grid: [
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        'OBDDDDDDDDBO',
        'OBDWWWWWWDDO',
        'OBDWWBBWWDDO',
        'OBDWWBBWWDDO',
        'OBDDWWWWDDDO',
        'OBDDDWWDDDDO',
        'OBDDDDDDDDDO',
        'OBDDDDDDDDBO',
        '.OBBBBBBBBO.',
        '..OOOOOOOO..'
      ],
      palette: { O: 0x082f49, B: 0x38bdf8, D: 0x0369a1, W: 0xe0f2fe }
    },
    {
      key: 'powerup_rapidFire',
      grid: [
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        'OBDDDDDDDDBO',
        'OBDDDDWWDDDO',
        'OBDDDWWDDDDO',
        'OBDDWWWWWWBO',
        'OBDDDDWWDDDO',
        'OBDDDWWDDDDO',
        'OBDDWWDDDDDO',
        'OBDDDDDDDDBO',
        '.OBBBBBBBBO.',
        '..OOOOOOOO..'
      ],
      palette: { O: 0x422006, B: 0xfacc15, D: 0xa16207, W: 0xfef9c3 }
    },
    {
      key: 'powerup_damageBoost',
      grid: [
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        'OBDDDDDDDDBO',
        'OBDDDWWDDDDO',
        'OBDDWWWWDDDO',
        'OBDWWBBWWDDO',
        'OBDDWWWWDDDO',
        'OBDDWDDWDDDO',
        'OBDWDDDDWDDO',
        'OBDDDDDDDDBO',
        '.OBBBBBBBBO.',
        '..OOOOOOOO..'
      ],
      palette: { O: 0x450a0a, B: 0xf87171, D: 0xb91c1c, W: 0xfef2f2 }
    },
    {
      key: 'powerup_coinMagnet',
      grid: [
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        'OBDDDDDDDDBO',
        'OBDWWDDWWDDO',
        'OBDBBDDDBDDO',
        'OBDBBDDDBDDO',
        'OBDBBDDDBDDO',
        'OBDDWWWWDDDO',
        'OBDDDWWDDDDO',
        'OBDDDDDDDDBO',
        '.OBBBBBBBBO.',
        '..OOOOOOOO..'
      ],
      palette: { O: 0x3b0764, B: 0xc084fc, D: 0x7e22ce, W: 0xfaf5ff }
    },
    {
      key: 'powerup_timeSlow',
      grid: [
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        'OBDDDDDDDDBO',
        'OBDWWDDWWDDO',
        'OBDBBDDDBDDO',
        'OBDBBDDDBDDO',
        'OBDBBDDDBDDO',
        'OBDDWWWWDDDO',
        'OBDDDWWDDDDO',
        'OBDDDDDDDDBO',
        '.OBBBBBBBBO.',
        '..OOOOOOOO..'
      ],
      palette: { O: 0x172554, B: 0x60a5fa, D: 0x1d4ed8, W: 0xdbeafe }
    },
    {
      key: 'powerup_armorBoost',
      grid: [
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        'OBDDDDDDDDBO',
        'OBDDDWWDDDDO',
        'OBDWWWWWWDDO',
        'OBWWDDDDWWBO',
        'OBWDDDDDDWBO',
        'OBWDDDDDDWBO',
        'OBDWDDDDWDDO',
        'OBDDDDDDDDBO',
        '.OBBBBBBBBO.',
        '..OOOOOOOO..'
      ],
      palette: { O: 0x1a2e05, B: 0xa3e635, D: 0x4d7c0f, W: 0xf7fee7 }
    },
    {
      key: 'powerup_overcharge',
      grid: [
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        'OBDDDDDDDDBO',
        'OBDDDWWDDDDO',
        'OBDWDWWWDWDO',
        'OBDDWWWWDDDO',
        'OBDDWWWWDDDO',
        'OBDWDWWWDWDO',
        'OBDDDWWDDDDO',
        'OBDDDDDDDDBO',
        '.OBBBBBBBBO.',
        '..OOOOOOOO..'
      ],
      palette: { O: 0x431407, B: 0xfb923c, D: 0xc2410c, W: 0xfef08a }
    }
  ];

  for (const pu of powerUpDefs) {
    drawPixelGrid(scene, pu.key, pu.grid, pu.palette, 2);
  }

  // Fallback crate key
  drawPixelGrid(
    scene,
    'powerup_crate',
    ['CCCC', 'CWWC', 'CWWC', 'CCCC'],
    { C: 0x22d3ee, W: 0xffffff },
    4
  );

  // 7. Animated thruster flames & muzzle flash
  drawPixelGrid(
    scene,
    'thruster_0',
    [
      '.EE....EE.',
      'EFFE..EFFE',
      '.EE....EE.',
      '.FF....FF.',
      '..E....E..',
      '..........'
    ],
    { E: 0x38bdf8, F: 0xfef9c3 },
    2
  );

  drawPixelGrid(
    scene,
    'thruster_1',
    [
      'EFFE..EFFE',
      'EFFFEFFFE.',
      '.FFE..EFF.',
      '.EE....EE.',
      '..F....F..',
      '..E....E..'
    ],
    { E: 0x38bdf8, F: 0xffffff },
    2
  );

  drawPixelGrid(
    scene,
    'muzzle_flash',
    [
      '...W...',
      '.W.W.W.',
      '..WWW..',
      'WWWWWWW',
      '..WWW..'
    ],
    { W: 0xfef9c3 },
    2
  );

  // 8. Pixel asteroids, dithered nebulae, and retro planets
  drawPixelGrid(
    scene,
    'asteroid_0',
    [
      '....OOOO....',
      '..OOHHHHOO..',
      '.OHPPPPPPHO.',
      'OHPPDDPPPPPO',
      'OPPPDDPPPDD0'.replace('0', 'O'),
      'OPPPPPPPPDDO',
      'OPDDPPPPPPDO',
      '.ODDDPPDDDO.',
      '..OODDDDOO..',
      '....OOOO....'
    ],
    { O: 0x0f172a, D: 0x334155, P: 0x64748b, H: 0x94a3b8 },
    2
  );

  drawPixelGrid(
    scene,
    'asteroid_1',
    [
      '...OOOOO....',
      '.OOHPPPPOO..',
      'OHPPPPPPDPO.',
      'OPDDPPPPPPDO',
      'OPDDPPDDPPDO',
      'OPPPPPDDPDDO',
      '.ODDDDDDDDO.',
      '..OODDDDOO..',
      '....OOOO....'
    ],
    { O: 0x0f172a, D: 0x1e293b, P: 0x475569, H: 0x94a3b8 },
    2
  );

  generateDitheredNebula(scene, 'nebula_pixel');
  // 8-frame rotating pixel planets across 5 distinct planet archetypes
  const planetStyles: PlanetStyle[] = ['gas', 'rock', 'ice', 'lava', 'banded'];
  for (const style of planetStyles) {
    for (let f = 0; f < 8; f++) {
      const phase = (f / 8) * Math.PI * 2;
      generatePixelPlanetFrame(scene, `planet_${style}_${f}`, style, phase);
    }
  }
  generateMeteorTexture(scene, 'bg_meteor');

  drawPixelGrid(
    scene,
    'pixel_dot',
    ['WW', 'WW'],
    { W: 0xffffff },
    2
  );
}
