import { soundEngine } from '../audio/soundEngine';
import { ABILITIES } from '../data/abilities';
import { ACHIEVEMENTS } from '../data/achievements';
import { COSMETICS } from '../data/cosmetics';
import { SHIPS } from '../data/ships';
import { UPGRADES, getUpgradeCost } from '../data/upgrades';
import { saveManager } from '../storage/saveManager';
import { AbilityId } from '../types/game';

type HubTab = 'hangar' | 'garage' | 'upgrades' | 'abilities' | 'cosmetics' | 'stats' | 'settings';

export class HubController {
  private root: HTMLDivElement | null = null;
  private activeTab: HubTab = 'hangar';
  private previewShipId: string;
  private previewCosmeticId: string;
  private confirmReset = false;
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
    const layer = document.getElementById('ui-layer');
    if (layer) layer.innerHTML = '';
    this.root = null;
  }

  private render(): void {
    if (!this.root) return;
    const state = saveManager.getState();

    const navTabs: { id: HubTab; label: string }[] = [
      { id: 'hangar', label: 'HANGAR' },
      { id: 'garage', label: 'SHIP GARAGE' },
      { id: 'upgrades', label: 'UPGRADES' },
      { id: 'abilities', label: 'ABILITIES' },
      { id: 'cosmetics', label: 'COSMETICS' },
      { id: 'stats', label: 'STATISTICS' },
      { id: 'settings', label: 'SETTINGS' }
    ];

    const navHtml = navTabs
      .map(
        (t) =>
          `<button class="hub-tab-btn ${this.activeTab === t.id ? 'is-active' : ''}" data-tab="${t.id}">${t.label}</button>`
      )
      .join('');

    this.root.innerHTML = `
      <header class="hub-topbar">
        <div class="brand-block">
          <h1 class="game-title">STARFALL</h1>
          <span class="brand-sub">ORBITAL COMMAND & HANGAR</span>
        </div>
        <div class="topbar-right">
          <div class="coin-counter" aria-label="Coin balance">
            <span class="coin-dot"></span>
            <span>${state.coins.toLocaleString()}</span>
          </div>
          <button id="hub-launch-btn" class="launch-btn">LAUNCH RUN</button>
        </div>
      </header>
      <nav class="hub-nav" aria-label="Hub sections">${navHtml}</nav>
      <main class="hub-body">${this.renderSection()}</main>
    `;

    this.root.querySelectorAll<HTMLButtonElement>('.hub-tab-btn').forEach((btn) => {
      btn.onclick = () => {
        const tab = btn.dataset.tab as HubTab | undefined;
        if (tab) {
          soundEngine.playClick();
          this.activeTab = tab;
          this.confirmReset = false;
          this.render();
        }
      };
    });

    const launchBtn = this.root.querySelector<HTMLButtonElement>('#hub-launch-btn');
    if (launchBtn) {
      launchBtn.onclick = () => {
        soundEngine.playPurchase();
        this.onPlay();
      };
    }

    this.bindSectionEvents();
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
        return this.renderHangar();
    }
  }

  private renderHangar(): string {
    const state = saveManager.getState();
    const ship = SHIPS.find((s) => s.id === state.selectedShipId) ?? SHIPS[0];
    const totalUpLevels = Object.values(state.upgrades).reduce((a, b) => a + b, 0);

    return `
      <section class="scroll-pane">
        <div class="hangar-grid">
          <div class="panel-card">
            <h2>ACTIVE CRAFT: ${ship.name}</h2>
            <p class="muted-text">${ship.role} — ${ship.description}</p>
            <div class="stat-pills">
              <div class="stat-box"><span>HIGHEST WAVE</span><strong>Wave ${state.stats.highestWave}</strong></div>
              <div class="stat-box"><span>HOSTILES DOWN</span><strong>${state.stats.totalEnemiesDefeated}</strong></div>
              <div class="stat-box"><span>UPGRADE RANKS</span><strong>${totalUpLevels}</strong></div>
              <div class="stat-box"><span>ABILITIES</span><strong>${state.unlockedAbilities.length}/${ABILITIES.length}</strong></div>
            </div>
          </div>
          <div class="panel-card">
            <h3>EQUIPPED ABILITIES (${state.equippedAbilities.length}/3)</h3>
            <p class="muted-text">Use keys [1], [2], [3] or tap the bottom HUD icons during a run.</p>
            <div class="equipped-list">
              ${
                state.equippedAbilities.length > 0
                  ? state.equippedAbilities
                      .map((id) => {
                        const ab = ABILITIES.find((a) => a.id === id);
                        return `<span class="equipped-chip">${ab?.name ?? id}</span>`;
                      })
                      .join('')
                  : '<span class="muted-text">No abilities equipped yet. Visit ABILITIES.</span>'
              }
            </div>
          </div>
        </div>
      </section>
    `;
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
        ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">Requires Wave ${ship.unlockWave}</div>`
        : '';

      let actionHtml = '';
      if (selected) {
        actionHtml = `<button class="item-btn selected-btn" disabled>SELECTED</button>`;
      } else if (unlocked) {
        actionHtml = `<button class="item-btn select-btn" data-select-ship="${ship.id}">SELECT</button>`;
      } else {
        actionHtml = `<button class="item-btn purchase-btn" data-buy-ship="${ship.id}" ${canAfford ? '' : 'disabled'}>
          <span class="mini-coin"></span>
          <span>${ship.cost} • PURCHASE</span>
        </button>`;
      }

      return `
        <article class="shop-card ${stateClass} ${previewing ? 'is-preview' : ''}" data-preview-ship="${ship.id}">
          <div class="shop-card-top">
            <div>
              <h3>${ship.name}</h3>
              <span class="role-badge">${ship.role}</span>
            </div>
            <span class="status-tag">${selected ? 'EQUIPPED' : unlocked ? 'UNLOCKED' : 'LOCKED'}</span>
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
          <h3>COMPARISON: ${previewShip.name}</h3>
          <p class="muted-text">${previewShip.description}</p>
          <div class="compare-bars">
            ${this.renderCompareRow('Hull HP', previewShip.baseHp, 220)}
            ${this.renderCompareRow('Shield', previewShip.baseShield, 270)}
            ${this.renderCompareRow('Speed', previewShip.moveSpeed, 430)}
            ${this.renderCompareRow('Damage', previewShip.damage, 40)}
            ${this.renderCompareRow('Armor %', Math.round(previewShip.armor * 100), 40)}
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
        ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">Requires Wave ${up.unlockWave}</div>`
        : '';

      const actionHtml = maxed
        ? `<button class="item-btn maxed-btn" disabled>MAX LEVEL</button>`
        : `<button class="item-btn purchase-btn" data-buy-upgrade="${up.id}" ${canAfford ? '' : 'disabled'}>
            <span class="mini-coin"></span>
            <span>${cost} • PURCHASE</span>
          </button>`;

      return `
        <article class="shop-card ${stateClass}">
          <div class="shop-card-top">
            <div>
              <h3>${up.name}</h3>
              <span class="role-badge">${up.unitLabel} per rank</span>
            </div>
            <span class="status-tag">${maxed ? 'MAX LEVEL' : `LV ${level}/${up.maxLevel}`}</span>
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
        ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">Requires Wave ${ab.unlockWave}</div>`
        : '';

      let actionHtml = '';
      if (!unlocked) {
        actionHtml = `<button class="item-btn purchase-btn" data-buy-ability="${ab.id}" ${canAfford ? '' : 'disabled'}>
          <span class="mini-coin"></span>
          <span>${ab.cost} • PURCHASE</span>
        </button>`;
      } else if (equipped) {
        actionHtml = `<button class="item-btn unequip-btn" data-toggle-ability="${ab.id}">EQUIPPED (REMOVE)</button>`;
      } else {
        const fullSlots = state.equippedAbilities.length >= 3;
        actionHtml = `<button class="item-btn select-btn" data-toggle-ability="${ab.id}" ${fullSlots ? 'disabled' : ''}>
          ${fullSlots ? '3/3 EQUIPPED' : 'EQUIP'}
        </button>`;
      }

      return `
        <article class="shop-card ${stateClass}">
          <div class="shop-card-top">
            <div>
              <h3>${ab.name}</h3>
              <span class="role-badge">CD ${(ab.cooldownMs / 1000).toFixed(0)}s • DUR ${(ab.durationMs / 1000).toFixed(1)}s</span>
            </div>
            <span class="status-tag">${equipped ? 'EQUIPPED' : unlocked ? 'UNLOCKED' : 'LOCKED'}</span>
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

    const html = COSMETICS.map((cos) => {
      const unlocked = state.unlockedCosmetics.includes(cos.id);
      const selected = state.selectedCosmeticId === cos.id;
      const previewing = this.previewCosmeticId === cos.id;
      const waveMet = !cos.unlockWave || state.stats.highestWave >= cos.unlockWave;
      const canAfford = !unlocked && waveMet && state.coins >= cos.cost;

      let stateClass = 'state-locked-poor';
      if (selected) stateClass = 'state-selected';
      else if (unlocked) stateClass = 'state-unlocked';
      else if (canAfford) stateClass = 'state-locked-affordable';

      const reqHtml = cos.unlockWave
        ? `<div class="req-tag ${waveMet ? 'met' : 'unmet'}">Requires Wave ${cos.unlockWave}</div>`
        : '';

      let actionHtml = '';
      if (selected) {
        actionHtml = `<button class="item-btn selected-btn" disabled>SELECTED</button>`;
      } else if (unlocked) {
        actionHtml = `<button class="item-btn select-btn" data-select-cosmetic="${cos.id}">SELECT</button>`;
      } else {
        actionHtml = `<button class="item-btn purchase-btn" data-buy-cosmetic="${cos.id}" ${canAfford ? '' : 'disabled'}>
          <span class="mini-coin"></span>
          <span>${cos.cost} • PURCHASE</span>
        </button>`;
      }

      return `
        <article class="shop-card ${stateClass} ${previewing ? 'is-preview' : ''}" data-preview-cosmetic="${cos.id}">
          <div class="shop-card-top">
            <h3>${cos.name}</h3>
            <span class="status-tag">${selected ? 'ACTIVE' : unlocked ? 'UNLOCKED' : 'LOCKED'}</span>
          </div>
          <div class="swatch-row">
            <span class="swatch" style="background:${cos.hullColor}" title="Hull"></span>
            <span class="swatch" style="background:${cos.accentColor}" title="Accent"></span>
            <span class="swatch" style="background:${cos.trailColor}" title="Trail"></span>
            <span class="swatch" style="background:${cos.projectileColor}" title="Laser"></span>
          </div>
          ${reqHtml}
          <div class="shop-card-footer">${actionHtml}</div>
        </article>
      `;
    }).join('');

    return `<section class="scroll-pane shop-grid">${html}</section>`;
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
        : 'None yet';

    const achHtml = ACHIEVEMENTS.map((ach) => {
      const done = state.unlockedAchievements.includes(ach.id);
      return `<div class="ach-card ${done ? 'is-done' : ''}">
        <div>
          <strong>${ach.title}</strong>
          <p class="muted-text">${ach.description}</p>
        </div>
        <span class="status-tag">${done ? 'UNLOCKED' : 'IN PROGRESS'}</span>
      </div>`;
    }).join('');

    return `
      <section class="scroll-pane">
        <div class="panel-card">
          <h2>CAREER TELEMETRY</h2>
          <div class="stat-pills">
            <div class="stat-box"><span>HIGHEST WAVE</span><strong>${s.highestWave}</strong></div>
            <div class="stat-box"><span>ENEMIES DEFEATED</span><strong>${s.totalEnemiesDefeated}</strong></div>
            <div class="stat-box"><span>BOSSES DEFEATED</span><strong>${s.totalBossesDefeated}</strong></div>
            <div class="stat-box"><span>TOTAL COINS</span><strong>${s.totalCoinsEarned}</strong></div>
            <div class="stat-box"><span>RUNS PLAYED</span><strong>${s.totalRunsPlayed}</strong></div>
            <div class="stat-box"><span>PLAYTIME</span><strong>${Math.floor(s.totalPlaytimeSec / 60)}m ${s.totalPlaytimeSec % 60}s</strong></div>
            <div class="stat-box"><span>MOST USED SHIP</span><strong>${topShipName}</strong></div>
            <div class="stat-box"><span>MOST USED ABILITY</span><strong>${topAbName}</strong></div>
          </div>
        </div>
        <div class="panel-card">
          <h3>ACHIEVEMENTS (${state.unlockedAchievements.length}/${ACHIEVEMENTS.length})</h3>
          <div class="ach-list">${achHtml}</div>
        </div>
      </section>
    `;
  }

  private renderSettings(): string {
    const set = saveManager.getState().settings;

    return `
      <section class="scroll-pane">
        <div class="panel-card settings-card">
          <h2>SYSTEM CONFIGURATION</h2>
          <label class="slider-row">
            <span>Master Volume (${Math.round(set.masterVolume * 100)}%)</span>
            <input id="set-master" type="range" min="0" max="100" value="${Math.round(set.masterVolume * 100)}" />
          </label>
          <label class="slider-row">
            <span>Music Volume (${Math.round(set.musicVolume * 100)}%)</span>
            <input id="set-music-vol" type="range" min="0" max="100" value="${Math.round(set.musicVolume * 100)}" />
          </label>
          <label class="slider-row">
            <span>SFX Volume (${Math.round(set.sfxVolume * 100)}%)</span>
            <input id="set-sfx-vol" type="range" min="0" max="100" value="${Math.round(set.sfxVolume * 100)}" />
          </label>

          <div class="toggle-grid">
            <button id="toggle-music" class="toggle-btn ${set.musicEnabled ? 'on' : ''}">Music: ${set.musicEnabled ? 'ON' : 'OFF'}</button>
            <button id="toggle-autofire" class="toggle-btn ${set.autoFire ? 'on' : ''}">Auto-Fire: ${set.autoFire ? 'ON' : 'OFF'}</button>
            <button id="toggle-shake" class="toggle-btn ${set.screenShake ? 'on' : ''}">Screen Shake: ${set.screenShake ? 'ON' : 'OFF'}</button>
            <button id="toggle-particles" class="toggle-btn ${set.particlesEnabled ? 'on' : ''}">Particles: ${set.particlesEnabled ? 'ON' : 'OFF'}</button>
          </div>

          <div class="danger-zone">
            ${
              !this.confirmReset
                ? `<button id="reset-ask-btn" class="danger-btn">RESET ALL SAVE DATA</button>`
                : `<div class="confirm-row">
                    <span>Erase all coins, ships, upgrades, and stats?</span>
                    <button id="reset-confirm-btn" class="danger-btn">CONFIRM WIPE</button>
                    <button id="reset-cancel-btn" class="btn-secondary">CANCEL</button>
                   </div>`
            }
          </div>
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
        const id = btn.dataset.buyUpgrade as keyof typeof saveManager.getState.prototype.upgrades | undefined;
        if (!id) return;
        const upCfg = UPGRADES.find((u) => u.id === id);
        const state = saveManager.getState();
        const curLv = state.upgrades[id] ?? 0;
        if (!upCfg || curLv >= upCfg.maxLevel) return;
        if (upCfg.unlockWave && state.stats.highestWave < upCfg.unlockWave) return;
        const cost = getUpgradeCost(upCfg, curLv);
        if (state.coins < cost) return;

        state.coins -= cost;
        state.upgrades[id] = curLv + 1;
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
        if (cos.unlockWave && state.stats.highestWave < cos.unlockWave) return;
        if (state.coins < cos.cost) return;

        state.coins -= cos.cost;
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

    const bindToggle = (selector: string, key: 'musicEnabled' | 'autoFire' | 'screenShake' | 'particlesEnabled') => {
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
    bindToggle('#toggle-autofire', 'autoFire');
    bindToggle('#toggle-shake', 'screenShake');
    bindToggle('#toggle-particles', 'particlesEnabled');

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
