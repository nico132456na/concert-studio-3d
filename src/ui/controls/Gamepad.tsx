import { useEffect, useRef, useState } from 'react';
import { input } from '../../performer/state';
import { useSettings } from '../../state/settingsStore';
import { toast, useUI } from '../../state/uiStore';

/** Standard-mapping button names we use. */
export type PadButton = 'a' | 'b' | 'x' | 'y' | 'left' | 'right' | 'up' | 'down' | 'view' | 'menu';
const BTN: Record<number, PadButton> = { 0: 'a', 1: 'b', 2: 'x', 3: 'y', 8: 'view', 9: 'menu', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };

/** Next/previous entry of a camera list, wrapping around. */
export function cycle<T>(list: { v: T }[], cur: T, dir: 1 | -1): T {
  const i = list.findIndex((c) => c.v === cur);
  return list[(i + dir + list.length) % list.length].v;
}

/** Menu button: open or close Settings (works as a pause menu). */
export function toggleSettings() {
  const ui = useUI.getState();
  ui.set({ settingsOpen: !ui.settingsOpen });
}
const DEAD = 0.18;

/**
 * Bluetooth game controller support (PlayStation, Xbox, MFi on iPad): left stick moves, right stick looks,
 * shoulders/triggers run, face buttons call `onPress`. The stick only drives movement while it's pushed,
 * so the touch joystick keeps working alongside it.
 */
export function useGamepad(onPress: (b: PadButton) => void) {
  const press = useRef(onPress);
  press.current = onPress;
  useEffect(() => {
    let raf = 0;
    let driving = false;
    let running = false;
    const was: Record<number, boolean> = {};
    const onConnect = (e: GamepadEvent) => toast(`Controller connected: ${e.gamepad?.id?.split('(')[0].trim() || 'gamepad'}`, 'success');
    window.addEventListener('gamepadconnected', onConnect);
    // let go of anything the controller was holding (touch input is left alone)
    const release = () => {
      if (driving) input.moveX = input.moveY = 0;
      if (running) input.run = false;
      driving = running = false;
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = Array.from(pads).find((p) => p && p.connected);
      // a controller that sleeps or drops out mid-push must not leave the artist walking
      if (!pad) {
        release();
        for (const k of Object.keys(was)) delete was[Number(k)];
        return;
      }
      const held = (i: number) => !!pad.buttons[i]?.pressed;
      // Settings acts as a pause menu: only the Menu button (to close it) gets through
      const paused = useUI.getState().settingsOpen;
      for (const k of Object.keys(BTN)) {
        const i = Number(k);
        const down = held(i);
        if (down && !was[i] && (!paused || BTN[i] === 'menu')) press.current(BTN[i]);
        was[i] = down;
      }
      if (paused) return release();
      const ax = (i: number) => {
        const v = pad.axes[i] ?? 0;
        return Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD);
      };
      const mx = ax(0), my = ax(1);
      if (mx || my) {
        input.moveX = mx;
        input.moveY = -my;
        driving = true;
      } else if (driving) {
        input.moveX = input.moveY = 0;
        driving = false;
      }
      const sens = useSettings.getState().lookSens;
      const inv = useSettings.getState().invertY ? -1 : 1;
      input.lookDX += ax(2) * 16 * sens;
      input.lookDY += ax(3) * 11 * sens * inv;
      const runHeld = held(4) || held(5) || held(6) || held(7);
      if (runHeld) {
        input.run = true;
        running = true;
      } else if (running) {
        input.run = false;
        running = false;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('gamepadconnected', onConnect);
      release();
    };
  }, []);
}

const anyPad = () => !!(navigator.getGamepads && Array.from(navigator.getGamepads()).some((p) => p && p.connected));

/** True while a game controller is connected (iOS only reports it after a button is pressed). */
export function usePadConnected() {
  const [on, setOn] = useState(anyPad);
  useEffect(() => {
    const check = () => setOn(anyPad());
    window.addEventListener('gamepadconnected', check);
    window.addEventListener('gamepaddisconnected', check);
    const t = window.setInterval(check, 2000);
    return () => {
      window.removeEventListener('gamepadconnected', check);
      window.removeEventListener('gamepaddisconnected', check);
      window.clearInterval(t);
    };
  }, []);
  return on;
}

/** Small controller-button badge shown on on-screen buttons while a controller is connected. */
export function PadKey({ k, show }: { k: string; show: boolean }) {
  if (!show) return null;
  return <span className="pad-key" aria-hidden="true">{k}</span>;
}
