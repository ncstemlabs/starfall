/**
 * Fullscreen helpers for every device.
 *
 * Desktop and Android browsers use the native Fullscreen API, with vendor
 * prefixes. iPhone Safari has no page fullscreen API, so the same button
 * switches to a CSS "immersive" mode: the arcade frame fills the viewport and
 * the browser chrome is as small as the browser allows. Every device therefore
 * gets a working fullscreen control, never a dead button.
 */

export const FULLSCREEN_ICONS = {
  enter: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 2h5v2H4v3H2zm12 0v5h-2V4h-3V2zM2 14v-5h2v3h3v2zm12 0H9v-2h3v-3h2z"/></svg>`,
  exit: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 2v5H2V5h3V2zm2 0h2v3h3v2H9zM2 9h5v5H5v-3H2zm7 0h5v2h-3v3H9z"/></svg>`
};

const PSEUDO_CLASS = 'is-pseudo-fullscreen';
const CHANGE_EVENT = 'starfall-fullscreenchange';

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

/** True when the browser has a real page fullscreen API. */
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

/** Enters or exits fullscreen. Returns the state after the attempt. */
export async function toggleFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const doc = fullscreenDoc();
  const root = document.documentElement as FullscreenElement;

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

  // Enter path: try the real API, then fall back to immersive CSS.
  let nativeOk = false;
  try {
    if (root.requestFullscreen) {
      await root.requestFullscreen({ navigationUI: 'hide' });
      nativeOk = Boolean(doc.fullscreenElement);
    } else if (root.webkitRequestFullscreen) {
      await root.webkitRequestFullscreen();
      nativeOk = Boolean(doc.webkitFullscreenElement);
    } else if (root.msRequestFullscreen) {
      await root.msRequestFullscreen();
      nativeOk = Boolean(doc.msFullscreenElement);
    }
  } catch {
    nativeOk = false;
  }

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
