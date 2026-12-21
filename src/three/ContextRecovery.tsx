import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

/**
 * iPad Safari drops WebGL contexts under memory pressure or after app switching, which leaves a black canvas
 * forever. This watches the canvas for `webglcontextlost` and remounts the <Canvas> (bumping `gen`, used in its
 * key) so a fresh renderer rebuilds the scene from the stores. Repeated losses stop auto-restarting and offer a
 * button instead, so a device that keeps failing doesn't loop.
 */
export function useContextRecovery() {
  const [gen, setGen] = useState(0);
  const [lost, setLost] = useState<'auto' | 'manual' | null>(null);
  const losses = useRef<number[]>([]);
  const timer = useRef(0);
  const detach = useRef<(() => void) | null>(null);

  const restart = useCallback(() => {
    window.clearTimeout(timer.current);
    setLost(null);
    setGen((g) => g + 1);
  }, []);

  const attach = useCallback(
    (canvas: HTMLCanvasElement) => {
      detach.current?.();
      const onLost = (e: Event) => {
        e.preventDefault(); // tell the browser we want it back
        const now = performance.now();
        losses.current = losses.current.filter((t) => now - t < 60000).concat(now);
        if (losses.current.length > 2) {
          setLost('manual');
          return;
        }
        setLost('auto');
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(restart, 1200);
      };
      const onRestored = () => restart();
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
      detach.current = () => {
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
      };
    },
    [restart],
  );

  useEffect(
    () => () => {
      detach.current?.();
      window.clearTimeout(timer.current);
    },
    [],
  );

  return { gen, lost, attach, restart };
}

export function ContextLostOverlay({ lost, onRestart }: { lost: 'auto' | 'manual' | null; onRestart: () => void }) {
  if (!lost) return null;
  return (
    <div className="ctx-lost" role="status">
      {lost === 'auto' ? (
        <span>
          <RefreshCw size={18} className="spin" /> Reloading 3D view…
        </span>
      ) : (
        <>
          <span>The iPad paused the 3D graphics to save memory.</span>
          <button className="btn primary" onClick={onRestart}>
            <RefreshCw size={16} /> Restart 3D view
          </button>
        </>
      )}
    </div>
  );
}
