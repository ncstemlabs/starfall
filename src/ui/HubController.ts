import { soundEngine } from '../audio/soundEngine';
import { BALANCE } from '../config/balance';
import {
  ABILITIES,
  getAbilityLevelStats,
  getAbilityMaxLevel,
  getAbilityNextTier,
  getAbilityUpgradeCost,
  getNukeLevelValues
} from '../data/abilities';
import { ACHIEVEMENTS, evaluateAchievements } from '../data/achievements';
import { BOSSES } from '../data/bosses';
import { COSMETICS } from '../data/cosmetics';
import { BULLET_TINTS, getBulletTint } from '../data/bulletTints';
import { getDailyForDate, msUntilNextDay } from '../data/dailies';
import { ENEMIES, ENEMY_LIST } from '../data/enemies';
import { PROJECTILES } from '../data/projectiles';
import { SHIPS } from '../data/ships';
import { TRAILS, getTrailById } from '../data/trails';
import { UPGRADES, getUpgradeCost } from '../data/upgrades';
import { getMasteryLevel, getMasteryProgress, getMasteryTitle, MASTERY_REWARDS } from '../progression/mastery';
import { saveManager } from '../storage/saveManager';
import { MODES, getModeDef } from '../data/modes';
import { ADVENTURE_SECTORS, ADVENTURE_WAVES_PER_SECTOR, getSectorDef, sectorBossName } from '../data/adventure';
import { CODEX_ENTRIES } from '../data/codex';
import { CodexPanel } from './CodexPanel';
import {
  AbilityConfig,
  AbilityId,
  ControlAction,
  DEFAULT_KEY_BINDINGS,
  EnemyTypeId,
  GameMode,
  ProjectileId,
  ShakeLevel,
  TrainingConfig
} from '../types/game';
import { ABILITY_ICONS, MODE_ICONS, UI_ICONS } from './icons';
import { formatKeyLabel } from './keyLabels';
import { formatCoins } from './numberFormat';
import {
  FULLSCREEN_ICONS,
  hasNativeFullscreen,
  isFullscreen,
  isFullscreenSupported,
  subscribeFullscreen,
  fullscreenHint,
  needsHomeScreenFullscreen,
  toggleFullscreen
} from './fullscreen';

const HOME_ICON = `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1l7 6h-2v7h-4v-4H7v4H3V7H1z"/></svg>`;

type HubTab =
  | 'landing'
  | 'hangar'
  | 'modes'
  | 'prep'
  | 'garage'
  | 'bullets'
  | 'upgrades'
  | 'abilities'
  | 'cosmetics'
  | 'trails'
  | 'codex'
  | 'daily'
  | 'training'
  | 'stats'
  | 'settings';

const SUBSCREEN_TITLES: Record<Exclude<HubTab, 'hangar' | 'landing'>, string> = {
  modes: 'MODES',
  prep: 'BRIEFING',
  garage: 'HANGAR',
  bullets: 'AMMO',
  upgrades: 'UPGRADES',
  abilities: 'POWERS',
  cosmetics: 'PAINT BAY',
  trails: 'TRAILS',
  codex: 'CODEX',
  daily: 'DAILY',
  training: 'TRAINING',
  stats: 'RECORDS',
  settings: 'OPTIONS'
};

export class HubController {
  private root: HTMLDivElement | null = null;
  private activeTab: HubTab = 'landing';
  private lastViewKey = '';
  private fullscreenUnsub: (() => void) | null = null;
  private fsKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  /** True when the garage was opened from a briefing, so BACK returns there. */
  private prepReturn = false;
  private previewShipId: string;
  private previewCosmeticId: string;
  private confirmReset = false;
  private rebindingAction: ControlAction | null = null;
  /** Expensive power levels ask for a second click before they spend. */
  private pendingUpgradeId: string | null = null;
  private pendingUpgradeAt = 0;
  private rebindHandler: ((e: KeyboardEvent) => void) | null = null;
  private readonly onPlay: () => void;
  private readonly onStartTraining: (cfg: TrainingConfig) => void;
  private readonly onStartMode: (
    mode: GameMode,
    adventure: { sector: number; wave: number } | null
  ) => void;
  private readonly getTextureDataUrl: ((key: string) => string | null) | null;
  private readonly getShipPreviewDataUrl:
    | ((shipId: string, cosmeticId: string) => string | null)
    | null;
  private trainingDraft: TrainingConfig;
  private dailyTimer: number | null = null;
  private activeModeId: GameMode = 'classic';
  private prepSector = 1;
  private trainingFromModes = false;
  private readonly codexPanel: CodexPanel;

  constructor(
    onPlay: () => void,
    onStartTraining: (cfg: TrainingConfig) => void,
    getTextureDataUrl?: (key: string) => string | null,
    getShipPreviewDataUrl?: (shipId: string, cosmeticId: string) => string | null,
    onStartMode?: (
      mode: GameMode,
      adventure: { sector: number; wave: number } | null
    ) => void
  ) {
    this.onPlay = onPlay;
    this.onStartTraining = onStartTraining;
    this.onStartMode = onStartMode ?? ((mode) => {
      if (mode === 'classic') this.onPlay();
    });
    this.getTextureDataUrl = getTextureDataUrl ?? null;
    this.getShipPreviewDataUrl = getShipPreviewDataUrl ?? null;
    const state = saveManager.getState();
    this.previewShipId = state.selectedShipId;
    this.previewCosmeticId = state.selectedCosmeticId;
    this.codexPanel = new CodexPanel({
      getThumb: (key) => this.getTextureDataUrl?.(key) ?? null,
      isFound: (entry) => {
        const live = saveManager.getState();
        if (entry.kind === 'boss') return live.discoveredBosses.includes(entry.id);
        if (entry.kind === 'turret') return live.discoveredTurrets.includes(entry.id);
        return live.discoveredEnemies.includes(entry.id);
      },
      isFinalBossRevealed: () => saveManager.getState().adventure.finalBossRevealed
    });
    this.trainingDraft = {
      spawnEnemies: true,
      enemiesMove: true,
      enemiesShoot: true,
      enemyTypes: ['fighter', 'scout'],
      enemyCount: 6,
      spawnIntervalMs: 1300,
      spawnBoss: false,
      shipId: state.selectedShipId,
      abilities: state.equippedAbilities.slice(0, 5),
      projectileId: state.selectedProjectileId,
      unlimitedHealth: true,
      invulnerableEnemies: false
    };
  }

  public mount(): void {
    const layer = document.getElementById('ui-layer');
    if (!layer) return;
    layer.innerHTML = '';

    this.root = document.createElement('div');
    this.root.className = 'hub-shell';
    layer.appendChild(this.root);
    this.render();
    if (!this.fullscreenUnsub) {
      this.fullscreenUnsub = subscribeFullscreen(() => this.syncFullscreenButtons());
    }
    if (!this.fsKeyHandler) {
      // F works on desktop and any device with a keyboard.
      this.fsKeyHandler = (e: KeyboardEvent) => {
        if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        const el = e.target as HTMLElement | null;
        if (el && el.closest('input, textarea, select, [contenteditable="true"]')) return;
        if (this.rebindingAction) return;
        e.preventDefault();
        void toggleFullscreen().then(() => this.syncFullscreenButtons());
      };
      window.addEventListener('keydown', this.fsKeyHandler);
    }

    this.dailyTimer = window.setInterval(() => {
      if (saveManager.ensureDailyFresh()) {
        this.render(false);
        return;
      }
      const el = this.root?.querySelector<HTMLElement>('#daily-countdown');
      if (el) {
        el.textContent = `NEXT CHALLENGE IN ${this.formatCountdown(msUntilNextDay())}`;
      }
    }, 1000);
  }

  /** Which screen is showing, used to hide the hangar ship elsewhere. */
  public getActiveTab(): string {
    return this.activeTab;
  }

  /** Returns the skin currently shown in the hangar preview (locked skins can be previewed). */
  public getPreviewCosmeticId(): string {
    const state = saveManager.getState();
    return this.activeTab === 'cosmetics' ? this.previewCosmeticId : state.selectedCosmeticId;
  }

  public unmount(): void {
    this.clearRebind();
    if (this.fullscreenUnsub) {
      this.fullscreenUnsub();
      this.fullscreenUnsub = null;
    }
    if (this.fsKeyHandler) {
      window.removeEventListener('keydown', this.fsKeyHandler);
      this.fsKeyHandler = null;
    }
    if (this.dailyTimer !== null) {
      window.clearInterval(this.dailyTimer);
      this.dailyTimer = null;
    }
    const layer = document.getElementById('ui-layer');
    if (layer) layer.innerHTML = '';
    this.root = null;
  }

  private clearRebind(): void {
    if (this.rebindHandler) {
      window.removeEventListener('keydown', this.rebindHandler, true);
      this.rebindHandler = null;
    }
    this.rebindingAction = null;
  }

  private beginRebind(action: ControlAction): void {
    this.clearRebind();
    this.rebindingAction = action;
    this.render();

    const handler = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        this.clearRebind();
        this.render();
        return;
      }

