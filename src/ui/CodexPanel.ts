import '../styles/codex.css';
import { CODEX_ENTRIES, CODEX_FILTERS, CodexEntry, CodexFilter } from '../data/codex';

export interface CodexPanelOptions {
  getThumb: (textureKey: string) => string | null;
  isFound: (entry: CodexEntry) => boolean;
  isFinalBossRevealed?: () => boolean;
}

type Tier = 1 | 2 | 3 | 4;

interface Family {
  key: string;
  name: string;
  entries: CodexEntry[];
  kind: CodexEntry['kind'];
  accent: string;
  description: string;
  searchText: string;
}

const KIND_RANK: Record<CodexEntry['kind'], number> = {
  boss: 0,
  enemy: 1,
  variant: 1,
  turret: 2
};

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function threatPips(threat: number): string {
  let pips = '';
  for (let i = 1; i <= 5; i += 1) {
    pips += `<span class="codex-pip${i <= threat ? ' is-on' : ''}"></span>`;
  }
  return `<span class="codex-pips" aria-label="Threat ${threat} of 5">${pips}</span>`;
}

function unlockLine(entry: CodexEntry): string {
  const first = entry.unlocks[0];
  return first ? first.label : 'Unknown';
}

function buildFamilies(): Family[] {
  const map = new Map<string, CodexEntry[]>();
  for (const entry of CODEX_ENTRIES) {
    const list = map.get(entry.family) ?? [];
    list.push(entry);
    map.set(entry.family, list);
  }
  const families: Family[] = [];
  map.forEach((entries, key) => {
    entries.sort((a, b) => a.variant - b.variant);
    const base = entries[0];
    families.push({
      key,
      name: base.familyName,
      entries,
      kind: entries.some((e) => e.kind === 'boss') ? 'boss' : entries.some((e) => e.kind === 'turret') ? 'turret' : 'enemy',
      accent: base.accent,
      description: base.description,
      searchText: entries
        .map((e) => `${e.name} ${e.familyName} ${e.description} ${e.role} ${e.attack} ${e.special}`)
        .join(' ')
        .toLowerCase()
    });
  });
  return families.sort((a, b) => {
    const rank = KIND_RANK[a.kind] - KIND_RANK[b.kind];
    if (rank !== 0) return rank;
    // Classic bosses stay in wave order, then campaign bosses in sector order.
    const orderKey = (family: Family): number => {
      const unlock = family.entries[0].unlocks[0];
      if (family.kind === 'boss' && unlock?.mode === 'adventure') {
        return 1000 + (unlock.sector ?? 0);
      }
      return unlock?.wave ?? 0;
    };
    return orderKey(a) - orderKey(b) || a.name.localeCompare(b.name);
  });
}

export class CodexPanel {
  private readonly options: CodexPanelOptions;
  private readonly families: Family[];
  private filter: CodexFilter = 'all';
  private query = '';
  private readonly tierChoice = new Map<string, Tier>();
  private root: HTMLElement | null = null;

  constructor(options: CodexPanelOptions) {
    this.options = options;
    this.families = buildFamilies();
  }

  /** Full panel markup: search, filters, grouped grid and the detail overlay. */
  public render(): string {
    const filters = CODEX_FILTERS.map(
      (f) =>
        `<button type="button" class="codex-filter${f.id === this.filter ? ' is-active' : ''}" data-codex-filter="${f.id}">${f.label}</button>`
    ).join('');

    return `
      <section class="codex-panel" aria-label="Enemy Codex">
        <div class="codex-toolbar">
          <label class="codex-search-wrap">
            <span class="codex-search-icon" aria-hidden="true">&#9906;</span>
            <input id="codex-search" class="codex-search" type="search" autocomplete="off" placeholder="SEARCH HOSTILES" aria-label="Search Codex" value="${esc(this.query)}" />
          </label>
          <div class="codex-filters" role="group" aria-label="Codex categories">${filters}</div>
          <div class="codex-counter" data-codex-counter>${this.foundCount()} / ${CODEX_ENTRIES.length} LOGGED</div>
        </div>
        <div class="codex-list" data-codex-list>${this.listHtml()}</div>
        <div class="codex-empty" data-codex-empty hidden>NO ENTRIES MATCH. TRY ANOTHER FILTER.</div>
        <div class="codex-detail" data-codex-detail hidden>
          <div class="codex-detail-card" role="dialog" aria-modal="true" aria-label="Codex entry">
            <div data-codex-detail-body></div>
            <button type="button" class="codex-close-btn" data-codex-close>CLOSE</button>
          </div>
        </div>
      </section>
    `;
  }

