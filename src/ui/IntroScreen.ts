import '../styles/intro.css';

export interface IntroScreenOptions {
  /** Called when the intro finishes and the mode-select screen should appear. */
  onComplete: () => void;
}

const HOLD_MS = 2600;
const FLYOUT_MS = 520;
const ARM_MS = 420;

/**
 * Full-screen cinematic opening. Pure DOM/CSS so it can run before Phaser is
 * ready and can hand over to the hub without a texture load.
 */
export class IntroScreen {
  private readonly options: IntroScreenOptions;
  private root: HTMLDivElement | null = null;
  private holdTimer: number | null = null;
  private flyTimer: number | null = null;
  private armTimer: number | null = null;
  private leaveTimer: number | null = null;
  private armed = false;
  private completed = false;
  private flying = false;

  private readonly onPointer = (): void => {
    this.tryComplete();
  };

  private readonly onKey = (): void => {
    this.tryComplete();
  };

  constructor(options: IntroScreenOptions) {
    this.options = options;
  }

  public get isMounted(): boolean {
    return this.root !== null;
  }

  public mount(): void {
    if (this.root) return;
    const layer = document.getElementById('ui-layer') ?? document.body;

    const el = document.createElement('div');
    el.className = 'intro-overlay';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-label', 'Starfall intro. Press any key to continue.');
    el.innerHTML = `
      <div class="intro-stage" aria-hidden="true">
        <div class="intro-stars intro-stars--far"></div>
        <div class="intro-stars intro-stars--mid"></div>
        <div class="intro-stars intro-stars--near"></div>
        <div class="intro-nebula intro-nebula--violet"></div>
        <div class="intro-nebula intro-nebula--cyan"></div>
        <div class="intro-planet"></div>
        <div class="intro-ship-rig">
          <div class="intro-thruster intro-thruster--soft"></div>
          <div class="intro-ship"></div>
          <div class="intro-thruster"></div>
        </div>
        <div class="intro-streak"></div>
        <div class="intro-flash"></div>
        <div class="intro-copy">
          <div class="intro-kicker">GALACTIC DEFENSE</div>
          <h1 class="intro-title">STARFALL</h1>
          <div class="intro-tagline">DEFEND THE LAST FRONTIER.</div>
        </div>
        <div class="intro-prompt">PRESS TO CONTINUE</div>
      </div>
    `;

    layer.appendChild(el);
    this.root = el;
    this.completed = false;
    this.flying = false;
    this.armed = false;

    this.armTimer = window.setTimeout(() => {
      this.armTimer = null;
      this.armed = true;
    }, ARM_MS);

    this.holdTimer = window.setTimeout(() => {
      this.holdTimer = null;
      this.complete();
    }, HOLD_MS);

    window.addEventListener('pointerdown', this.onPointer, { passive: true });
    window.addEventListener('keydown', this.onKey);
  }

  public unmount(): void {
    if (this.holdTimer !== null) {
      window.clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    if (this.flyTimer !== null) {
      window.clearTimeout(this.flyTimer);
      this.flyTimer = null;
    }
    if (this.armTimer !== null) {
      window.clearTimeout(this.armTimer);
      this.armTimer = null;
    }
    if (this.leaveTimer !== null) {
      window.clearTimeout(this.leaveTimer);
      this.leaveTimer = null;
    }
    window.removeEventListener('pointerdown', this.onPointer);
    window.removeEventListener('keydown', this.onKey);
    if (this.root?.parentElement) {
      this.root.parentElement.removeChild(this.root);
    }
    this.root = null;
    this.armed = false;
    this.flying = false;
  }

  /** Ship launches off-screen, then hands control to the mode-select screen. */
  public flyOut(accent: string, done: () => void): void {
    if (!this.root) {
      done();
      return;
    }
    if (this.flying) return;
    this.flying = true;
    this.completed = true;
    if (this.holdTimer !== null) {
      window.clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    window.removeEventListener('pointerdown', this.onPointer);
    window.removeEventListener('keydown', this.onKey);

    this.root.style.setProperty('--intro-accent', accent);
    this.root.classList.add('is-flying', 'is-leaving');

    this.flyTimer = window.setTimeout(() => {
      this.flyTimer = null;
      this.unmount();
      done();
    }, FLYOUT_MS);
  }

  private tryComplete(): void {
    if (!this.armed || this.completed) return;
    this.complete();
  }

  private complete(): void {
    if (this.completed) return;
    this.completed = true;
    this.root?.classList.add('is-leaving');
    if (this.holdTimer !== null) {
      window.clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    window.removeEventListener('pointerdown', this.onPointer);
    window.removeEventListener('keydown', this.onKey);
    this.leaveTimer = window.setTimeout(() => {
      this.leaveTimer = null;
      this.unmount();
      this.options.onComplete();
    }, 180);
  }
}
