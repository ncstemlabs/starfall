import { soundEngine } from '../audio/soundEngine';
import { BALANCE } from '../config/balance';
import { ABILITIES } from '../data/abilities';
import { ACHIEVEMENTS, evaluateAchievements } from '../data/achievements';
import { BOSSES } from '../data/bosses';
import { COSMETICS } from '../data/cosmetics';
import { getDailyForDate, msUntilNextDay } from '../data/dailies';
import { ENEMY_LIST } from '../data/enemies';
import { PROJECTILES } from '../data/projectiles';
import { SHIPS } from '../data/ships';
import { UPGRADES, getUpgradeCost } from '../data/upgrades';
import { getMasteryLevel, getMasteryProgress, getMasteryTitle, MASTERY_REWARDS } from '../progression/mastery';
import { saveManager } from '../storage/saveManager';
import {
  AbilityId,
  ControlAction,
  DEFAULT_KEY_BINDINGS,
  EnemyTypeId,
  ProjectileId,
  ShakeLevel,
  TrainingConfig
} from '../types/game';
import { ABILITY_ICONS, UI_ICONS } from './icons';
import { formatKeyLabel } from './keyLabels';

type HubTab =
  | 'hangar'
  | 'garage'
  | 'bullets'
  | 'upgrades'
  | 'abilities'
  | 'cosmetics'
  | 'codex'
  | 'daily'
  | 'training'
  | 'stats'
  | 'settings';

const SUBSCREEN_TITLES: Record<Exclude<HubTab, 'hangar'>, string> = {
  garage: 'SHIP HANGAR',
  bullets: 'BULLET SHOP',
  upgrades: 'UPGRADES',
  abilities: 'POWER-UPS',
  cosmetics: 'PAINT BAY',
  codex: 'ENEMY CODEX',
  daily: 'DAILY CHALLENGE',
  training: 'TRAINING MODE',
  stats: 'RECORDS',
  settings: 'OPTIONS'
};

export class HubController {
  private root: HTMLDivElement | null = null;
  private activeTab: HubTab = 'hangar';
  private previewShipId: string;
  private previewCosmeticId: string;
  private confirmReset = false;
  private rebindingAction: ControlAction | null = null;
  private rebindHandler: ((e: KeyboardEvent) => void) | null = null;
  private readonly onPlay: () => void;
  private readonly onStartTraining: (cfg: TrainingConfig) => void;
  private readonly getTextureDataUrl: ((key: string) => string | null) | null;
  private readonly getShipPreviewDataUrl:
    | ((shipId: string, cosmeticId: string) => string | null)
    | null;
  private trainingDraft: TrainingConfig;
  private dailyTimer: number | null = null;

