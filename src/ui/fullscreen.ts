/**
 * Fullscreen helpers with vendor fallbacks.
 *
 * Mobile browsers that do not expose the Fullscreen API (for example Safari on
 * iPhone) report `supported === false`, so the UI can hide or disable the
 * control instead of showing a button that does nothing.
 */

export const FULLSCREEN_ICONS = {
  enter: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 2h5v2H4v3H2zm12 0v5h-2V4h-3V2zM2 14v-5h2v3h3v2zm12 0H9v-2h3v-3h2z"/></svg>`,
  exit: `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 2v5H2V5h3V2zm2 0h2v3h3v2H9zM2 9h5v5H5v-3H2zm7 0h5v2h-3v3H9z"/></svg>`
};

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

function fullscreenDoc(): FullscreenDocument {
  return document as FullscreenDocument;
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = fullscreenDoc();
  const root = document.documentElement as FullscreenElement;
  const enabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? doc.msFullscreenEnabled ?? true;
  const canRequest = Boolean(root.requestFullscreen || root.webkitRequestFullscreen || root.msRequestFullscreen);
  return Boolean(enabled && canRequest);
}

export function isFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = fullscreenDoc();
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement ?? doc.msFullscreenElement);
}

/** Enters or exits fullscreen. Returns the state after the attempt. */
export async function toggleFullscreen(): Promise<boolean> {
  if (!isFullscreenSupported()) return false;
  const doc = fullscreenDoc();
  const root = document.documentElement as FullscreenElement;

  try {
    if (isFullscreen()) {
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      else if (doc.msExitFullscreen) await doc.msExitFullscreen();
    } else if (root.requestFullscreen) {
      await root.requestFullscreen({ navigationUI: 'hide' });
    } else if (root.webkitRequestFullscreen) {
      await root.webkitRequestFullscreen();
    } else if (root.msRequestFullscreen) {
      await root.msRequestFullscreen();
    }
  } catch {
    // A denied request (iOS, gesture rules, iframe policy) just leaves the page
    // as it is. The caller re-syncs with isFullscreen().
  }

  return isFullscreen();
}

/** Calls back on every fullscreen change and on orientation changes. */
export function subscribeFullscreen(cb: (active: boolean) => void): () => void {
  const handler = (): void => cb(isFullscreen());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler as EventListener);
  document.addEventListener('MSFullscreenChange', handler as EventListener);
  window.addEventListener('orientationchange', handler);
  window.addEventListener('resize', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler as EventListener);
    document.removeEventListener('MSFullscreenChange', handler as EventListener);
    window.removeEventListener('orientationchange', handler);
    window.removeEventListener('resize', handler);
  };
}