      const state = saveManager.getState();
      const actions = Object.keys(state.settings.keyBindings) as ControlAction[];
      const conflict = actions.find(
        (other) => other !== action && state.settings.keyBindings[other] === e.code
      );
      if (conflict) {
        state.settings.keyBindings[conflict] = state.settings.keyBindings[action];
      }
      state.settings.keyBindings[action] = e.code;
      saveManager.persist(state);
      soundEngine.playClick();
      this.clearRebind();
      this.render();
    };

    this.rebindHandler = handler;
    window.addEventListener('keydown', handler, true);
  }

  private render(preserveScroll = true): void {
    if (!this.root) return;
    saveManager.ensureDailyFresh();

    const prevScrollPaneTop = preserveScroll
      ? this.root.querySelector<HTMLElement>('.scroll-pane')?.scrollTop ?? 0
      : 0;
    const prevCompareTop = preserveScroll
      ? this.root.querySelector<HTMLElement>('.compare-panel')?.scrollTop ?? 0
      : 0;
    const prevViewScrollTop = preserveScroll
      ? (this.root.querySelector<HTMLElement>('.mode-prep') ??
          this.root.querySelector<HTMLElement>('.mode-select'))?.scrollTop ?? 0
      : 0;

    const state = saveManager.getState();
    const viewKey = this.activeTab === 'prep' ? `prep:${this.activeModeId}` : this.activeTab;
    const animate = viewKey !== this.lastViewKey;
    this.lastViewKey = viewKey;

    if (this.activeTab === 'landing') {
      this.root.innerHTML = this.renderLanding();
    } else if (this.activeTab === 'hangar') {
      this.root.innerHTML = `<div class="hub-view">${this.renderArcadeMainMenu()}</div>`;
    } else {
      const title = SUBSCREEN_TITLES[this.activeTab];
      const backToModes =
        this.activeTab === 'prep' || (this.activeTab === 'training' && this.trainingFromModes);
      const backLabel =
        this.activeTab === 'garage' && this.prepReturn
          ? 'BRIEF'
          : backToModes
          ? 'MODES'
          : 'HUB';
      this.root.innerHTML = `
        <div class="hub-view">
          <header class="subscreen-header">
            <button type="button" id="hub-back-btn" class="px-btn px-btn-back" aria-label="Back">
              ${UI_ICONS.back}<span>${backLabel}</span>
            </button>
            <h2 class="subscreen-title">${title}</h2>
            <div class="subscreen-tools">
              <button type="button" id="hub-home-btn" class="px-btn px-btn-back px-btn-home" title="Main page" aria-label="Return to main page">${HOME_ICON}<span>MAIN</span></button>
              <button type="button" class="hud-icon-btn" data-fs-toggle="true" data-fs-icon-only="true" aria-label="Fullscreen" title="Fullscreen (F)">${isFullscreen() ? FULLSCREEN_ICONS.exit : FULLSCREEN_ICONS.enter}</button>
              <div class="coin-counter" aria-label="Coin balance" title="${state.coins.toLocaleString()} coins">
                ${UI_ICONS.coin}
                <span>${formatCoins(state.coins)}</span>
              </div>
            </div>
          </header>
          <main class="hub-body">${this.renderSection()}</main>
        </div>
      `;
    }

    if (animate) {
      this.root.classList.remove('is-view-enter');
      void this.root.offsetWidth;
      this.root.classList.add('is-view-enter');
    }
    this.syncFullscreenButtons();

    this.bindChromeEvents();
    this.bindSectionEvents();
    this.bindModeEvents();
    if (this.activeTab === 'codex' && this.root) {
      const host = this.root.querySelector<HTMLElement>('[data-codex-root]') ?? this.root;
      this.codexPanel.bind(host);
    }

    if (preserveScroll) {
      const nextScrollPane = this.root.querySelector<HTMLElement>('.scroll-pane');
      if (nextScrollPane && prevScrollPaneTop > 0) {
        nextScrollPane.scrollTop = prevScrollPaneTop;
      }
      const nextCompare = this.root.querySelector<HTMLElement>('.compare-panel');
      if (nextCompare && prevCompareTop > 0) {
        nextCompare.scrollTop = prevCompareTop;
      }
      const nextView = this.root.querySelector<HTMLElement>('.mode-prep') ??
        this.root.querySelector<HTMLElement>('.mode-select');
      if (nextView && prevViewScrollTop > 0) {
        nextView.scrollTop = prevViewScrollTop;
      }
    }
  }

  private bindChromeEvents(): void {
    if (!this.root) return;

    this.root.querySelectorAll<HTMLButtonElement>('[data-open-tab]').forEach((btn) => {
      btn.onclick = () => {
        const tab = btn.dataset.openTab as HubTab | undefined;
        if (tab) {
          soundEngine.unlock();
          soundEngine.playClick();
          this.clearRebind();
          this.prepReturn = this.activeTab === 'prep' && tab === 'garage';
          if (tab === 'training') {
            this.openTrainingTab();
            return;
          }
          this.pendingUpgradeId = null;
          this.activeTab = tab;
          this.confirmReset = false;
          this.render(false);
        }
      };
    });

    const backBtn = this.root.querySelector<HTMLButtonElement>('#hub-back-btn');
    if (backBtn) {
      backBtn.onclick = () => {
        soundEngine.playClick();
        this.clearRebind();
        this.confirmReset = false;
        if (this.activeTab === 'garage' && this.prepReturn) {
          this.prepReturn = false;
          this.activeTab = 'prep';
        } else if (this.activeTab === 'prep') {
          this.activeTab = 'modes';
        } else if (this.activeTab === 'training' && this.trainingFromModes) {
          this.trainingFromModes = false;
          this.activeTab = 'modes';
        } else {
          this.activeTab = 'hangar';
        }
        this.render(false);
      };
    }

    const goMain = (): void => {
      soundEngine.playClick();
      this.clearRebind();
      this.confirmReset = false;
      this.activeTab = 'landing';
      this.render(false);
    };

    const homeBtn = this.root.querySelector<HTMLButtonElement>('#hub-home-btn');
    if (homeBtn) homeBtn.onclick = goMain;

    const modesBtn = this.root.querySelector<HTMLButtonElement>('#hub-modes-btn');
    if (modesBtn) {
      modesBtn.onclick = () => {
        soundEngine.unlock();
        soundEngine.playClick();
        this.openModeSelect();
      };
    }

    const landingStart = this.root.querySelector<HTMLButtonElement>('#landing-start-btn');
    if (landingStart) {
      landingStart.onclick = () => {
        soundEngine.unlock();
        soundEngine.playPurchase();
        this.openModeSelect();
      };
    }

    const landingHub = this.root.querySelector<HTMLButtonElement>('#landing-hub-btn');
    if (landingHub) {
      landingHub.onclick = () => {
        soundEngine.unlock();
        soundEngine.playClick();
        this.activeTab = 'hangar';
        this.render(false);
      };
    }

    this.bindFullscreenButtons();

    const launchBtn = this.root.querySelector<HTMLButtonElement>('#hub-launch-btn');
    if (launchBtn) {
      launchBtn.onclick = () => {
        soundEngine.unlock();
        soundEngine.playPurchase();
        this.openModeSelect();
      };
    }

    const menuMusicBtn = this.root.querySelector<HTMLButtonElement>('#menu-music-btn');
    if (menuMusicBtn) {
      menuMusicBtn.onclick = () => {
        soundEngine.unlock();
        const state = saveManager.getState();
        state.settings.musicEnabled = !state.settings.musicEnabled;
        saveManager.persist(state);
        soundEngine.configure(state.settings);
        this.render();
      };
    }

    const menuSfxBtn = this.root.querySelector<HTMLButtonElement>('#menu-sfx-btn');
    if (menuSfxBtn) {
      menuSfxBtn.onclick = () => {
        soundEngine.unlock();
        const state = saveManager.getState();
        state.settings.sfxEnabled = !state.settings.sfxEnabled;
        saveManager.persist(state);
        soundEngine.configure(state.settings);
        if (state.settings.sfxEnabled) soundEngine.playClick();
        this.render();
      };
    }
  }

  private bindFullscreenButtons(): void {
    if (!this.root) return;
    this.root.querySelectorAll<HTMLButtonElement>('[data-fs-toggle]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        soundEngine.unlock();
        if (!isFullscreenSupported()) return;
        void toggleFullscreen()
          .then(() => this.syncFullscreenButtons())
          .catch(() => this.syncFullscreenButtons());
      };
    });
  }

  /** Keeps every fullscreen control in sync with the real browser state. */
  private syncFullscreenButtons(): void {
    if (!this.root) return;
    const active = isFullscreen();
    this.root.querySelectorAll<HTMLButtonElement>('[data-fs-toggle]').forEach((btn) => {
      const iconOnly = btn.dataset.fsIconOnly === 'true';
      btn.classList.toggle('is-on', active);
      btn.classList.remove('is-unsupported');
      btn.setAttribute('aria-pressed', String(active));
      const label = active ? 'Exit fullscreen' : 'Enter fullscreen';
      btn.setAttribute('aria-label', label);
      btn.title = `${label} (F)`;
      btn.disabled = false;
      btn.innerHTML = iconOnly
        ? active
          ? FULLSCREEN_ICONS.exit
          : FULLSCREEN_ICONS.enter
        : `${active ? FULLSCREEN_ICONS.exit : FULLSCREEN_ICONS.enter}<span>${
            active ? 'EXIT FULLSCREEN' : 'FULLSCREEN'
          }</span>`;
    });
  }

  /** Landing page: title, ship art and one obvious START action. */
  private renderLanding(): string {
    const state = saveManager.getState();
    const ship = SHIPS.find((s) => s.id === state.selectedShipId) ?? SHIPS[0];
    const art = this.getShipPreviewDataUrl?.(state.selectedShipId, state.selectedCosmeticId) ?? null;
    const adv = state.adventure;
    const progress = adv.completed
      ? 'CAMPAIGN COMPLETE'
      : `SECTOR ${adv.sector}/5 • ${adv.wave > ADVENTURE_WAVES_PER_SECTOR ? 'BOSS' : `WAVE ${Math.min(adv.wave, ADVENTURE_WAVES_PER_SECTOR)}/${ADVENTURE_WAVES_PER_SECTOR}`}`;
    const fsSupported = isFullscreenSupported();
    const fsActive = isFullscreen();
    const homeScreenFs = needsHomeScreenFullscreen();

    return `
      <section class="landing-screen">
        <div class="landing-sky" aria-hidden="true"></div>
        <header class="landing-top">
          <span class="landing-build">NCSTEMLABS</span>
          <button
            type="button"
            class="hud-icon-btn landing-fs ${fsActive ? 'is-on' : ''} ${fsSupported ? '' : 'is-unsupported'}"
            data-fs-toggle="true"
            data-fs-icon-only="true"
            aria-pressed="${fsActive}"
            aria-label="${fsSupported ? (fsActive ? 'Exit fullscreen' : 'Enter fullscreen') : 'Fullscreen is not supported on this device'}"
            title="Fullscreen"
            ${fsSupported ? '' : 'disabled'}
          >${fsActive ? FULLSCREEN_ICONS.exit : FULLSCREEN_ICONS.enter}</button>
        </header>

        <div class="landing-hero">
          <div class="landing-kicker">GALACTIC DEFENSE</div>
          <h1 class="landing-title">STARFALL</h1>
          <p class="landing-subtitle">DEFEND THE LAST FRONTIER.</p>
          ${
            art
              ? `<div class="landing-ship" aria-label="${ship.name}"><img src="${art}" alt="${ship.name}" draggable="false" /><span class="landing-ship-ring"></span></div>`
              : ''
          }
        </div>

        <div class="landing-actions">
          <button type="button" id="landing-start-btn" class="arcade-start-btn landing-start">
            <span class="cursor-arrow">►</span>
            <span>PRESS TO CONTINUE</span>
          </button>
          <p class="landing-hint">START opens mode select.</p>
          <div class="landing-links">
            <button type="button" id="landing-hub-btn" class="px-btn">ENTER HUB</button>
          </div>
          <button type="button" class="px-btn landing-fs-btn ${fsActive ? 'is-on' : ''}" data-fs-toggle="true" aria-pressed="${fsActive}">
            ${fsActive ? FULLSCREEN_ICONS.exit : FULLSCREEN_ICONS.enter}<span>${fsActive ? 'EXIT FULLSCREEN' : homeScreenFs ? 'TRUE FULLSCREEN' : 'FULLSCREEN'}</span>
          </button>
          <p class="landing-fs-hint">${fullscreenHint()}</p>
        </div>

        <footer class="landing-footer">
          <span>HI-W${state.stats.highestWave}</span>
          <span>${progress}</span>
        </footer>
      </section>
    `;
  }

  private renderArcadeMainMenu(): string {
    const state = saveManager.getState();
    const ship = SHIPS.find((s) => s.id === state.selectedShipId) ?? SHIPS[0];
    const adv = state.adventure;
    const advLabel = adv.completed
      ? 'CAMPAIGN COMPLETE'
      : `SECTOR ${adv.sector}/5 • ${adv.wave > ADVENTURE_WAVES_PER_SECTOR ? 'BOSS' : `WAVE ${adv.wave}/${ADVENTURE_WAVES_PER_SECTOR}`}`;
    const powerCount = state.equippedAbilities.length;
    const codexFound = new Set([
      ...state.discoveredEnemies,
      ...state.discoveredBosses,
      ...state.discoveredTurrets
    ]).size;
    const nav = [
      { tab: 'garage', icon: UI_ICONS.menuShips, label: 'SHIPS', sub: `${state.unlockedShips.length}/${SHIPS.length}`, tone: 'cmd-cyan' },
      { tab: 'abilities', icon: UI_ICONS.menuPowers, label: 'POWERS', sub: `${powerCount}/${ship.abilitySlots}`, tone: 'cmd-gold' },
      { tab: 'bullets', icon: UI_ICONS.attack, label: 'AMMO', sub: `${state.unlockedProjectiles.length}/${PROJECTILES.length}`, tone: 'cmd-cyan' },
      { tab: 'upgrades', icon: UI_ICONS.menuUpgrades, label: 'UPGRADES', sub: 'ARMORY', tone: 'cmd-green' },
      { tab: 'codex', icon: UI_ICONS.codex, label: 'CODEX', sub: `${codexFound}/${CODEX_ENTRIES.length}`, tone: 'cmd-slate' },
      { tab: 'cosmetics', icon: UI_ICONS.menuSkins, label: 'SKINS', sub: 'PAINT BAY', tone: 'cmd-magenta' },
      { tab: 'trails', icon: UI_ICONS.trail, label: 'TRAILS', sub: `${state.unlockedTrails.length}/${TRAILS.length}`, tone: 'cmd-cyan' },
      { tab: 'stats', icon: UI_ICONS.menuStats, label: 'RECORDS', sub: `BEST W${state.stats.highestWave}`, tone: 'cmd-orange' },
      { tab: 'daily', icon: UI_ICONS.daily, label: 'DAILY', sub: state.daily.claimed ? 'CLAIMED' : 'READY', tone: 'cmd-gold' },
      { tab: 'settings', icon: UI_ICONS.menuOptions, label: 'OPTIONS', sub: 'SYSTEM', tone: 'cmd-slate' }
    ];

    return `
      <div class="arcade-menu-screen hub-clean">
        <header class="arcade-status-bar">
          <div class="hi-badge">HI-W${state.stats.highestWave}</div>
          <div class="arcade-status-right">
            <div class="coin-counter" aria-label="Coin balance">
              ${UI_ICONS.coin}
              <span>${state.coins.toLocaleString()}</span>
            </div>
            <button type="button" class="hud-icon-btn" data-fs-toggle="true" data-fs-icon-only="true" aria-label="Toggle fullscreen" title="Fullscreen">${isFullscreen() ? FULLSCREEN_ICONS.exit : FULLSCREEN_ICONS.enter}</button>
            <button type="button" id="menu-music-btn" class="hud-icon-btn ${state.settings.musicEnabled ? '' : 'is-muted'}" title="Toggle Music" aria-label="Toggle Music">
              ${state.settings.musicEnabled ? UI_ICONS.musicOn : UI_ICONS.musicOff}
            </button>
            <button type="button" id="menu-sfx-btn" class="hud-icon-btn ${state.settings.sfxEnabled ? '' : 'is-muted'}" title="Toggle Sound" aria-label="Toggle Sound">
              ${state.settings.sfxEnabled ? UI_ICONS.sfxOn : UI_ICONS.sfxOff}
            </button>
          </div>
        </header>

        <div class="hub-topnav">
          <button type="button" id="hub-home-btn" class="hub-topnav-btn">${HOME_ICON}<span>MAIN PAGE</span></button>
          <button type="button" id="hub-modes-btn" class="hub-topnav-btn">${UI_ICONS.menuShips}<span>MODE SELECT</span></button>
        </div>

        <section class="arcade-title-hero">
          <h1 class="game-title">STARFALL</h1>
          <div class="arcade-subtitle">DEFEND THE LAST FRONTIER.</div>
          ${(() => {
            const art = this.getShipPreviewDataUrl?.(state.selectedShipId, state.selectedCosmeticId) ?? null;
            return art
              ? `<div class="hub-hero-ship" aria-label="${ship.name} on the hangar pad"><img src="${art}" alt="${ship.name}" /><span class="hub-hero-ring"></span><span class="hub-hero-label">${ship.name}</span></div>`
              : '';
          })()}
        </section>

        <section class="hub-command">
          <div class="hub-loadout">
            <div class="hub-loadout-ship">
              <span class="hub-loadout-tag">ACTIVE HULL</span>
              <strong>${ship.name}</strong>
              <small>${ship.role}</small>
            </div>
            <div class="hub-loadout-meta">
              <span>${powerCount} POWER${powerCount === 1 ? '' : 'S'}</span>
              <span>${state.selectedProjectileId.toUpperCase()} AMMO</span>
            </div>
          </div>
          <button type="button" id="hub-launch-btn" class="arcade-start-btn hub-deploy">
            <span class="cursor-arrow">►</span>
            <span>DEPLOY</span>
          </button>
          <p class="hub-next">${adv.completed ? 'CAMPAIGN COMPLETE — ALL SECTORS CLEAR' : `NEXT MISSION: ${advLabel}`}</p>
        </section>

        <nav class="hub-nav" aria-label="Ship and records">
          ${nav
            .map(
              (item) => `<button type="button" class="arcade-cmd-btn ${item.tone}" data-open-tab="${item.tab}">
              ${item.icon}
              <span>${item.label}</span>
              <small>${item.sub}</small>
            </button>`
            )
            .join('')}
        </nav>
        <div class="menu-credit">MADE BY NCSTEMLABS</div>
      </div>
    `;
  }

  private renderSection(): string {
    switch (this.activeTab) {
      case 'modes':
        return this.renderModeSelect();
      case 'prep':
        return this.renderModePrep();
      case 'garage':
        return this.renderGarage();
      case 'bullets':
        return this.renderProjectiles();
      case 'upgrades':
        return this.renderUpgrades();
      case 'abilities':
        return this.renderAbilities();
      case 'cosmetics':
        return this.renderCosmetics();
      case 'trails':
        return this.renderTrails();
      case 'codex':
        return this.renderCodex();
      case 'daily':
        return this.renderDaily();
      case 'training':
        return this.renderTraining();
      case 'stats':
        return this.renderStats();
      case 'settings':
        return this.renderSettings();
      case 'hangar':
      default:
        return '';
    }
  }

  private formatCountdown(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  private thumbHtml(textureKey: string, alt: string, extraClass = ''): string {
    const url = this.getTextureDataUrl?.(textureKey);
    if (!url) return `<div class="pixel-thumb ${extraClass}" aria-hidden="true"></div>`;
    return `<img class="pixel-thumb ${extraClass}" src="${url}" alt="${alt}" draggable="false" />`;
  }

  private renderGarage(): string {
    const state = saveManager.getState();
    const previewShip = SHIPS.find((s) => s.id === this.previewShipId) ?? SHIPS[0];
    const previewMastery = state.shipMastery[previewShip.id] ?? { xp: 0, claimed: [] };
    const previewMp = getMasteryProgress(previewMastery.xp);
    const previewUnlocked = state.unlockedShips.includes(previewShip.id);
    const masteryRewards = MASTERY_REWARDS.map((reward) => {
      const claimed = previewMastery.claimed.includes(String(reward.level));
      const available = previewMp.level >= reward.level && !claimed;
      return `<div class="mastery-reward ${claimed ? 'is-claimed' : available ? 'is-available' : ''}">
        <span>LV ${reward.level} • ${reward.title}</span>
        <span class="mastery-reward-coins">+${reward.coins} COINS</span>
        ${
          claimed
            ? '<span class="status-tag">CLAIMED</span>'
            : available
            ? `<button type="button" class="item-btn select-btn" data-claim-mastery="${previewShip.id}:${reward.level}">CLAIM</button>`
            : `<span class="status-tag">LV ${reward.level} REQ</span>`
        }
      </div>`;
    }).join('');
    const titles = state.unlockedTitles.length
      ? state.unlockedTitles
          .map(
            (t) => `<button type="button" class="title-chip ${state.selectedTitle === t ? 'is-active' : ''}" data-select-title="${t}">${t}</button>`
          )
          .join('')
      : '<span class="muted-text">Claim mastery rewards to earn titles.</span>';

    const itemsHtml = SHIPS.map((ship) => {
      const unlocked = state.unlockedShips.includes(ship.id);
      const selected = state.selectedShipId === ship.id;
      const previewing = this.previewShipId === ship.id;
      const waveMet = !ship.unlockWave || state.stats.highestWave >= ship.unlockWave;
      const canAfford = state.coins >= ship.cost && waveMet;
      const mastery = state.shipMastery[ship.id] ?? { xp: 0, claimed: [] };
      const mp = getMasteryProgress(mastery.xp);

      let stateClass = 'state-locked-poor';
      if (selected) stateClass = 'state-selected';
      else if (unlocked) stateClass = 'state-unlocked';
      else if (canAfford) stateClass = 'state-locked-affordable';

      const reqText = ship.unlockWave
        ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">REQ WAVE ${ship.unlockWave}</div>`
        : '';

      let actionHtml = '';
      if (selected) {
        actionHtml = `<button class="item-btn selected-btn" disabled>ACTIVE</button>`;
      } else if (unlocked) {
        actionHtml = `<button class="item-btn select-btn" data-select-ship="${ship.id}">EQUIP</button>`;
      } else {
        actionHtml = `<button class="item-btn purchase-btn" data-buy-ship="${ship.id}" ${canAfford ? '' : 'disabled'}>
          <span class="mini-coin"></span>
          <span>${ship.cost} • BUY</span>
        </button>`;
      }

      return `
        <article class="shop-card ${stateClass} ${previewing ? 'is-preview' : ''}" data-preview-ship="${ship.id}">
          <div class="shop-card-top">
            <div>
              <h3>${ship.name}</h3>
              <span class="role-badge class-${ship.shipClass}">${ship.shipClass.toUpperCase()} • ${ship.role}</span>
            </div>
            <span class="status-tag">${selected ? 'ACTIVE' : unlocked ? 'OWNED' : 'LOCKED'}</span>
          </div>
          <p class="card-desc">${ship.special}</p>
          ${reqText}
          <div class="mini-metrics">
            <span>HP ${ship.baseHp}</span>
            <span>SHD ${ship.baseShield}</span>
            <span>SPD ${ship.moveSpeed}</span>
            <span>DMG ${ship.damage}</span>
            <span>${ship.abilitySlots} POWERS</span>
            <span>${Math.round(ship.shieldReduction * 100)}% SHD RES</span>
          </div>
          <div class="mastery-inline">
            <span>MASTERY ${mp.level} • ${mp.title}</span>
            <div class="bar-track"><div class="bar-fill mastery-fill" style="width:${mp.percent}%"></div></div>
          </div>
          <div class="shop-card-footer">${actionHtml}</div>
        </article>
      `;
    }).join('');

    return `
      <section class="garage-layout">
        <div class="compare-panel panel-card">
          <h3>SPEC: ${previewShip.name}</h3>
          <span class="role-badge class-${previewShip.shipClass}">${previewShip.shipClass.toUpperCase()} CLASS</span>
          <p class="muted-text">${previewShip.description}</p>
          <div class="compare-bars">
            ${this.renderCompareRow('HULL', previewShip.baseHp, 240)}
            ${this.renderCompareRow('SHD', previewShip.baseShield, 310)}
            ${this.renderCompareRow('SPD', previewShip.moveSpeed, 430)}
            ${this.renderCompareRow('DMG', previewShip.damage, 40)}
            ${this.renderCompareRow('ARM', Math.round(previewShip.armor * 100), 50)}
            ${this.renderCompareRow('SHD RES', Math.round(previewShip.shieldReduction * 100), 30)}
          </div>
          <div class="mastery-block">
            <div class="mastery-head">
              <strong>MASTERY LV ${previewMp.level} • ${previewMp.title}</strong>
              <span>${previewMp.level >= 10 ? 'MAX' : `${previewMp.currentXp}/${previewMp.nextXp} XP`}</span>
            </div>
            <div class="bar-track"><div class="bar-fill mastery-fill" style="width:${previewMp.percent}%"></div></div>
            <p class="muted-text">${
              previewUnlocked
                ? 'Earn ship XP from kills, bosses and cleared waves with this hull.'
                : 'Purchase this hull to start earning ship mastery.'
            }</p>
            <div class="mastery-rewards">${masteryRewards}</div>
            <div class="title-row"><span>TITLE:</span>${titles}</div>
          </div>
        </div>
        <div class="scroll-pane shop-list">${itemsHtml}</div>
      </section>
    `;
  }

  private renderCompareRow(label: string, value: number, maxRef: number): string {
    const pct = Math.max(8, Math.min(100, (value / maxRef) * 100));
    return `
      <div class="compare-row">
        <div class="compare-label"><span>${label}</span><strong>${value}</strong></div>
        <div class="bar-track"><div class="bar-fill compare-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  }

  private renderUpgrades(): string {
    const state = saveManager.getState();

    const html = UPGRADES.map((up) => {
      const level = state.upgrades[up.id] ?? 0;
      const maxed = level >= up.maxLevel;
      const waveMet = !up.unlockWave || state.stats.highestWave >= up.unlockWave;
      const cost = getUpgradeCost(up, level);
      const canAfford = !maxed && waveMet && state.coins >= cost;

      let stateClass = 'state-locked-poor';
      if (maxed) stateClass = 'state-maxed';
      else if (canAfford) stateClass = 'state-locked-affordable';

      const pct = Math.round((level / up.maxLevel) * 100);
      const reqHtml = up.unlockWave
        ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">REQ WAVE ${up.unlockWave}</div>`
        : '';

      const actionHtml = maxed
        ? `<button class="item-btn maxed-btn" disabled>MAXED</button>`
        : `<button class="item-btn purchase-btn" data-buy-upgrade="${up.id}" ${canAfford ? '' : 'disabled'}>
            <span class="mini-coin"></span>
            <span>${cost} • UPGRADE</span>
          </button>`;

      return `
        <article class="shop-card ${stateClass}">
          <div class="shop-card-top">
            <div>
              <h3>${up.name}</h3>
              <span class="role-badge">${up.unitLabel} / LV</span>
            </div>
            <span class="status-tag">${maxed ? 'MAX' : `LV ${level}/${up.maxLevel}`}</span>
          </div>
          <p class="card-desc">${up.description}</p>
          ${reqHtml}
          <div class="bar-track"><div class="bar-fill up-fill" style="width:${pct}%"></div></div>
          <div class="shop-card-footer">${actionHtml}</div>
        </article>
      `;
    }).join('');

    return `<section class="scroll-pane shop-grid">${html}</section>`;
  }

  /** A 500K+ level is armed for 8s, and a double-click cannot spend it. */
  private isConfirmArmed(id: string): boolean {
    return (
      this.pendingUpgradeId === id &&
      performance.now() - this.pendingUpgradeAt < 8000
    );
  }

  /** "CURRENT" line under the level pips, so the card shows real level values. */
  private abilityNowLabel(ab: AbilityConfig, stats: ReturnType<typeof getAbilityLevelStats>): string {
    const parts: string[] = [];
    const counts: Partial<Record<AbilityId, { base: number; unit: string }>> = {
      plasmaOrbital: { base: 1, unit: 'DRONE' },
      charms: { base: 2, unit: 'CHARM' },
      minefield: { base: 3, unit: 'MINE' },
      missileBarrage: { base: 8, unit: 'MISSILE' },
      starfallRain: { base: 8, unit: 'METEOR' },
      rearGuard: { base: 2, unit: 'BARREL' },
      doubleShot: { base: 2, unit: 'STREAM' },
      tripleSpread: { base: 5, unit: 'BOLT' },
      arcWeb: { base: 4, unit: 'JUMP' }
    };
    const count = counts[ab.id];
    if (count) {
      const total = count.base + stats.countAdd;
      parts.push(`${total} ${count.unit}${total === 1 ? '' : 'S'}`);
    }
    if (ab.id === 'nuke') {
      const nuke = getNukeLevelValues(stats.level);
      parts.push(`CHAIN ${(nuke.chainMs / 1000).toFixed(1)}S`);
      parts.push(`FALLOUT ${Math.round(nuke.falloutMs / 1000)}S`);
      parts.push(`BOSS ${Math.round(nuke.bossSlice * 100)}%`);
    } else if (ab.damageModel === 'percentMaxHp') {
      parts.push(`${(stats.percentMaxHp * 100).toFixed(1)}% MAX HP`);
      // The combat helper caps one boss hit at 6% of its total health.
      parts.push(`BOSS ${Math.min(6, stats.percentMaxHp * stats.bossPercentFactor * 100).toFixed(1)}%`);
      parts.push(`DUR ${((ab.durationMs * stats.durationMult) / 1000).toFixed(1)}S`);
    } else {
      switch (ab.id) {
        case 'nanoRepair':
          parts.push(`HEAL ${Math.round(30 * stats.powerMult)}% HP • ${Math.round(35 * stats.powerMult)}% SH`);
          break;
        case 'shieldSurge':
          parts.push(`SHIELD ${Math.round(60 * stats.powerMult)}%`);
          break;
        case 'phaseDash':
          parts.push(`DASH ${Math.round(100 * stats.powerMult)}%`);
          break;
        case 'vampiricRounds':
          parts.push(`HULL ${(3 * stats.powerMult).toFixed(1)}%/KILL`);
          break;
        case 'bulletEater':
          parts.push(`SHIELD ${(3 * stats.powerMult).toFixed(1)}/SHOT`);
          parts.push(`COINS ×${stats.powerMult.toFixed(2)}`);
          break;
        case 'chronoField':
          parts.push(`ENEMY SPEED ${Math.round((0.4 / stats.powerMult) * 100)}%`);
          break;
        case 'overdrive':
          parts.push(`SPEED +${Math.round(35 * stats.powerMult)}%`);
          break;
        case 'afterburner':
          parts.push(`SPEED +${Math.round(45 * stats.powerMult)}%`);
          break;
        case 'energyShield':
          parts.push(`RADIUS ${Math.round(stats.radiusMult * 100)}%`);
          break;
      }
      parts.push(`DUR ${((ab.durationMs * stats.durationMult) / 1000).toFixed(1)}S`);
      if (stats.damageMult > 1.001) parts.push(`DMG ×${stats.damageMult.toFixed(2)}`);
    }
    return parts.join(' • ');
  }

  private renderAbilities(): string {
    const state = saveManager.getState();
    const ship = SHIPS.find((s) => s.id === state.selectedShipId) ?? SHIPS[0];
    const capacity = ship.abilitySlots;

    const html = ABILITIES.map((ab) => {
      const unlocked = state.unlockedAbilities.includes(ab.id);
      const equipped = state.equippedAbilities.includes(ab.id);
      const waveMet = !ab.unlockWave || state.stats.highestWave >= ab.unlockWave;
      const canAfford = !unlocked && waveMet && state.coins >= ab.cost;
      const maxLevel = getAbilityMaxLevel(ab);
      const level = unlocked ? Math.max(1, Math.min(maxLevel, state.abilityLevels[ab.id] ?? 1)) : 0;
      const levelStats = getAbilityLevelStats(ab.id, Math.max(1, level));
      const nextTier = unlocked ? getAbilityNextTier(ab, level) : null;
      const nextCost = unlocked ? getAbilityUpgradeCost(ab, level) : 0;
      const maxed = unlocked && level >= maxLevel;
      const canUpgrade = Boolean(nextTier) && waveMet && state.coins >= nextCost;
      const needsConfirm = nextCost >= 500000 && this.isConfirmArmed(ab.id);
      const nukeBadge =
        ab.id === 'nuke'
          ? `CD ${((ab.cooldownMs * levelStats.cooldownMult) / 1000).toFixed(0)}S • CHAIN ${(
              getNukeLevelValues(levelStats.level).chainMs / 1000
            ).toFixed(1)}S`
          : `CD ${((ab.cooldownMs * levelStats.cooldownMult) / 1000).toFixed(0)}S • DUR ${((ab.durationMs * levelStats.durationMult) / 1000).toFixed(1)}S`;

      let stateClass = 'state-locked-poor';
      if (equipped) stateClass = 'state-selected';
      else if (unlocked) stateClass = 'state-unlocked';
      else if (canAfford) stateClass = 'state-locked-affordable';

      const reqHtml = ab.unlockWave
        ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">REQ WAVE ${ab.unlockWave}</div>`
        : '';

      let actionHtml = '';
      if (!unlocked) {
        actionHtml = `<button class="item-btn purchase-btn" data-buy-ability="${ab.id}" ${canAfford ? '' : 'disabled'}>
          <span class="mini-coin"></span>
          <span>${formatCoins(ab.cost)} • BUY</span>
        </button>`;
      } else {
        const fullSlots = state.equippedAbilities.length >= capacity;
        const equipAction = equipped
          ? `<button class="item-btn unequip-btn" data-toggle-ability="${ab.id}">UNEQUIP</button>`
          : `<button class="item-btn select-btn" data-toggle-ability="${ab.id}" ${fullSlots ? 'disabled' : ''}>
              ${fullSlots ? `${capacity}/${capacity} FULL` : 'EQUIP'}
            </button>`;
        const upgradeAction = maxed
          ? `<span class="power-max-tag">MAX LEVEL ${maxLevel}</span>`
          : `<button class="item-btn upgrade-btn ${needsConfirm ? 'is-confirming' : ''}" data-upgrade-ability="${ab.id}" ${canUpgrade ? '' : 'disabled'}>
              <span class="mini-coin"></span>
              <span>${needsConfirm ? `CONFIRM ${formatCoins(nextCost)}` : `${formatCoins(nextCost)} • LV ${level + 1}`}</span>
            </button>`;
        actionHtml = `${upgradeAction}${equipAction}`;
      }

      const pips = Array.from({ length: maxLevel })
        .map((_, i) => `<span class="power-pip ${i < level ? 'is-on' : ''}"></span>`)
        .join('');

      return `
        <article class="shop-card power-card ${stateClass}" style="--card-accent:${ab.accentColor}">
          <div class="shop-card-top">
            <div class="ability-card-head">
              <span class="ability-card-icon">${ABILITY_ICONS[ab.id]}</span>
              <div>
                <h3>${ab.name}</h3>
                <span class="role-badge">${nukeBadge}</span>
              </div>
            </div>
            <span class="status-tag">${equipped ? 'EQUIPPED' : unlocked ? 'OWNED' : 'LOCKED'}</span>
          </div>
          <p class="card-desc">${ab.description}</p>
          <div class="power-level-row">
            <span class="power-level-badge">LV ${Math.max(level, 0)}/${maxLevel}</span>
            <span class="power-pips" aria-hidden="true">${pips}</span>
          </div>
          ${unlocked ? `<div class="power-now">${this.abilityNowLabel(ab, levelStats)}</div>` : ''}
          ${
            nextTier
              ? `<div class="power-next">
                  <span class="power-next-kicker">NEXT • ${nextTier.name}</span>
                  <span class="power-next-detail">${nextTier.detail}</span>
                </div>`
              : maxed
              ? `<div class="power-next is-maxed">
                  <span class="power-next-kicker">ALL UNLOCKS ACTIVE</span>
                  <span class="power-next-detail">This power is fully upgraded.</span>
                </div>`
              : ''
          }
          ${reqHtml}
          <div class="shop-card-footer is-split">${actionHtml}</div>
        </article>
      `;
    }).join('');

    return `
      <section class="scroll-pane">
        <div class="loadout-banner panel-card">
          <div>
            <h3>ACTIVE LOADOUT — ${ship.name}</h3>
            <p class="muted-text">${state.equippedAbilities.length}/${capacity} power slots used • ${ship.shipClass.toUpperCase()} class</p>
          </div>
          <div class="loadout-slot-row">
            ${Array.from({ length: capacity })
              .map((_, i) => {
                const id = state.equippedAbilities[i];
                if (!id) return `<span class="loadout-slot">${i + 1}</span>`;
                const lvl = state.abilityLevels[id] ?? 1;
                return `<span class="loadout-slot is-filled" title="${ABILITIES.find((a) => a.id === id)?.name ?? id} • LV ${lvl}">${ABILITY_ICONS[id]}<small>${lvl}</small></span>`;
              })
              .join('')}
          </div>
        </div>
        <div class="power-explain panel-card">
          <strong>POWER LEVELS</strong>
          <span>Buy the same power again to unlock a new effect. Level 2 starts at 10K for standard powers and 18K for heavy powers. The final NUKE level costs 1.5M.</span>
        </div>
        <div class="shop-grid">${html}</div>
      </section>
    `;
  }

  private renderProjectiles(): string {
    const state = saveManager.getState();

    const html = PROJECTILES.map((proj) => {
      const unlocked = state.unlockedProjectiles.includes(proj.id);
      const equipped = state.selectedProjectileId === proj.id;
      const waveMet = !proj.unlockWave || state.stats.highestWave >= proj.unlockWave;
      const canAfford = !unlocked && waveMet && state.coins >= proj.cost;

      let stateClass = 'state-locked-poor';
      if (equipped) stateClass = 'state-selected';
      else if (unlocked) stateClass = 'state-unlocked';
      else if (canAfford) stateClass = 'state-locked-affordable';

      const reqHtml = proj.unlockWave
        ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">REQ WAVE ${proj.unlockWave}</div>`
        : '';

      let actionHtml = '';
      if (equipped) {
        actionHtml = `<button class="item-btn selected-btn" disabled>EQUIPPED</button>`;
      } else if (unlocked) {
        actionHtml = `<button class="item-btn select-btn" data-select-projectile="${proj.id}">EQUIP</button>`;
      } else {
        actionHtml = `<button class="item-btn purchase-btn" data-buy-projectile="${proj.id}" ${canAfford ? '' : 'disabled'}>
          <span class="mini-coin"></span><span>${proj.cost} • BUY</span>
        </button>`;
      }

      const traits = [
        proj.pierce ? 'PIERCING' : '',
        proj.explosiveRadius > 0 ? 'EXPLOSIVE' : '',
        proj.pattern === 'scatter' ? '3-WAY FAN' : '',
        proj.damageMult > 1.2 ? 'HIGH DAMAGE' : '',
        proj.fireRateMult > 1.2 ? 'RAPID FIRE' : ''
      ]
        .filter(Boolean)
        .join(' • ');

      return `
        <article class="shop-card projectile-card ${stateClass}" style="--card-accent:${proj.accentColor}">
          <div class="shop-card-top">
            <div class="ability-card-head">
              ${this.thumbHtml(proj.textureKey, proj.name, 'is-projectile')}
              <div>
                <h3>${proj.name}</h3>
                <span class="role-badge">AMMO TYPE</span>
              </div>
            </div>
            <span class="status-tag">${equipped ? 'EQUIPPED' : unlocked ? 'OWNED' : 'LOCKED'}</span>
          </div>
          <p class="card-desc">${proj.description}</p>
          ${reqHtml}
          <div class="mini-metrics">
            <span>DMG ×${proj.damageMult.toFixed(2)}</span>
            <span>RATE ×${proj.fireRateMult.toFixed(2)}</span>
            <span>SPD ×${proj.speedMult.toFixed(2)}</span>
          </div>
          <div class="trait-line">${traits || 'STANDARD BALLISTICS'}</div>
          <div class="shop-card-footer">${actionHtml}</div>
        </article>
      `;
    }).join('');

    const tints = saveManager.getState();
    const tintCards = BULLET_TINTS.map((tint) => {
      const owned = tints.unlockedBulletTints.includes(tint.id);
      const equipped = tints.selectedBulletTint === tint.id;
      const waveMet = !tint.unlockWave || tints.stats.highestWave >= tint.unlockWave;
      const canBuy = !owned && waveMet && tints.coins >= tint.cost;
      const action = equipped
        ? '<button class="item-btn selected-btn" disabled>EQUIPPED</button>'
        : owned
        ? `<button class="item-btn select-btn" data-select-tint="${tint.id}">EQUIP</button>`
        : `<button class="item-btn purchase-btn" data-buy-tint="${tint.id}" ${canBuy ? '' : 'disabled'}><span class="mini-coin"></span><span>${tint.cost} • BUY</span></button>`;
      return `<article class="shop-card tint-card ${equipped ? 'state-selected' : owned ? 'state-unlocked' : 'state-locked-poor'}" style="--card-accent:${tint.color ?? '#94a3b8'}">
        <div class="shop-card-top">
          <div class="ability-card-head">
            <span class="tint-swatch" style="--tint:${tint.color ?? '#38bdf8'}"></span>
            <div><h3>${tint.name}</h3><span class="role-badge">BULLET COLOUR</span></div>
          </div>
          <span class="status-tag">${equipped ? 'EQUIPPED' : owned ? 'OWNED' : 'LOCKED'}</span>
        </div>
        <p class="card-desc">${tint.description}${tint.unlockWave && !waveMet ? ` Unlocks at wave ${tint.unlockWave}.` : ''}</p>
        <div class="shop-card-footer">${action}</div>
      </article>`;
    }).join('');

    return `<section class="scroll-pane shop-grid">${html}</section>
      <section class="scroll-pane shop-subsection">
        <h3 class="shop-subtitle">BULLET COLOUR</h3>
        <p class="muted-text">Cosmetic only. Damage, speed and hitboxes never change.</p>
        <div class="shop-grid">${tintCards}</div>
      </section>`;
  }

  /** Switch between the two cosmetic bays (paint and engine trails). */
  private renderBaySwitch(active: 'cosmetics' | 'trails'): string {
    return `<div class="bay-switch">
      <button class="bay-chip ${active === 'cosmetics' ? 'is-active' : ''}" data-goto-tab="cosmetics">PAINT BAY</button>
      <button class="bay-chip ${active === 'trails' ? 'is-active' : ''}" data-goto-tab="trails">TRAILS</button>
    </div>`;
  }

  private renderTrails(): string {
    const state = saveManager.getState();
    const equipped = getTrailById(state.selectedTrailId);

    const cards = TRAILS.map((trail) => {
      const owned = state.unlockedTrails.includes(trail.id);
      const selected = state.selectedTrailId === trail.id;
      const waveMet = !trail.unlockWave || state.stats.highestWave >= trail.unlockWave;
      const canAfford = !owned && waveMet && state.coins >= trail.cost;

      let stateClass = 'state-locked-poor';
      if (selected) stateClass = 'state-selected';
      else if (owned) stateClass = 'state-unlocked';
      else if (canAfford) stateClass = 'state-locked-affordable';

      const reqHtml =
        !owned && trail.unlockWave
          ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">REQ WAVE ${trail.unlockWave}</div>`
          : '';

      let actionHtml = '';
      if (selected) {
        actionHtml = `<button class="item-btn selected-btn" disabled>EQUIPPED</button>`;
      } else if (owned) {
        actionHtml = `<button class="item-btn select-btn" data-select-trail="${trail.id}">EQUIP TRAIL</button>`;
      } else if (trail.cost === 0) {
        actionHtml = `<button class="item-btn select-btn" data-select-trail="${trail.id}">CLAIM FREE</button>`;
      } else {
        actionHtml = `<button class="item-btn purchase-btn" data-buy-trail="${trail.id}" ${canAfford ? '' : 'disabled'}>
          <span class="mini-coin"></span>
          <span>${trail.cost} • BUY</span>
        </button>`;
      }

      return `
        <article class="shop-card ${stateClass}">
          <div class="shop-card-top">
            <h3>${trail.name}</h3>
            <span class="status-tag">${selected ? 'ACTIVE' : owned ? 'OWNED' : 'LOCKED'}</span>
          </div>
          <div class="trail-swatch" style="--trail:${trail.color}"><i style="transform:scaleX(${trail.size})"></i></div>
          <p class="card-desc">${trail.description}</p>
          ${reqHtml}
          <div class="shop-card-footer">${actionHtml}</div>
        </article>`;
    }).join('');

    return `<section class="scroll-pane">
      ${this.renderBaySwitch('trails')}
      <div class="trail-banner panel-card">
        <div class="trail-banner-art" style="--trail:${equipped.color}"><span></span></div>
        <div>
          <strong>EQUIPPED: ${equipped.name}</strong>
          <p class="muted-text">${equipped.description}</p>
          <p class="muted-text">Trails are cosmetic only. They never change speed, damage or hitboxes.</p>
        </div>
      </div>
      <div class="shop-grid">${cards}</div>
    </section>`;
  }

  private renderCosmetics(): string {
    const state = saveManager.getState();
    const freeTestMode = BALANCE.TEMP_FREE_SKINS_FOR_TESTING;
    const previewCos = COSMETICS.find((c) => c.id === this.previewCosmeticId) ?? COSMETICS[0];
    const previewOwned = state.unlockedCosmetics.includes(previewCos.id);

    const shipPreviewUrl = this.getShipPreviewDataUrl?.(state.selectedShipId, previewCos.id) ?? null;

    const previewNotice = `<div class="preview-strip">
      ${shipPreviewUrl ? `<img class="skin-preview-ship" src="${shipPreviewUrl}" alt="${previewCos.name} preview" draggable="false" />` : ''}
      <div class="swatch-row">
        <span class="swatch" style="background:${previewCos.accentColor}"></span>
        <span class="swatch" style="background:${previewCos.hullColor}"></span>
        <span class="swatch" style="background:${previewCos.trailColor}"></span>
        <span class="swatch" style="background:${previewCos.projectileColor}"></span>
      </div>
      <div>
        <strong>PREVIEWING: ${previewCos.name}</strong>
        <p class="muted-text">${previewOwned ? 'Owned — equip it to fly with this paint.' : 'Locked skin shown on the live hangar ship above.'}</p>
      </div>
    </div>`;

    const testNotice = freeTestMode
      ? `<div class="test-mode-strip">TEST MODE: ALL SKINS FREE (0 COINS)</div>`
      : '';

    const html = COSMETICS.map((cos) => {
      const unlocked = state.unlockedCosmetics.includes(cos.id);
      const selected = state.selectedCosmeticId === cos.id;
      const previewing = this.previewCosmeticId === cos.id;
      const waveMet = freeTestMode || !cos.unlockWave || state.stats.highestWave >= cos.unlockWave;
      const canAfford = !unlocked && (freeTestMode || (waveMet && state.coins >= cos.cost));

      let stateClass = 'state-locked-poor';
      if (selected) stateClass = 'state-selected';
      else if (unlocked) stateClass = 'state-unlocked';
      else if (canAfford) stateClass = 'state-locked-affordable';

      const reqHtml =
        !freeTestMode && cos.unlockWave
          ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">REQ WAVE ${cos.unlockWave}</div>`
          : '';

      let actionHtml = '';
      if (selected) {
        actionHtml = `<button class="item-btn selected-btn" disabled>EQUIPPED</button>`;
      } else if (unlocked) {
        actionHtml = `<button class="item-btn select-btn" data-select-cosmetic="${cos.id}">USE SKIN</button>`;
      } else if (freeTestMode) {
        actionHtml = `<button class="item-btn purchase-btn" data-buy-cosmetic="${cos.id}">
          <span>FREE • CLAIM & USE</span>
        </button>`;
      } else {
        actionHtml = `<button class="item-btn purchase-btn" data-buy-cosmetic="${cos.id}" ${canAfford ? '' : 'disabled'}>
          <span class="mini-coin"></span>
          <span>${cos.cost} • BUY</span>
        </button>`;
      }

      return `
        <article class="shop-card ${stateClass} ${previewing ? 'is-preview' : ''}" data-preview-cosmetic="${cos.id}">
          <div class="shop-card-top">
            <h3>${cos.name}</h3>
            <span class="status-tag">${selected ? 'ACTIVE' : unlocked ? 'OWNED' : freeTestMode ? 'FREE' : 'LOCKED'}</span>
          </div>
          <div class="swatch-row">
            <span class="swatch" style="background:${cos.accentColor}" title="Primary"></span>
            <span class="swatch" style="background:${cos.hullColor}" title="Trim"></span>
            <span class="swatch" style="background:${cos.trailColor}" title="Thruster"></span>
            <span class="swatch" style="background:${cos.projectileColor}" title="Laser"></span>
          </div>
          <p class="card-desc">${cos.description}</p>
          ${reqHtml}
          <div class="shop-card-footer">${actionHtml}</div>
        </article>
      `;
    }).join('');

    return `<section class="scroll-pane">${this.renderBaySwitch('cosmetics')}${previewNotice}${testNotice}<div class="shop-grid">${html}</div></section>`;
  }

  private renderCodex(): string {
    return `<section class="codex-host" data-codex-root>${this.codexPanel.render()}</section>`;
  }

  private dailyProgress(): number {
    const state = saveManager.getState();
    const def = getDailyForDate(state.daily.dateKey);
    switch (def.goal) {
      case 'kills':
        return state.daily.kills;
      case 'bosses':
        return state.daily.bosses;
      case 'coins':
        return state.daily.coins;
      case 'abilities':
        return state.daily.abilityUses;
      default:
        return state.daily.bestWave;
    }
  }

  private renderDaily(): string {
    saveManager.ensureDailyFresh();
    const state = saveManager.getState();
    const def = getDailyForDate(state.daily.dateKey);
    const progress = this.dailyProgress();
    const complete = progress >= def.target;
    const pct = Math.min(100, (progress / def.target) * 100);

    return `
      <section class="scroll-pane">
        <div class="daily-hero panel-card">
          <div class="daily-badge">DAILY ${state.daily.dateKey}</div>
          <h3>${def.name}</h3>
          <p class="daily-desc">${def.description}</p>
          <div class="mini-metrics">
            <span>REWARD ${def.rewardCoins} COINS</span>
            <span>${def.modifierText.toUpperCase()}</span>
          </div>
          <div class="daily-progress-head">
            <span>${complete ? 'OBJECTIVE COMPLETE' : 'PROGRESS'}</span>
            <strong>${Math.min(progress, def.target)}/${def.target}</strong>
          </div>
          <div class="bar-track"><div class="bar-fill daily-fill" style="width:${pct}%"></div></div>
          <div class="daily-footer">
            <strong id="daily-countdown">NEXT CHALLENGE IN ${this.formatCountdown(msUntilNextDay())}</strong>
            ${
              state.daily.claimed
                ? '<button class="item-btn selected-btn" disabled>REWARD CLAIMED</button>'
                : `<button class="item-btn ${complete ? 'select-btn' : 'purchase-btn'}" data-claim-daily ${complete ? '' : 'disabled'}>
                    ${complete ? 'CLAIM REWARD' : 'INCOMPLETE'}
                  </button>`
            }
          </div>
          <p class="muted-text">Progress is saved locally. One claim per calendar day; rewards cannot be claimed twice.</p>
        </div>
      </section>
    `;
  }

  private renderTraining(): string {
    const state = saveManager.getState();
    const cfg = this.trainingDraft;
    const ship = SHIPS.find((s) => s.id === cfg.shipId) ?? SHIPS[0];
    const capacity = ship.abilitySlots;
    const unlockedShips = SHIPS.filter((s) => state.unlockedShips.includes(s.id));
    const unlockedAbilities = ABILITIES.filter((a) => state.unlockedAbilities.includes(a.id));
    const unlockedProjectiles = PROJECTILES.filter((p) => state.unlockedProjectiles.includes(p.id));

    const shipOptions = unlockedShips
      .map((s) => `<option value="${s.id}" ${s.id === cfg.shipId ? 'selected' : ''}>${s.name} (${s.shipClass.toUpperCase()} • ${s.abilitySlots} slots)</option>`)
      .join('');

    const abilityOptions = unlockedAbilities
      .map(
        (a) => `<label class="check-chip ${cfg.abilities.includes(a.id) ? 'is-on' : ''}">
          <input type="checkbox" data-training-ability="${a.id}" ${cfg.abilities.includes(a.id) ? 'checked' : ''} />
          <span>${a.name}</span>
        </label>`
      )
      .join('');

    const projOptions = unlockedProjectiles
      .map((p) => `<option value="${p.id}" ${p.id === cfg.projectileId ? 'selected' : ''}>${p.name}</option>`)
      .join('');

    const enemyTypeOptions = ENEMY_LIST.map(
      (e) => `<label class="check-chip ${cfg.enemyTypes.includes(e.id) ? 'is-on' : ''}">
        <input type="checkbox" data-training-enemy="${e.id}" ${cfg.enemyTypes.includes(e.id) ? 'checked' : ''} />
        <span>${e.name}</span>
      </label>`
    ).join('');

    const toggle = (id: string, label: string, on: boolean): string =>
      `<button type="button" id="${id}" class="toggle-btn ${on ? 'on' : ''}" data-training-flag="${id}">${label}: ${on ? 'ON' : 'OFF'}</button>`;

    return `
      <section class="scroll-pane training-screen">
        <div class="panel-card">
          <h3>ENEMY SETTINGS</h3>
          <div class="toggle-grid">
            ${toggle('tr-spawn', 'ENEMY SPAWNS', cfg.spawnEnemies)}
            ${toggle('tr-move', 'ENEMY MOVEMENT', cfg.enemiesMove)}
            ${toggle('tr-shoot', 'ENEMY FIRE', cfg.enemiesShoot)}
            ${toggle('tr-boss', 'BOSS SPAWN', cfg.spawnBoss)}
          </div>
          <div class="training-slider">
            <label><span>ENEMY COUNT: <strong id="tr-count-val">${cfg.enemyCount}</strong></span>
              <input id="tr-count" type="range" min="1" max="12" step="1" value="${cfg.enemyCount}" />
            </label>
            <label><span>SPAWN FREQUENCY: <strong id="tr-interval-val">${(cfg.spawnIntervalMs / 1000).toFixed(1)}s</strong></span>
              <input id="tr-interval" type="range" min="300" max="3000" step="100" value="${cfg.spawnIntervalMs}" />
            </label>
          </div>
          <p class="field-label">ENEMY TYPES</p>
          <div class="check-chip-grid" id="tr-enemy-types">${enemyTypeOptions}</div>
        </div>

        <div class="panel-card">
          <h3>PLAYER SETTINGS</h3>
          <div class="training-select-row">
            <label>SHIP<select id="tr-ship">${shipOptions}</select></label>
            <label>PROJECTILE<select id="tr-projectile">${projOptions}</select></label>
          </div>
          <p class="field-label">ABILITIES (${cfg.abilities.length}/${capacity} SLOTS)</p>
          <div class="check-chip-grid" id="tr-abilities">${abilityOptions}</div>
          <div class="toggle-grid">
            ${toggle('tr-unlimited', 'GOD MODE', cfg.unlimitedHealth)}
            ${toggle('tr-invuln-enemies', 'ENEMY ARMOR', cfg.invulnerableEnemies)}
          </div>
          <p class="muted-text">Training never awards coins, XP, mastery, achievements or codex entries.</p>
        </div>

        <div class="training-actions">
          <button type="button" id="training-start-btn" class="btn-primary">START TRAINING</button>
          <button type="button" id="training-reset-btn" class="btn-secondary">RESET SETTINGS</button>
        </div>
      </section>
    `;
  }

  private renderStats(): string {
    const state = saveManager.getState();
    const s = state.stats;

    const topShipEntry = Object.entries(s.shipUsage).sort((a, b) => b[1] - a[1])[0];
    const topShipName = topShipEntry
      ? SHIPS.find((sh) => sh.id === topShipEntry[0])?.name ?? topShipEntry[0]
      : 'Vanguard MK-I';

    const masteredShips = SHIPS.filter((sh) => {
      const entry = state.shipMastery[sh.id];
      return entry ? getMasteryLevel(entry.xp) >= 5 : false;
    }).length;

    const totalAbilityUses = Object.values(s.abilityUsage).reduce((sum, n) => sum + n, 0);
    const topAbEntry = Object.entries(s.abilityUsage).sort((a, b) => b[1] - a[1])[0];
    const topAbName =
      topAbEntry && topAbEntry[1] > 0
        ? ABILITIES.find((ab) => ab.id === topAbEntry[0])?.name ?? topAbEntry[0]
        : 'NONE';

    const achHtml = ACHIEVEMENTS.map((ach) => {
      const done = state.unlockedAchievements.includes(ach.id);
      return `<div class="ach-card ${done ? 'is-done' : ''}">
        <div>
          <strong>${ach.title}</strong>
          <p class="muted-text">${ach.description}</p>
          <span class="ach-reward">+${ach.rewardCoins} COINS</span>
        </div>
        <span class="status-tag">${done ? 'CLEAR' : '...'}</span>
      </div>`;
    }).join('');

    const modeRows = MODES.filter((m) => m.id !== 'training')
      .map((m) => {
        const rec = state.modeRecords[m.id];
        const value =
          m.id === 'timeAttack'
            ? `${(rec?.bestScore ?? 0).toLocaleString()} PTS`
            : m.id === 'adventure'
            ? state.adventure.completed
              ? 'COMPLETE'
              : `SECTOR ${state.adventure.sector}/5`
            : `WAVE ${rec?.bestValue ?? 0}`;
        return `<div class="mode-record-row" style="--mode-accent:${m.accent}">
          <strong>${m.title}</strong>
          <span>${value}</span>
          <small>${rec?.runs ?? 0} RUNS</small>
        </div>`;
      })
      .join('');

    return `
      <section class="scroll-pane">
        <div class="panel-card">
          <h3>MODE RECORDS</h3>
          <div class="mode-records">${modeRows}</div>
        </div>
        <div class="panel-card">
          <h3>PILOT LOG</h3>
          <div class="stat-pills">
            <div class="stat-box"><span>BEST WAVE</span><strong>W${s.highestWave}</strong></div>
            <div class="stat-box"><span>KILLS</span><strong>${s.totalEnemiesDefeated}</strong></div>
            <div class="stat-box"><span>BOSSES</span><strong>${s.totalBossesDefeated}</strong></div>
            <div class="stat-box"><span>COINS</span><strong>${s.totalCoinsEarned}</strong></div>
            <div class="stat-box"><span>RUNS</span><strong>${s.totalRunsPlayed}</strong></div>
            <div class="stat-box"><span>TIME</span><strong>${Math.floor(s.totalPlaytimeSec / 60)}M ${s.totalPlaytimeSec % 60}S</strong></div>
            <div class="stat-box"><span>FAV SHIP</span><strong>${topShipName}</strong></div>
            <div class="stat-box"><span>FAV POWER</span><strong>${topAbName}</strong></div>
            <div class="stat-box"><span>ABILITIES USED</span><strong>${totalAbilityUses}</strong></div>
            <div class="stat-box"><span>CHALLENGES</span><strong>${s.totalChallengesCompleted}</strong></div>
            <div class="stat-box"><span>DAILIES</span><strong>${s.totalDailiesCompleted}</strong></div>
            <div class="stat-box"><span>NUKES</span><strong>${s.totalNukesUsed}</strong></div>
            <div class="stat-box"><span>MASTERED</span><strong>${masteredShips} SHIPS</strong></div>
            <div class="stat-box"><span>TITLE</span><strong>${state.selectedTitle || getMasteryTitle(getMasteryLevel(state.shipMastery[state.selectedShipId]?.xp ?? 0))}</strong></div>
          </div>
        </div>
        <div class="panel-card">
          <h3>MEDALS (${state.unlockedAchievements.length}/${ACHIEVEMENTS.length})</h3>
          <div class="ach-list">${achHtml}</div>
        </div>
      </section>
    `;
  }

  private renderSettings(): string {
    const set = saveManager.getState().settings;
    const fsSupported = isFullscreenSupported();
    const fsActive = isFullscreen();
    const actions: { action: ControlAction; label: string }[] = [
      { action: 'up', label: 'MOVE UP' },
      { action: 'down', label: 'MOVE DOWN' },
      { action: 'left', label: 'MOVE LEFT' },
      { action: 'right', label: 'MOVE RIGHT' },
      { action: 'fire', label: 'FIRE' },
      { action: 'ability1', label: 'POWER 1' },
      { action: 'ability2', label: 'POWER 2' },
      { action: 'ability3', label: 'POWER 3' },
      { action: 'ability4', label: 'POWER 4' },
      { action: 'ability5', label: 'POWER 5' },
      { action: 'ability6', label: 'POWER 6 (SUPPORT)' }
    ];

    const bindRows = actions
      .map(({ action, label }) => {
        const listening = this.rebindingAction === action;
        return `<div class="bind-row">
          <span>${label}</span>
          <button type="button" class="bind-btn ${listening ? 'is-listening' : ''}" data-rebind="${action}">
            ${listening ? 'PRESS A KEY...' : formatKeyLabel(set.keyBindings[action])}
          </button>
        </div>`;
      })
      .join('');

    return `
      <section class="scroll-pane">
        <div class="panel-card settings-card">
          <h3>DISPLAY</h3>
          <button
            type="button"
            id="fs-toggle"
            class="toggle-btn fs-toggle-btn ${fsActive ? 'on' : ''} ${fsSupported ? '' : 'is-unsupported'}"
            data-fs-toggle="true"
            aria-pressed="${fsActive}"
          >${fsActive ? FULLSCREEN_ICONS.exit : FULLSCREEN_ICONS.enter}<span>${
            fsActive ? 'EXIT FULLSCREEN' : 'FULLSCREEN'
          }</span></button>
          <p class="muted-text">${
            hasNativeFullscreen()
              ? 'Fullscreen hides the browser bars. The game keeps its 9:16 frame and resizes itself. The F key also toggles it.'
              : 'This browser has no page fullscreen API. FULLSCREEN switches to immersive mode: the game fills the screen, keeps its 9:16 frame and the buttons stay on top. The F key also toggles it on a keyboard.'
          }</p>
        </div>

        <div class="panel-card settings-card">
          <h3>AUDIO</h3>
          <label class="slider-row">
            <span>MASTER VOL <b id="lbl-master">${Math.round(set.masterVolume * 100)}%</b></span>
            <input id="set-master" type="range" min="0" max="100" value="${Math.round(set.masterVolume * 100)}" aria-label="Master volume" />
          </label>
          <label class="slider-row${set.musicEnabled ? '' : ' is-muted'}">
            <span>MUSIC VOL <b id="lbl-music">${Math.round(set.musicVolume * 100)}%</b></span>
            <input id="set-music-vol" type="range" min="0" max="100" value="${Math.round(set.musicVolume * 100)}" aria-label="Music volume" />
          </label>
          <label class="slider-row${set.sfxEnabled ? '' : ' is-muted'}">
            <span>SFX VOL <b id="lbl-sfx">${Math.round(set.sfxVolume * 100)}%</b></span>
            <input id="set-sfx-vol" type="range" min="0" max="100" value="${Math.round(set.sfxVolume * 100)}" aria-label="Sound effects volume" />
          </label>
          <p class="muted-text">These sliders set the in-game level. The device volume buttons still control the overall level.</p>

          <div class="toggle-grid">
            <button id="toggle-music" class="toggle-btn ${set.musicEnabled ? 'on' : ''}">${set.musicEnabled ? UI_ICONS.musicOn : UI_ICONS.musicOff} MUSIC: ${set.musicEnabled ? 'ON' : 'OFF'}</button>
            <button id="toggle-sfx" class="toggle-btn ${set.sfxEnabled ? 'on' : ''}">${set.sfxEnabled ? UI_ICONS.sfxOn : UI_ICONS.sfxOff} SOUND: ${set.sfxEnabled ? 'ON' : 'OFF'}</button>
            <button id="toggle-autofire" class="toggle-btn ${set.autoFire ? 'on' : ''}">AUTO-FIRE: ${set.autoFire ? 'ON' : 'OFF'}</button>
          </div>
          <div class="modal-actions">
            <button id="audio-test-sfx" class="btn-secondary">TEST SOUND</button>
            <button id="audio-test-music" class="btn-secondary">TEST MUSIC</button>
          </div>
          <p class="muted-text" id="audio-status">AUDIO ENGINE: ${soundEngine.getContextState().toUpperCase()}</p>
        </div>

        <div class="panel-card settings-card">
          <h3>SCREEN EFFECTS</h3>
          <div class="toggle-grid">
            <button id="cycle-shake" class="toggle-btn ${set.shakeLevel !== 'off' ? 'on' : ''}">SHAKE: ${set.shakeLevel.toUpperCase()}</button>
            <button id="toggle-flashing" class="toggle-btn ${set.reducedFlashing ? 'on' : ''}">FLASHING: ${set.reducedFlashing ? 'REDUCED' : 'FULL'}</button>
            <button id="toggle-particles" class="toggle-btn ${set.particlesEnabled ? 'on' : ''}">PARTICLES: ${set.particlesEnabled ? 'ON' : 'OFF'}</button>
          </div>
          <p class="muted-text">Reduced flashing removes fast strobe effects. Shake can be low or off.</p>
        </div>

        <div class="panel-card settings-card">
          <h3>CONTROLS</h3>
          <p class="muted-text">Tap a binding, then press a new key. ESC always pauses. Arrow keys and WASD always move.</p>
          <div class="bind-list">${bindRows}</div>
          <button id="reset-bindings" class="btn-secondary">RESTORE DEFAULT KEYS</button>
        </div>

        <div class="panel-card settings-card">
          <div class="danger-zone">
            ${
              !this.confirmReset
                ? `<button id="reset-ask-btn" class="danger-btn">RESET SAVE DATA</button>`
                : `<div class="confirm-row">
                    <span>WIPE ALL PROGRESS?</span>
                    <button id="reset-confirm-btn" class="danger-btn">YES WIPE</button>
                    <button id="reset-cancel-btn" class="btn-secondary">CANCEL</button>
                   </div>`
            }
          </div>
          <p class="credit-line">STARFALL &mdash; MADE BY NCSTEMLABS</p>
        </div>
      </section>
    `;
  }

  private bindTrainingEvents(): void {
    if (!this.root || this.activeTab !== 'training') return;
    const cfg = this.trainingDraft;

    const flags: Record<
      string,
      'spawnEnemies' | 'enemiesMove' | 'enemiesShoot' | 'spawnBoss' | 'unlimitedHealth' | 'invulnerableEnemies'
    > = {
      'tr-spawn': 'spawnEnemies',
      'tr-move': 'enemiesMove',
      'tr-shoot': 'enemiesShoot',
      'tr-boss': 'spawnBoss',
      'tr-unlimited': 'unlimitedHealth',
      'tr-invuln-enemies': 'invulnerableEnemies'
    };

    this.root.querySelectorAll<HTMLButtonElement>('[data-training-flag]').forEach((btn) => {
      btn.onclick = () => {
        const key = flags[btn.dataset.trainingFlag ?? ''];
        if (!key) return;
        cfg[key] = !cfg[key];
        soundEngine.playClick();
        this.render();
      };
    });

    const countEl = this.root.querySelector<HTMLInputElement>('#tr-count');
    const countVal = this.root.querySelector<HTMLElement>('#tr-count-val');
    if (countEl) {
      countEl.oninput = () => {
        cfg.enemyCount = Math.max(1, Number(countEl.value));
        if (countVal) countVal.textContent = String(cfg.enemyCount);
      };
    }

    const intervalEl = this.root.querySelector<HTMLInputElement>('#tr-interval');
    const intervalVal = this.root.querySelector<HTMLElement>('#tr-interval-val');
    if (intervalEl) {
      intervalEl.oninput = () => {
        cfg.spawnIntervalMs = Math.max(300, Number(intervalEl.value));
        if (intervalVal) intervalVal.textContent = `${(cfg.spawnIntervalMs / 1000).toFixed(1)}s`;
      };
    }

    const shipSel = this.root.querySelector<HTMLSelectElement>('#tr-ship');
    if (shipSel) {
      shipSel.onchange = () => {
        cfg.shipId = shipSel.value;
        const ship = SHIPS.find((s) => s.id === cfg.shipId) ?? SHIPS[0];
        cfg.abilities = cfg.abilities.slice(0, ship.abilitySlots);
        this.render();
      };
    }

    const projSel = this.root.querySelector<HTMLSelectElement>('#tr-projectile');
    if (projSel) {
      projSel.onchange = () => {
        cfg.projectileId = projSel.value as ProjectileId;
      };
    }

    this.root.querySelectorAll<HTMLInputElement>('[data-training-enemy]').forEach((input) => {
      input.onchange = () => {
        const type = input.dataset.trainingEnemy as EnemyTypeId | undefined;
        if (!type) return;
        const idx = cfg.enemyTypes.indexOf(type);
        if (input.checked && idx < 0) cfg.enemyTypes.push(type);
        if (!input.checked && idx >= 0) cfg.enemyTypes.splice(idx, 1);
        input.closest('.check-chip')?.classList.toggle('is-on', input.checked);
      };
    });

    this.root.querySelectorAll<HTMLInputElement>('[data-training-ability]').forEach((input) => {
      input.onchange = () => {
        const id = input.dataset.trainingAbility as AbilityId | undefined;
        if (!id) return;
        const ship = SHIPS.find((s) => s.id === cfg.shipId) ?? SHIPS[0];
        const idx = cfg.abilities.indexOf(id);
        if (input.checked) {
          if (idx < 0 && cfg.abilities.length < ship.abilitySlots) {
            cfg.abilities.push(id);
          } else if (idx < 0) {
            input.checked = false;
            soundEngine.playClick();
            return;
          }
        } else if (idx >= 0) {
          cfg.abilities.splice(idx, 1);
        }
        this.render();
      };
    });

    const startBtn = this.root.querySelector<HTMLButtonElement>('#training-start-btn');
    if (startBtn) {
      startBtn.onclick = () => {
        soundEngine.unlock();
        soundEngine.playPurchase();
        const ship = SHIPS.find((s) => s.id === cfg.shipId) ?? SHIPS[0];
        this.onStartTraining({
          ...cfg,
          abilities: cfg.abilities.slice(0, ship.abilitySlots),
          enemyTypes: [...cfg.enemyTypes]
        });
      };
    }

    const resetBtn = this.root.querySelector<HTMLButtonElement>('#training-reset-btn');
    if (resetBtn) {
      resetBtn.onclick = () => {
        const state = saveManager.getState();
        this.trainingDraft = {
          spawnEnemies: true,
          enemiesMove: true,
          enemiesShoot: true,
          enemyTypes: ['fighter', 'scout'],
          enemyCount: 6,
          spawnIntervalMs: 1300,
          spawnBoss: false,
          shipId: state.selectedShipId,
          abilities: state.equippedAbilities.slice(0, 5),
          projectileId: state.selectedProjectileId,
          unlimitedHealth: true,
          invulnerableEnemies: false
        };
        soundEngine.playClick();
        this.render();
      };
    }
  }

  // ---------------------------------------------------------------------------
  // MODE SELECT
  // ---------------------------------------------------------------------------

  public openModeSelect(): void {
    this.activeTab = 'modes';
    this.confirmReset = false;
    this.render(false);
  }

  /** Opens the focused briefing screen for one mode. */
  public openModePrep(id: GameMode): void {
    this.activeModeId = id;
    const adv = saveManager.getState().adventure;
    if (id === 'adventure') this.prepSector = adv.sector;
    this.activeTab = 'prep';
    this.confirmReset = false;
    this.render(false);
  }

  private modePips(n: number): string {
    if (n === 0) return '<span class="mode-pips is-practice">PRACTICE</span>';
    const pipsHtml = Array.from({ length: 5 })
      .map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`)
      .join('');
    return `<span class="mode-pips">${pipsHtml}</span>`;
  }

  private modeRecordLine(id: GameMode): string {
    const state = saveManager.getState();
    const rec = state.modeRecords[id];
    if (id === 'training') return 'NO REWARDS • NO RECORDS';
    if (id === 'adventure') {
      const adv = state.adventure;
      return adv.completed
        ? 'CAMPAIGN COMPLETE'
        : `SECTOR ${adv.sector}/5 • ${adv.wave > ADVENTURE_WAVES_PER_SECTOR ? 'BOSS' : `WAVE ${adv.wave}/${ADVENTURE_WAVES_PER_SECTOR}`}`;
    }
    if (id === 'timeAttack') return `BEST ${(rec?.bestScore ?? 0).toLocaleString()} PTS • ${rec?.runs ?? 0} RUNS`;
    if (id === 'bossRush') return `BEST WAVE ${rec?.bestValue ?? 0} • ${rec?.runs ?? 0} RUNS`;
    if (id === 'hardcore') return `BEST WAVE ${rec?.bestValue ?? 0} • ${rec?.runs ?? 0} RUNS`;
    return `BEST WAVE ${state.stats.highestWave} • ${rec?.runs ?? 0} RUNS`;
  }

  private renderModeSelect(): string {
    const cards = MODES.map((m) => {
      return `<button type="button" class="mode-card" data-mode-card="${m.id}" style="--mode-accent:${m.accent}">
        <span class="mode-card-icon">${MODE_ICONS[m.icon] ?? MODE_ICONS.classic}</span>
        <span class="mode-card-body">
          <span class="mode-card-top">
            <strong>${m.title}</strong>
            ${this.modePips(m.difficulty)}
          </span>
          <span class="mode-card-tag">${m.tagline}${m.difficultyLabel && m.difficultyLabel !== m.tagline ? ` • ${m.difficultyLabel}` : ''}</span>
          <span class="mode-card-desc">${m.description}</span>
          <span class="mode-card-foot">
            <span class="mode-card-record">${this.modeRecordLine(m.id)}</span>
            <span class="mode-card-cta">BRIEFING ►</span>
          </span>
        </span>
      </button>`;
    }).join('');

    return `
      <section class="mode-select">
        <header class="mode-hero">
          <span class="mode-hero-tag">MODE TERMINAL • 9:16 ARCADE</span>
          <h2>CHOOSE YOUR RUN</h2>
          <p class="mode-select-hint">Pick a mode to open its briefing. Nothing starts until you confirm.</p>
        </header>
        <div class="mode-grid">${cards}</div>
      </section>
    `;
  }

  private renderCampaignMap(): string {
    const state = saveManager.getState();
    const adv = state.adventure;
    const inspected = getSectorDef(this.prepSector);
    const inspectedDone = adv.completed || inspected.index < adv.sector;
    const inspectedCurrent = !adv.completed && inspected.index === adv.sector;
    const nodes = ADVENTURE_SECTORS.map((sector) => {
      const done = adv.completed || sector.index < adv.sector;
      const current = !adv.completed && sector.index === adv.sector;
      const stateClass = done ? 'is-done' : current ? 'is-current' : 'is-locked';
      const active = sector.index === inspected.index ? 'is-inspected' : '';
      return `<button type="button" class="campaign-node ${stateClass} ${active}" data-sector="${sector.index}" style="--sector-accent:${sector.accent}">
        <span class="campaign-index">${String(sector.index).padStart(2, '0')}</span>
        <span class="campaign-name">${sector.name}</span>
        <span class="campaign-state">${done ? 'CLEARED' : current ? 'CURRENT' : 'LOCKED'}</span>
      </button>`;
    }).join('');

    return `
      <div class="campaign-map" role="list" aria-label="Campaign map">${nodes}</div>
      <div class="campaign-brief" style="--sector-accent:${inspected.accent}">
        <div class="campaign-brief-head">
          <strong>${inspected.name}</strong>
          <span>SECTOR ${inspected.index} • ${inspected.mission}</span>
        </div>
        <div class="campaign-progress">
          <span>${inspectedDone ? 'SECTOR CLEARED' : inspectedCurrent ? `WAVE ${Math.min(adv.wave, ADVENTURE_WAVES_PER_SECTOR)} / ${ADVENTURE_WAVES_PER_SECTOR}` : 'LOCKED'}</span>
          <div class="campaign-bar"><i style="width:${inspectedDone ? 100 : inspectedCurrent ? Math.min(100, Math.round((Math.min(adv.wave, ADVENTURE_WAVES_PER_SECTOR) / ADVENTURE_WAVES_PER_SECTOR) * 100)) : 0}%"></i></div>
        </div>
        <p>${inspected.briefing}</p>
        <div class="sector-roster">
          <span class="roster-label">SECTOR HOSTILES</span>
          ${inspected.enemyPool
            .map((id) => {
              const cfg = ENEMIES[id];
              if (!cfg) return '';
              return `<span class="hostile-chip"><i style="background:${cfg.primaryColor}"></i>${cfg.name}</span>`;
            })
            .join('')}
        </div>
        <div class="campaign-boss">
          <span class="status-tag">BOSS</span>
          <strong>${sectorBossName(inspected.index, state.adventure.finalBossRevealed)}</strong>
          <em>${inspected.bossAbility}</em>
          <p>${inspected.bossIntel}</p>
        </div>
        <ul class="campaign-beats">${inspected.story.map((line) => `<li>${line}</li>`).join('')}</ul>
      </div>
    `;
  }

  private renderModePrep(): string {
    const mode = getModeDef(this.activeModeId);
    const state = saveManager.getState();
    const ship = SHIPS.find((sh) => sh.id === state.selectedShipId) ?? SHIPS[0];
    const abilityChips = state.equippedAbilities.length
      ? state.equippedAbilities
          .map((id) => {
            const ab = ABILITIES.find((a) => a.id === id);
            return `<span class="prep-chip">${ab?.name ?? id}</span>`;
          })
          .join('')
      : '<span class="muted-text">NO POWERS EQUIPPED</span>';
    const loadout = `
      <article class="prep-card">
        <h3>LOADOUT</h3>
        <div class="prep-ship">
          ${this.thumbHtml(ship ? `ship_${ship.id}` : 'ship_vanguard', ship.name, 'prep-thumb')}
          <div>
            <strong>${ship.name}</strong>
            <small>${ship.role}</small>
            <div class="prep-stats">
              <span>HULL ${ship.baseHp}</span>
              <span>SHIELD ${ship.baseShield}</span>
              <span>DMG ${ship.damage}</span>
            </div>
          </div>
        </div>
        <div class="prep-chips">${abilityChips}</div>
        <button type="button" class="px-btn px-btn-wide" data-open-tab="garage">EDIT LOADOUT</button>
      </article>`;

    let body = '';
    if (mode.id === 'adventure') {
      const adv = state.adventure;
      const startMeta = adv.completed
        ? 'REPLAY THE CAMPAIGN FROM SECTOR 1'
        : `CONTINUE FROM SECTOR ${adv.sector} • ${adv.wave > ADVENTURE_WAVES_PER_SECTOR ? 'BOSS FIGHT' : `WAVE ${adv.wave}/${ADVENTURE_WAVES_PER_SECTOR}`}`;
      body = `
        <article class="prep-card prep-card-wide">
          <h3>CAMPAIGN MAP</h3>
          ${this.renderCampaignMap()}
        </article>
        ${loadout}
        <div class="prep-actions prep-actions-sticky">
          <button type="button" id="prep-start-btn" class="arcade-start-btn prep-start-adventure">
            <span class="cursor-arrow">►</span><span>START ADVENTURE</span>
          </button>
          <p class="prep-start-meta">${startMeta}</p>
        </div>`;
    } else if (mode.id === 'training') {
      body = `
        <article class="prep-card">
          <h3>ARENA SETTINGS</h3>
          <p class="muted-text">Choose which hostiles spawn, whether they move or shoot, and which boss joins the arena. Training never grants coins, XP or records.</p>
          <button type="button" id="prep-training-btn" class="arcade-start-btn">
            <span class="cursor-arrow">►</span><span>OPEN TRAINING</span>
          </button>
        </article>
        ${loadout}`;
    } else {
      const rec = state.modeRecords[mode.id];
      const extra =
        mode.id === 'timeAttack'
          ? `<div class="prep-metric"><span>TIME LIMIT</span><strong>3:00</strong></div>
             <div class="prep-metric"><span>PERSONAL BEST</span><strong>${(rec?.bestScore ?? 0).toLocaleString()}</strong></div>`
          : mode.id === 'bossRush'
          ? `<div class="prep-metric"><span>MOST BOSSES CLEARED</span><strong>WAVE ${rec?.bestValue ?? 0}</strong></div>
             <div class="prep-metric"><span>WAVE PACKS</span><strong>1 / 2 / 3 / 4 BOSSES</strong></div>`
          : mode.id === 'hardcore'
          ? `<div class="prep-metric"><span>BEST WAVE</span><strong>${rec?.bestValue ?? 0}</strong></div>
             <div class="prep-metric"><span>REVIVES</span><strong>NONE</strong></div>
             <p class="prep-warn">Death ends the run. You cannot continue from a previous wave.</p>`
          : `<div class="prep-metric"><span>BEST WAVE</span><strong>${state.stats.highestWave}</strong></div>
             <div class="prep-metric"><span>RUNS PLAYED</span><strong>${rec?.runs ?? 0}</strong></div>`;
      const bossPreview =
        mode.id === 'bossRush'
          ? `<div class="prep-bosses">${BOSSES.slice(0, 5)
              .map((b) => `<span class="prep-boss">${b.name}</span>`)
              .join('')}</div>`
          : '';
      body = `
        <article class="prep-card">
          <h3>MODE INTEL</h3>
          <div class="prep-metrics">${extra}</div>
          <ul class="mode-rules">${mode.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
          ${bossPreview}
          <button type="button" id="prep-start-btn" class="arcade-start-btn">
            <span class="cursor-arrow">►</span><span>START ${mode.title}</span>
          </button>
        </article>
        ${loadout}`;
    }

    return `
      <section class="mode-prep" style="--mode-accent:${mode.accent}">
        <header class="prep-head">
          <div>
            <span class="prep-tag">${mode.tagline} • ${mode.difficultyLabel}</span>
            <h2>${mode.title}</h2>
            <p>${mode.description}</p>
          </div>
          ${this.modePips(mode.difficulty)}
        </header>
        <div class="prep-nav">
          <button type="button" id="prep-hub-btn" class="prep-nav-btn">${HOME_ICON}<span>HUB</span></button>
          <button type="button" id="prep-modes-btn" class="prep-nav-btn"><span>ALL MODES</span></button>
        </div>
        <div class="prep-grid">${body}</div>
      </section>
    `;
  }

  private openTrainingTab(fromModes = false): void {
    this.trainingFromModes = fromModes || this.activeTab === 'modes' || this.activeTab === 'prep';
    const current = saveManager.getState();
    const currentShip = SHIPS.find((sh) => sh.id === current.selectedShipId) ?? SHIPS[0];
    this.trainingDraft.shipId = current.selectedShipId;
    this.trainingDraft.abilities = current.equippedAbilities.slice(0, currentShip.abilitySlots);
    this.trainingDraft.projectileId = current.selectedProjectileId;
    this.activeTab = 'training';
    this.confirmReset = false;
    this.render(false);
  }

  private beginMode(id: GameMode): void {
    const state = saveManager.getState();
    if (id === 'training') {
      this.openTrainingTab();
      return;
    }
    if (id === 'adventure') {
      if (state.adventure.completed) {
        state.adventure.sector = 1;
        state.adventure.wave = 1;
        saveManager.persist(state);
      }
      const sector = state.adventure.sector;
      const wave = state.adventure.wave;
      this.onStartMode('adventure', { sector, wave });
      return;
    }
    this.onStartMode(id, null);
  }

  private bindModeEvents(): void {
    if (!this.root) return;
    if (this.activeTab !== 'modes' && this.activeTab !== 'prep') return;

    this.root.querySelectorAll<HTMLButtonElement>('[data-mode-card]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.modeCard as GameMode | undefined;
        if (!id) return;
        soundEngine.playClick();
        this.openModePrep(id);
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sector]').forEach((btn) => {
      btn.onclick = () => {
        const sector = Number(btn.dataset.sector);
        if (!Number.isFinite(sector)) return;
        soundEngine.playClick();
        this.prepSector = sector;
        this.render();
      };
    });

    const backToModes = (): void => {
      soundEngine.playClick();
      this.activeTab = 'modes';
      this.render(false);
    };

    const prepModes = this.root.querySelector<HTMLButtonElement>('#prep-modes-btn');
    if (prepModes) prepModes.onclick = backToModes;

    const prepHub = this.root.querySelector<HTMLButtonElement>('#prep-hub-btn');
    if (prepHub) {
      prepHub.onclick = () => {
        soundEngine.playClick();
        this.activeTab = 'hangar';
        this.render(false);
      };
    }

    const changeMode = this.root.querySelector<HTMLButtonElement>('#prep-change-mode');
    if (changeMode) changeMode.onclick = backToModes;

    const trainingBtn = this.root.querySelector<HTMLButtonElement>('#prep-training-btn');
    if (trainingBtn) {
      trainingBtn.onclick = () => {
        soundEngine.unlock();
        soundEngine.playPurchase();
        this.openTrainingTab(true);
      };
    }

    const start = this.root.querySelector<HTMLButtonElement>('#prep-start-btn');
    if (start) {
      start.onclick = () => {
        soundEngine.unlock();
        soundEngine.playPurchase();
        this.beginMode(this.activeModeId);
      };
    }
  }

  private bindSectionEvents(): void {
    if (!this.root) return;

    this.root.querySelectorAll<HTMLElement>('[data-preview-ship]').forEach((el) => {
      el.onclick = () => {
        const id = el.dataset.previewShip;
        if (id && id !== this.previewShipId) {
          this.previewShipId = id;
          this.render();
        }
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-ship]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.buyShip;
        const ship = SHIPS.find((s) => s.id === id);
        const state = saveManager.getState();
        if (!ship || state.unlockedShips.includes(ship.id)) return;
        if (ship.unlockWave && state.stats.highestWave < ship.unlockWave) return;
        if (state.coins < ship.cost) return;

        state.coins -= ship.cost;
        state.unlockedShips.push(ship.id);
        state.selectedShipId = ship.id;
        state.equippedAbilities = state.equippedAbilities.slice(0, ship.abilitySlots);
        this.previewShipId = ship.id;
        evaluateAchievements(state);
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-select-ship]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.selectShip;
        const state = saveManager.getState();
        if (id && state.unlockedShips.includes(id)) {
          const ship = SHIPS.find((s) => s.id === id);
          state.selectedShipId = id;
          if (ship) state.equippedAbilities = state.equippedAbilities.slice(0, ship.abilitySlots);
          this.previewShipId = id;
          saveManager.persist(state);
          soundEngine.playClick();
          this.render();
        }
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-upgrade]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.buyUpgrade;
        if (!id) return;
        const upCfg = UPGRADES.find((u) => u.id === id);
        const state = saveManager.getState();
        const curLv = (state.upgrades as Record<string, number>)[id] ?? 0;
        if (!upCfg || curLv >= upCfg.maxLevel) return;
        if (upCfg.unlockWave && state.stats.highestWave < upCfg.unlockWave) return;
        const cost = getUpgradeCost(upCfg, curLv);
        if (state.coins < cost) return;

        state.coins -= cost;
        (state.upgrades as Record<string, number>)[id] = curLv + 1;
        evaluateAchievements(state);
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-ability]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.buyAbility as AbilityId | undefined;
        const abCfg = ABILITIES.find((a) => a.id === id);
        const state = saveManager.getState();
        if (!abCfg || state.unlockedAbilities.includes(abCfg.id)) return;
        if (abCfg.unlockWave && state.stats.highestWave < abCfg.unlockWave) return;
        if (state.coins < abCfg.cost) return;

        state.coins -= abCfg.cost;
        state.unlockedAbilities.push(abCfg.id);
        state.abilityLevels[abCfg.id] = 1;
        this.pendingUpgradeId = null;
        const currentShip = SHIPS.find((s) => s.id === state.selectedShipId) ?? SHIPS[0];
        if (state.equippedAbilities.length < currentShip.abilitySlots) {
          state.equippedAbilities.push(abCfg.id);
        }
        evaluateAchievements(state);
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-upgrade-ability]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.upgradeAbility as AbilityId | undefined;
        const abCfg = id ? ABILITIES.find((a) => a.id === id) : undefined;
        const state = saveManager.getState();
        if (!abCfg || !state.unlockedAbilities.includes(abCfg.id)) return;
        if (abCfg.unlockWave && state.stats.highestWave < abCfg.unlockWave) return;
        const maxLevel = getAbilityMaxLevel(abCfg);
        const level = state.abilityLevels[abCfg.id] ?? 1;
        if (level >= maxLevel) return;
        const cost = getAbilityUpgradeCost(abCfg, level);
        if (cost <= 0 || state.coins < cost) return;

        // A 500K+ purchase takes two clicks, and a fast double-click never
        // spends it: the confirm click must come at least 600ms later.
        if (cost >= 500000) {
          if (!this.isConfirmArmed(abCfg.id)) {
            this.pendingUpgradeId = abCfg.id;
            this.pendingUpgradeAt = performance.now();
            soundEngine.playClick();
            this.render();
            return;
          }
          if (performance.now() - this.pendingUpgradeAt < 600) return;
        }
        this.pendingUpgradeId = null;

        state.coins -= cost;
        state.abilityLevels[abCfg.id] = level + 1;
        evaluateAchievements(state);
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-toggle-ability]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.toggleAbility as AbilityId | undefined;
        if (!id) return;
        const state = saveManager.getState();
        if (!state.unlockedAbilities.includes(id)) return;

        const currentShip = SHIPS.find((s) => s.id === state.selectedShipId) ?? SHIPS[0];
        const idx = state.equippedAbilities.indexOf(id);
        if (idx >= 0) {
          state.equippedAbilities.splice(idx, 1);
        } else if (state.equippedAbilities.length < currentShip.abilitySlots) {
          state.equippedAbilities.push(id);
        }
        saveManager.persist(state);
        soundEngine.playClick();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-projectile]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.buyProjectile as ProjectileId | undefined;
        const proj = PROJECTILES.find((p) => p.id === id);
        const state = saveManager.getState();
        if (!proj || state.unlockedProjectiles.includes(proj.id)) return;
        if (proj.unlockWave && state.stats.highestWave < proj.unlockWave) return;
        if (state.coins < proj.cost) return;
        state.coins -= proj.cost;
        state.unlockedProjectiles.push(proj.id);
        state.selectedProjectileId = proj.id;
        evaluateAchievements(state);
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-tint]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.buyTint;
        const tint = id ? getBulletTint(id) : null;
        if (!tint) return;
        const state = saveManager.getState();
        if (state.unlockedBulletTints.includes(tint.id)) return;
        if (tint.unlockWave && state.stats.highestWave < tint.unlockWave) return;
        if (state.coins < tint.cost) return;
        state.coins -= tint.cost;
        state.unlockedBulletTints.push(tint.id);
        state.selectedBulletTint = tint.id;
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-select-tint]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.selectTint;
        if (!id) return;
        const state = saveManager.getState();
        if (!state.unlockedBulletTints.includes(id)) return;
        state.selectedBulletTint = id;
        saveManager.persist(state);
        soundEngine.playClick();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-select-projectile]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.selectProjectile as ProjectileId | undefined;
        const state = saveManager.getState();
        if (id && state.unlockedProjectiles.includes(id)) {
          state.selectedProjectileId = id;
          saveManager.persist(state);
          soundEngine.playClick();
          this.render();
        }
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-claim-mastery]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const [shipId, levelRaw] = (btn.dataset.claimMastery ?? '').split(':');
        const level = Number(levelRaw);
        const reward = MASTERY_REWARDS.find((r) => r.level === level);
        const state = saveManager.getState();
        if (!shipId || !reward || !state.unlockedShips.includes(shipId)) return;
        const entry = state.shipMastery[shipId];
        if (!entry || getMasteryLevel(entry.xp) < level) return;
        if (entry.claimed.includes(String(level))) return;

        entry.claimed.push(String(level));
        state.coins += reward.coins;
        state.stats.totalCoinsEarned += reward.coins;
        if (!state.unlockedTitles.includes(reward.title)) {
          state.unlockedTitles.push(reward.title);
        }
        state.selectedTitle = reward.title;
        evaluateAchievements(state);
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-select-title]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const title = btn.dataset.selectTitle ?? '';
        const state = saveManager.getState();
        state.selectedTitle = state.selectedTitle === title ? '' : title;
        saveManager.persist(state);
        soundEngine.playClick();
        this.render();
      };
    });

    const claimDaily = this.root.querySelector<HTMLButtonElement>('[data-claim-daily]');
    if (claimDaily) {
      claimDaily.onclick = (e) => {
        e.stopPropagation();
        saveManager.ensureDailyFresh();
        const state = saveManager.getState();
        if (state.daily.claimed) return;
        const def = getDailyForDate(state.daily.dateKey);
        if (this.dailyProgress() < def.target) return;
        state.daily.claimed = true;
        state.coins += def.rewardCoins;
        state.stats.totalCoinsEarned += def.rewardCoins;
        state.stats.totalDailiesCompleted += 1;
        evaluateAchievements(state);
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    }

    this.bindTrainingEvents();

    this.root.querySelectorAll<HTMLElement>('[data-preview-cosmetic]').forEach((el) => {
      el.onclick = () => {
        const id = el.dataset.previewCosmetic;
        if (id && id !== this.previewCosmeticId) {
          this.previewCosmeticId = id;
          const state = saveManager.getState();
          if (state.unlockedCosmetics.includes(id)) {
            state.selectedCosmeticId = id;
            saveManager.persist(state);
          }
          this.render();
        }
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-cosmetic]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.buyCosmetic;
        const cos = COSMETICS.find((c) => c.id === id);
        const state = saveManager.getState();
        if (!cos || state.unlockedCosmetics.includes(cos.id)) return;

        const freeTestMode = BALANCE.TEMP_FREE_SKINS_FOR_TESTING;
        if (!freeTestMode) {
          if (cos.unlockWave && state.stats.highestWave < cos.unlockWave) return;
          if (state.coins < cos.cost) return;
          state.coins -= cos.cost;
        }

        state.unlockedCosmetics.push(cos.id);
        state.selectedCosmeticId = cos.id;
        this.previewCosmeticId = cos.id;
        evaluateAchievements(state);
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-select-cosmetic]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.selectCosmetic;
        const state = saveManager.getState();
        if (id && state.unlockedCosmetics.includes(id)) {
          state.selectedCosmeticId = id;
          this.previewCosmeticId = id;
          saveManager.persist(state);
          soundEngine.playClick();
          this.render();
        }
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-goto-tab]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const tab = btn.dataset.gotoTab;
        if (tab === 'cosmetics' || tab === 'trails') {
          this.activeTab = tab;
          soundEngine.playClick();
          this.render();
        }
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-trail]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.buyTrail;
        const trail = TRAILS.find((t) => t.id === id);
        const state = saveManager.getState();
        if (!trail || state.unlockedTrails.includes(trail.id)) return;
        if (trail.unlockWave && state.stats.highestWave < trail.unlockWave) return;
        if (state.coins < trail.cost) return;
        state.coins -= trail.cost;
        state.unlockedTrails.push(trail.id);
        state.selectedTrailId = trail.id;
        evaluateAchievements(state);
        saveManager.persist(state);
        soundEngine.playPurchase();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-select-trail]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.selectTrail;
        const state = saveManager.getState();
        if (!id) return;
        if (!state.unlockedTrails.includes(id)) {
          const trail = TRAILS.find((t) => t.id === id);
          if (!trail || trail.cost > 0) return;
          state.unlockedTrails.push(id);
        }
        state.selectedTrailId = id;
        saveManager.persist(state);
        soundEngine.playClick();
        this.render();
      };
    });

    // Settings listeners
    const masterEl = this.root.querySelector<HTMLInputElement>('#set-master');
    const musicVolEl = this.root.querySelector<HTMLInputElement>('#set-music-vol');
    const sfxVolEl = this.root.querySelector<HTMLInputElement>('#set-sfx-vol');

    /**
     * Applies volume changes live on every input event. The page is NOT
     * re-rendered while dragging, so the slider keeps focus and stays smooth.
     */
    const updateAudio = (live: boolean) => {
      const state = saveManager.getState();
      if (masterEl) state.settings.masterVolume = Number(masterEl.value) / 100;
      if (musicVolEl) state.settings.musicVolume = Number(musicVolEl.value) / 100;
      if (sfxVolEl) state.settings.sfxVolume = Number(sfxVolEl.value) / 100;
      saveManager.persist(state);
      soundEngine.unlock();
      soundEngine.configure(state.settings);
      const setLabel = (id: string, value: number) => {
        const el = this.root?.querySelector<HTMLElement>(`#${id}`);
        if (el) el.textContent = `${Math.round(value * 100)}%`;
      };
      setLabel('lbl-master', state.settings.masterVolume);
      setLabel('lbl-music', state.settings.musicVolume);
      setLabel('lbl-sfx', state.settings.sfxVolume);
      if (!live && state.settings.sfxEnabled) soundEngine.playClick();
    };

    for (const el of [masterEl, musicVolEl, sfxVolEl]) {
      if (!el) continue;
      el.oninput = () => updateAudio(true);
      el.onchange = () => updateAudio(false);
    }

    const bindToggle = (selector: string, key: 'autoFire' | 'particlesEnabled') => {
      const btn = this.root?.querySelector<HTMLButtonElement>(selector);
      if (!btn) return;
      btn.onclick = () => {
        const state = saveManager.getState();
        state.settings[key] = !state.settings[key];
        saveManager.persist(state);
        soundEngine.playClick();
        this.render();
      };
    };

    const statusEl = this.root.querySelector<HTMLElement>('#audio-status');
    const setStatus = (extra = ''): void => {
      if (!statusEl) return;
      const state = saveManager.getState().settings;
      const ctx = soundEngine.getContextState();
      const parts = [
        `ENGINE: ${ctx.toUpperCase()}`,
        `MUSIC ${state.musicEnabled ? 'ON' : 'MUTED'}`,
        `SOUND ${state.sfxEnabled ? 'ON' : 'MUTED'}`
      ];
      if (extra) parts.push(extra);
      statusEl.textContent = parts.join(' • ');
    };

    const bindToggleWithAudio = (
      selector: string,
      key: 'musicEnabled' | 'sfxEnabled'
    ) => {
      const btn = this.root?.querySelector<HTMLButtonElement>(selector);
      if (!btn) return;
      btn.onclick = () => {
        const state = saveManager.getState();
        state.settings[key] = !state.settings[key];
        saveManager.persist(state);
        soundEngine.unlock();
        soundEngine.configure(state.settings);
        soundEngine.playClick();
        // Update in place so muting is instant and does not re-render the page.
        const on = state.settings[key];
        btn.classList.toggle('on', on);
        if (key === 'musicEnabled') {
          btn.innerHTML = `${on ? UI_ICONS.musicOn : UI_ICONS.musicOff} MUSIC: ${on ? 'ON' : 'OFF'}`;
        } else {
          btn.innerHTML = `${on ? UI_ICONS.sfxOn : UI_ICONS.sfxOff} SOUND: ${on ? 'ON' : 'OFF'}`;
        }
        const inputId = key === 'musicEnabled' ? 'set-music-vol' : 'set-sfx-vol';
        const row = this.root?.querySelector<HTMLElement>(`#${inputId}`)?.closest('.slider-row');
        row?.classList.toggle('is-muted', !on);
        setStatus();
      };
    };

    const testSfx = this.root.querySelector<HTMLButtonElement>('#audio-test-sfx');
    if (testSfx) {
      testSfx.onclick = () => {
        soundEngine.unlock();
        soundEngine.playPowerUp();
        setStatus('^ SOUND TEST PLAYED');
      };
    }

    const testMusic = this.root.querySelector<HTMLButtonElement>('#audio-test-music');
    if (testMusic) {
      testMusic.onclick = () => {
        soundEngine.unlock();
        const state = saveManager.getState();
        soundEngine.configure(state.settings);
        if (soundEngine.getMusicMode() === 'none' || soundEngine.getMusicMode() === 'hub') {
          soundEngine.setMusicMode('none');
          window.setTimeout(() => soundEngine.setMusicMode('hub'), 80);
        }
        setStatus('^ MUSIC TEST PLAYING');
      };
    }


    bindToggleWithAudio('#toggle-music', 'musicEnabled');
    bindToggleWithAudio('#toggle-sfx', 'sfxEnabled');
    bindToggle('#toggle-autofire', 'autoFire');
    bindToggle('#toggle-particles', 'particlesEnabled');

    const shakeBtn = this.root.querySelector<HTMLButtonElement>('#cycle-shake');
    if (shakeBtn) {
      shakeBtn.onclick = () => {
        const state = saveManager.getState();
        const order: ShakeLevel[] = ['off', 'low', 'normal'];
        const index = order.indexOf(state.settings.shakeLevel);
        state.settings.shakeLevel = order[(index + 1) % order.length];
        saveManager.persist(state);
        soundEngine.playClick();
        this.render();
      };
    }

    const flashBtn = this.root.querySelector<HTMLButtonElement>('#toggle-flashing');
    if (flashBtn) {
      flashBtn.onclick = () => {
        const state = saveManager.getState();
        state.settings.reducedFlashing = !state.settings.reducedFlashing;
        saveManager.persist(state);
        soundEngine.playClick();
        this.render();
      };
    }

    this.root.querySelectorAll<HTMLButtonElement>('[data-rebind]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const action = btn.dataset.rebind as ControlAction | undefined;
        if (action) this.beginRebind(action);
      };
    });

    const resetBindings = this.root.querySelector<HTMLButtonElement>('#reset-bindings');
    if (resetBindings) {
      resetBindings.onclick = () => {
        const state = saveManager.getState();
        state.settings.keyBindings = { ...DEFAULT_KEY_BINDINGS };
        saveManager.persist(state);
        soundEngine.playClick();
        this.clearRebind();
        this.render();
      };
    }

    const resetAsk = this.root.querySelector<HTMLButtonElement>('#reset-ask-btn');
    if (resetAsk) {
      resetAsk.onclick = () => {
        this.confirmReset = true;
        this.render();
      };
    }

    const resetCancel = this.root.querySelector<HTMLButtonElement>('#reset-cancel-btn');
    if (resetCancel) {
      resetCancel.onclick = () => {
        this.confirmReset = false;
        this.render();
      };
    }

    const resetConfirm = this.root.querySelector<HTMLButtonElement>('#reset-confirm-btn');
    if (resetConfirm) {
      resetConfirm.onclick = () => {
        const fresh = saveManager.resetAll();
        this.previewShipId = fresh.selectedShipId;
        this.previewCosmeticId = fresh.selectedCosmeticId;
        this.confirmReset = false;
        soundEngine.configure(fresh.settings);
        this.render();
      };
    }
  }
}
