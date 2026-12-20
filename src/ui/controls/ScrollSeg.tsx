import { useEffect, useRef, type HTMLAttributes } from 'react';

/**
 * Horizontally scrolling segmented bar (camera pickers). Fades whichever edge has more options past it, so
 * it's obvious on iPad that the bar can be swiped, and keeps the selected (`.on`) button scrolled into view.
 */
export function ScrollSeg({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      el.classList.toggle('more-l', el.scrollLeft > 2);
      el.classList.toggle('more-r', el.scrollLeft < max - 2);
    };
    // bring the selected option into view whenever the selection changes
    const reveal = () => {
      const on = el.querySelector<HTMLElement>(':scope > .on');
      if (!on) return update();
      const pad = 28;
      if (on.offsetLeft < el.scrollLeft + pad) el.scrollLeft = Math.max(0, on.offsetLeft - pad);
      else if (on.offsetLeft + on.offsetWidth > el.scrollLeft + el.clientWidth - pad) el.scrollLeft = on.offsetLeft + on.offsetWidth - el.clientWidth + pad;
      update();
    };
    reveal();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    const mo = new MutationObserver(reveal);
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
    return () => {
      el.removeEventListener('scroll', update);
      ro?.disconnect();
      mo.disconnect();
    };
  }, []);
  return (
    <div ref={ref} className={className} {...rest}>
      {children}
    </div>
  );
}
