export interface AnnouncementInput {
  title: string;
  body?: string;
  accent?: string;
  /** Visible lifetime. Capped at 4000 ms. */
  ttlMs?: number;
  /** Small label above the title, e.g. "EVENT" or "BOSS". */
  kicker?: string;
}

interface LiveAnnouncement {
  el: HTMLDivElement;
  timer: number;
  removeTimer: number;
  pointerId: number | null;
  startX: number;
  startY: number;
  dragging: boolean;
}

const MAX_VISIBLE = 3;
const HARD_TTL_MS = 4000;
/** Short/landscape screens only have room for one compact toast at a time. */
function maxVisible(): number {
  return window.innerHeight <= 560 ? 1 : MAX_VISIBLE;
}
const FADE_MS = 320;

/**
 * Small, dismissible announcement stack for gameplay.
 *
 * - Sits above the ability bar, away from the boss bar and top HUD.
 * - Never lives longer than 4 seconds and always fades before it leaves.
 * - Click the X, tap it, or swipe sideways to dismiss an item.
 * - Swipe handling stops on the toast, so it never moves the ship.
 */
export class Announcer {
  private readonly stack: HTMLDivElement;
  private readonly live: LiveAnnouncement[] = [];

  constructor(host: HTMLElement) {
    this.stack = document.createElement('div');
    this.stack.className = 'announce-stack';
    this.stack.id = 'announce-stack';
    this.stack.setAttribute('aria-live', 'polite');
    this.stack.setAttribute('aria-label', 'Game announcements');
    host.appendChild(this.stack);
  }

  public push(input: AnnouncementInput): void {
    const ttl = Math.max(1200, Math.min(HARD_TTL_MS, input.ttlMs ?? 2600));
    while (this.live.length >= maxVisible()) {
      const oldest = this.live[0];
      if (!oldest) break;
      this.remove(oldest, true);
    }

    const el = document.createElement('div');
    el.className = 'announce-toast';
    el.dataset.announce = 'toast';
    el.style.setProperty('--announce-accent', input.accent ?? '#38bdf8');
    el.innerHTML = `
      ${input.kicker ? `<span class="announce-kicker">${input.kicker}</span>` : ''}
      <div class="announce-copy">
        <strong></strong>
        ${input.body ? '<span></span>' : ''}
      </div>
      <button type="button" class="announce-close" aria-label="Dismiss announcement" tabindex="0">×</button>
    `;
    const strong = el.querySelector('strong');
    if (strong) strong.textContent = input.title;
    const body = el.querySelector('.announce-copy > span');
    if (body) body.textContent = input.body ?? '';

    const item: LiveAnnouncement = {
      el,
      timer: 0,
      removeTimer: 0,
      pointerId: null,
      startX: 0,
      startY: 0,
      dragging: false
    };

    const dismiss = (): void => this.remove(item);
    el.querySelector<HTMLButtonElement>('.announce-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      dismiss();
    });

    const onDown = (e: PointerEvent): void => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      item.pointerId = e.pointerId;
      item.startX = e.clientX;
      item.startY = e.clientY;
      item.dragging = true;
      el.setPointerCapture?.(e.pointerId);
      e.stopPropagation();
    };
    const onMove = (e: PointerEvent): void => {
      if (!item.dragging || item.pointerId !== e.pointerId) return;
      const dx = e.clientX - item.startX;
      const dy = e.clientY - item.startY;
      if (Math.abs(dx) > Math.abs(dy) + 4) {
        el.style.transform = `translateX(${dx}px)`;
        el.style.opacity = String(Math.max(0.25, 1 - Math.abs(dx) / 180));
        e.stopPropagation();
      }
    };
    const onUp = (e: PointerEvent): void => {
      if (!item.dragging || item.pointerId !== e.pointerId) return;
      const dx = e.clientX - item.startX;
      const dy = e.clientY - item.startY;
      item.dragging = false;
      item.pointerId = null;
      el.style.transform = '';
      el.style.opacity = '';
      e.stopPropagation();
      if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy)) dismiss();
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);

    this.stack.appendChild(el);
    this.live.push(item);
    // Two frames so the entry transition runs.
    requestAnimationFrame(() => el.classList.add('is-in'));

    item.timer = window.setTimeout(() => {
      el.classList.add('is-out');
      item.removeTimer = window.setTimeout(() => this.remove(item), FADE_MS);
    }, Math.max(300, ttl - FADE_MS));
  }

  public clear(): void {
    for (const item of [...this.live]) this.remove(item, true);
  }

  private remove(item: LiveAnnouncement, immediate = false): void {
    const idx = this.live.indexOf(item);
    if (idx < 0) return;
    this.live.splice(idx, 1);
    window.clearTimeout(item.timer);
    window.clearTimeout(item.removeTimer);
    if (immediate) {
      item.el.remove();
      return;
    }
    item.el.classList.add('is-out');
    window.setTimeout(() => item.el.remove(), FADE_MS);
  }
}
