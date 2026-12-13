import { soundEngine } from '../audio/soundEngine';
import { BALANCE } from '../config/balance';
import { ABILITIES } from '../data/abilities';
import { ACHIEVEMENTS } from '../data/achievements';
import { COSMETICS } from '../data/cosmetics';
import { SHIPS } from '../data/ships';
import { UPGRADES, getUpgradeCost } from '../data/upgrades';
import { saveManager } from '../storage/saveManager';
import { AbilityId, ControlAction, DEFAULT_KEY_BINDINGS, ShakeLevel } from '../types/game';
import { ABILITY_ICONS, UI_ICONS } from './icons';
import { formatKeyLabel } from './keyLabels';

type HubTab = 'hangar' | 'garage' | 'upgrades' | 'abilities' | 'cosmetics' | 'stats' | 'settings';

const SUBSCREEN_TITLES: Record<Exclude<HubTab, 'hangar'>, string> = {
  garage: 'SHIP HANGAR',
  upgrades: 'UPGRADES',
  abilities: 'POWER-UPS',
  cosmetics: 'PAINT BAY',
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

  constructor(onPlay: () => void) {
    this.onPlay = onPlay;
    const state = saveManager.getState();
    this.previewShipId = state.selectedShipId;
    this.previewCosmeticId = state.selectedCosmeticId;
  }

  public mount(): void {
    const layer = document.getElementById('ui-layer');
    if (!layer) return;
    layer.innerHTML = '';

    this.root = document.createElement('div');
    this.root.className = 'hub-shell';
    layer.appendChild(this.root);
    this.render();
  }

  public unmount(): void {
    this.clearRebind();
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
    const slotActions = ['ability1', 'ability2', 'ability3'] as const;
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
              <small>${state.equippedAbilities.length}/3 EQP</small>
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
      case 'upgrades':
        return this.renderUpgrades();
      case 'abilities':
        return this.renderAbilities();
      case 'cosmetics':
        return this.renderCosmetics();
      case 'stats':
        return this.renderStats();
      case 'settings':
        return this.renderSettings();
      case 'hangar':
      default:
        return '';
    }
  }

  private renderGarage(): string {
    const state = saveManager.getState();
    const previewShip = SHIPS.find((s) => s.id === this.previewShipId) ?? SHIPS[0];

    const itemsHtml = SHIPS.map((ship) => {
      const unlocked = state.unlockedShips.includes(ship.id);
      const selected = state.selectedShipId === ship.id;
      const previewing = this.previewShipId === ship.id;
      const waveMet = !ship.unlockWave || state.stats.highestWave >= ship.unlockWave;
      const canAfford = state.coins >= ship.cost && waveMet;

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
              <span class="role-badge">${ship.role}</span>
            </div>
            <span class="status-tag">${selected ? 'ACTIVE' : unlocked ? 'OWNED' : 'LOCKED'}</span>
          </div>
          <p class="card-desc">${ship.description}</p>
          ${reqText}
          <div class="mini-metrics">
            <span>HP ${ship.baseHp}</span>
            <span>SHD ${ship.baseShield}</span>
            <span>SPD ${ship.moveSpeed}</span>
            <span>DMG ${ship.damage}</span>
          </div>
          <div class="shop-card-footer">${actionHtml}</div>
        </article>
      `;
    }).join('');

    return `
      <section class="garage-layout">
        <div class="compare-panel panel-card">
          <h3>SPEC: ${previewShip.name}</h3>
          <div class="compare-bars">
            ${this.renderCompareRow('HULL', previewShip.baseHp, 240)}
            ${this.renderCompareRow('SHD', previewShip.baseShield, 310)}
            ${this.renderCompareRow('SPD', previewShip.moveSpeed, 430)}
            ${this.renderCompareRow('DMG', previewShip.damage, 40)}
            ${this.renderCompareRow('ARM', Math.round(previewShip.armor * 100), 40)}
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
        const fullSlots = state.equippedAbilities.length >= 3;
        actionHtml = `<button class="item-btn select-btn" data-toggle-ability="${ab.id}" ${fullSlots ? 'disabled' : ''}>
          ${fullSlots ? '3/3 FULL' : 'EQUIP'}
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

    return `<section class="scroll-pane shop-grid">${html}</section>`;
  }

  private renderCosmetics(): string {
    const state = saveManager.getState();
    const freeTestMode = BALANCE.TEMP_FREE_SKINS_FOR_TESTING;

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
          ${reqHtml}
          <div class="shop-card-footer">${actionHtml}</div>
        </article>
      `;
    }).join('');

    return `<section class="scroll-pane shop-grid">${testNotice}${html}</section>`;
  }

  private renderStats(): string {
    const state = saveManager.getState();
    const s = state.stats;

    const topShipEntry = Object.entries(s.shipUsage).sort((a, b) => b[1] - a[1])[0];
    const topShipName = topShipEntry
      ? SHIPS.find((sh) => sh.id === topShipEntry[0])?.name ?? topShipEntry[0]
      : 'Vanguard MK-I';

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
      { action: 'ability3', label: 'POWER 3' }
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
        this.previewShipId = ship.id;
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
          state.selectedShipId = id;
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
        if (state.equippedAbilities.length < 3) {
          state.equippedAbilities.push(abCfg.id);
        }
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

        const idx = state.equippedAbilities.indexOf(id);
        if (idx >= 0) {
          state.equippedAbilities.splice(idx, 1);
        } else if (state.equippedAbilities.length < 3) {
          state.equippedAbilities.push(id);
        }
        saveManager.persist(state);
        soundEngine.playClick();
        this.render();
      };
    });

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