  /** Wires search, filters, tier switching and the detail overlay. */
  public bind(root: HTMLElement): void {
    this.root = root;

    const search = root.querySelector<HTMLInputElement>('#codex-search');
    if (search) {
      search.oninput = () => {
        this.query = search.value.trim();
        this.paintList();
      };
    }

    root.querySelectorAll<HTMLButtonElement>('[data-codex-filter]').forEach((btn) => {
      btn.onclick = () => {
        this.filter = (btn.dataset.codexFilter as CodexFilter) ?? 'all';
        root.querySelectorAll<HTMLButtonElement>('[data-codex-filter]').forEach((other) => {
          other.classList.toggle('is-active', other.dataset.codexFilter === this.filter);
        });
        this.paintList();
      };
    });

    const list = root.querySelector<HTMLElement>('[data-codex-list]');
    if (list) {
      list.onclick = (event) => {
        const target = event.target as HTMLElement | null;
        if (!target) return;

        const tierBtn = target.closest<HTMLButtonElement>('[data-codex-tier]');
        if (tierBtn) {
          const family = tierBtn.dataset.codexFamily;
          const tier = Number(tierBtn.dataset.codexTier) as Tier;
          if (family && tier >= 1 && tier <= 4) {
            this.tierChoice.set(family, tier);
            this.paintList();
          }
          return;
        }

        const detailsBtn = target.closest<HTMLButtonElement>('[data-codex-details]');
        if (detailsBtn) {
          const family = detailsBtn.dataset.codexDetails;
          if (family) this.openDetail(family);
        }
      };
    }

    const overlay = root.querySelector<HTMLElement>('[data-codex-detail]');
    if (overlay) {
      overlay.onclick = (event) => {
        const target = event.target as HTMLElement | null;
        if (!target) return;
        if (target === overlay || target.closest('[data-codex-close]')) {
          this.closeDetail();
        }
      };
    }
    this.paintList();
  }

  private foundCount(): number {
    return CODEX_ENTRIES.filter((entry) => this.options.isFound(entry)).length;
  }

  private displayTier(family: Family): Tier {
    const chosen = this.tierChoice.get(family.key);
    if (chosen) return chosen;
    const foundTiers = family.entries.filter((e) => this.options.isFound(e)).map((e) => e.variant);
    if (this.filter === 'variant' && family.entries.length > 1) {
      const higher = foundTiers.filter((t) => t > 1);
      return (higher.length > 0 ? Math.max(...higher) : 2) as Tier;
    }
    return (foundTiers.length > 0 ? Math.max(...foundTiers) : 1) as Tier;
  }

  private visibleFamilies(): Array<{ family: Family; entry: CodexEntry; tier: Tier }> {
    const q = this.query.toLowerCase();
    const out: Array<{ family: Family; entry: CodexEntry; tier: Tier }> = [];
    for (const family of this.families) {
      if (this.filter === 'variant' && family.entries.length < 2) continue;
      if (this.filter === 'enemy' && family.kind !== 'enemy') continue;
      if (this.filter === 'boss' && family.kind !== 'boss') continue;
      if (this.filter === 'turret' && family.kind !== 'turret') continue;
      if (q && !family.searchText.includes(q)) continue;
      const tier = this.displayTier(family);
      const entry = family.entries.find((e) => e.variant === tier) ?? family.entries[0];
      out.push({ family, entry, tier });
    }
    return out;
  }

  private thumbHtml(entry: CodexEntry, found: boolean): string {
    if (!found) {
      return `<div class="codex-thumb-wrap is-locked"><span class="codex-silhouette" aria-hidden="true">?</span></div>`;
    }
    const url = this.options.getThumb(entry.textureKey);
    const img = url
      ? `<img class="codex-thumb" src="${url}" alt="${esc(entry.name)}" draggable="false" />`
      : `<span class="codex-silhouette" aria-hidden="true">?</span>`;
    return `<div class="codex-thumb-wrap">${img}</div>`;
  }

  private tierHtml(family: Family): string {
    if (family.entries.length < 2) return '';
    const active = this.displayTier(family);
    const buttons = family.entries
      .map((entry) => {
        const found = this.options.isFound(entry);
        return `<button type="button" class="codex-tier-btn${entry.variant === active ? ' is-active' : ''}${found ? '' : ' is-locked'}" data-codex-family="${esc(family.key)}" data-codex-tier="${entry.variant}" aria-pressed="${entry.variant === active}" title="${found ? esc(entry.name) : `Locked: ${esc(unlockLine(entry))}`}">V${entry.variant}</button>`;
      })
      .join('');
    return `<div class="codex-tier-row" role="group" aria-label="Hull tier">${buttons}</div>`;
  }

