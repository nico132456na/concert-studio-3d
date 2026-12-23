import { useEffect, useRef, type HTMLAttributes } from 'react';

/**
 * Horizontally scrolling segmented bar (camera pickers, panel tabs). Fades whichever edge has more options past it, so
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
      const left = on.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
      if (left < el.scrollLeft + pad) el.scrollLeft = Math.max(0, left - pad);
      else if (left + on.offsetWidth > el.scrollLeft + el.clientWidth - pad) el.scrollLeft = left + on.offsetWidth - el.clientWidth + pad;
      update();
    };
    reveal();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    const mo = new MutationObserver((list) => {
      // our own fade classes change while swiping; reacting to those would yank the bar back under the finger
      if (list.some((m) => m.type === 'childList' || m.target !== el)) reveal();
    });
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
