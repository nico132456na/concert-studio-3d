import { useEffect, useRef } from 'react';
import { input } from '../../performer/state';
import { useUI } from '../../state/uiStore';

const MOVE = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift']);

/**
 * Hardware keyboard movement (iPad Magic Keyboard, PC): WASD / arrows to move, Shift to run. Other keys go to
 * `onKey`. Held keys are let go whenever their keyup could get lost - switching apps (⌘-Tab), pressing ⌘ (which
 * swallows keyups on Apple keyboards) or opening Settings - so the artist can't be left walking.
 */
export function useMoveKeys(run: boolean, onKey: (key: string, repeat: boolean) => void) {
  const cb = useRef(onKey);
  cb.current = onKey;
  useEffect(() => {
    const keys = new Set<string>();
    const apply = () => {
      input.moveY = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
      input.moveX = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      input.run = keys.has('shift') || run;
    };
    const release = () => {
      if (!keys.size) return; // nothing held here: leave touch / controller input alone
      keys.clear();
      apply();
    };
    const down = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement)?.tagName ?? '')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return release(); // system / browser shortcut
      if (useUI.getState().settingsOpen) return;
      const k = e.key.toLowerCase();
      if (!MOVE.has(k)) return cb.current(k, e.repeat);
      keys.add(k);
      apply();
    };
    const up = (e: KeyboardEvent) => {
      if (keys.delete(e.key.toLowerCase())) apply();
    };
    const onVis = () => document.visibilityState === 'hidden' && release();
    const unsub = useUI.subscribe((s) => s.settingsOpen && release());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      release();
      unsub();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [run]);
}