  private unlockHtml(entry: CodexEntry): string {
    const [first, ...rest] = entry.unlocks;
    const extra = rest.length
      ? `<span class="codex-unlock-extra">${rest.map((u) => esc(u.label)).join(' • ')}</span>`
      : '';
    return `
      <div class="codex-unlock">
        <span class="codex-unlock-label">UNLOCK</span>
        <span class="codex-unlock-value">${esc(first ? first.label : 'Unknown')}</span>
        ${extra}
      </div>
    `;
  }

  private showsFinalBoss(entry: CodexEntry): boolean {
    return entry.id === 'ancientOne' && !(this.options.isFinalBossRevealed?.() ?? false);
  }

  private cardHtml(family: Family, entry: CodexEntry): string {
    const found = this.options.isFound(entry);
    const name = this.showsFinalBoss(entry) ? '???' : entry.name;
    const desc = this.showsFinalBoss(entry) ? 'No record survives. Reach the Core to learn its name.' : entry.description;
    const boss = entry.kind === 'boss';
    const classes = [
      'codex-card',
      boss ? 'is-boss' : '',
      found ? 'is-found' : 'is-locked'
    ]
      .filter(Boolean)
      .join(' ');

    if (!found) {
      return `
        <article class="${classes}" style="--codex-accent:${esc(entry.accent)}">
          ${this.thumbHtml(entry, false)}
          <div class="codex-body">
            <div class="codex-head">
              <h3 class="codex-name">CLASSIFIED</h3>
              <span class="codex-kind-tag">${esc(entry.kind.toUpperCase())}</span>
            </div>
            ${this.unlockHtml(entry)}
            ${this.tierHtml(family)}
          </div>
        </article>
      `;
    }

    return `
      <article class="${classes}" style="--codex-accent:${esc(entry.accent)}">
        ${this.thumbHtml(entry, true)}
        <div class="codex-body">
          <div class="codex-head">
            <h3 class="codex-name">${esc(name)}</h3>
            ${entry.variant > 1 ? `<span class="codex-variant-tag">V${entry.variant}</span>` : ''}
            <span class="codex-kind-tag">${esc(entry.kind === 'variant' ? 'VARIANT' : entry.kind.toUpperCase())}</span>
          </div>
          <div class="codex-sub">
            <span class="codex-role">${esc(entry.role)}</span>
            ${threatPips(entry.threat)}
          </div>
          ${boss ? `<p class="codex-desc">${esc(desc)}</p>` : ''}
          <div class="codex-stats">
            <span>HP ${entry.hp.toLocaleString()}</span>
            <span>DMG ${entry.damage}</span>
            <span>${entry.kind === 'turret' ? 'STATIC' : `SPD ${entry.speed > 0 ? entry.speed : '—'}`}</span>
            <span>PTS ${entry.score.toLocaleString()}</span>
          </div>
          ${boss && entry.abilities && entry.abilities.length ? `<div class="codex-ability-chips">${entry.abilities.map((a) => `<span>${esc(a)}</span>`).join('')}</div>` : ''}
          ${this.unlockHtml(entry)}
          ${this.tierHtml(family)}
          <button type="button" class="codex-details-btn" data-codex-details="${esc(family.key)}">DETAILS</button>
        </div>
      </article>
    `;
  }

  private listHtml(): string {
    const rows = this.visibleFamilies();
    if (rows.length === 0) return '';
    const bosses = rows.filter((row) => row.family.kind === 'boss');
    const rest = rows.filter((row) => row.family.kind !== 'boss');

    const section = (title: string, items: typeof rows, extraClass: string): string => {
      if (items.length === 0) return '';
      return `
        <section class="codex-group ${extraClass}">
          <h2 class="codex-group-title">${title} <span>${items.length}</span></h2>
          <div class="codex-grid">${items.map((row) => this.cardHtml(row.family, row.entry)).join('')}</div>
        </section>
      `;
    };

    return [
      section('MAJOR HOSTILES', bosses, 'codex-group-boss'),
      section('HOSTILE UNITS', rest, 'codex-group-units')
    ].join('');
  }

  private paintList(): void {
    if (!this.root) return;
    const list = this.root.querySelector<HTMLElement>('[data-codex-list]');
    const empty = this.root.querySelector<HTMLElement>('[data-codex-empty]');
    const counter = this.root.querySelector<HTMLElement>('[data-codex-counter]');
    if (list) list.innerHTML = this.listHtml();
    const anyVisible = this.visibleFamilies().length > 0;
    if (empty) empty.hidden = anyVisible;
    if (counter) counter.textContent = `${this.foundCount()} / ${CODEX_ENTRIES.length} LOGGED`;
  }

