import Phaser from 'phaser';
import { soundEngine } from '../../audio/soundEngine';
import { BALANCE, calculateReviveCost } from '../../config/balance';
import { evaluateAchievements } from '../../data/achievements';
import { getAbilityConfig } from '../../data/abilities';
import { getBossForWave } from '../../data/bosses';
import { getCosmeticById } from '../../data/cosmetics';
import { getShipById } from '../../data/ships';
import { getUpgradeConfig } from '../../data/upgrades';
import { saveManager } from '../../storage/saveManager';
import {
  ActivePowerUpState,
  EnemyConfig,
  PowerUpType,
  RunSummary,
  TurretTypeId
} from '../../types/game';
import { ABILITY_ICONS, POWERUP_ICONS, UI_ICONS } from '../../ui/icons';
import { getShipCosmeticTextureKey } from '../art/pixelTextures';
import { Boss } from '../entities/Boss';
import { Enemy, EnemyShotRequest } from '../entities/Enemy';
import { PlayerShip } from '../entities/PlayerShip';
import { PowerUpDrop } from '../entities/PowerUpDrop';
import { Projectile } from '../entities/Projectile';
import { Turret, TurretLaserHitCheck, TurretShotRequest } from '../entities/Turret';
import { AbilityController } from '../systems/AbilityController';
import { BackgroundRenderer } from '../systems/BackgroundRenderer';
import { ObjectPool } from '../systems/ObjectPool';
import { WaveManager } from '../systems/WaveManager';

interface CoinPickup {
  sprite: Phaser.GameObjects.Sprite;
  active: boolean;
  value: number;
  vy: number;
}

interface ParticleItem {
  rect: Phaser.GameObjects.Rectangle;
  active: boolean;
  vx: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface HudElements {
  wave: HTMLElement;
  waveBadge: HTMLElement;
  remaining: HTMLElement;
  coins: HTMLElement;
  hpLabel: HTMLElement;
  hpFill: HTMLElement;
  shdLabel: HTMLElement;
  shdFill: HTMLElement;
  powerUps: HTMLElement;
  bossBox: HTMLElement;
  bossTitle: HTMLElement;
  bossFill: HTMLElement;
  musicBtn: HTMLButtonElement;
  sfxBtn: HTMLButtonElement;
  modalHost: HTMLElement;
  abilityBtns: {
    btn: HTMLButtonElement;
    status: HTMLElement;
    lastClass: string;
    lastStatus: string;
  }[];
}

const POWERUP_META: Record<PowerUpType, { label: string; cls: string }> = {
  healthCell: { label: 'REPAIR', cls: 'chip-green' },
  shieldCell: { label: 'SHIELD', cls: 'chip-cyan' },
  rapidFire: { label: 'RAPID', cls: 'chip-gold' },
  damageBoost: { label: 'DMG+', cls: 'chip-red' },
  coinMagnet: { label: 'MAGNET', cls: 'chip-purple' },
  overcharge: { label: 'OVER', cls: 'chip-orange' }
};

const SLOT_KEYS = ['SPC', 'SHF', 'ALT'] as const;

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

export class GameScene extends Phaser.Scene {
  private bg!: BackgroundRenderer;
  private player!: PlayerShip;
  private waveMgr!: WaveManager;
  private abilities!: AbilityController;

  private playerBullets!: ObjectPool<Projectile>;
  private enemyBullets!: ObjectPool<Projectile>;
  private enemies!: ObjectPool<Enemy>;
  private turrets!: ObjectPool<Turret>;
  private powerUps!: ObjectPool<PowerUpDrop>;
  private coinsPool: CoinPickup[] = [];
  private particlesPool: ParticleItem[] = [];

  private boss: Boss | null = null;
  private activePowerUps: ActivePowerUpState[] = [];
  private shockwaveRing: Phaser.GameObjects.Arc | null = null;
  private shockwaveTimerMs = 0;
  private shockwaveMaxMs = 360;

  // Orbital drones (for plasmaOrbital ability)
  private droneSprites: Phaser.GameObjects.Sprite[] = [];
  private droneAngle = 0;
  private droneFireMs = 0;

  // Continuous player Solar Lance laser beam
  private playerLaserGfx: Phaser.GameObjects.Graphics | null = null;
  private playerLaserTickMs = 0;

  // Turret spawn cadence
  private turretSpawnTimerMs = 4800;

  // Upgrade cached combat modifiers
  private critChance = 0;
  private bulletBusterMult = 1;
  private passiveMagnetRadius = 0;

  private runCoinsEarned = 0;
  private runEnemiesDefeated = 0;
  private runBossesDefeated = 0;
  private runDurationMs = 0;
  private reviveUsed = false;
  private isPaused = false;
  private isGameOver = false;
  private waveTransitionTimerMs = 0;
  private wavePulseTimerMs = 0;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    Z: Phaser.Input.Keyboard.Key;
    J: Phaser.Input.Keyboard.Key;
    ENTER: Phaser.Input.Keyboard.Key;
    ESC: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
    ALT: Phaser.Input.Keyboard.Key;
    ONE: Phaser.Input.Keyboard.Key;
    TWO: Phaser.Input.Keyboard.Key;
    THREE: Phaser.Input.Keyboard.Key;
  };
  private keydownGuard: ((e: KeyboardEvent) => void) | null = null;

  private pointerActive = false;
  private activePointerId: number | null = null;
  private pointerTargetX: number | null = null;
  private pointerTargetY: number | null = null;

  private hudRoot!: HTMLDivElement;
  private hudEls: HudElements | null = null;
  private renderedModalMode: 'none' | 'paused' | 'gameover' = 'none';
  private lastHudWave = -1;
  private lastHudRemaining = -1;
  private lastHudCoins = -1;
  private lastHudHpText = '';
  private lastHudHpPct = -1;
  private lastHudShdText = '';
  private lastHudShdPct = -1;
  private lastHudBossKey = '';
  private lastHudBossPct = -1;
  private lastHudPowerUpSig = '';
  private lastMusicOn: boolean | null = null;
  private lastSfxOn: boolean | null = null;
  private lastChronoOn = false;

  constructor() {
    super({ key: 'GameScene' });
  }

