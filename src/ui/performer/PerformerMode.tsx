import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, RotateCcw, SlidersHorizontal, X, Map as MapIcon, Shirt, Camera, Circle, Square, Play, Pause, SkipForward, Moon, ArrowUpCircle, DoorOpen, Undo2, Save, Trash2, Footprints } from 'lucide-react';
import { Viewport } from '../../three/Viewport';
import { ErrorBoundary, Modal, Seg, Toggle, PromptModal } from '../components';
import { useProject } from '../../state/projectStore';
import { useShow } from '../../state/showStore';
import { useUI, toast } from '../../state/uiStore';
import { player, input, usePerformer, doAction, defaultPerformer, preferredCam, rememberCam, type CamMode, type Action } from '../../performer/state';
import { exitPerformer, goOnStage, goBackstage, toArenaFloor, teleportRoom, teleportStage } from '../../performer/flow';
import { inRect, ROOMS, type RoomId } from '../../data/backstage';
import { show } from '../showControl';
import { VISUAL_PRESETS } from '../../data/visuals';
import { startRecording, stopRecording, screenshot, canRecord } from '../../performer/recorder';
import { saveBlob, uid, dataUrlToBlob } from '../../util/misc';
import type { AvatarLook, HairStyle, TopStyle, BottomStyle } from '../../types';
import { manualSave } from '../editor/Chrome';
import { perform, leadCrowd, interact, challenges, useGig, gig, CROWD_COOLDOWN } from '../../performer/gig';
import { Trophy } from 'lucide-react';
import { MoveZone, LookZone } from '../controls/TouchControls';
import { useCareer } from '../../life/careerStore';
import { useMoveKeys } from '../controls/useMoveKeys';
import { useGamepad, usePadConnected, PadKey, cycle, toggleSettings } from '../controls/Gamepad';
import { RotateHint } from '../controls/RotateHint';
import { STAGE_LOOKS, matchStage } from '../../data/stageLooks';
import { ScrollSeg } from '../controls/ScrollSeg';

export const SKINS = ['#f2d0b5', '#e0b08a', '#c68a5e', '#9a6340', '#6b4128', '#3f2617'];
export const HAIRS: HairStyle[] = ['short', 'buzz', 'long', 'curly', 'braids', 'bun', 'bald'];
export const TOPS: TopStyle[] = ['tee', 'hoodie', 'jacket', 'tank', 'suit', 'jersey'];
export const BOTTOMS: BottomStyle[] = ['jeans', 'cargo', 'shorts', 'skirt', 'suit'];
export const COLORS = ['#111111', '#f2f2f2', '#d9a740', '#c0c0c0', '#ff2a4a', '#ff7a1a', '#ffc21a', '#3ddc84', '#1ae0ff', '#2a7bff', '#8a2aff', '#ff2ad4', '#5a3a24', '#20283a'];

export function Swatches({ value, list, onChange }: { value: string; list: string[]; onChange: (c: string) => void }) {
  return (
    <div className="swatches" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(36px, 1fr))' }}>
      {list.map((c) => (
        <div key={c} className={`swatch ${c === value ? 'on' : ''}`} style={{ background: c, minHeight: 36 }} onClick={() => onChange(c)} />
      ))}
    </div>
  );
}

