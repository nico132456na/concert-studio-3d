import { useEffect } from 'react';
import { useProject } from '../../state/projectStore';
import { toast } from '../../state/uiStore';

/**
 * iPad convention from drawing/design apps: two-finger tap = undo, three-finger tap = redo.
 * Only quick taps on the 3D view count — any movement or a longer hold is treated as orbit/pinch/pan.
 */
export function useTapUndo() {
  useEffect(() => {
    let g: { t: number; max: number; moved: boolean; pts: Map<number, [number, number]> } | null = null;
    const onCanvas = (t: EventTarget | null) => t instanceof Element && !!t.closest('.viewport-canvas');
    const start = (e: TouchEvent) => {
      if (!g) {
        if (!onCanvas(e.target)) return;
        g = { t: performance.now(), max: 0, moved: false, pts: new Map() };
      }
      g.max = Math.max(g.max, e.touches.length);
      for (const t of Array.from(e.changedTouches)) g.pts.set(t.identifier, [t.clientX, t.clientY]);
    };
    const move = (e: TouchEvent) => {
      if (!g) return;
      for (const t of Array.from(e.changedTouches)) {
        const p = g.pts.get(t.identifier);
        if (p && Math.hypot(t.clientX - p[0], t.clientY - p[1]) > 14) g.moved = true;
      }
    };
    const end = (e: TouchEvent) => {
      if (!g || e.touches.length > 0) return;
      const { t, max, moved } = g;
      g = null;
      if (moved || performance.now() - t > 350 || max < 2 || max > 3) return;
      const ps = useProject.getState();
      if (max === 2) {
        if (!ps.past.length) return toast('Nothing to undo', 'info');
        ps.undo();
        toast('Undo', 'info');
      } else {
        if (!ps.future.length) return toast('Nothing to redo', 'info');
        ps.redo();
        toast('Redo', 'info');
      }
    };
    const cancel = () => (g = null);
    window.addEventListener('touchstart', start, { passive: true, capture: true });
    window.addEventListener('touchmove', move, { passive: true, capture: true });
    window.addEventListener('touchend', end, { passive: true, capture: true });
    window.addEventListener('touchcancel', cancel, { passive: true, capture: true });
    return () => {
      window.removeEventListener('touchstart', start, true);
      window.removeEventListener('touchmove', move, true);
      window.removeEventListener('touchend', end, true);
      window.removeEventListener('touchcancel', cancel, true);
    };
  }, []);
}