  public create(): void {
    const { width, height } = this.scale;
    const state = saveManager.getState();

    this.runCoinsEarned = 0;
    this.runEnemiesDefeated = 0;
    this.runBossesDefeated = 0;
    this.runDurationMs = 0;
    this.reviveUsed = false;
    this.isPaused = false;
    this.isGameOver = false;
    this.waveTransitionTimerMs = 0;
    this.wavePulseTimerMs = 0;
    this.turretSpawnTimerMs = 4600;
    this.activePowerUps = [];
    this.boss = null;
    this.pointerActive = false;
    this.activePointerId = null;
    this.pointerTargetX = null;
    this.pointerTargetY = null;
    this.renderedModalMode = 'none';
    this.lastHudWave = -1;
    this.lastHudRemaining = -1;
    this.lastHudCoins = -1;
    this.lastHudHpText = '';
    this.lastHudHpPct = -1;
    this.lastHudShdText = '';
    this.lastHudShdPct = -1;
    this.lastHudBossKey = '';
    this.lastHudBossPct = -1;
    this.lastHudPowerUpSig = '';
    this.lastMusicOn = null;
    this.lastSfxOn = null;
    this.lastChronoOn = false;

    state.stats.totalRunsPlayed += 1;
    state.stats.shipUsage[state.selectedShipId] =
      (state.stats.shipUsage[state.selectedShipId] ?? 0) + 1;
    saveManager.persist(state);

    soundEngine.configure(state.settings);
    soundEngine.setMusicMode('combat');

    this.bg = new BackgroundRenderer(this, width, height);

    const shipCfg = getShipById(state.selectedShipId);
    const cosCfg = getCosmeticById(state.selectedCosmeticId);

    const hpUp = getUpgradeConfig('maxHealth');
    const shUp = getUpgradeConfig('maxShield');
    const dmgUp = getUpgradeConfig('weaponDamage');
    const spdUp = getUpgradeConfig('firingSpeed');
    const movUp = getUpgradeConfig('moveSpeed');
    const shRegenUp = getUpgradeConfig('shieldRegen');
    const critUp = getUpgradeConfig('critChance');
    const cdUp = getUpgradeConfig('abilityCooldown');
    const flakUp = getUpgradeConfig('bulletBuster');
    const magUp = getUpgradeConfig('magnetRange');

    const maxHp = shipCfg.baseHp + state.upgrades.maxHealth * hpUp.perLevelValue;
    const maxShield = shipCfg.baseShield + state.upgrades.maxShield * shUp.perLevelValue;
    const damage = shipCfg.damage + state.upgrades.weaponDamage * dmgUp.perLevelValue;
    const fireRateMult = 1 + state.upgrades.firingSpeed * (spdUp.perLevelValue / 100);
    const fireIntervalMs = shipCfg.fireIntervalMs / fireRateMult;
    const moveSpeed = shipCfg.moveSpeed + state.upgrades.moveSpeed * movUp.perLevelValue;
    const shieldRegenPerSec = (state.upgrades.shieldRegen ?? 0) * shRegenUp.perLevelValue;

    this.critChance = Math.min(0.65, ((state.upgrades.critChance ?? 0) * critUp.perLevelValue) / 100);
    this.bulletBusterMult = 1 + ((state.upgrades.bulletBuster ?? 0) * flakUp.perLevelValue) / 100;
    this.passiveMagnetRadius = (state.upgrades.magnetRange ?? 0) * magUp.perLevelValue;
    const cooldownScale = Math.max(
      0.45,
      1 - ((state.upgrades.abilityCooldown ?? 0) * cdUp.perLevelValue) / 100
    );

    this.player = new PlayerShip(
      this,
      width * 0.5,
      height - 110,
      shipCfg,
      maxHp,
      maxShield,
      moveSpeed,
      damage,
      fireIntervalMs,
      shieldRegenPerSec
    );
    const shipTexKey = getShipCosmeticTextureKey(this, shipCfg, cosCfg);
    this.player.sprite.setTexture(shipTexKey);
    this.player.sprite.clearTint();
    this.player.setThrusterColor(cosCfg.trailColor);

    this.playerLaserGfx = this.add.graphics().setDepth(11);
    this.playerLaserTickMs = 0;

    this.shockwaveRing = this.add
      .circle(-200, -200, 20, 0xa855f7, 0.08)
      .setStrokeStyle(3, 0xc084fc, 0.9)
      .setDepth(13)
      .setVisible(false);
    this.shockwaveTimerMs = 0;

    this.droneSprites = [
      this.add.sprite(-100, -100, 'orbital_drone').setDepth(11).setVisible(false),
      this.add.sprite(-100, -100, 'orbital_drone').setDepth(11).setVisible(false)
    ];
    this.droneAngle = 0;
    this.droneFireMs = 0;

    this.playerBullets = new ObjectPool<Projectile>(
      () => new Projectile(this),
      28,
      BALANCE.MAX_PLAYER_BULLETS
    );
    this.enemyBullets = new ObjectPool<Projectile>(
      () => new Projectile(this),
      32,
      BALANCE.MAX_ENEMY_BULLETS
    );
    this.enemies = new ObjectPool<Enemy>(() => new Enemy(this), 14, 30);
    this.turrets = new ObjectPool<Turret>(() => new Turret(this), 3, 4);
    this.powerUps = new ObjectPool<PowerUpDrop>(
      () => new PowerUpDrop(this),
      4,
      BALANCE.MAX_POWERUPS_ON_SCREEN
    );

    this.initCoinsAndParticles();

    this.abilities = new AbilityController(state.equippedAbilities, cooldownScale);
    this.waveMgr = new WaveManager();
    this.beginWave(1);

    this.setupInputs();
    this.createHudOverlay();

    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.bg?.resize(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', onResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', onResize);
      this.cleanupScene();
    });
  }

  private initCoinsAndParticles(): void {
    this.coinsPool = [];
    for (let i = 0; i < BALANCE.MAX_COINS_ON_SCREEN; i++) {
      const sprite = this.add.sprite(-120, -120, 'coin_token').setDepth(7).setVisible(false);
      this.coinsPool.push({ sprite, active: false, value: 5, vy: 110 });
    }

    this.particlesPool = [];
    for (let i = 0; i < BALANCE.MAX_PARTICLES; i++) {
      const rect = this.add.rectangle(-120, -120, 4, 4, 0xffffff, 1).setDepth(12).setVisible(false);
      this.particlesPool.push({
        rect,
        active: false,
        vx: 0,
        vy: 0,
        lifeMs: 0,
        maxLifeMs: 300
      });
    }
  }

  private setupInputs(): void {
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        Z: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Z),
        J: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J),
        ENTER: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
        ESC: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        SHIFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
        ALT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ALT),
        ONE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
        TWO: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
        THREE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE)
      };
    }

    // Prevent browser menu focus on Alt and button activation on Space during gameplay
    this.keydownGuard = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (e.code === 'AltLeft' || e.code === 'AltRight' || e.code === 'Space') {
        if (!this.isPaused && !this.isGameOver) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener('keydown', this.keydownGuard, { passive: false });

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      soundEngine.unlock();
      if (this.isPaused || this.isGameOver) return;
      const targetEl =
        pointer.event instanceof Event ? (pointer.event.target as HTMLElement | null) : null;
      if (targetEl && targetEl.closest('#ui-layer')) {
        return;
      }
      if (this.activePointerId === null) {
        this.activePointerId = pointer.id;
        this.pointerActive = true;
        this.pointerTargetX = pointer.x;
        this.pointerTargetY = pointer.y;
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.pointerActive && pointer.id === this.activePointerId) {
        this.pointerTargetX = pointer.x;
        this.pointerTargetY = pointer.y;
      }
    });

    const releasePointer = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id === this.activePointerId) {
        this.pointerActive = false;
        this.activePointerId = null;
        this.pointerTargetX = null;
        this.pointerTargetY = null;
      }
    };

    this.input.on('pointerup', releasePointer);
    this.input.on('pointerupoutside', releasePointer);
  }

  private beginWave(waveNumber: number): void {
    this.waveMgr.startWave(waveNumber);
    this.bg.setTheme(this.waveMgr.getSectorTheme());
    this.wavePulseTimerMs = 1400;

    const state = saveManager.getState();
    if (waveNumber > state.stats.highestWave) {
      state.stats.highestWave = waveNumber;
      evaluateAchievements(state);
      saveManager.persist(state);
    }

    if (this.waveMgr.isBossWave(waveNumber)) {
      const bossCfg = getBossForWave(waveNumber);
      this.boss = new Boss(this, this.scale.width * 0.5, bossCfg);
      soundEngine.setMusicMode('boss');
      soundEngine.playAbility();
    } else {
      soundEngine.setMusicMode('combat');
    }
  }

  private triggerShockwave(x: number, y: number, colorHex: number): void {
    if (!this.shockwaveRing) return;
    this.shockwaveRing.setPosition(x, y);
    this.shockwaveRing.setFillStyle(colorHex, 0.1);
    this.shockwaveRing.setStrokeStyle(3, colorHex, 0.95);
    this.shockwaveRing.setScale(1);
    this.shockwaveRing.setAlpha(1);
    this.shockwaveRing.setVisible(true);
    this.shockwaveTimerMs = this.shockwaveMaxMs;
  }

  private maybeSpawnTurret(dtMs: number): void {
    if (this.waveTransitionTimerMs > 0) return;
    const maxTurrets = this.waveMgr.currentWave >= 5 ? 3 : 2;
    const activeTurrets = this.turrets.getActiveItems();
    if (activeTurrets.length >= maxTurrets) return;

    this.turretSpawnTimerMs -= dtMs;
    if (this.turretSpawnTimerMs > 0) return;

    this.turretSpawnTimerMs = Phaser.Math.Between(7200, 10800);

    // Choose stationary turret variation based on wave progression
    const wave = this.waveMgr.currentWave;
    const pool: TurretTypeId[] = ['pulse', 'spread'];
    if (wave >= 2) pool.push('laser');
    if (wave >= 3) pool.push('plasma');
    // Allow laser turret occasionally even on wave 1 so players see variation early
    if (wave === 1 && Math.random() < 0.35) pool.push('laser');

    const kind = pool[Phaser.Math.Between(0, pool.length - 1)];

    // Find a non-overlapping stationary spot in upper space
    const padX = 44;
    const minY = Math.max(105, Math.round(this.scale.height * 0.17));
    const maxY = Math.max(minY + 30, Math.round(this.scale.height * 0.41));

    let chosenX = Phaser.Math.Between(padX, Math.max(padX + 10, this.scale.width - padX));
    let chosenY = Phaser.Math.Between(minY, maxY);

    for (let attempt = 0; attempt < 6; attempt++) {
      const cx = Phaser.Math.Between(padX, Math.max(padX + 10, this.scale.width - padX));
      const cy = Phaser.Math.Between(minY, maxY);
      const tooClose = activeTurrets.some((t) => Math.hypot(t.sprite.x - cx, t.sprite.y - cy) < 76);
      if (!tooClose) {
        chosenX = cx;
        chosenY = cy;
        break;
      }
    }

    this.turrets.acquire(chosenX, chosenY, kind, this.waveMgr.getHpScale());
  }

  public update(_time: number, delta: number): void {
    const dtMs = Math.min(delta, 50);
    const dtSec = dtMs / 1000;
    const state = saveManager.getState();

    if (this.keys && Phaser.Input.Keyboard.JustDown(this.keys.ESC) && !this.isGameOver) {
      this.togglePause();
    }

    if (this.isPaused || this.isGameOver) {
      this.renderHud();
      return;
    }

    this.runDurationMs += dtMs;
    const chronoActive = this.abilities.isActive('chronoField');
    const enemyTimeScale = chronoActive ? 0.35 : 1.0;

    this.bg.update(
      dtSec,
      this.abilities.isActive('overdrive') ? 1.55 : chronoActive ? 0.45 : 1.0
    );

    // Desktop ability keys: Space (slot 0), Shift (slot 1), Alt (slot 2) + 1/2/3 fallback
    if (this.keys) {
      if (
        Phaser.Input.Keyboard.JustDown(this.keys.SPACE) ||
        Phaser.Input.Keyboard.JustDown(this.keys.ONE)
      ) {
        this.triggerAbilitySlot(0);
      }
      if (
        Phaser.Input.Keyboard.JustDown(this.keys.SHIFT) ||
        Phaser.Input.Keyboard.JustDown(this.keys.TWO)
      ) {
        this.triggerAbilitySlot(1);
      }
      if (
        Phaser.Input.Keyboard.JustDown(this.keys.ALT) ||
        Phaser.Input.Keyboard.JustDown(this.keys.THREE)
      ) {
        this.triggerAbilitySlot(2);
      }
    }

    this.abilities.update(dtMs);
    const overdriveActive = this.abilities.isActive('overdrive');
    this.player.setBarrierActive(this.abilities.isActive('energyShield'));
    this.player.updateTimersAndRegen(dtMs, overdriveActive);

    if (this.shockwaveTimerMs > 0 && this.shockwaveRing) {
      this.shockwaveTimerMs = Math.max(0, this.shockwaveTimerMs - dtMs);
      const t = 1 - this.shockwaveTimerMs / this.shockwaveMaxMs;
      this.shockwaveRing.setScale(1 + t * 13);
      this.shockwaveRing.setAlpha(1 - t);
      if (this.shockwaveTimerMs <= 0) {
        this.shockwaveRing.setVisible(false);
      }
    }

    if (this.wavePulseTimerMs > 0) {
      this.wavePulseTimerMs = Math.max(0, this.wavePulseTimerMs - dtMs);
    }

    this.updatePowerUpsTimers(dtMs);
    this.updatePlayerMovement(dtSec);
    this.updatePlayerWeapons(dtMs, state.settings.autoFire);
    this.updatePlayerLaserBeam(dtMs);
    this.updateOrbitalDrones(dtMs);

    // Wave spawning & transition
    if (this.waveTransitionTimerMs > 0) {
      this.waveTransitionTimerMs -= dtMs;
      if (this.waveTransitionTimerMs <= 0) {
        this.beginWave(this.waveMgr.currentWave + 1);
      }
    } else {
      this.waveMgr.tickSpawn(
        dtMs * enemyTimeScale,
        this.enemies.getActiveItems().length,
        (cfg: EnemyConfig) => {
          const margin = cfg.radius + 24;
          const spawnX = Phaser.Math.Between(
            margin,
            Math.max(margin + 10, this.scale.width - margin)
          );
          this.enemies.acquire(
            spawnX,
            -24,
            cfg,
            this.waveMgr.getHpScale(),
            this.waveMgr.getSpeedScale()
          );
        }
      );
      this.maybeSpawnTurret(dtMs * enemyTimeScale);
    }

    // Update enemies, turrets & boss
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const bulletHpScale = Math.min(2.2, 1 + (this.waveMgr.currentWave - 1) * 0.06);

    const handleEnemyShot = (shot: EnemyShotRequest) => {
      const tex = shot.textureKey ?? 'proj_enemy';
      const bHp = shot.bulletHp ?? Math.round(14 * bulletHpScale);
      this.enemyBullets.acquire(
        shot.x,
        shot.y,
        shot.vx,
        shot.vy,
        shot.damage,
        false,
        tex,
        undefined,
        false,
        undefined,
        undefined,
        bHp,
        false
      );
    };

    const handleTurretShot = (shot: TurretShotRequest) => {
      this.enemyBullets.acquire(
        shot.x,
        shot.y,
        shot.vx,
        shot.vy,
        shot.damage,
        false,
        shot.textureKey,
        undefined,
        false,
        undefined,
        undefined,
        shot.bulletHp,
        false
      );
    };

    const handleTurretLaser = (beam: TurretLaserHitCheck) => {
      const dist = pointToSegmentDist(px, py, beam.x1, beam.y1, beam.x2, beam.y2);
      if (dist <= this.player.radius + 9) {
        this.damagePlayer(beam.damage);
      }
    };

    this.enemies.forEachActive((enemy) => {
      enemy.update(
        dtMs,
        this.scale.width,
        this.scale.height,
        px,
        py,
        handleEnemyShot,
        enemyTimeScale
      );
    });

    this.turrets.forEachActive((turret) => {
      turret.update(
        dtMs,
        this.scale.height,
        px,
        py,
        this.waveMgr.getHpScale(),
        enemyTimeScale,
        handleTurretShot,
        handleTurretLaser,
        () => soundEngine.playLaser()
      );
    });

    if (this.boss && this.boss.active) {
      this.boss.update(dtMs, this.scale.width, px, py, handleEnemyShot, enemyTimeScale);
    }

    // Update projectiles, powerups, coins, particles
    this.playerBullets.forEachActive((b) => b.update(dtSec, this.scale.width, this.scale.height, 1));
    this.enemyBullets.forEachActive((b) =>
      b.update(dtSec, this.scale.width, this.scale.height, enemyTimeScale)
    );
    this.powerUps.forEachActive((p) => {
      p.update(dtSec, this.scale.height);
      if (p.active && this.passiveMagnetRadius > 0) {
        const dx = px - p.sprite.x;
        const dy = py - p.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist <= this.passiveMagnetRadius) {
          p.sprite.x += (dx / dist) * 260 * dtSec;
          p.sprite.y += (dy / dist) * 260 * dtSec;
        }
      }
    });

    this.updateCoins(dtSec, state.settings.sfxEnabled && state.settings.sfxVolume > 0);
    this.updateParticles(dtMs, state.settings.particlesEnabled);

    // Collisions (including shootable enemy bullets & turrets)
    this.handleCollisions();

    // Wave clear check
    const activeEnemyCount = this.enemies.getActiveItems().length;
    const bossAlive = Boolean(this.boss && this.boss.active);
    if (
      this.waveTransitionTimerMs <= 0 &&
      !this.waveMgr.waveClearTriggered &&
      this.waveMgr.spawnedCount >= this.waveMgr.totalEnemiesToSpawn &&
      activeEnemyCount === 0 &&
      !bossAlive
    ) {
      this.waveMgr.waveClearTriggered = true;
      this.waveTransitionTimerMs = BALANCE.WAVE_TRANSITION_MS;
      const bonusCoins = 20 + this.waveMgr.currentWave * 6;
      this.grantCoins(bonusCoins);
      this.saveProgressNow();
    }

    this.renderHud();
  }

  private updatePlayerLaserBeam(dtMs: number): void {
    if (!this.playerLaserGfx) return;
    this.playerLaserGfx.clear();

    if (!this.abilities.isActive('laserCannon')) {
      this.playerLaserTickMs = 0;
      return;
    }

    const px = this.player.sprite.x;
    const py = this.player.sprite.y - 22;
    const flicker = Math.floor(this.time.now / 45) % 2 === 0;

    // Blazing crimson-gold player Solar Lance continuous beam (unblockable by enemy bullets!)
    this.playerLaserGfx.lineStyle(flicker ? 16 : 13, 0xf43f5e, 0.36);
    this.playerLaserGfx.lineBetween(px, py, px, 0);
    this.playerLaserGfx.lineStyle(flicker ? 9 : 7, 0xfb7185, 0.9);
    this.playerLaserGfx.lineBetween(px, py, px, 0);
    this.playerLaserGfx.lineStyle(4, 0xffffff, 1);
    this.playerLaserGfx.lineBetween(px, py, px, 0);
    this.playerLaserGfx.fillStyle(0xffffff, 0.95);
    this.playerLaserGfx.fillCircle(px, py, flicker ? 7 : 5);

    this.playerLaserTickMs -= dtMs;
    if (this.playerLaserTickMs > 0) return;
    this.playerLaserTickMs = 110;

    const beamDmg = Math.round(this.player.baseDamage * 1.45);
    const beamHalfWidth = 20;

    this.enemies.forEachActive((e) => {
      if (e.sprite.y < py && Math.abs(e.sprite.x - px) <= beamHalfWidth + e.radius) {
        this.damageEnemy(e, beamDmg);
      }
    });
    this.turrets.forEachActive((t) => {
      if (t.sprite.y < py && Math.abs(t.sprite.x - px) <= beamHalfWidth + t.radius) {
        this.damageTurret(t, Math.round(beamDmg * this.bulletBusterMult));
      }
    });
    if (
      this.boss &&
      this.boss.active &&
      this.boss.sprite.y < py &&
      Math.abs(this.boss.sprite.x - px) <= beamHalfWidth + this.boss.radius
    ) {
      this.damageBoss(beamDmg);
    }
  }

  private updateOrbitalDrones(dtMs: number): void {
    const active = this.abilities.isActive('plasmaOrbital');
    if (!active) {
      for (const d of this.droneSprites) {
        if (d.visible) d.setVisible(false);
      }
      return;
    }

    this.droneAngle += (dtMs / 1000) * 3.8;
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    for (let i = 0; i < this.droneSprites.length; i++) {
      const angle = this.droneAngle + i * Math.PI;
      const dx = px + Math.cos(angle) * 44;
      const dy = py + Math.sin(angle) * 28;
      this.droneSprites[i].setPosition(dx, dy).setVisible(true);
    }

    this.droneFireMs -= dtMs;
    if (this.droneFireMs > 0) return;
    this.droneFireMs = 310;

    // Pick nearest threat (enemy, turret, or boss)
    let targetX = px;
    let targetY = py - 240;
    let bestDist = Infinity;

    this.enemies.forEachActive((e) => {
      const d = Math.hypot(e.sprite.x - px, e.sprite.y - py);
      if (d < bestDist) {
        bestDist = d;
        targetX = e.sprite.x;
        targetY = e.sprite.y;
      }
    });
    this.turrets.forEachActive((t) => {
      const d = Math.hypot(t.sprite.x - px, t.sprite.y - py);
      if (d < bestDist) {
        bestDist = d;
        targetX = t.sprite.x;
        targetY = t.sprite.y;
      }
    });
    if (this.boss && this.boss.active && bestDist === Infinity) {
      targetX = this.boss.sprite.x;
      targetY = this.boss.sprite.y;
    }

    const dmg = Math.max(10, Math.round(this.player.baseDamage * 0.85));
    for (const d of this.droneSprites) {
      const vx = targetX - d.x;
      const vy = targetY - d.y;
      const len = Math.hypot(vx, vy) || 1;
      this.playerBullets.acquire(
        d.x,
        d.y - 6,
        (vx / len) * 560,
        (vy / len) * 560,
        dmg,
        true,
        'proj_player',
        0xc084fc
      );
    }
  }

  private updatePlayerMovement(dtSec: number): void {
    let dx = 0;
    let dy = 0;

    if (this.cursors?.left.isDown || this.keys?.A.isDown) dx -= 1;
    if (this.cursors?.right.isDown || this.keys?.D.isDown) dx += 1;
    if (this.cursors?.up.isDown || this.keys?.W.isDown) dy -= 1;
    if (this.cursors?.down.isDown || this.keys?.S.isDown) dy += 1;

    const speedMult = this.abilities.isActive('overdrive') ? 1.45 : 1.0;
    const speed = this.player.moveSpeed * speedMult;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      this.player.sprite.x += (dx / len) * speed * dtSec;
      this.player.sprite.y += (dy / len) * speed * dtSec;
    } else if (
      this.pointerActive &&
      this.pointerTargetX !== null &&
      this.pointerTargetY !== null
    ) {
      const diffX = this.pointerTargetX - this.player.sprite.x;
      const diffY = this.pointerTargetY - 40 - this.player.sprite.y;
      const dist = Math.hypot(diffX, diffY);
      if (dist > 4) {
        const step = Math.min(dist, speed * 1.1 * dtSec);
        this.player.sprite.x += (diffX / dist) * step;
        this.player.sprite.y += (diffY / dist) * step;
      }
    }

    const padX = 24;
    const topLimit = this.scale.height * 0.44;
    const bottomLimit = this.scale.height - 82;
    this.player.sprite.x = Phaser.Math.Clamp(this.player.sprite.x, padX, this.scale.width - padX);
    this.player.sprite.y = Phaser.Math.Clamp(this.player.sprite.y, topLimit, bottomLimit);
  }

  private updatePlayerWeapons(_dtMs: number, autoFire: boolean): void {
    const manualFiring = Boolean(
      this.keys?.Z.isDown || this.keys?.J.isDown || this.keys?.ENTER.isDown || this.pointerActive
    );
    const shouldFire = autoFire || manualFiring;
    if (!shouldFire || this.player.fireCooldownMs > 0) return;

    const state = saveManager.getState();
    const cosCfg = getCosmeticById(state.selectedCosmeticId);
    const projTint = parseInt(cosCfg.projectileColor.replace('#', ''), 16);

    const rapidMult =
      (this.hasActivePowerUp('rapidFire') ? 1.65 : 1) *
      (this.hasActivePowerUp('overcharge') ? 1.4 : 1) *
      (this.abilities.isActive('overdrive') ? 1.5 : 1);

    const dmgMult =
      (this.hasActivePowerUp('damageBoost') ? 1.55 : 1) *
      (this.hasActivePowerUp('overcharge') ? 1.5 : 1) *
      (this.abilities.isActive('laserCannon') ? 2.1 : 1);

    const isCrit = this.critChance > 0 && Math.random() < this.critChance;
    const dmg = Math.round(this.player.baseDamage * dmgMult * (isCrit ? 2 : 1));
    this.player.fireCooldownMs = Math.max(55, this.player.fireIntervalMs / rapidMult);

    const px = this.player.sprite.x;
    const py = this.player.sprite.y - 20;
    const laserActive = this.abilities.isActive('laserCannon');
    const spreadActive = this.abilities.isActive('tripleSpread');
    const projTex = laserActive ? 'proj_laser' : 'proj_player';
    const finalTint = laserActive ? undefined : isCrit ? 0xfef08a : projTint;
    const piercing = laserActive;

    if (spreadActive) {
      const angles = [-0.34, -0.17, 0, 0.17, 0.34];
      for (const a of angles) {
        const vx = Math.sin(a) * 560;
        const vy = -Math.cos(a) * 560;
        this.playerBullets.acquire(px, py, vx, vy, dmg, true, projTex, finalTint, false, undefined, undefined, 1, piercing);
      }
    } else if (this.abilities.isActive('doubleShot') || this.hasActivePowerUp('overcharge')) {
      this.playerBullets.acquire(px - 11, py, 0, -560, dmg, true, projTex, finalTint, false, undefined, undefined, 1, piercing);
      this.playerBullets.acquire(px + 11, py, 0, -560, dmg, true, projTex, finalTint, false, undefined, undefined, 1, piercing);
    } else {
      this.playerBullets.acquire(px, py, 0, -560, dmg, true, projTex, finalTint, false, undefined, undefined, 1, piercing);
    }

    this.player.triggerMuzzleFlash();
    soundEngine.playShoot();
  }

  public triggerAbilitySlot(index: number): void {
    if (this.isPaused || this.isGameOver) return;
    const activated = this.abilities.tryActivate(index);
    if (!activated) return;

    const state = saveManager.getState();
    state.stats.abilityUsage[activated] = (state.stats.abilityUsage[activated] ?? 0) + 1;
    saveManager.persistDeferred(state);
    soundEngine.playAbility();

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    if (activated === 'empBlast') {
      this.enemyBullets.forEachActive((b) => b.deactivate());
      this.enemies.forEachActive((e) => {
        const dist = Math.hypot(e.sprite.x - px, e.sprite.y - py);
        if (dist < 280) {
          this.damageEnemy(e, 75);
        }
      });
      this.turrets.forEachActive((t) => {
        const dist = Math.hypot(t.sprite.x - px, t.sprite.y - py);
        if (dist < 320) {
          this.damageTurret(t, 85);
        }
      });
      if (this.boss && this.boss.active) {
        this.damageBoss(140);
      }
      this.triggerShockwave(px, py, 0xa855f7);
      this.spawnBurst(px, py, 0xa855f7, 24);
    } else if (activated === 'nanoRepair') {
      this.player.hp = Math.min(
        this.player.maxHp,
        this.player.hp + Math.round(this.player.maxHp * 0.35)
      );
      this.player.shield = Math.min(
        this.player.maxShield,
        this.player.shield + Math.round(this.player.maxShield * 0.45)
      );
      this.triggerShockwave(px, py, 0x4ade80);
      this.spawnBurst(px, py, 0x4ade80, 18);
    } else if (activated === 'bulletEater') {
      let absorbed = 0;
      this.enemyBullets.forEachActive((b) => {
        this.spawnBurst(b.sprite.x, b.sprite.y, 0x2dd4bf, 3);
        b.deactivate();
        absorbed++;
      });
      if (absorbed > 0) {
        this.player.shield = Math.min(this.player.maxShield, this.player.shield + absorbed * 4);
        this.grantCoins(absorbed * 2);
      }
      this.triggerShockwave(px, py, 0x2dd4bf);
    } else if (activated === 'chronoField') {
      this.triggerShockwave(px, py, 0x60a5fa);
    } else if (activated === 'starfallRain') {
      const count = 12;
      for (let i = 0; i < count; i++) {
        const x = 24 + ((this.scale.width - 48) * i) / (count - 1);
        this.playerBullets.acquire(
          x,
          this.scale.height - 20,
          Phaser.Math.Between(-24, 24),
          -620,
          Math.round(this.player.baseDamage * 2.8),
          true,
          'proj_starfall',
          undefined,
          false,
          undefined,
          undefined,
          1,
          true
        );
      }
      this.triggerShockwave(px, py, 0xfacc15);
    } else if (activated === 'missileBarrage') {
      const targets: { x: number; y: number }[] = [];
      this.enemies.forEachActive((e) => targets.push({ x: e.sprite.x, y: e.sprite.y }));
      this.turrets.forEachActive((t) => targets.push({ x: t.sprite.x, y: t.sprite.y }));
      for (let i = 0; i < 8; i++) {
        const target = targets[i % Math.max(1, targets.length)];
        const tx =
          this.boss && this.boss.active ? this.boss.sprite.x : target?.x ?? this.scale.width * 0.5;
        const ty = this.boss && this.boss.active ? this.boss.sprite.y : target?.y ?? 120;
        const spreadVx = (i - 3.5) * 45;
        this.playerBullets.acquire(
          px + (i - 3.5) * 7,
          py - 16,
          spreadVx,
          -440,
          38,
          true,
          'proj_missile',
          undefined,
          true,
          tx,
          ty
        );
      }
    }
  }

  private updatePowerUpsTimers(dtMs: number): void {
    for (let i = this.activePowerUps.length - 1; i >= 0; i--) {
      this.activePowerUps[i].remainingMs -= dtMs;
      if (this.activePowerUps[i].remainingMs <= 0) {
        this.activePowerUps.splice(i, 1);
      }
    }
  }

  private hasActivePowerUp(type: PowerUpType): boolean {
    return this.activePowerUps.some((p) => p.type === type && p.remainingMs > 0);
  }

  private grantPowerUp(type: PowerUpType): void {
    soundEngine.playPowerUp();
    if (type === 'healthCell') {
      this.player.healPercentMissing(BALANCE.POWERUP_CELL_RESTORE_RATIO);
      return;
    }
    if (type === 'shieldCell') {
      this.player.restoreShieldPercentMissing(BALANCE.POWERUP_CELL_RESTORE_RATIO);
      return;
    }

    const duration = BALANCE.POWERUP_DURATIONS_MS[type];
    const existing = this.activePowerUps.find((p) => p.type === type);
    if (existing) {
      existing.remainingMs = duration;
      existing.totalMs = duration;
    } else {
      this.activePowerUps.push({ type, remainingMs: duration, totalMs: duration });
    }
  }

  private rollPowerUpDrop(x: number, y: number, baseChance: number): void {
    const state = saveManager.getState();
    const luckCfg = getUpgradeConfig('powerUpLuck');
    const luckBonus = state.upgrades.powerUpLuck * (luckCfg.perLevelValue / 100);
    const chance = Math.min(0.75, baseChance + luckBonus);
    if (Math.random() > chance) return;

    const totalWeight = BALANCE.POWERUP_DROP_WEIGHTS.reduce((s, w) => s + w.weight, 0);
    let roll = Math.random() * totalWeight;
    for (const item of BALANCE.POWERUP_DROP_WEIGHTS) {
      roll -= item.weight;
      if (roll <= 0) {
        this.powerUps.acquire(x, y, item.type);
        return;
      }
    }
  }

  private spawnCoins(x: number, y: number, amount: number): void {
    const count = Math.min(5, Math.max(1, Math.ceil(amount / 18)));
    const perCoin = Math.max(1, Math.round(amount / count));

    let spawned = 0;
    for (const c of this.coinsPool) {
      if (!c.active) {
        c.active = true;
        c.value = perCoin;
        c.vy = Phaser.Math.Between(90, 145);
        c.sprite.setPosition(
          x + Phaser.Math.Between(-16, 16),
          y + Phaser.Math.Between(-10, 10)
        );
        c.sprite.setVisible(true);
        c.sprite.setActive(true);
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private updateCoins(dtSec: number, sfxEnabled: boolean): void {
    const magnetActive = this.hasActivePowerUp('coinMagnet') || this.hasActivePowerUp('overcharge');
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    for (const c of this.coinsPool) {
      if (!c.active) continue;

      const dx = px - c.sprite.x;
      const dy = py - c.sprite.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (magnetActive || (this.passiveMagnetRadius > 0 && dist <= this.passiveMagnetRadius)) {
        const pullSpeed = magnetActive ? 360 : 280;
        c.sprite.x += (dx / dist) * pullSpeed * dtSec;
        c.sprite.y += (dy / dist) * pullSpeed * dtSec;
      } else {
        c.sprite.y += c.vy * dtSec;
      }

      if (dist <= this.player.radius + 14) {
        this.grantCoins(c.value);
        if (sfxEnabled) soundEngine.playCoin();
        this.deactivateCoin(c);
        continue;
      }

      if (c.sprite.y > this.scale.height + 24) {
        this.deactivateCoin(c);
      }
    }
  }

  private deactivateCoin(c: CoinPickup): void {
    c.active = false;
    c.sprite.setVisible(false);
    c.sprite.setActive(false);
    c.sprite.setPosition(-120, -120);
  }

  private grantCoins(rawAmount: number): void {
    const state = saveManager.getState();
    const bonusCfg = getUpgradeConfig('coinBonus');
    const mult = 1 + state.upgrades.coinBonus * (bonusCfg.perLevelValue / 100);
    const finalCoins = Math.max(1, Math.round(rawAmount * mult));
    state.coins += finalCoins;
    state.stats.totalCoinsEarned += finalCoins;
    this.runCoinsEarned += finalCoins;
    saveManager.persistDeferred(state);
  }

  private spawnBurst(x: number, y: number, colorHex: number, count: number): void {
    const state = saveManager.getState();
    if (!state.settings.particlesEnabled) return;

    let spawned = 0;
    for (const p of this.particlesPool) {
      if (!p.active) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Phaser.Math.Between(55, 210);
        p.active = true;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.lifeMs = 0;
        p.maxLifeMs = Phaser.Math.Between(220, 460);
        p.rect.setFillStyle(colorHex, 1);
        p.rect.setPosition(x, y);
        p.rect.setVisible(true);
        p.rect.setActive(true);
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private updateParticles(dtMs: number, enabled: boolean): void {
    const dtSec = dtMs / 1000;
    for (const p of this.particlesPool) {
      if (!p.active) continue;
      if (!enabled) {
        p.active = false;
        p.rect.setVisible(false);
        continue;
      }
      p.lifeMs += dtMs;
      if (p.lifeMs >= p.maxLifeMs) {
        p.active = false;
        p.rect.setVisible(false);
        continue;
      }
      p.rect.x += p.vx * dtSec;
      p.rect.y += p.vy * dtSec;
      p.rect.setAlpha(1 - p.lifeMs / p.maxLifeMs);
    }
  }

  private handleCollisions(): void {
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    // Player bullets vs Enemy Bullets (shootable enemy projectiles with HP!), Enemies, Turrets & Boss
    this.playerBullets.forEachActive((bullet) => {
      let consumed = false;

      // 1. Player bullet vs Destructible Enemy Bullets
      this.enemyBullets.forEachActive((eb) => {
        if (consumed || !eb.active) return;
        const dist = Math.hypot(bullet.sprite.x - eb.sprite.x, bullet.sprite.y - eb.sprite.y);
        if (dist <= bullet.radius + eb.radius + 4) {
          const flakDmg = Math.round(bullet.damage * this.bulletBusterMult);
          const bx = eb.sprite.x;
          const by = eb.sprite.y;
          const destroyed = eb.takeDamage(flakDmg);
          this.spawnBurst(bx, by, destroyed ? 0xfef08a : 0xf97316, destroyed ? 6 : 3);
          if (destroyed) {
            soundEngine.playHit();
          }
          if (!bullet.piercing) {
            consumed = true;
          }
        }
      });

      // 2. Player bullet vs Stationary Turrets
      if (!consumed) {
        this.turrets.forEachActive((turret) => {
          if (consumed || !turret.active) return;
          const dist = Math.hypot(
            bullet.sprite.x - turret.sprite.x,
            bullet.sprite.y - turret.sprite.y
          );
          if (dist <= bullet.radius + turret.radius) {
            this.damageTurret(turret, Math.round(bullet.damage * this.bulletBusterMult));
            if (!bullet.piercing) {
              consumed = true;
            }
          }
        });
      }

      // 3. Player bullet vs Enemies
      if (!consumed) {
        this.enemies.forEachActive((enemy) => {
          if (consumed || !enemy.active) return;
          const dist = Math.hypot(
            bullet.sprite.x - enemy.sprite.x,
            bullet.sprite.y - enemy.sprite.y
          );
          if (dist <= bullet.radius + enemy.radius) {
            this.damageEnemy(enemy, bullet.damage);
            if (!bullet.piercing) {
              consumed = true;
            }
          }
        });
      }

      // 4. Player bullet vs Boss
      if (!consumed && this.boss && this.boss.active) {
        const dist = Math.hypot(
          bullet.sprite.x - this.boss.sprite.x,
          bullet.sprite.y - this.boss.sprite.y
        );
        if (dist <= bullet.radius + this.boss.radius) {
          this.damageBoss(bullet.damage);
          consumed = true;
        }
      }

      if (consumed) {
        bullet.deactivate();
      }
    });

    // Enemy bullets vs Player
    this.enemyBullets.forEachActive((bullet) => {
      if (!bullet.active) return;
      const dist = Math.hypot(bullet.sprite.x - px, bullet.sprite.y - py);
      if (dist <= bullet.radius + this.player.radius * 0.72) {
        bullet.deactivate();
        this.damagePlayer(bullet.damage);
      }
    });

    // Enemies vs Player
    this.enemies.forEachActive((enemy) => {
      if (!enemy.active) return;
      const dist = Math.hypot(enemy.sprite.x - px, enemy.sprite.y - py);
      if (dist <= enemy.radius + this.player.radius * 0.8) {
        this.damagePlayer(enemy.damage);
        this.damageEnemy(enemy, enemy.hp);
      }
    });

    // Turrets vs Player collision
    this.turrets.forEachActive((turret) => {
      if (!turret.active) return;
      const dist = Math.hypot(turret.sprite.x - px, turret.sprite.y - py);
      if (dist <= turret.radius + this.player.radius * 0.8) {
        this.damagePlayer(18);
        this.damageTurret(turret, 45);
      }
    });

    // Power-ups vs Player
    this.powerUps.forEachActive((drop) => {
      if (!drop.active) return;
      const dist = Math.hypot(drop.sprite.x - px, drop.sprite.y - py);
      if (dist <= drop.radius + this.player.radius + 8) {
        const kind = drop.kind;
        drop.deactivate();
        this.grantPowerUp(kind);
      }
    });
  }

  private damageTurret(turret: Turret, amount: number): void {
    if (!turret.active) return;
    turret.hp -= amount;
    turret.flashHit();
    soundEngine.playHit();
    this.spawnBurst(turret.sprite.x, turret.sprite.y, 0x38bdf8, 5);

    if (turret.hp <= 0) {
      const tx = turret.sprite.x;
      const ty = turret.sprite.y;
      const reward = turret.coinReward;
      const dropChance = turret.dropChance;

      turret.deactivate();
      this.runEnemiesDefeated += 1;

      const state = saveManager.getState();
      state.stats.totalEnemiesDefeated += 1;
      evaluateAchievements(state);
      saveManager.persistDeferred(state);

      soundEngine.playExplosion(false);
      this.spawnBurst(tx, ty, 0xf97316, 16);
      this.spawnCoins(tx, ty, reward);
      this.rollPowerUpDrop(tx, ty, dropChance);
    }
  }

  private damageEnemy(enemy: Enemy, amount: number): void {
    if (!enemy.active) return;
    enemy.hp -= amount;
    enemy.flashHit();
    soundEngine.playHit();
    this.spawnBurst(enemy.sprite.x, enemy.sprite.y, 0xfbbf24, 5);

    if (enemy.hp <= 0) {
      const ex = enemy.sprite.x;
      const ey = enemy.sprite.y;
      const reward = enemy.coinReward;
      const dropChance = enemy.dropChance;

      enemy.deactivate();
      this.waveMgr.defeatedCount += 1;
      this.runEnemiesDefeated += 1;

      const state = saveManager.getState();
      state.stats.totalEnemiesDefeated += 1;
      evaluateAchievements(state);
      saveManager.persistDeferred(state);

      soundEngine.playExplosion(false);
      this.spawnBurst(ex, ey, 0xf97316, 12);
      this.spawnCoins(ex, ey, reward);
      this.rollPowerUpDrop(ex, ey, dropChance);
    }
  }

  private damageBoss(amount: number): void {
    if (!this.boss || !this.boss.active) return;
    this.boss.hp -= amount;
    this.boss.flashHit();
    soundEngine.playHit();
    this.spawnBurst(this.boss.sprite.x, this.boss.sprite.y, 0xf43f5e, 6);

    if (this.boss.hp <= 0) {
      const bx = this.boss.sprite.x;
      const by = this.boss.sprite.y;
      const reward = this.boss.config.coinReward;
      const drops = this.boss.config.dropCount;

      this.boss.destroy();
      this.boss = null;
      this.runBossesDefeated += 1;

      const state = saveManager.getState();
      state.stats.totalBossesDefeated += 1;
      evaluateAchievements(state);
      saveManager.persist(state);

      soundEngine.playExplosion(true);
      this.triggerShockwave(bx, by, 0xfacc15);
      this.spawnBurst(bx, by, 0xfacc15, 28);
      this.spawnCoins(bx, by, reward);
      for (let i = 0; i < drops; i++) {
        this.rollPowerUpDrop(bx + (i - 1) * 20, by, 1.0);
      }
      this.saveProgressNow();
    }
  }

  private damagePlayer(rawAmount: number): void {
    const res = this.player.applyDamage(rawAmount);
    if (!res.damaged) return;

    const state = saveManager.getState();
    soundEngine.playExplosion(res.died);
    if (state.settings.screenShake) {
      this.cameras.main.shake(res.died ? 260 : 110, res.died ? 0.015 : 0.006);
    }

    if (res.died) {
      this.isGameOver = true;
      this.saveProgressNow();
    }
  }

  private saveProgressNow(): void {
    const state = saveManager.getState();
    state.stats.totalPlaytimeSec += Math.floor(this.runDurationMs / 1000);
    this.runDurationMs %= 1000;
    if (this.waveMgr.currentWave > state.stats.highestWave) {
      state.stats.highestWave = this.waveMgr.currentWave;
    }
    evaluateAchievements(state);
    saveManager.persist(state);
  }

  private toggleMusicMute(): void {
    const state = saveManager.getState();
    state.settings.musicEnabled = !state.settings.musicEnabled;
    saveManager.persist(state);
    soundEngine.configure(state.settings);
    this.renderHud();
  }

  private toggleSfxMute(): void {
    const state = saveManager.getState();
    state.settings.sfxEnabled = !state.settings.sfxEnabled;
    saveManager.persist(state);
    soundEngine.configure(state.settings);
    if (state.settings.sfxEnabled) {
      soundEngine.playClick();
    }
    this.renderHud();
  }

  private togglePause(): void {
    if (this.isGameOver) return;
    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      this.pointerActive = false;
      this.activePointerId = null;
      this.pointerTargetX = null;
      this.pointerTargetY = null;
      this.saveProgressNow();
    }
    this.renderHud();
  }

  private exitToHub(): void {
    this.saveProgressNow();
    this.scene.start('HubScene');
  }

  private attemptRevive(): void {
    if (this.reviveUsed) return;
    const cost = calculateReviveCost(this.waveMgr.currentWave);
    const state = saveManager.getState();
    if (state.coins < cost) return;

    state.coins -= cost;
    saveManager.persist(state);

    this.reviveUsed = true;
    this.isGameOver = false;
    this.player.revive();
    this.enemyBullets.forEachActive((b) => b.deactivate());
    soundEngine.playPurchase();
    this.renderHud();
  }

  private stopUiPropagation(el: HTMLElement): void {
    const halt = (e: Event) => {
      e.stopPropagation();
      soundEngine.unlock();
    };
    el.addEventListener('pointerdown', halt);
    el.addEventListener('mousedown', halt);
    el.addEventListener('touchstart', halt, { passive: true });
  }

  private createHudOverlay(): void {
    const layer = document.getElementById('ui-layer');
    if (!layer) return;
    layer.innerHTML = '';

    this.hudRoot = document.createElement('div');
    this.hudRoot.className = 'hud-shell';

    const abilityButtonsHtml = this.abilities.slots
      .map((slot, idx) => {
        const cfg = getAbilityConfig(slot.id);
        const keyLabel = SLOT_KEYS[idx] ?? String(idx + 1);
        return `<button type="button" class="ability-btn is-ready" data-slot="${idx}" style="--ab-accent:${cfg.accentColor}" title="${cfg.name} (${keyLabel})">
          <span class="ability-key">${keyLabel}</span>
          <span class="ability-icon">${ABILITY_ICONS[slot.id]}</span>
          <span class="ability-name">${cfg.name}</span>
          <span class="ability-status">READY</span>
        </button>`;
      })
      .join('');

    this.hudRoot.innerHTML = `
      <div class="hud-header">
        <div class="hud-top">
          <div id="hud-wave-badge" class="hud-wave-badge">
            <span class="wave-tag">W<strong id="hud-wave">1</strong></span>
            <span class="hostile-sep">•</span>
            <span class="hostile-count" title="Remaining Hostiles"><strong id="hud-remaining">0</strong></span>
          </div>
          <div class="hud-right-group">
            <div class="hud-coin-mini">${UI_ICONS.coin}<strong id="hud-coins">0</strong></div>
            <button type="button" id="hud-music-btn" class="hud-icon-btn" title="Toggle Music" aria-label="Toggle Music"></button>
            <button type="button" id="hud-sfx-btn" class="hud-icon-btn" title="Toggle Game Sound" aria-label="Toggle Game Sound"></button>
            <button type="button" id="hud-pause-btn" class="hud-icon-btn" title="Pause (ESC)" aria-label="Pause">${UI_ICONS.pause}</button>
          </div>
        </div>
        <div class="hud-status">
          <div class="meter-line">
            ${UI_ICONS.hp}
            <div class="bar-track"><div id="hud-hp-fill" class="bar-fill hp-fill" style="width:100%"></div></div>
            <span id="hud-hp-label" class="meter-val">100</span>
          </div>
          <div class="meter-line">
            ${UI_ICONS.shield}
            <div class="bar-track"><div id="hud-shd-fill" class="bar-fill shd-fill" style="width:100%"></div></div>
            <span id="hud-shd-label" class="meter-val">100</span>
          </div>
          <div id="hud-powerups" class="powerup-row"></div>
        </div>
        <div id="hud-boss" class="boss-hud" hidden>
          <div id="hud-boss-title" class="boss-hud-title"></div>
          <div class="bar-track boss-track">
            <div id="hud-boss-fill" class="bar-fill boss-fill" style="width:100%"></div>
          </div>
        </div>
      </div>
      <div class="hud-bottom-wrap">
        <div class="hud-bottom">${abilityButtonsHtml}</div>
        <div class="hud-credit">Created by Nikhil Yerraguntla.</div>
      </div>
      <div id="hud-modal-host"></div>
    `;

    layer.appendChild(this.hudRoot);

    const musicBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-music-btn')!;
    this.stopUiPropagation(musicBtn);
    musicBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleMusicMute();
    });

    const sfxBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-sfx-btn')!;
    this.stopUiPropagation(sfxBtn);
    sfxBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleSfxMute();
    });

    const pauseBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-pause-btn')!;
    this.stopUiPropagation(pauseBtn);
    pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePause();
    });

    const abilityBtns: HudElements['abilityBtns'] = [];
    this.hudRoot.querySelectorAll<HTMLButtonElement>('.ability-btn').forEach((btn) => {
      const idx = Number(btn.dataset.slot);
      const status = btn.querySelector<HTMLElement>('.ability-status')!;
      this.stopUiPropagation(btn);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.triggerAbilitySlot(idx);
      });
      abilityBtns.push({
        btn,
        status,
        lastClass: 'ability-btn is-ready',
        lastStatus: 'READY'
      });
    });

    this.hudEls = {
      wave: this.hudRoot.querySelector<HTMLElement>('#hud-wave')!,
      waveBadge: this.hudRoot.querySelector<HTMLElement>('#hud-wave-badge')!,
      remaining: this.hudRoot.querySelector<HTMLElement>('#hud-remaining')!,
      coins: this.hudRoot.querySelector<HTMLElement>('#hud-coins')!,
      hpLabel: this.hudRoot.querySelector<HTMLElement>('#hud-hp-label')!,
      hpFill: this.hudRoot.querySelector<HTMLElement>('#hud-hp-fill')!,
      shdLabel: this.hudRoot.querySelector<HTMLElement>('#hud-shd-label')!,
      shdFill: this.hudRoot.querySelector<HTMLElement>('#hud-shd-fill')!,
      powerUps: this.hudRoot.querySelector<HTMLElement>('#hud-powerups')!,
      bossBox: this.hudRoot.querySelector<HTMLElement>('#hud-boss')!,
      bossTitle: this.hudRoot.querySelector<HTMLElement>('#hud-boss-title')!,
      bossFill: this.hudRoot.querySelector<HTMLElement>('#hud-boss-fill')!,
      musicBtn,
      sfxBtn,
      modalHost: this.hudRoot.querySelector<HTMLElement>('#hud-modal-host')!,
      abilityBtns
    };

    this.renderHud();
  }

  private renderHud(): void {
    if (!this.hudRoot || !this.hudEls) return;
    const els = this.hudEls;
    const state = saveManager.getState();

    // Chrono field visual tint on HUD frame
    const chronoOn = this.abilities.isActive('chronoField');
    if (chronoOn !== this.lastChronoOn) {
      this.lastChronoOn = chronoOn;
      this.hudRoot.classList.toggle('is-chrono', chronoOn);
    }

    // 1. Top wave & counters
    const wave = this.waveMgr.currentWave;
    if (wave !== this.lastHudWave) {
      this.lastHudWave = wave;
      els.wave.textContent = String(wave);
    }
    els.waveBadge.classList.toggle('is-pulse', this.wavePulseTimerMs > 0);

    const remaining = this.waveMgr.getRemainingCount(
      this.enemies.getActiveItems().length,
      Boolean(this.boss && this.boss.active)
    );
    if (remaining !== this.lastHudRemaining) {
      this.lastHudRemaining = remaining;
      els.remaining.textContent = String(remaining);
    }

    if (state.coins !== this.lastHudCoins) {
      this.lastHudCoins = state.coins;
      els.coins.textContent = String(state.coins);
    }

    // Top-right audio mute icons
    if (state.settings.musicEnabled !== this.lastMusicOn) {
      this.lastMusicOn = state.settings.musicEnabled;
      els.musicBtn.innerHTML = state.settings.musicEnabled ? UI_ICONS.musicOn : UI_ICONS.musicOff;
      els.musicBtn.classList.toggle('is-muted', !state.settings.musicEnabled);
    }
    if (state.settings.sfxEnabled !== this.lastSfxOn) {
      this.lastSfxOn = state.settings.sfxEnabled;
      els.sfxBtn.innerHTML = state.settings.sfxEnabled ? UI_ICONS.sfxOn : UI_ICONS.sfxOff;
      els.sfxBtn.classList.toggle('is-muted', !state.settings.sfxEnabled);
    }

    // 2. HP & Shield bars with icons
    const hpText = `${Math.ceil(this.player.hp)}/${this.player.maxHp}`;
    if (hpText !== this.lastHudHpText) {
      this.lastHudHpText = hpText;
      els.hpLabel.textContent = hpText;
    }
    const hpPct =
      Math.round(Math.max(0, Math.min(100, (this.player.hp / this.player.maxHp) * 100)) * 10) / 10;
    if (hpPct !== this.lastHudHpPct) {
      this.lastHudHpPct = hpPct;
      els.hpFill.style.width = `${hpPct}%`;
    }

    const shdText = `${Math.ceil(this.player.shield)}/${this.player.maxShield}`;
    if (shdText !== this.lastHudShdText) {
      this.lastHudShdText = shdText;
      els.shdLabel.textContent = shdText;
    }
    const shPct =
      this.player.maxShield > 0
        ? Math.round(
            Math.max(0, Math.min(100, (this.player.shield / this.player.maxShield) * 100)) * 10
          ) / 10
        : 0;
    if (shPct !== this.lastHudShdPct) {
      this.lastHudShdPct = shPct;
      els.shdFill.style.width = `${shPct}%`;
    }

    // 3. Boss bar
    if (this.boss && this.boss.active) {
      const bossKey = `${this.boss.config.name} — ${this.boss.config.title}`;
      if (bossKey !== this.lastHudBossKey) {
        this.lastHudBossKey = bossKey;
        els.bossTitle.textContent = bossKey;
        els.bossBox.hidden = false;
      }
      const bossPct = Math.round(Math.max(0, (this.boss.hp / this.boss.maxHp) * 100) * 10) / 10;
      if (bossPct !== this.lastHudBossPct) {
        this.lastHudBossPct = bossPct;
        els.bossFill.style.width = `${bossPct}%`;
      }
    } else if (this.lastHudBossKey !== '') {
      this.lastHudBossKey = '';
      this.lastHudBossPct = -1;
      els.bossBox.hidden = true;
    }

    // 4. Power-up chips with crisp pixel icons
    const powerUpSig = this.activePowerUps
      .map((p) => `${p.type}:${(p.remainingMs / 1000).toFixed(1)}`)
      .join('|');
    if (powerUpSig !== this.lastHudPowerUpSig) {
      this.lastHudPowerUpSig = powerUpSig;
      els.powerUps.innerHTML = this.activePowerUps
        .map((p) => {
          const info = POWERUP_META[p.type];
          return `<span class="chip ${info.cls}">${POWERUP_ICONS[p.type]}<span>${info.label} ${(p.remainingMs / 1000).toFixed(1)}s</span></span>`;
        })
        .join('');
    }

    // 5. Ability buttons
    for (let i = 0; i < this.abilities.slots.length; i++) {
      const slot = this.abilities.slots[i];
      const uiSlot = els.abilityBtns[i];
      if (!uiSlot) continue;

      const onCd = slot.cooldownRemainingMs > 0;
      const active = slot.activeRemainingMs > 0;
      const nextClass = `ability-btn ${active ? 'is-active' : onCd ? 'is-cd' : 'is-ready'}`;
      const nextStatus = active
        ? `${(slot.activeRemainingMs / 1000).toFixed(1)}s`
        : onCd
        ? `${(slot.cooldownRemainingMs / 1000).toFixed(1)}s`
        : 'READY';

      if (nextClass !== uiSlot.lastClass) {
        uiSlot.lastClass = nextClass;
        uiSlot.btn.className = nextClass;
      }
      if (nextStatus !== uiSlot.lastStatus) {
        uiSlot.lastStatus = nextStatus;
        uiSlot.status.textContent = nextStatus;
      }
    }

    // 6. Modal
    const desiredModalMode: 'none' | 'paused' | 'gameover' = this.isGameOver
      ? 'gameover'
      : this.isPaused
      ? 'paused'
      : 'none';

    if (desiredModalMode !== this.renderedModalMode) {
      this.renderedModalMode = desiredModalMode;
      this.renderModal(desiredModalMode);
    }
  }

  private renderModal(mode: 'none' | 'paused' | 'gameover'): void {
    if (!this.hudEls) return;
    const host = this.hudEls.modalHost;

    if (mode === 'none') {
      host.innerHTML = '';
      return;
    }

    if (mode === 'paused') {
      const set = saveManager.getState().settings;
      host.innerHTML = `<div class="overlay-modal">
        <div class="modal-card">
          <h2>PAUSED</h2>
          <p class="muted-text">Wave ${this.waveMgr.currentWave} • Coins +${this.runCoinsEarned}</p>
          <div class="modal-audio-row">
            <button type="button" id="modal-music-btn" class="toggle-btn ${set.musicEnabled ? 'on' : ''}">${set.musicEnabled ? UI_ICONS.musicOn : UI_ICONS.musicOff} Music</button>
            <button type="button" id="modal-sfx-btn" class="toggle-btn ${set.sfxEnabled ? 'on' : ''}">${set.sfxEnabled ? UI_ICONS.sfxOn : UI_ICONS.sfxOff} Sound</button>
          </div>
          <div class="modal-actions">
            <button type="button" id="hud-resume-btn" class="btn-primary">RESUME</button>
            <button type="button" id="hud-hub-btn" class="btn-secondary">RETURN TO HUB</button>
          </div>
        </div>
      </div>`;

      const modal = host.querySelector<HTMLElement>('.overlay-modal');
      if (modal) this.stopUiPropagation(modal);

      host.querySelector<HTMLButtonElement>('#modal-music-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleMusicMute();
        this.renderModal('paused');
      });

      host.querySelector<HTMLButtonElement>('#modal-sfx-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleSfxMute();
        this.renderModal('paused');
      });

      host.querySelector<HTMLButtonElement>('#hud-resume-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.togglePause();
      });

      host.querySelector<HTMLButtonElement>('#hud-hub-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.exitToHub();
      });
      return;
    }

    const state = saveManager.getState();
    const reviveCost = calculateReviveCost(this.waveMgr.currentWave);
    const canAffordRevive = !this.reviveUsed && state.coins >= reviveCost;
    const summary: RunSummary = {
      waveReached: this.waveMgr.currentWave,
      enemiesDefeated: this.runEnemiesDefeated,
      bossesDefeated: this.runBossesDefeated,
      coinsEarned: this.runCoinsEarned,
      reviveUsed: this.reviveUsed,
      durationSec: Math.floor(this.runDurationMs / 1000)
    };

    host.innerHTML = `<div class="overlay-modal">
      <div class="modal-card">
        <h2>HULL BREACHED</h2>
        <div class="summary-grid">
          <div>Wave Reached: <strong>${summary.waveReached}</strong></div>
          <div>Hostiles Down: <strong>${summary.enemiesDefeated}</strong></div>
          <div>Bosses Defeated: <strong>${summary.bossesDefeated}</strong></div>
          <div>Coins Earned: <strong>+${summary.coinsEarned}</strong></div>
          <div>Bank Balance: <strong>${state.coins}</strong></div>
        </div>
        <div class="modal-actions">
          ${
            !this.reviveUsed
              ? `<button type="button" id="hud-revive-btn" class="btn-primary" ${canAffordRevive ? '' : 'disabled'}>
                  REVIVE (${reviveCost} COINS)
                 </button>`
              : `<span class="muted-note">Revival already used this run</span>`
          }
          <button type="button" id="hud-finish-btn" class="btn-secondary">RETURN TO HUB</button>
        </div>
      </div>
    </div>`;

    const modal = host.querySelector<HTMLElement>('.overlay-modal');
    if (modal) this.stopUiPropagation(modal);

    host.querySelector<HTMLButtonElement>('#hud-revive-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.attemptRevive();
    });

    host.querySelector<HTMLButtonElement>('#hud-finish-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.exitToHub();
    });
  }

  private cleanupScene(): void {
    saveManager.flush();
    if (this.keydownGuard) {
      window.removeEventListener('keydown', this.keydownGuard);
      this.keydownGuard = null;
    }
    this.pointerActive = false;
    this.activePointerId = null;
    this.pointerTargetX = null;
    this.pointerTargetY = null;
    this.hudEls = null;
    this.renderedModalMode = 'none';
    this.player?.destroy();
    this.boss?.destroy();
    this.shockwaveRing?.destroy();
    this.shockwaveRing = null;
    this.playerLaserGfx?.destroy();
    this.playerLaserGfx = null;
    for (const d of this.droneSprites) d.destroy();
    this.droneSprites = [];
    this.playerBullets?.releaseAll();
    this.enemyBullets?.releaseAll();
    this.enemies?.releaseAll();
    this.turrets?.releaseAll();
    this.powerUps?.releaseAll();
    const layer = document.getElementById('ui-layer');
    if (layer) layer.innerHTML = '';
  }
}
