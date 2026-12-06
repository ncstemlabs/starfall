import Phaser from 'phaser';
import { BOSSES } from '../../data/bosses';
import { ENEMY_LIST } from '../../data/enemies';
import { SHIPS } from '../../data/ships';

function hexToInt(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

function drawPixelGrid(
  scene: Phaser.Scene,
  key: string,
  grid: string[],
  palette: Record<string, string>,
  pixelSize: number
): void {
  if (scene.textures.exists(key)) return;
  const rows = grid.length;
  const cols = grid[0]?.length ?? 1;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);

  for (let y = 0; y < rows; y++) {
    const row = grid[y];
    for (let x = 0; x < cols; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const colorHex = palette[ch];
      if (!colorHex) continue;
      g.fillStyle(hexToInt(colorHex), 1);
      g.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
    }
  }

  g.generateTexture(key, cols * pixelSize, rows * pixelSize);
  g.destroy();
}

export function generateAllPixelTextures(scene: Phaser.Scene): void {
  // 1. Player ships (14x14 grid at 3px = 42x42px)
  const shipGrid = [
    '......CC......',
    '......CC......',
    '.....CPPC.....',
    '.....CPPC.....',
    '....CPPPPC....',
    '...CCPPPPCC...',
    '..CPPCWWCPPC..',
    '.CPPPWWWWPPPC.',
    'CPPPWPPPPWPPPC',
    'CP.CPPPPPPC.PC',
    'C..CP.CC.PC..C',
    '...CP....PC...',
    '..EE......EE..',
    '..EE......EE..'
  ];

  for (const ship of SHIPS) {
    drawPixelGrid(
      scene,
      `ship_${ship.id}`,
      shipGrid,
      {
        C: ship.accentColor,
        P: ship.primaryColor,
        W: '#f8fafc',
        E: ship.engineColor
      },
      3
    );
  }

  // 2. Enemy sprites (12x12 grid at 3px = 36x36px)
  const enemyGrid = [
    '..AA....AA..',
    '...AP..PA...',
    '..APPPPPPA..',
    '.APPPWWPPPPA',
    'APPPWPPPWPPPA',
    'APPPPPPPPPPPA',
    '.APP.PP..PPA.',
    '..AP....PA..',
    '.AP.A..A.PA.',
    'A...A..A...A',
    '....A..A....',
    '............'
  ];

  for (const enemy of ENEMY_LIST) {
    drawPixelGrid(
      scene,
      `enemy_${enemy.id}`,
      enemyGrid,
      {
        P: enemy.primaryColor,
        A: enemy.accentColor,
        W: '#ffffff'
      },
      3
    );
  }

  // 3. Boss sprites (20x16 grid at 4px = 80x64px)
  const bossGrid = [
    '...AA..........AA...',
    '..APPA........APPA..',
    '.APPPPA......APPPPA.',
    'APPPPPPA....APPPPPPA',
    'APPPCCPPAAAA PPCCPPPA',
    'APPPPPPPPPPPPPPPPPPA',
    '.APPPWWPPPPPPWWPPPPA',
    '.APPPWCCPPPPCCWPPPPA',
    '..APPPPPPPPPPPPPPPA.',
    '...APPPPA..APPPPA...',
    '....APPA....APPA....',
    '...AA..AA..AA..AA...',
    '..AP....A..A....PA..',
    '..A.............A...',
    '....................',
    '....................'
  ].map((line) => line.replace(/\s+/g, ''));

  for (const boss of BOSSES) {
    drawPixelGrid(
      scene,
      `boss_${boss.id}`,
      bossGrid,
      {
        P: boss.primaryColor,
        A: boss.accentColor,
        C: boss.coreColor,
        W: '#ffffff'
      },
      4
    );
  }

  // 4. Projectiles, pickups, coins, particles
  drawPixelGrid(
    scene,
    'proj_player',
    ['.W.', 'CCC', 'CCC', 'CCC', '.C.'],
    { W: '#ffffff', C: '#38bdf8' },
    3
  );

  drawPixelGrid(
    scene,
    'proj_enemy',
    ['.R.', 'RRR', 'WRW', '.R.'],
    { R: '#ef4444', W: '#fecaca' },
    3
  );

  drawPixelGrid(
    scene,
    'proj_missile',
    ['.W.', 'ROR', 'RRR', 'FYF'],
    { W: '#ffffff', R: '#f97316', O: '#ea580c', F: '#ef4444', Y: '#fde047' },
    3
  );

  drawPixelGrid(
    scene,
    'coin_token',
    ['.YY.', 'YWWY', 'YWWY', '.YY.'],
    { Y: '#facc15', W: '#fef9c3' },
    3
  );

  drawPixelGrid(
    scene,
    'powerup_crate',
    ['CCCC', 'CWWC', 'CWWC', 'CCCC'],
    { C: '#22d3ee', W: '#ffffff' },
    4
  );

  drawPixelGrid(
    scene,
    'pixel_dot',
    ['WW', 'WW'],
    { W: '#ffffff' },
    2
  );
}
