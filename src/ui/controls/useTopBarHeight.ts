import { useEffect, useRef } from 'react';

/**
 * The top bar wraps to two rows on narrower iPads. Publishes its height to the parent
 * as --perf-top-h, so whatever sits underneath can stay below it.
 */
export function useTopBarHeight() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => el.parentElement?.style.setProperty('--perf-top-h', `${Math.ceil(el.getBoundingClientRect().height)}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return ref;
}
