import { useEffect } from 'react';

type Sentinel = { released: boolean; release: () => Promise<void> };
type WakeNav = Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } };

/**
 * Keeps the iPad screen from dimming/locking while `active` (Screen Wake Lock API, Safari 16.4+).
 * The browser drops the lock whenever the page is hidden, so it's re-requested on return.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const nav = navigator as WakeNav;
    if (!active || !nav.wakeLock) return;
    let lock: Sentinel | null = null;
    let alive = true;
    const grab = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const l = await nav.wakeLock!.request('screen');
        if (alive) lock = l;
        else l.release().catch(() => {});
      } catch {
        /* denied (e.g. low power mode) — nothing to do */
      }
    };
    grab();
    document.addEventListener('visibilitychange', grab);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', grab);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