function Wardrobe() {
  const perf = useProject((s) => s.project?.performer) ?? defaultPerformer();
  const set = usePerformer((s) => s.set);
  const [naming, setNaming] = useState(false);
  const look = perf.look;
  const upd = (patch: Partial<AvatarLook>) => useProject.getState().mutate((p) => ({ ...p, performer: { ...(p.performer ?? defaultPerformer()), look: { ...look, ...patch } } }), { key: 'wardrobe' });
  const label = (s: string) => s[0].toUpperCase() + s.slice(1);
  return (
    <div className="panel right-panel" style={{ zIndex: 40 }}>
      <div className="panel-head">
        <div className="panel-title">Wardrobe</div>
        <button className="icon-btn" onClick={() => set({ wardrobe: false, cam: preferredCam() })} aria-label="Close">
          <X size={22} />
        </button>
      </div>
      <div className="panel-body">
        <div className="hint" style={{ marginBottom: 10 }}>Your performer is an original avatar. Changes save with the project.</div>
        <div className="section-title">Outfits</div>
        <div className="row wrap">
          {perf.outfits.map((o) => (
            <button key={o.id} className="btn small" onClick={() => upd(o.look)}>{o.name}</button>
          ))}
          <button className="btn small" onClick={() => setNaming(true)}><Save size={14} /> Save outfit</button>
        </div>
        <div className="section-title">Stage looks</div>
        <div className="row wrap">
          {STAGE_LOOKS.map((l) => <button key={l.id} className="btn small" onClick={() => upd(l.look)}>{l.name}</button>)}
          <button className="btn small primary" onClick={() => upd(matchStage(look, useProject.getState().project))}>Match stage colours</button>
          </div>
        <div className="section-title">Body</div>
        <Seg value={look.body ?? 'male'} onChange={(v) => upd({ body: v as 'male' | 'female' })} options={[{ v: 'male', label: 'Masculine' }, { v: 'female', label: 'Feminine' }]} />
        <div className="section-title">Skin</div>
        <Swatches value={look.skin} list={SKINS} onChange={(c) => upd({ skin: c })} />
        <div className="section-title">Hair</div>
        <div className="row wrap">{HAIRS.map((h) => <button key={h} className={`btn small ${look.hair === h ? 'active' : ''}`} onClick={() => upd({ hair: h })}>{label(h)}</button>)}</div>
        <div style={{ height: 8 }} />
        <Swatches value={look.hairColor} list={['#1a1410', '#4a2e1a', '#a0703c', '#e8d08a', '#f2f2f2', '#ff2a4a', '#2a7bff', '#ff2ad4', '#3ddc84']} onChange={(c) => upd({ hairColor: c })} />
        <div className="section-title">Top</div>
        <div className="row wrap">{TOPS.map((h) => <button key={h} className={`btn small ${look.top === h ? 'active' : ''}`} onClick={() => upd({ top: h })}>{label(h)}</button>)}</div>
        <div style={{ height: 8 }} />
        <Swatches value={look.topColor} list={COLORS} onChange={(c) => upd({ topColor: c })} />
        <div className="section-title">Bottom</div>
        <div className="row wrap">{BOTTOMS.map((h) => <button key={h} className={`btn small ${look.bottom === h ? 'active' : ''}`} onClick={() => upd({ bottom: h })}>{label(h)}</button>)}</div>
        <div style={{ height: 8 }} />
        <Swatches value={look.bottomColor} list={COLORS} onChange={(c) => upd({ bottomColor: c })} />
        <div className="section-title">Shoes</div>
        <Swatches value={look.shoes} list={COLORS} onChange={(c) => upd({ shoes: c })} />
        <div className="section-title">Accessories</div>
        <Toggle label="Sunglasses" value={look.glasses} onChange={(v) => upd({ glasses: v })} />
        {(look.body ?? 'male') === 'male' && <Toggle label="Beard" value={!!look.beard} onChange={(v) => upd({ beard: v })} />}
        <Toggle label="Gold chain" value={look.chain} onChange={(v) => upd({ chain: v })} />
        <Toggle label="Cap" value={look.cap} onChange={(v) => upd({ cap: v })} />
        <Toggle label="Gloves" value={look.gloves} onChange={(v) => upd({ gloves: v })} />
        <div className="section-title">Height</div>
        <Seg value={String(look.height)} onChange={(v) => upd({ height: parseFloat(v) })} options={[['0.92', 'Shorter'], ['1', 'Average'], ['1.08', 'Taller']].map(([v, l]) => ({ v, label: l }))} />
      </div>
      {naming && (
        <PromptModal
          title="Name this outfit"
          initial={`Outfit ${perf.outfits.length + 1}`}
          onClose={() => setNaming(false)}
          onDone={(name) => {
            useProject.getState().mutate((p) => {
              const pf = p.performer ?? defaultPerformer();
              return { ...p, performer: { ...pf, outfits: [...pf.outfits, { id: uid('fit'), name, look: { ...pf.look } }] } };
            });
            setNaming(false);
            toast('Outfit saved', 'success');
          }}
        />
      )}
    </div>
  );
}