  private openDetail(familyKey: string): void {
    if (!this.root) return;
    const family = this.families.find((f) => f.key === familyKey);
    if (!family) return;
    const tier = this.displayTier(family);
    const entry = family.entries.find((e) => e.variant === tier) ?? family.entries[0];
    if (!this.options.isFound(entry)) return;

    const overlay = this.root.querySelector<HTMLElement>('[data-codex-detail]');
    const body = this.root.querySelector<HTMLElement>('[data-codex-detail-body]');
    if (!overlay || !body) return;

    const statRows: Array<[string, string]> = [
      ['CATEGORY', entry.kind === 'variant' ? `VARIANT • ${entry.role}` : `${entry.kind.toUpperCase()} • ${entry.role}`],
      ['HIT POINTS', entry.hp.toLocaleString()],
      ['DAMAGE', String(entry.damage)],
      ['SPEED', entry.kind === 'turret' ? 'STATIC' : entry.speed > 0 ? String(entry.speed) : '—'],
      ['SCORE', entry.score.toLocaleString()],
      ['COINS', String(entry.coins)],
      ['THREAT', `${entry.threat} / 5`]
    ];
    if (entry.phases) statRows.push(['PHASES', String(entry.phases)]);

    const phaseHtml = entry.kind === 'boss' && entry.phaseDetails && entry.phaseDetails.length
      ? `<div class="codex-detail-block"><h4>PHASES</h4><div class="codex-phases">${entry.phaseDetails
          .map(
            (p) =>
              `<div class="codex-phase"><span class="codex-phase-roman">PHASE ${esc(p.roman)}</span><strong>${esc(p.title)}</strong><p>${esc(p.behavior)}</p><div class="codex-ability-chips is-detail">${p.abilities
                .map((a) => `<span>${esc(a)}</span>`)
                .join('')}</div></div>`
          )
          .join('')}</div></div>`
      : '';

    const abilities = entry.kind === 'boss' && entry.abilities && entry.abilities.length
      ? `<div class="codex-detail-block"><h4>ABILITIES</h4><div class="codex-ability-chips is-detail">${entry.abilities.map((a) => `<span>${esc(a)}</span>`).join('')}</div></div>`
      : '';

    const variants = family.entries.length > 1
      ? `<div class="codex-detail-block"><h4>ALL TIERS</h4><div class="codex-detail-variants">${family.entries
          .map(
            (v) =>
              `<span class="codex-variant-pill${v.variant === entry.variant ? ' is-active' : ''}${this.options.isFound(v) ? '' : ' is-locked'}">V${v.variant}${this.options.isFound(v) ? '' : ' • LOCKED'}</span>`
          )
          .join('')}</div></div>`
      : '';

    const thumbnail = this.thumbHtml(entry, true);

    body.innerHTML = `
      <header class="codex-detail-head" style="--codex-accent:${esc(entry.accent)}">
        ${thumbnail}
        <div>
          <h2>${esc(this.showsFinalBoss(entry) ? '???' : entry.name)}</h2>
          <p class="codex-detail-role">${esc(entry.role)}</p>
          <div class="codex-detail-head-row">${threatPips(entry.threat)}<span class="codex-kind-tag">${esc(entry.kind.toUpperCase())}</span></div>
        </div>
      </header>
      <p class="codex-detail-desc">${esc(this.showsFinalBoss(entry) ? 'No record survives. Reach the Core to learn its name.' : entry.description)}</p>
      <div class="codex-detail-stats">
        ${statRows
          .map(
            ([label, value]) =>
              `<div class="codex-detail-stat"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`
          )
          .join('')}
      </div>
      <div class="codex-detail-block"><h4>ATTACK</h4><p>${esc(entry.attack)}</p></div>
      <div class="codex-detail-block"><h4>SPECIAL</h4><p>${esc(entry.special)}</p></div>
      ${phaseHtml}
      ${abilities}
      ${variants}
      <div class="codex-detail-block"><h4>FIRST ENCOUNTERED</h4><ul class="codex-unlock-list">${entry.unlocks
        .map((u) => `<li>${esc(u.label)}</li>`)
        .join('')}</ul></div>
    `;
    overlay.hidden = false;
  }

  private closeDetail(): void {
    if (!this.root) return;
    const overlay = this.root.querySelector<HTMLElement>('[data-codex-detail]');
    if (overlay) overlay.hidden = true;
  }
}

export default CodexPanel;
