/**
 * Fullscreen helpers for every device.
 *
 * Desktop, Android and iPad use the real Fullscreen API. iPhone Safari has no
 * page fullscreen API at all: only <video> can go fullscreen there, and the
 * native video player would hide the game touch controls. So on an iPhone in
 * Safari the button opens a short guide: add Starfall to the Home Screen, and
 * the installed app opens with no URL box and no bottom bar. The same button
 * also offers an immediate "immersive" mode that fills the visible screen.
 *
 * Every device therefore gets a control that does something real, and iPhone
 * users get the only true edge-to-edge path that Apple allows.
 */

export const FULLSCREEN_ICONS = {
  enter: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 2h5v2H4v3H2zm12 0v5h-2V4h-3V2zM2 14v-5h2v3h3v2zm12 0H9v-2h3v-3h2z"/></svg>`,
  exit: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 2v5H2V5h3V2zm2 0h2v3h3v2H9zM2 9h5v5H5v-3H2zm7 0h5v2h-3v3H9z"/></svg>`
};

const PSEUDO_CLASS = 'is-pseudo-fullscreen';
const CHANGE_EVENT = 'starfall-fullscreenchange';
const GUIDE_ID = 'starfall-fs-guide';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
  msFullscreenElement?: Element | null;
  msFullscreenEnabled?: boolean;
  msExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

interface OrientationLike {
  lock?: (orientation: string) => Promise<void>;
}

function fullscreenDoc(): FullscreenDocument {
  return document as FullscreenDocument;
}

/** True when this browser has a real page fullscreen API. */
export function hasNativeFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = fullscreenDoc();
  const root = document.documentElement as FullscreenElement;
  const enabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? doc.msFullscreenEnabled ?? true;
  const canRequest = Boolean(root.requestFullscreen || root.webkitRequestFullscreen || root.msRequestFullscreen);
  return Boolean(enabled && canRequest);
}

/** The immersive CSS mode is always available, so every device is supported. */
export function isFullscreenSupported(): boolean {
  return typeof document !== 'undefined';
}

export function isPseudoFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains(PSEUDO_CLASS);
}

export function isFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  if (isPseudoFullscreen()) return true;
  const doc = fullscreenDoc();
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement ?? doc.msFullscreenElement);
}

/** iPhone and iPod browsers run WebKit with no page fullscreen API. */
export function isApplePhone(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!iOS) return false;
  // iPadOS reports a desktop UA but does support element fullscreen.
  const touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return !touchMac;
}

/** A home-screen launch is already edge-to-edge. */
export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

/**
 * True when an iPhone Safari user can only reach real fullscreen by adding the
 * app to the Home Screen.
 */
export function needsHomeScreenFullscreen(): boolean {
  return isApplePhone() && !isStandaloneApp() && !hasNativeFullscreen();
}

/** One-line hint under the fullscreen button. */
export function fullscreenHint(): string {
  if (isStandaloneApp()) return 'Home-screen mode is active. This is true fullscreen.';
  if (needsHomeScreenFullscreen()) return 'iPhone: add to Home Screen for true fullscreen.';
  if (hasNativeFullscreen()) return 'Fullscreen hides the browser bars on this device.';
  return 'Fullscreen fills the screen on this device.';
}