/** The map is drawn wider than the real building so room names fit at a readable size. */
const MAP_SX = 1.7;
/** Short room name, split over at most two lines. */
function mapLabel(name: string) {
  const n = name.replace('Artist ', '').replace(' & Storage', '');
  if (n.length <= 12) return [n];
  const cut = n.lastIndexOf(' ');
  return cut < 0 ? [n] : [n.slice(0, cut), n.slice(cut + 1)];
}

function MapModal() {
  const set = usePerformer((s) => s.set);
  const onStage = usePerformer((s) => s.onStage);
  const xs = ROOMS.flatMap((r) => [r.rect.x0, r.rect.x1]);
  const zs = ROOMS.flatMap((r) => [r.rect.z0, r.rect.z1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs) + 6;
  const W = x1 - x0, H = z1 - z0;
  const [, force] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => force((n) => n + 1), 300);
    return () => window.clearInterval(t);
  }, []);
  const back = player.pos.y < -3;
  return (
    <Modal title="Venue map" wide onClose={() => set({ map: false })}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
        <svg viewBox={`${(x0 - 1) * MAP_SX} ${z0 - 1} ${(W + 2) * MAP_SX} ${H + 2}`} style={{ width: '100%', background: '#0d0e11', borderRadius: 12, maxHeight: '64vh' }}>
          {ROOMS.map((r) => {
            const hall = r.id === 'corridor' || r.id === 'tunnel';
            const here = back && !hall && inRect(r.rect, player.pos.x, player.pos.z);
            return (
              <rect key={r.id} x={r.rect.x0 * MAP_SX} y={r.rect.z0} width={(r.rect.x1 - r.rect.x0) * MAP_SX} height={r.rect.z1 - r.rect.z0} fill={here ? '#2f5f94' : hall ? '#22252b' : '#2c3340'} stroke={here ? '#8cc4ff' : '#4a5262'} strokeWidth={here ? 0.35 : 0.2} style={{ cursor: hall ? undefined : 'pointer' }} onClick={() => !hall && teleportRoom(r.id as RoomId)} />
            );
          })}
          <rect x={-12 * MAP_SX} y={-1} width={24 * MAP_SX} height={6} fill={onStage ? '#2f5f94' : '#1d2a40'} stroke="#4da3ff" strokeWidth={0.2} style={{ cursor: 'pointer' }} onClick={() => teleportStage('stage')} />
          {/* a named room lights up instead; the dot is for the hallways, where it can't cover a name */}
          {back && !ROOMS.some((r) => r.id !== 'corridor' && r.id !== 'tunnel' && inRect(r.rect, player.pos.x, player.pos.z)) && <circle cx={player.pos.x * MAP_SX} cy={player.pos.z} r={1.1} fill="#ff3b4e" stroke="#fff" strokeWidth={0.3} />}
          <g fontSize={2} fontWeight={600} fill="#eef2f8" stroke="#14171d" strokeWidth={0.5} textAnchor="middle" style={{ paintOrder: 'stroke', pointerEvents: 'none' }}>
            {ROOMS.filter((r) => r.id !== 'corridor' && r.id !== 'tunnel').map((r) => {
              const lines = mapLabel(r.name);
              const x = ((r.rect.x0 + r.rect.x1) / 2) * MAP_SX, y = (r.rect.z0 + r.rect.z1) / 2 + 0.7 - (lines.length - 1) * 1.15;
              return <text key={r.id}>{lines.map((l, i) => <tspan key={l} x={x} y={y + i * 2.3}>{l}</tspan>)}</text>;
            })}
            <text x={0} y={2.7} fill="#9fd0ff">STAGE (above)</text>
          </g>
        </svg>
        <div>
          <div className="section-title">Backstage</div>
          <div className="grid-2">
            {ROOMS.filter((r) => r.id !== 'corridor' && r.id !== 'tunnel').map((r) => (
              <button key={r.id} className="btn small" onClick={() => teleportRoom(r.id as RoomId)}>{r.name}</button>
            ))}
          </div>
          <div className="section-title">Arena</div>
          <div className="grid-2">
            <button className="btn small" onClick={() => { teleportRoom('tunnel'); set({ map: false }); }}>Performer Tunnel</button>
            <button className="btn small" onClick={() => teleportStage('stage')}>Main Stage</button>
            <button className="btn small" onClick={() => teleportStage('runway')}>Runway / B-Stage</button>
            <button className="btn small" onClick={toArenaFloor}>Arena Floor</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** Crowd-lead buttons with a visible cooldown (dimmed + refilling bar). */
function CrowdStrip() {
  useGig((s) => s.tick);
  const [, force] = useState(0);
  const now = performance.now() / 1000;
  const cooling = Object.values(gig.cooldown).some((t) => t > now);
  useEffect(() => {
    if (!cooling) return;
    const t = window.setInterval(() => force((n) => n + 1), 150);
    return () => window.clearInterval(t);
  }, [cooling]);
  return (
    <div className="crowd-strip">
      {([
        ['handsUp', '🙌', 'Hands up'],
        ['sing', '🎤', 'Sing along'],
        ['wave', '🌊', 'Wave'],
        ['phones', '📱', 'Phones up'],
        ['clap', '👏', 'Clap'],
      ] as const).map(([k, icon, label]) => {
        const left = Math.max(0, (gig.cooldown[k] ?? 0) - now);
        const ready = left <= 0;
        return (
          <button key={k} className={`crowd-btn ${ready ? '' : 'cooling'}`} aria-label={ready ? label : `${label} (ready in ${Math.ceil(left)} s)`} onPointerDown={(e) => { e.stopPropagation(); const r = leadCrowd(k); toast(r.msg, r.ok ? 'success' : 'info'); force((n) => n + 1); }}>
            <span style={{ fontSize: 22 }}>{icon}</span>
            <span>{label}</span>
            {!ready && <span className="cool-bar" style={{ width: `${(1 - left / CROWD_COOLDOWN) * 100}%` }} />}
          </button>
        );
      })}
    </div>
  );
}

const CHALLENGES_KEY = 'cs3d-challenges-open';

function Challenges() {
  useGig((s) => s.tick);
  // open by default where there's room, then however the player last left it
  const [open, setOpen] = useState(() => {
    try {
      const v = localStorage.getItem(CHALLENGES_KEY);
      if (v) return v === '1';
    } catch {
      /* storage unavailable */
    }
    return window.innerWidth > 900;
  });
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(CHALLENGES_KEY, open ? '0' : '1');
    } catch {
      /* storage unavailable */
    }
  };
  const list = challenges();
  const done = list.filter((c) => c.progress >= 1).length;
  return (
    <div className="challenges">
      <button className="btn small" onClick={toggle} aria-expanded={open}><Trophy size={15} /> Challenges {done}/{list.length} {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</button>
      {open && (
        <div className="challenge-list">
          {list.map((c) => (
            <div key={c.id} className={`challenge ${c.progress >= 1 ? 'done' : ''}`}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <span>{c.progress >= 1 ? '✓ ' : ''}{c.label}</span>
                <span className="hint">{c.detail}</span>
              </div>
              <div className="progress" style={{ height: 4, marginTop: 4 }}><div style={{ width: `${c.progress * 100}%` }} /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PerformerMode() {
  const project = useProject((s) => s.project);
  const pu = usePerformer();
  const s = useShow();
  const [drawer, setDrawer] = useState<'none' | 'show' | 'visuals' | 'fx'>('none');
  const [clip, setClip] = useState<{ url: string; blob: Blob } | null>(null);
  const [run, setRun] = useState(false);
  const [hud, setHud] = useState(true);
  const pad = usePadConnected();
  // a stray tap on Exit mid-show would end (and in Career, score) the gig — ask first once you've really performed
  const [confirmExit, setConfirmExit] = useState(false);
  const requestExit = () => {
    if (usePerformer.getState().recording) {
      // leaving now would throw the video away: finish it first so it can be saved
      stopRecording();
      return toast('Recording stopped. Save your clip, then tap Exit again');
    }
    if (gig.stageTime > 10) setConfirmExit(true);
    else exitPerformer();
  };
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stopRecording(); // left some other way: never leave a recorder running
    };
  }, []);
  // the top bar wraps to two rows on narrower iPads: keep the challenge list below whatever height it ends up
  const topRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = topRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => el.parentElement?.style.setProperty('--perf-top-h', `${Math.ceil(el.getBoundingClientRect().height)}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useGamepad((btn) => {
    const ui = usePerformer.getState();
    if (btn === 'a') {
      if (ui.nearLift && ui.entrance === 'none') goOnStage();
      else input.jump = true;
    } else if (btn === 'x') perform('dance');
    else if (btn === 'y') perform('wave');
    else if (btn === 'b') perform('point');
    else if (btn === 'left') player.camYaw += 0.7;
    else if (btn === 'right') player.camYaw -= 0.7;
    else if (btn === 'menu') toggleSettings();
    else if (btn === 'view') setHud((h) => !h);
    else if (btn === 'up' || btn === 'down') {
      const cam = cycle(cams, ui.cam, btn === 'down' ? 1 : -1);
      ui.set({ cam, wardrobe: false });
      rememberCam(cam);
    }
  });

  useEffect(() => {
    input.run = run;
  }, [run]);

  // keyboard: WASD / arrows, Shift run, Space jump, 1-5 actions, V camera, Q/E look
  useMoveKeys(run, (k, repeat) => {
    if (k === 'q') input.lookDX -= 40;
    if (k === 'e') input.lookDX += 40;
    if (repeat) return; // holding a key down does one jump / move, not a stream of them
    if (k === ' ') input.jump = true;
    const acts: Record<string, Action> = { '1': 'dance', '2': 'wave', '3': 'handsUp', '4': 'point', '5': 'bow' };
    if (acts[k]) perform(acts[k]);
    if (k === 'v') usePerformer.getState().set({ cam: usePerformer.getState().cam === 'first' ? 'third' : 'first' });
  });

  if (!project) return null;

  const toggleRec = () => {
    if (pu.recording) return stopRecording();
    const ok = startRecording((blob) => {
      usePerformer.getState().set({ recording: false });
      if (!alive.current) return;
      if (blob) setClip({ blob, url: URL.createObjectURL(blob) });
      else toast('Nothing was recorded', 'error');
    });
    if (!ok) return toast('Recording is not supported in this browser', 'error');
    pu.set({ recording: true });
    toast('Recording… tap ■ to stop');
  };
  const snap = async () => {
    const url = screenshot();
    if (!url) return toast('Screenshot failed', 'error');
    const blob = dataUrlToBlob(url);
    try {
      const ok = await saveBlob(`concert-${Date.now()}.png`, blob);
      if (ok) toast('Screenshot ready', 'success');
    } catch (e) {
      toast(`Could not save: ${(e as Error).message}`, 'error');
    }
  };
  const cams: { v: CamMode; label: string }[] = [
    { v: 'third', label: '3rd' },
    { v: 'first', label: '1st' },
    { v: 'follow', label: 'Follow' },
    { v: 'rear', label: 'Rear' },
    { v: 'side', label: 'Side' },
    { v: 'crowd', label: 'Crowd' },
    { v: 'phone', label: 'Phone' },
    { v: 'broadcast', label: 'Broadcast' },
    { v: 'drone', label: 'Drone' },
    { v: 'stagefront', label: 'Front' },
    { v: 'auto', label: 'Auto' },
  ];
  const PAD_KEYS: Partial<Record<Action, string>> = { dance: 'X', wave: 'Y', point: 'B' };
  const act = (a: Action, label: string) => (
    <button className={`act-btn ${player.action === a ? 'on' : ''}`} onPointerDown={(e) => { e.stopPropagation(); if (player.action === a && (a === 'dance' || a === 'handsUp')) doAction('none'); else perform(a); }}>
      {PAD_KEYS[a] && <PadKey k={PAD_KEYS[a]!} show={pad} />}
      {label}
    </button>
  );

  return (
    <div className={`fill ${hud ? '' : 'hud-off'} ${pu.wardrobe ? 'dressing' : ''}`}>
      <ErrorBoundary label="Performer view">
        <Viewport mode="performer" arenaId={project.arenaId} />
      </ErrorBoundary>
      <LookZone />
      <div className="perf-top perf-top-row" ref={topRef}>
        <button className="btn" onClick={requestExit} aria-label="Exit performer mode"><X size={18} /> Exit</button>
        <div className="badge" style={{ fontSize: 13, padding: '8px 12px' }}>📍 {pu.location}</div>
        <span className="spacer" />
        <ScrollSeg className="view-seg">
          {cams.map((c) => (
            <button key={c.v} className={pu.cam === c.v ? 'on' : ''} onClick={() => { pu.set({ cam: c.v, wardrobe: false }); rememberCam(c.v); }}>{c.label}</button>
          ))}
        </ScrollSeg>
        <button className="icon-btn boxed" onClick={() => pu.set({ map: true })} aria-label="Map"><MapIcon size={20} /></button>
        <button className="icon-btn boxed" onClick={() => pu.set({ wardrobe: !pu.wardrobe, cam: pu.wardrobe ? preferredCam() : 'wardrobe' })} aria-label="Wardrobe"><Shirt size={20} /></button>
        <button className="icon-btn boxed" onClick={snap} aria-label="Screenshot"><Camera size={20} /></button>
        {canRecord() !== false && (
          <button className={`icon-btn boxed ${pu.recording ? 'active' : ''}`} onClick={toggleRec} aria-label={pu.recording ? 'Stop recording' : 'Record'}>
            {pu.recording ? <Square size={18} fill="#ff3b4e" color="#ff3b4e" /> : <Circle size={18} fill="#ff3b4e" color="#ff3b4e" />}
          </button>
        )}
        <button className="icon-btn boxed" onClick={manualSave} aria-label="Save" data-tut="save-perf"><Save size={20} /></button>
        <button className="icon-btn boxed" onClick={() => useUI.getState().set({ settingsOpen: true })} aria-label="Controls & settings"><SlidersHorizontal size={20} /></button>
        <button className="icon-btn boxed" onClick={() => setHud(false)} aria-label="Hide controls"><EyeOff size={20} /></button>
      </div>

      {!pu.wardrobe && <MoveZone />}
      {!pu.wardrobe && <RotateHint />}
      {confirmExit && (
        <Modal
          title="End the show?"
          onClose={() => setConfirmExit(false)}
          footer={
            <>
              <button className="btn" onClick={() => setConfirmExit(false)}>Keep performing</button>
              <button className="btn primary" onClick={() => { setConfirmExit(false); exitPerformer(); }}>End show</button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            You've been on stage for {Math.floor(gig.stageTime / 60)}:{String(Math.floor(gig.stageTime % 60)).padStart(2, '0')}. Ending now finishes the show
            {useCareer.getState().live ? ' and scores it for your career.' : ' and shows your report.'}
          </p>
        </Modal>
      )}

      {!hud && (
        <button className="hud-show" onClick={() => setHud(true)} aria-label="Show controls">
          <Eye size={18} /> Controls
        </button>
      )}

      <div className="act-grid">
        <button className="act-btn big" onPointerDown={(e) => { e.stopPropagation(); input.jump = true; }}><PadKey k="A" show={pad} />JUMP</button>
        {act('dance', 'DANCE')}
        {act('wave', 'WAVE')}
        {act('handsUp', 'HANDS UP')}
        {act('point', 'POINT')}
        {act('pose', 'POSE')}
        {act('bow', 'BOW')}
        <button className={`act-btn ${run ? 'on' : ''}`} onPointerDown={(e) => { e.stopPropagation(); setRun(!run); }}>{pad ? <PadKey k="RB" show /> : <Footprints size={16} />} RUN</button>
        <button className="act-btn" onPointerDown={(e) => { e.stopPropagation(); player.camYaw += Math.PI; player.yaw += Math.PI; }}><RotateCcw size={16} /> TURN</button>
      </div>

      {/* lead the crowd */}
      {pu.onStage && pu.entrance === 'none' && (
        <CrowdStrip />
      )}
      {pu.edge && pu.onStage && pu.entrance === 'none' && (
        <div className="interact-strip">
          <div className="badge" style={{ alignSelf: 'center' }}>Front row</div>
          {([
            ['highfive', '✋ High-five'],
            ['selfie', '🤳 Selfie'],
            ['sign', '🪧 Read a sign'],
          ] as const).map(([k, label]) => (
            <button key={k} className="btn primary" style={{ minHeight: 54 }} onPointerDown={(e) => { e.stopPropagation(); toast(interact(k), 'success'); }}>{label}</button>
          ))}
        </div>
      )}
      <Challenges />
      {pu.cam === 'phone' && <div className="phone-frame"><span>● REC 0:{String(Math.floor(Date.now() / 1000) % 60).padStart(2, '0')}</span></div>}

      {/* contextual action */}
      <div className="perf-cta">
        {pu.nearLift && pu.entrance === 'none' && (
          <button className="btn live" style={{ minHeight: 64, fontSize: 18, padding: '0 28px' }} onClick={goOnStage}>
            <ArrowUpCircle size={22} /> GO ON STAGE
          </button>
        )}
        {pu.nearArenaDoor && pu.entrance === 'none' && (
          <button className="btn primary" style={{ minHeight: 56 }} onClick={toArenaFloor}>
            <DoorOpen size={20} /> Enter arena floor
          </button>
        )}
        {pu.location === 'Artist Dressing Room' && !pu.wardrobe && <div className="float-hint" style={{ position: 'static', transform: 'none' }}>Tap 👕 to dress your artist, then walk to the Performer Tunnel → stage lift</div>}
      </div>

      {/* show controls while performing */}
      {(pu.onStage || player.pos.y > -3) && (
        <div className="perf-show">
          <div className="row" style={{ gap: 6 }}>
            <button className="icon-btn boxed" onClick={() => show.toggle(true)} aria-label={s.playing ? 'Pause' : 'Play'}>{s.playing ? <Pause size={20} /> : <Play size={20} />}</button>
            <button className="icon-btn boxed" onClick={() => show.next()} aria-label="Next cue"><SkipForward size={20} /></button>
            <button className={`icon-btn boxed ${s.blackout ? 'active' : ''}`} onClick={() => s.set({ blackout: !s.blackout })} aria-label="Blackout"><Moon size={20} /></button>
            <button className={`btn small ${drawer === 'show' ? 'active' : ''}`} onClick={() => setDrawer(drawer === 'show' ? 'none' : 'show')}>Scenes</button>
            <button className={`btn small ${drawer === 'visuals' ? 'active' : ''}`} onClick={() => setDrawer(drawer === 'visuals' ? 'none' : 'visuals')}>Screens</button>
            <button className={`btn small ${drawer === 'fx' ? 'active' : ''}`} onClick={() => setDrawer(drawer === 'fx' ? 'none' : 'fx')}>FX</button>
            <button className="btn small" onClick={goBackstage}><Undo2 size={14} /> Backstage</button>
          </div>
          {drawer !== 'none' && (
            <div className="pad-row" style={{ padding: '8px 0 0' }}>
              {drawer === 'show' && project.scenes.map((sc) => <button key={sc.id} className={`pad ${s.activeSceneId === sc.id ? 'on' : ''}`} style={{ minWidth: 100, minHeight: 60 }} onClick={() => s.activateScene(sc)}>{sc.name}</button>)}
              {drawer === 'visuals' && VISUAL_PRESETS.map((v) => <button key={v.name} className="pad" style={{ minWidth: 100, minHeight: 60, borderBottom: `4px solid ${v.color1}` }} onClick={() => s.set({ liveVisual: v })}>{v.name}</button>)}
              {drawer === 'fx' && (
                <>
                  <button className="pad" style={{ minWidth: 100, minHeight: 60 }} onClick={() => s.trigger('pyro')}>PYRO</button>
                  <button className="pad" style={{ minWidth: 100, minHeight: 60 }} onClick={() => s.trigger('confetti')}>CONFETTI</button>
                  <button className="pad" style={{ minWidth: 100, minHeight: 60 }} onClick={() => s.trigger('streamers')}>STREAMERS</button>
                  <button className="pad" style={{ minWidth: 100, minHeight: 60 }} onClick={() => s.trigger('sparks')}>SPARKS</button>
                  <button className="pad" style={{ minWidth: 100, minHeight: 60 }} onClick={() => s.trigger('fireworks')}>FIREWORKS</button>
                  <button className="pad" style={{ minWidth: 100, minHeight: 60 }} onClick={() => s.trigger('smoke')}>CO₂</button>
                  <button className="pad" style={{ minWidth: 100, minHeight: 60 }} onClick={() => s.trigger('flash')}>FLASH</button>
                  <button className={`pad ${s.phoneLights ? 'on' : ''}`} style={{ minWidth: 100, minHeight: 60 }} onClick={() => s.set({ phoneLights: !s.phoneLights })}>PHONE LIGHTS</button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div className="hype">
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em' }}>CROWD</div>
        <div className="hype-bar"><div style={{ height: `${Math.round(Math.min(1, s.hype) * 100)}%` }} /></div>
      </div>

      {pu.recording && <div className="rec-dot">● REC</div>}
      <div className="fade-overlay" style={{ opacity: pu.fade, pointerEvents: pu.fade > 0.5 ? 'auto' : 'none' }} />
      {pu.wardrobe && <Wardrobe />}
      {pu.map && <MapModal />}
      {clip && (
        <Modal
          title="Your concert clip"
          onClose={() => { URL.revokeObjectURL(clip.url); setClip(null); }}
          footer={
            <>
              <button className="btn" onClick={() => { URL.revokeObjectURL(clip.url); setClip(null); }}><Trash2 size={16} /> Discard</button>
              <button className="btn primary" onClick={async () => {
                const ext = clip.blob.type.includes('mp4') ? 'mp4' : 'webm';
                try {
                  if (await saveBlob(`concert-clip-${Date.now()}.${ext}`, clip.blob)) toast('Clip ready to save', 'success');
                } catch (e) {
                  toast(`Could not save: ${(e as Error).message}`, 'error');
                }
              }}><Save size={16} /> Save video</button>
            </>
          }
        >
          <video src={clip.url} controls playsInline autoPlay style={{ width: '100%', borderRadius: 12, background: '#000' }} />
        </Modal>
      )}
    </div>
  );
}

export { useUI };
