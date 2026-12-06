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
  RunSummary
} from '../../types/game';
import { Boss } from '../entities/Boss';
import { Enemy, EnemyShotRequest } from '../entities/Enemy';
import { PlayerShip } from '../entities/PlayerShip';
import { PowerUpDrop } from '../entities/PowerUpDrop';
import { Projectile } from '../entities/Projectile';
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

export class GameScene extends Phaser.Scene {
  private bg!: BackgroundRenderer;
  private player!: PlayerShip;
  private waveMgr!: WaveManager;
  private abilities!: AbilityController;

  private playerBullets!: ObjectPool<Projectile>;
  private enemyBullets!: ObjectPool<Projectile>;
  private enemies!: ObjectPool<Enemy>;
  private powerUps!: ObjectPool<PowerUpDrop>;
  private coinsPool: CoinPickup[] = [];
  private particlesPool: ParticleItem[] = [];

  private boss: Boss | null = null;
  private activePowerUps: ActivePowerUpState[] = [];

  private runCoinsEarned = 0;
  private runEnemiesDefeated = 0;
  private runBossesDefeated = 0;
  private runDurationMs = 0;
  private reviveUsed = false;
  private isPaused = false;
  private isGameOver = false;
  private waveTransitionTimerMs = 0;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    ESC: Phaser.Input.Keyboard.Key;
    ONE: Phaser.Input.Keyboard.Key;
    TWO: Phaser.Input.Keyboard.Key;
    THREE: Phaser.Input.Keyboard.Key;
  };
  private pointerActive = false;
  private pointerTargetX: number | null = null;
  private pointerTargetY: number | null = null;

  private hudRoot!: HTMLDivElement;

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
    this.activePowerUps = [];
    this.boss = null;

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

    const maxHp = shipCfg.baseHp + state.upgrades.maxHealth * hpUp.perLevelValue;
    const maxShield = shipCfg.baseShield + state.upgrades.maxShield * shUp.perLevelValue;
    const damage = shipCfg.damage + state.upgrades.weaponDamage * dmgUp.perLevelValue;
    const fireRateMult = 1 + state.upgrades.firingSpeed * (spdUp.perLevelValue / 100);
    const fireIntervalMs = shipCfg.fireIntervalMs / fireRateMult;
    const moveSpeed = shipCfg.moveSpeed + state.upgrades.moveSpeed * movUp.perLevelValue;

    this.player = new PlayerShip(
      this,
      width * 0.5,
      height - 95,
      shipCfg,
      maxHp,
      maxShield,
      moveSpeed,
      damage,
      fireIntervalMs
    );
    this.player.sprite.setTint(parseInt(cosCfg.hullColor.replace('#', ''), 16));

    this.playerBullets = new ObjectPool<Projectile>(
      () => new Projectile(this),
      24,
      BALANCE.MAX_PLAYER_BULLETS
    );
    this.enemyBullets = new ObjectPool<Projectile>(
      () => new Projectile(this),
      28,
      BALANCE.MAX_ENEMY_BULLETS
    );
    this.enemies = new ObjectPool<Enemy>(() => new Enemy(this), 14, 30);
    this.powerUps = new ObjectPool<PowerUpDrop>(
      () => new PowerUpDrop(this),
      4,
      BALANCE.MAX_POWERUPS_ON_SCREEN
    );

    this.initCoinsAndParticles();

    this.abilities = new AbilityController(state.equippedAbilities);
    this.waveMgr = new WaveManager();
    this.beginWave(1);

    this.setupInputs();
    this.createHudOverlay();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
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
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        ESC: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
        ONE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
        TWO: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
        THREE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE)
      };
    }

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const targetEl = pointer.event instanceof Event ? (pointer.event.target as HTMLElement | null) : null;
      if (targetEl && targetEl.closest('#ui-layer')) {
        return;
      }
      this.pointerActive = true;
      this.pointerTargetX = pointer.x;
      this.pointerTargetY = pointer.y;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.pointerActive) {
        this.pointerTargetX = pointer.x;
        this.pointerTargetY = pointer.y;
      }
    });

    this.input.on('pointerup', () => {
      this.pointerActive = false;
      this.pointerTargetX = null;
      this.pointerTargetY = null;
    });
  }

  private beginWave(waveNumber: number): void {
    this.waveMgr.startWave(waveNumber);
    this.bg.setTheme(this.waveMgr.getSectorTheme());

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

  public update(_time: number, delta: number): void {
    const dtMs = Math.min(delta, 50);
    const dtSec = dtMs / 1000;
    const state = saveManager.getState();

    if (this.wasd && Phaser.Input.Keyboard.JustDown(this.wasd.ESC) && !this.isGameOver) {
      this.togglePause();
    }

    if (this.isPaused || this.isGameOver) {
      this.renderHud();
      return;
    }

    this.runDurationMs += dtMs;
    this.bg.update(dtSec, this.abilities.isActive('overdrive') ? 1.55 : 1.0);

    // Ability shortcuts 1, 2, 3
    if (this.wasd) {
      if (Phaser.Input.Keyboard.JustDown(this.wasd.ONE)) this.triggerAbilitySlot(0);
      if (Phaser.Input.Keyboard.JustDown(this.wasd.TWO)) this.triggerAbilitySlot(1);
      if (Phaser.Input.Keyboard.JustDown(this.wasd.THREE)) this.triggerAbilitySlot(2);
    }

    this.abilities.update(dtMs);
    this.player.setBarrierActive(this.abilities.isActive('energyShield'));
    this.player.updateTimersAndRegen(dtMs);

    this.updatePowerUpsTimers(dtMs);
    this.updatePlayerMovement(dtSec);
    this.updatePlayerWeapons(dtMs, state.settings.autoFire);

    // Wave spawning & transition
    if (this.waveTransitionTimerMs > 0) {
      this.waveTransitionTimerMs -= dtMs;
      if (this.waveTransitionTimerMs <= 0) {
        this.beginWave(this.waveMgr.currentWave + 1);
      }
    } else {
      this.waveMgr.tickSpawn(dtMs, this.enemies.getActiveItems().length, (cfg: EnemyConfig) => {
        const margin = cfg.radius + 24;
        const spawnX = Phaser.Math.Between(margin, Math.max(margin + 10, this.scale.width - margin));
        this.enemies.acquire(
          spawnX,
          -24,
          cfg,
          this.waveMgr.getHpScale(),
          this.waveMgr.getSpeedScale()
        );
      });
    }

    // Update enemies & boss
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const handleEnemyShot = (shot: EnemyShotRequest) => {
      this.enemyBullets.acquire(
        shot.x,
        shot.y,
        shot.vx,
        shot.vy,
        shot.damage,
        false,
        'proj_enemy'
      );
    };

    this.enemies.forEachActive((enemy) => {
      enemy.update(dtMs, this.scale.width, this.scale.height, px, py, handleEnemyShot);
    });

    if (this.boss && this.boss.active) {
      this.boss.update(dtMs, this.scale.width, px, py, handleEnemyShot);
    }

    // Update projectiles, powerups, coins, particles
    this.playerBullets.forEachActive((b) => b.update(dtSec, this.scale.width, this.scale.height));
    this.enemyBullets.forEachActive((b) => b.update(dtSec, this.scale.width, this.scale.height));
    this.powerUps.forEachActive((p) => p.update(dtSec, this.scale.height));

    this.updateCoins(dtSec, state.settings.sfxVolume > 0);
    this.updateParticles(dtMs, state.settings.particlesEnabled);

    // Collisions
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

  private updatePlayerMovement(dtSec: number): void {
    let dx = 0;
    let dy = 0;

    if (this.cursors?.left.isDown || this.wasd?.A.isDown) dx -= 1;
    if (this.cursors?.right.isDown || this.wasd?.D.isDown) dx += 1;
    if (this.cursors?.up.isDown || this.wasd?.W.isDown) dy -= 1;
    if (this.cursors?.down.isDown || this.wasd?.S.isDown) dy += 1;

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
    const topLimit = this.scale.height * 0.42;
    const bottomLimit = this.scale.height - 54;
    this.player.sprite.x = Phaser.Math.Clamp(this.player.sprite.x, padX, this.scale.width - padX);
    this.player.sprite.y = Phaser.Math.Clamp(this.player.sprite.y, topLimit, bottomLimit);
  }

  private updatePlayerWeapons(_dtMs: number, autoFire: boolean): void {
    const manualFiring = Boolean(this.wasd?.SPACE.isDown || this.pointerActive);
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

    const dmg = Math.round(this.player.baseDamage * dmgMult);
    this.player.fireCooldownMs = Math.max(55, this.player.fireIntervalMs / rapidMult);

    const px = this.player.sprite.x;
    const py = this.player.sprite.y - 20;

    if (this.abilities.isActive('doubleShot') || this.hasActivePowerUp('overcharge')) {
      this.playerBullets.acquire(px - 11, py, 0, -560, dmg, true, 'proj_player', projTint);
      this.playerBullets.acquire(px + 11, py, 0, -560, dmg, true, 'proj_player', projTint);
    } else {
      this.playerBullets.acquire(px, py, 0, -560, dmg, true, 'proj_player', projTint);
    }

    soundEngine.playShoot();
  }

  public triggerAbilitySlot(index: number): void {
    if (this.isPaused || this.isGameOver) return;
    const activated = this.abilities.tryActivate(index);
    if (!activated) return;

    const state = saveManager.getState();
    state.stats.abilityUsage[activated] = (state.stats.abilityUsage[activated] ?? 0) + 1;
    saveManager.persist(state);
    soundEngine.playAbility();

    if (activated === 'empBlast') {
      // Clear enemy shots and blast nearby enemies & boss
      this.enemyBullets.forEachActive((b) => b.deactivate());
      this.enemies.forEachActive((e) => {
        const dist = Math.hypot(e.sprite.x - this.player.sprite.x, e.sprite.y - this.player.sprite.y);
        if (dist < 280) {
          this.damageEnemy(e, 75);
        }
      });
      if (this.boss && this.boss.active) {
        this.damageBoss(140);
      }
      this.spawnBurst(this.player.sprite.x, this.player.sprite.y, 0xa855f7, 24);
    } else if (activated === 'missileBarrage') {
      const activeEnemies = this.enemies.getActiveItems();
      for (let i = 0; i < 8; i++) {
        const target = activeEnemies[i % Math.max(1, activeEnemies.length)];
        const tx = this.boss && this.boss.active ? this.boss.sprite.x : target?.sprite.x ?? this.scale.width * 0.5;
        const ty = this.boss && this.boss.active ? this.boss.sprite.y : target?.sprite.y ?? 120;
        const spreadVx = (i - 3.5) * 45;
        this.playerBullets.acquire(
          this.player.sprite.x + (i - 3.5) * 7,
          this.player.sprite.y - 16,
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

      if (magnetActive) {
        const dx = px - c.sprite.x;
        const dy = py - c.sprite.y;
        const dist = Math.hypot(dx, dy) || 1;
        c.sprite.x += (dx / dist) * 360 * dtSec;
        c.sprite.y += (dy / dist) * 360 * dtSec;
      } else {
        c.sprite.y += c.vy * dtSec;
      }

      if (Math.hypot(c.sprite.x - px, c.sprite.y - py) <= this.player.radius + 14) {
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
    saveManager.persist(state);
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

    // Player bullets vs Enemies & Boss
    this.playerBullets.forEachActive((bullet) => {
      let hit = false;

      this.enemies.forEachActive((enemy) => {
        if (hit || !enemy.active) return;
        const dist = Math.hypot(bullet.sprite.x - enemy.sprite.x, bullet.sprite.y - enemy.sprite.y);
        if (dist <= bullet.radius + enemy.radius) {
          hit = true;
          this.damageEnemy(enemy, bullet.damage);
        }
      });

      if (!hit && this.boss && this.boss.active) {
        const dist = Math.hypot(
          bullet.sprite.x - this.boss.sprite.x,
          bullet.sprite.y - this.boss.sprite.y
        );
        if (dist <= bullet.radius + this.boss.radius) {
          hit = true;
          this.damageBoss(bullet.damage);
        }
      }

      if (hit) {
        bullet.deactivate();
      }
    });

    // Enemy bullets vs Player
    this.enemyBullets.forEachActive((bullet) => {
      if (!bullet.active) return;
      const dist = Math.hypot(bullet.sprite.x - px, bullet.sprite.y - py);
      if (dist <= bullet.radius + this.player.radius * 0.75) {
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

  private damageEnemy(enemy: Enemy, amount: number): void {
    if (!enemy.active) return;
    enemy.hp -= amount;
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
      saveManager.persist(state);

      soundEngine.playExplosion(false);
      this.spawnBurst(ex, ey, 0xf97316, 12);
      this.spawnCoins(ex, ey, reward);
      this.rollPowerUpDrop(ex, ey, dropChance);
    }
  }

  private damageBoss(amount: number): void {
    if (!this.boss || !this.boss.active) return;
    this.boss.hp -= amount;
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

  private togglePause(): void {
    this.isPaused = !this.isPaused;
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

  private createHudOverlay(): void {
    const layer = document.getElementById('ui-layer');
    if (!layer) return;
    layer.innerHTML = '';

    this.hudRoot = document.createElement('div');
    this.hudRoot.className = 'hud-shell';
    layer.appendChild(this.hudRoot);
    this.renderHud();
  }

  private renderHud(): void {
    if (!this.hudRoot) return;
    const state = saveManager.getState();
    const hpPct = Math.max(0, Math.min(100, (this.player.hp / this.player.maxHp) * 100));
    const shPct =
      this.player.maxShield > 0
        ? Math.max(0, Math.min(100, (this.player.shield / this.player.maxShield) * 100))
        : 0;

    const remaining = this.waveMgr.getRemainingCount(
      this.enemies.getActiveItems().length,
      Boolean(this.boss && this.boss.active)
    );

    const bossHtml =
      this.boss && this.boss.active
        ? `<div class="boss-hud">
            <div class="boss-hud-title">${this.boss.config.name} — ${this.boss.config.title}</div>
            <div class="bar-track boss-track">
              <div class="bar-fill boss-fill" style="width:${Math.max(0, (this.boss.hp / this.boss.maxHp) * 100)}%"></div>
            </div>
          </div>`
        : '';

    const powerUpChips = this.activePowerUps
      .map(
        (p) =>
          `<span class="chip">${p.type} ${(p.remainingMs / 1000).toFixed(1)}s</span>`
      )
      .join('');

    const abilityButtons = this.abilities.slots
      .map((slot, idx) => {
        const cfg = getAbilityConfig(slot.id);
        const onCd = slot.cooldownRemainingMs > 0;
        const active = slot.activeRemainingMs > 0;
        const statusLabel = active
          ? `ACTIVE ${(slot.activeRemainingMs / 1000).toFixed(1)}s`
          : onCd
          ? `${(slot.cooldownRemainingMs / 1000).toFixed(1)}s`
          : 'READY';
        return `<button class="ability-btn ${active ? 'is-active' : onCd ? 'is-cd' : 'is-ready'}" data-slot="${idx}">
          <span class="ability-key">[${cfg.keyHint}]</span>
          <span class="ability-name">${cfg.name}</span>
          <span class="ability-status">${statusLabel}</span>
        </button>`;
      })
      .join('');

    let modalHtml = '';
    if (this.isPaused && !this.isGameOver) {
      modalHtml = `<div class="overlay-modal">
        <div class="modal-card">
          <h2>PAUSED</h2>
          <p>Wave ${this.waveMgr.currentWave} • Coins Earned: ${this.runCoinsEarned}</p>
          <div class="modal-actions">
            <button id="hud-resume-btn" class="btn-primary">RESUME</button>
            <button id="hud-hub-btn" class="btn-secondary">RETURN TO HUB</button>
          </div>
        </div>
      </div>`;
    } else if (this.isGameOver) {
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

      modalHtml = `<div class="overlay-modal">
        <div class="modal-card">
          <h2>HULL BREACHED</h2>
          <div class="summary-grid">
            <div>Wave Reached: <strong>${summary.waveReached}</strong></div>
            <div>Enemies Defeated: <strong>${summary.enemiesDefeated}</strong></div>
            <div>Bosses Defeated: <strong>${summary.bossesDefeated}</strong></div>
            <div>Coins Earned: <strong>+${summary.coinsEarned}</strong></div>
            <div>Bank Balance: <strong>${state.coins}</strong></div>
          </div>
          <div class="modal-actions">
            ${
              !this.reviveUsed
                ? `<button id="hud-revive-btn" class="btn-primary" ${canAffordRevive ? '' : 'disabled'}>
                    REVIVE (${reviveCost} COINS)
                   </button>`
                : `<span class="muted-note">Revival already used this run</span>`
            }
            <button id="hud-finish-btn" class="btn-secondary">RETURN TO HUB</button>
          </div>
        </div>
      </div>`;
    }

    this.hudRoot.innerHTML = `
      <div class="hud-top">
        <div class="hud-pill">WAVE <strong>${this.waveMgr.currentWave}</strong></div>
        <div class="hud-pill">HOSTILES <strong>${remaining}</strong></div>
        <div class="hud-pill coins-pill">COINS <strong>${state.coins}</strong></div>
        <button id="hud-pause-btn" class="hud-icon-btn" title="Pause (ESC)">II</button>
      </div>
      ${bossHtml}
      <div class="hud-status">
        <div class="meter-row">
          <span>HP ${Math.ceil(this.player.hp)}/${this.player.maxHp}</span>
          <div class="bar-track"><div class="bar-fill hp-fill" style="width:${hpPct}%"></div></div>
        </div>
        <div class="meter-row">
          <span>SHD ${Math.ceil(this.player.shield)}/${this.player.maxShield}</span>
          <div class="bar-track"><div class="bar-fill shd-fill" style="width:${shPct}%"></div></div>
        </div>
        <div class="powerup-row">${powerUpChips}</div>
      </div>
      <div class="hud-bottom">${abilityButtons}</div>
      ${modalHtml}
    `;

    this.hudRoot.querySelectorAll<HTMLButtonElement>('.ability-btn').forEach((btn) => {
      const idx = Number(btn.dataset.slot);
      btn.onpointerdown = (e) => {
        e.stopPropagation();
      };
      btn.onclick = (e) => {
        e.stopPropagation();
        this.pointerActive = false;
        this.pointerTargetX = null;
        this.pointerTargetY = null;
        this.triggerAbilitySlot(idx);
      };
    });

    const pauseBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-pause-btn');
    if (pauseBtn) pauseBtn.onclick = () => this.togglePause();

    const resumeBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-resume-btn');
    if (resumeBtn) resumeBtn.onclick = () => this.togglePause();

    const hubBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-hub-btn');
    if (hubBtn) hubBtn.onclick = () => this.exitToHub();

    const finishBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-finish-btn');
    if (finishBtn) finishBtn.onclick = () => this.exitToHub();

    const reviveBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-revive-btn');
    if (reviveBtn) reviveBtn.onclick = () => this.attemptRevive();
  }

  private cleanupScene(): void {
    this.player?.destroy();
    this.boss?.destroy();
    this.playerBullets?.releaseAll();
    this.enemyBullets?.releaseAll();
    this.enemies?.releaseAll();
    this.powerUps?.releaseAll();
    const layer = document.getElementById('ui-layer');
    if (layer) layer.innerHTML = '';
  }
}
