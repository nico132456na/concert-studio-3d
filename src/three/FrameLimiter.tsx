import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useSettings } from '../state/settingsStore';
import { usePageVisible } from '../util/pageVisible';

/** Canvas frame loop: normal when allowed, 30 fps in Battery saver, stopped while the page is hidden. */
export function useFrameloop(): 'always' | 'never' {
  const visible = usePageVisible();
  const saver = useSettings((s) => s.batterySaver);
  return visible && !saver ? 'always' : 'never';
}

/** Drives a "never" frameloop at a capped rate (Battery saver). Renders nothing. */
export function FrameLimiter({ fps = 30 }: { fps?: number }) {
  const advance = useThree((s) => s.advance);
  const visible = usePageVisible();
  const saver = useSettings((s) => s.batterySaver);
  useEffect(() => {
    if (!saver || !visible) return;
    let raf = 0;
    let last = 0;
    const start = performance.now();
    const step = 1000 / fps;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < step - 2) return;
      last = now;
      advance((now - start) / 1000);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [saver, visible, fps, advance]);
  return null;
}
