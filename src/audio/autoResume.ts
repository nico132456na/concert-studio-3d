/**
 * Keeps an AudioContext in step with the app: paused in the background, running in the foreground.
 * iPad Safari interrupts audio (calls, Siri, app switching) and often refuses to resume it outside a user
 * gesture, so if it isn't running, the next touch/click/key press tries again.
 */
export function autoResume(get: () => AudioContext | null) {
  if (typeof document === 'undefined') return;
  const resume = () => {
    const ctx = get();
    // Safari also has a non-standard 'interrupted' state, so compare against 'running'
    if (!ctx || document.visibilityState === 'hidden' || ctx.state === 'running' || ctx.state === 'closed') return;
    ctx.resume().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') get()?.suspend().catch(() => {});
    else resume();
  });
  // capture phase: the on-screen controls stop propagation
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(type, resume, { capture: true, passive: true });
}