  constructor(
    onPlay: () => void,
    onStartTraining: (cfg: TrainingConfig) => void,
    getTextureDataUrl?: (key: string) => string | null,
    getShipPreviewDataUrl?: (shipId: string, cosmeticId: string) => string | null
  ) {
    this.onPlay = onPlay;
    this.onStartTraining = onStartTraining;
    this.getTextureDataUrl = getTextureDataUrl ?? null;
    this.getShipPreviewDataUrl = getShipPreviewDataUrl ?? null;
    const state = saveManager.getState();
    this.previewShipId = state.selectedShipId;
    this.previewCosmeticId = state.selectedCosmeticId;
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

  /** Returns the skin currently shown in the hangar preview (locked skins can be previewed). */
  public getPreviewCosmeticId(): string {
    const state = saveManager.getState();
    return this.activeTab === 'cosmetics' ? this.previewCosmeticId : state.selectedCosmeticId;
  }

  public unmount(): void {
    this.clearRebind();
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

    const state = saveManager.getState();

    if (this.activeTab === 'hangar') {
      this.root.innerHTML = this.renderArcadeMainMenu();
    } else {
      const title = SUBSCREEN_TITLES[this.activeTab];
      this.root.innerHTML = `
        <header class="subscreen-header">
          <button type="button" id="hub-back-btn" class="px-btn px-btn-back" aria-label="Back to Menu">
            ${UI_ICONS.back}<span>MENU</span>
          </button>
          <h2 class="subscreen-title">${title}</h2>
          <div class="coin-counter" aria-label="Coin balance">
            ${UI_ICONS.coin}
            <span>${state.coins.toLocaleString()}</span>
          </div>
        </header>
        <main class="hub-body">${this.renderSection()}</main>
      `;
    }

    this.bindChromeEvents();
    this.bindSectionEvents();

    if (preserveScroll) {
      const nextScrollPane = this.root.querySelector<HTMLElement>('.scroll-pane');
      if (nextScrollPane && prevScrollPaneTop > 0) {
        nextScrollPane.scrollTop = prevScrollPaneTop;
      }
      const nextCompare = this.root.querySelector<HTMLElement>('.compare-panel');
      if (nextCompare && prevCompareTop > 0) {
        nextCompare.scrollTop = prevCompareTop;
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
          if (tab === 'training') {
            const current = saveManager.getState();
            const currentShip =
              SHIPS.find((sh) => sh.id === current.selectedShipId) ?? SHIPS[0];
            this.trainingDraft.shipId = current.selectedShipId;
            this.trainingDraft.abilities = current.equippedAbilities.slice(
              0,
              currentShip.abilitySlots
            );
            this.trainingDraft.projectileId = current.selectedProjectileId;
          }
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
        this.activeTab = 'hangar';
        this.confirmReset = false;
        this.render(false);
      };
    }

    const launchBtn = this.root.querySelector<HTMLButtonElement>('#hub-launch-btn');
    if (launchBtn) {
      launchBtn.onclick = () => {
        soundEngine.unlock();
        soundEngine.playPurchase();
        this.onPlay();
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

  private renderArcadeMainMenu(): string {
    const state = saveManager.getState();
    const ship = SHIPS.find((s) => s.id === state.selectedShipId) ?? SHIPS[0];
    const slotActions = [
      'ability1',
      'ability2',
      'ability3',
      'ability4',
      'ability5',
      'ability6'
    ] as const;
    const slotKeys = slotActions.map((action) => formatKeyLabel(state.settings.keyBindings[action]));

    const equippedChips =
      state.equippedAbilities.length > 0
        ? state.equippedAbilities
            .map((id, i) => {
              const ab = ABILITIES.find((a) => a.id === id);
              return `<span class="equipped-chip">${ABILITY_ICONS[id]}<span>${ab?.name ?? id}</span><kbd>${slotKeys[i] ?? i + 1}</kbd></span>`;
            })
            .join('')
        : '<span class="muted-text">NO POWERS EQUIPPED</span>';

    return `
      <div class="arcade-menu-screen">
        <header class="arcade-status-bar">
          <div class="hi-badge">HI-W${state.stats.highestWave}</div>
          <div class="arcade-status-right">
            <div class="coin-counter" aria-label="Coin balance">
              ${UI_ICONS.coin}
              <span>${state.coins.toLocaleString()}</span>
            </div>
            <button type="button" id="menu-music-btn" class="hud-icon-btn ${state.settings.musicEnabled ? '' : 'is-muted'}" title="Toggle Music" aria-label="Toggle Music">
              ${state.settings.musicEnabled ? UI_ICONS.musicOn : UI_ICONS.musicOff}
            </button>
            <button type="button" id="menu-sfx-btn" class="hud-icon-btn ${state.settings.sfxEnabled ? '' : 'is-muted'}" title="Toggle Sound" aria-label="Toggle Sound">
              ${state.settings.sfxEnabled ? UI_ICONS.sfxOn : UI_ICONS.sfxOff}
            </button>
          </div>
        </header>

        <section class="arcade-title-hero">
          <h1 class="game-title">STARFALL</h1>
          <div class="arcade-subtitle">GALACTIC DEFENSE • 199X</div>
        </section>

        <section class="arcade-menu-dock">
          <div class="loadout-strip">
            <span class="loadout-ship">${ship.name}</span>
            <div class="loadout-powers">${equippedChips}</div>
          </div>

          <button type="button" id="hub-launch-btn" class="arcade-start-btn">
            <span class="cursor-arrow">►</span>
            <span>START MISSION</span>
          </button>

          <div class="arcade-cmd-grid" role="navigation" aria-label="Game Menu">
            <button type="button" class="arcade-cmd-btn cmd-cyan" data-open-tab="garage">
              ${UI_ICONS.menuShips}
              <span>SHIPS</span>
              <small>${state.unlockedShips.length}/${SHIPS.length}</small>
            </button>
            <button type="button" class="arcade-cmd-btn cmd-green" data-open-tab="upgrades">
              ${UI_ICONS.menuUpgrades}
              <span>UPGRADES</span>
              <small>ARMORY</small>
            </button>
            <button type="button" class="arcade-cmd-btn cmd-gold" data-open-tab="abilities">
              ${UI_ICONS.menuPowers}
              <span>POWERS</span>
              <small>${state.equippedAbilities.length}/${ship.abilitySlots} EQP</small>
            </button>
            <button type="button" class="arcade-cmd-btn cmd-cyan" data-open-tab="bullets">
              ${UI_ICONS.attack}
              <span>BULLETS</span>
              <small>${state.unlockedProjectiles.length}/${PROJECTILES.length} AMMO</small>
            </button>
            <button type="button" class="arcade-cmd-btn cmd-magenta" data-open-tab="cosmetics">
              ${UI_ICONS.menuSkins}
              <span>SKINS</span>
              <small>PAINT BAY</small>
            </button>
            <button type="button" class="arcade-cmd-btn cmd-orange" data-open-tab="stats">
              ${UI_ICONS.menuStats}
              <span>RECORDS</span>
              <small>BEST W${state.stats.highestWave}</small>
            </button>
            <button type="button" class="arcade-cmd-btn cmd-slate" data-open-tab="codex">
              ${UI_ICONS.codex}
              <span>CODEX</span>
              <small>${state.discoveredEnemies.length}/${ENEMY_LIST.length} LOGGED</small>
            </button>
            <button type="button" class="arcade-cmd-btn cmd-gold" data-open-tab="daily">
              ${UI_ICONS.daily}
              <span>DAILY</span>
              <small>${state.daily.claimed ? 'CLAIMED' : 'READY'}</small>
            </button>
            <button type="button" class="arcade-cmd-btn cmd-cyan" data-open-tab="training">
              ${UI_ICONS.training}
              <span>TRAINING</span>
              <small>FREE ARENA</small>
            </button>
            <button type="button" class="arcade-cmd-btn cmd-slate" data-open-tab="settings">
              ${UI_ICONS.menuOptions}
              <span>OPTIONS</span>
              <small>SYSTEM</small>
            </button>
          </div>
        </section>
        <div class="menu-credit">MADE BY NCSTEMLABS</div>
      </div>
    `;
  }

  private renderSection(): string {
    switch (this.activeTab) {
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

  private renderAbilities(): string {
    const state = saveManager.getState();
    const ship = SHIPS.find((s) => s.id === state.selectedShipId) ?? SHIPS[0];
    const capacity = ship.abilitySlots;

    const html = ABILITIES.map((ab) => {
      const unlocked = state.unlockedAbilities.includes(ab.id);
      const equipped = state.equippedAbilities.includes(ab.id);
      const waveMet = !ab.unlockWave || state.stats.highestWave >= ab.unlockWave;
      const canAfford = !unlocked && waveMet && state.coins >= ab.cost;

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
          <span>${ab.cost} • BUY</span>
        </button>`;
      } else if (equipped) {
        actionHtml = `<button class="item-btn unequip-btn" data-toggle-ability="${ab.id}">UNEQUIP</button>`;
      } else {
        const fullSlots = state.equippedAbilities.length >= capacity;
        actionHtml = `<button class="item-btn select-btn" data-toggle-ability="${ab.id}" ${fullSlots ? 'disabled' : ''}>
          ${fullSlots ? `${capacity}/${capacity} FULL` : 'EQUIP'}
        </button>`;
      }

      return `
        <article class="shop-card ${stateClass}" style="--card-accent:${ab.accentColor}">
          <div class="shop-card-top">
            <div class="ability-card-head">
              <span class="ability-card-icon">${ABILITY_ICONS[ab.id]}</span>
              <div>
                <h3>${ab.name}</h3>
                <span class="role-badge">CD ${(ab.cooldownMs / 1000).toFixed(0)}S • ${(ab.durationMs / 1000).toFixed(1)}S</span>
              </div>
            </div>
            <span class="status-tag">${equipped ? 'EQUIPPED' : unlocked ? 'OWNED' : 'LOCKED'}</span>
          </div>
          <p class="card-desc">${ab.description}</p>
          ${reqHtml}
          <div class="shop-card-footer">${actionHtml}</div>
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
                return id
                  ? `<span class="loadout-slot is-filled" title="${ABILITIES.find((a) => a.id === id)?.name ?? id}">${ABILITY_ICONS[id]}</span>`
                  : `<span class="loadout-slot">${i + 1}</span>`;
              })
              .join('')}
          </div>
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

    return `<section class="scroll-pane shop-grid">${html}</section>`;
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

    return `<section class="scroll-pane shop-grid">${previewNotice}${testNotice}${html}</section>`;
  }

  private renderCodex(): string {
    const state = saveManager.getState();

    const enemyCards = ENEMY_LIST.map((enemy) => {
      const found = state.discoveredEnemies.includes(enemy.id);
      return `
        <article class="codex-card ${found ? 'is-found' : 'is-locked'}">
          <div class="codex-thumb-wrap">
            ${this.thumbHtml(`enemy_${enemy.id}`, enemy.name, 'codex-thumb')}
            ${found ? '' : '<span class="codex-lock">?</span>'}
          </div>
          <div class="codex-body">
            <div class="codex-head">
              <h3>${found ? enemy.name : 'UNKNOWN SIGNATURE'}</h3>
              <span class="status-tag">${found ? 'LOGGED' : 'LOCKED'}</span>
            </div>
            <p class="card-desc">${
              found ? enemy.description : 'Encounter this hostile in Classic mode to unlock its file.'
            }</p>
            <div class="mini-metrics">
              <span>HP ${found ? enemy.hp : '???'}</span>
              <span>SPD ${found ? enemy.speed : '???'}</span>
              <span>DMG ${found ? enemy.damage : '???'}</span>
              <span>COINS ${found ? enemy.coinReward : '???'}</span>
            </div>
          </div>
        </article>
      `;
    }).join('');

    const bossCards = BOSSES.map((boss) => {
      const found = state.discoveredBosses.includes(boss.id);
      return `
        <article class="codex-card codex-boss ${found ? 'is-found' : 'is-locked'}">
          <div class="codex-thumb-wrap">
            ${this.thumbHtml(`boss_${boss.id}`, boss.name, 'codex-thumb')}
            ${found ? '' : '<span class="codex-lock">?</span>'}
          </div>
          <div class="codex-body">
            <div class="codex-head">
              <h3>${found ? boss.name : 'UNKNOWN DREADNOUGHT'}</h3>
              <span class="status-tag">${found ? 'LOGGED' : 'LOCKED'}</span>
            </div>
            <p class="card-desc">${
              found ? `${boss.title} — ${boss.description}` : `Encounter this boss at wave ${boss.waveMilestone} to unlock its file.`
            }</p>
            <div class="mini-metrics">
              <span>WAVE ${boss.waveMilestone}</span>
              <span>HP ${found ? boss.baseHp : '???'}</span>
              <span>BOUNTY ${found ? boss.coinReward : '???'}</span>
            </div>
          </div>
        </article>
      `;
    }).join('');

    return `
      <section class="scroll-pane">
        <div class="panel-card">
          <h3>HOSTILE ARCHIVE (${state.discoveredEnemies.length}/${ENEMY_LIST.length})</h3>
          <p class="muted-text">Every enemy type you meet in Classic mode is added to the archive automatically.</p>
          <div class="codex-grid">${enemyCards}</div>
        </div>
        <div class="panel-card">
          <h3>BOSS ARCHIVE (${state.discoveredBosses.length}/${BOSSES.length})</h3>
          <div class="codex-grid">${bossCards}</div>
        </div>
      </section>
    `;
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

    return `
      <section class="scroll-pane">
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
          <h3>AUDIO</h3>
          <label class="slider-row">
            <span>MASTER VOL (${Math.round(set.masterVolume * 100)}%)</span>
            <input id="set-master" type="range" min="0" max="100" value="${Math.round(set.masterVolume * 100)}" />
          </label>
          <label class="slider-row">
            <span>MUSIC VOL (${Math.round(set.musicVolume * 100)}%)</span>
            <input id="set-music-vol" type="range" min="0" max="100" value="${Math.round(set.musicVolume * 100)}" />
          </label>
          <label class="slider-row">
            <span>SFX VOL (${Math.round(set.sfxVolume * 100)}%)</span>
            <input id="set-sfx-vol" type="range" min="0" max="100" value="${Math.round(set.sfxVolume * 100)}" />
          </label>

          <div class="toggle-grid">
            <button id="toggle-music" class="toggle-btn ${set.musicEnabled ? 'on' : ''}">${set.musicEnabled ? UI_ICONS.musicOn : UI_ICONS.musicOff} MUSIC: ${set.musicEnabled ? 'ON' : 'OFF'}</button>
            <button id="toggle-sfx" class="toggle-btn ${set.sfxEnabled ? 'on' : ''}">${set.sfxEnabled ? UI_ICONS.sfxOn : UI_ICONS.sfxOff} SOUND: ${set.sfxEnabled ? 'ON' : 'OFF'}</button>
            <button id="toggle-autofire" class="toggle-btn ${set.autoFire ? 'on' : ''}">AUTO-FIRE: ${set.autoFire ? 'ON' : 'OFF'}</button>
          </div>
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

    // Settings listeners
    const masterEl = this.root.querySelector<HTMLInputElement>('#set-master');
    const musicVolEl = this.root.querySelector<HTMLInputElement>('#set-music-vol');
    const sfxVolEl = this.root.querySelector<HTMLInputElement>('#set-sfx-vol');

    const updateAudio = () => {
      const state = saveManager.getState();
      if (masterEl) state.settings.masterVolume = Number(masterEl.value) / 100;
      if (musicVolEl) state.settings.musicVolume = Number(musicVolEl.value) / 100;
      if (sfxVolEl) state.settings.sfxVolume = Number(sfxVolEl.value) / 100;
      saveManager.persist(state);
      soundEngine.configure(state.settings);
      this.render();
    };

    if (masterEl) masterEl.onchange = updateAudio;
    if (musicVolEl) musicVolEl.onchange = updateAudio;
    if (sfxVolEl) sfxVolEl.onchange = updateAudio;

    const bindToggle = (
      selector: string,
      key: 'musicEnabled' | 'sfxEnabled' | 'autoFire' | 'particlesEnabled'
    ) => {
      const btn = this.root?.querySelector<HTMLButtonElement>(selector);
      if (!btn) return;
      btn.onclick = () => {
        const state = saveManager.getState();
        state.settings[key] = !state.settings[key];
        saveManager.persist(state);
        soundEngine.configure(state.settings);
        soundEngine.playClick();
        this.render();
      };
    };

    bindToggle('#toggle-music', 'musicEnabled');
    bindToggle('#toggle-sfx', 'sfxEnabled');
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