function notify(): void {
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

/** Portrait lock keeps the 9:16 frame upright when the browser allows it. */
function lockPortrait(): void {
  try {
    const orientation = screen.orientation as unknown as OrientationLike | undefined;
    if (orientation?.lock) void orientation.lock('portrait').catch(() => undefined);
  } catch {
    // Not every browser allows an orientation lock. The game still resizes.
  }
}

export function setPseudoFullscreen(active: boolean): boolean {
  if (typeof document === 'undefined') return false;
  document.documentElement.classList.toggle(PSEUDO_CLASS, active);
  document.body?.classList.toggle(PSEUDO_CLASS, active);
  if (active) lockPortrait();
  notify();
  return active;
}

function closeGuide(): void {
  document.getElementById(GUIDE_ID)?.remove();
}

function showGuide(onImmersive: () => void): void {
  closeGuide();
  const sheet = document.createElement('div');
  sheet.id = GUIDE_ID;
  sheet.className = 'fs-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', 'True fullscreen on iPhone');
  sheet.innerHTML = `
    <div class="fs-sheet-card">
      <div class="fs-sheet-title">TRUE FULLSCREEN ON IPHONE</div>
      <p class="fs-sheet-copy">
        iPhone Safari does not let a web page hide its URL box. Apple only gives
        fullscreen to video. The one real fix is to open Starfall from your
        Home Screen.
      </p>
      <div class="fs-steps">
        <div class="fs-step"><span class="fs-step-num">1</span><span>Tap the <strong>Share</strong> button in Safari.</span></div>
        <div class="fs-step"><span class="fs-step-num">2</span><span>Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</span></div>
        <div class="fs-step"><span class="fs-step-num">3</span><span>Open <strong>STARFALL</strong> from the Home Screen. It starts with no bars at all.</span></div>
      </div>
      <div class="fs-sheet-actions">
        <button type="button" class="fs-sheet-btn" data-fs-guide-close>GOT IT</button>
        <button type="button" class="fs-sheet-btn is-quiet" data-fs-guide-immersive>USE IMMERSIVE MODE</button>
      </div>
      <p class="fs-sheet-note">Immersive mode fills the visible screen, but Safari's bars stay. The Home Screen app is the only true fullscreen on iPhone.</p>
    </div>
  `;
  sheet.querySelector<HTMLButtonElement>('[data-fs-guide-immersive]')?.addEventListener('click', () => {
    closeGuide();
    onImmersive();
  });
  sheet.querySelector<HTMLButtonElement>('[data-fs-guide-close]')?.addEventListener('click', closeGuide);
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) closeGuide();
  });
  document.body.appendChild(sheet);
}

function requestOn(target: FullscreenElement): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (ok: boolean): void => resolve(ok);
    try {
      if (target.requestFullscreen) {
        target
          .requestFullscreen({ navigationUI: 'hide' })
          .then(() => done(true))
          .catch(() => done(false));
      } else if (target.webkitRequestFullscreen) {
        Promise.resolve(target.webkitRequestFullscreen()).then(() => done(true)).catch(() => done(false));
      } else if (target.msRequestFullscreen) {
        Promise.resolve(target.msRequestFullscreen()).then(() => done(true)).catch(() => done(false));
      } else {
        done(false);
      }
    } catch {
      done(false);
    }
  });
}

/** Enters or exits fullscreen. Returns the state after the attempt. */
export async function toggleFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const doc = fullscreenDoc();

  // Exit path: native first, then the CSS mode.
  if (isFullscreen()) {
    try {
      if (doc.fullscreenElement && doc.exitFullscreen) await doc.exitFullscreen();
      else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      else if (doc.msFullscreenElement && doc.msExitFullscreen) await doc.msExitFullscreen();
    } catch {
      // A denied exit leaves the native page as it is. Clear the CSS mode too.
    }
    setPseudoFullscreen(false);
    notify();
    return isFullscreen();
  }

  // iPhone Safari: offer the only true fullscreen path, plus immediate
  // immersive mode. Do not pretend that CSS enlarges the browser window.
  if (needsHomeScreenFullscreen()) {
    showGuide(() => setPseudoFullscreen(true));
    return false;
  }

  // Enter path: try the real API, then fall back to immersive CSS.
  const target = (document.getElementById('app') ?? document.documentElement) as FullscreenElement;
  const nativeOk = hasNativeFullscreen() ? await requestOn(target) : false;

  if (!nativeOk) {
    setPseudoFullscreen(true);
  } else {
    lockPortrait();
    notify();
  }

  return isFullscreen();
}

/** Calls back on every fullscreen change, orientation change and resize. */
export function subscribeFullscreen(cb: (active: boolean) => void): () => void {
  const handler = (): void => cb(isFullscreen());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler as EventListener);
  document.addEventListener('MSFullscreenChange', handler as EventListener);
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener('orientationchange', handler);
  window.addEventListener('resize', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler as EventListener);
    document.removeEventListener('MSFullscreenChange', handler as EventListener);
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener('orientationchange', handler);
    window.removeEventListener('resize', handler);
  };
}
