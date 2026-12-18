import { useEffect, useState } from 'react';
import { RotateCw, X } from 'lucide-react';

const KEY = 'cs3d-rotate-hint-dismissed';

/** Gentle hint shown only in portrait: the play controls are laid out for landscape. */
export function RotateHint() {
  const query = '(orientation: portrait)';
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(query).matches);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setPortrait(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  if (!portrait || dismissed) return null;
  const close = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* storage unavailable */
    }
  };
  return (
    <div className="rotate-hint" role="status">
      <RotateCw size={20} className="rotate-hint-icon" />
      <span>Turn your iPad sideways for the best controls</span>
      <button className="icon-btn" onClick={close} aria-label="Dismiss hint">
        <X size={18} />
      </button>
    </div>
  );
}
