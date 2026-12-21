import { useState } from 'react';
import { Share, X } from 'lucide-react';

const KEY = 'cs3d-install-hint-dismissed';

/** iPad/iPhone Safari in a normal tab (not already a Home Screen app, not embedded in another page). */
function shouldShow() {
  try {
    if (localStorage.getItem(KEY) === '1') return false;
    if (window.top !== window.self) return false;
  } catch {
    return false;
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
  const standalone = nav.standalone === true || window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches;
  // Chrome/Firefox/Edge on iOS add CriOS/FxiOS/EdgiOS; "Add to Home Screen" lives in Safari's share sheet
  const safari = /Safari/.test(nav.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(nav.userAgent);
  return ios && safari && !standalone;
}

/** One-time tip: adding the game to the Home Screen runs it full screen without Safari's toolbars. */
export function InstallHint() {
  const [show, setShow] = useState(shouldShow);
  if (!show) return null;
  const close = () => {
    setShow(false);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* storage unavailable */
    }
  };
  return (
    <div className="install-hint" role="status">
      <Share size={20} className="install-hint-icon" />
      <span>
        <b>Play full screen:</b> tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>
      </span>
      <button className="icon-btn" onClick={close} aria-label="Dismiss tip">
        <X size={18} />
      </button>
    </div>
  );
}
