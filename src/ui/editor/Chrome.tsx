import { useState } from 'react';
import {
  ArrowLeft, Undo2, Redo2, EyeOff, Radio, MousePointer2, Move, RotateCw, Scaling, Plus, Palette, Lightbulb, Video, Save, Layers, Shuffle, Settings, Sun, PersonStanding, X,
} from 'lucide-react';
import { useUI, type CameraPresetId, type ViewMode } from '../../state/uiStore';
import { useProject, edit } from '../../state/projectStore';
import { useSave, saveNow } from '../../storage/autosave';
import { useSettings } from '../../state/settingsStore';
import { goHome, enterLive } from '../flow';
import { enterPerformer } from '../../performer/flow';
import { PromptModal, Toggle, Seg, Slider } from '../components';
import { ctx } from '../../three/interaction';
import * as THREE from 'three';
import type { TimeOfDay, Vec3 } from '../../types';
import { getArena } from '../../data/arenas';
import { uid } from '../../util/misc';
import { toast } from '../../state/uiStore';
import { randomize } from './actions';
import { ScrollSeg } from '../controls/ScrollSeg';

export function SaveIndicator() {
  const status = useSave((s) => s.status);
  const label = { idle: 'Ready', unsaved: 'Unsaved', saving: 'Saving…', saved: 'Saved', error: 'Save failed' }[status];
  return (
    <div className={`save-ind ${status}`}>
      <span className="led" />
      <span className="hide-sm">{label}</span>
    </div>
  );
}

export async function manualSave() {
  const ok = await saveNow(true);
  useUI.getState().toast(ok ? 'Project saved' : useSave.getState().error ?? 'Save failed', ok ? 'success' : 'error');
  if (ok) useUI.getState().bump('saves');
}

const VIEWS: { v: ViewMode; label: string }[] = [
  { v: 'persp', label: '3D' },
  { v: 'top', label: 'Top' },
  { v: 'front', label: 'Front' },
  { v: 'side', label: 'Side' },
  { v: 'audience', label: 'Crowd' },
];

export function TopBar() {
  const name = useProject((s) => s.project?.name ?? '');
  const canUndo = useProject((s) => s.past.length > 0);
  const canRedo = useProject((s) => s.future.length > 0);
  const undo = useProject((s) => s.undo);
  const redo = useProject((s) => s.redo);
  const view = useUI((s) => s.view);
  const set = useUI((s) => s.set);
  const left = useUI((s) => s.left);
  const mode = useSettings((s) => s.editorMode);
  const update = useSettings((s) => s.update);
  const [renaming, setRenaming] = useState(false);

  return (
    <div className="topbar">
      <button className="icon-btn" onClick={() => goHome()} aria-label="Back to menu">
        <ArrowLeft size={22} />
      </button>
      <button className="proj-name" onClick={() => setRenaming(true)}>
        {name}
      </button>
      <SaveIndicator />
      <span className="spacer" />
      <button className="icon-btn" disabled={!canUndo} onClick={undo} aria-label="Undo">
        <Undo2 size={21} />
      </button>
      <button className="icon-btn" disabled={!canRedo} onClick={redo} aria-label="Redo">
        <Redo2 size={21} />
      </button>
      <ScrollSeg className="view-seg" data-tut="views">
        {VIEWS.map((v) => (
          <button key={v.v} className={view === v.v ? 'on' : ''} onClick={() => set({ view: v.v })}>
            {v.label}
          </button>
        ))}
        <button className="hide-md" onClick={() => { set({ view: 'persp' }); useUI.getState().requestCamera('performer'); }}>
          Stage
        </button>
      </ScrollSeg>
      <button className={`icon-btn ${left === 'layers' ? 'active' : ''}`} onClick={() => set({ left: left === 'layers' ? null : 'layers' })} aria-label="Layers">
        <Layers size={21} />
      </button>
      <button className="icon-btn hide-md" onClick={randomize} aria-label="Randomize">
        <Shuffle size={21} />
      </button>
      <EnvButton />
      <button className="btn small hide-md" onClick={() => update({ editorMode: mode === 'beginner' ? 'advanced' : 'beginner' })}>
        {mode === 'beginner' ? 'Beginner' : 'Advanced'}
      </button>
      <button className="icon-btn hide-sm" onClick={manualSave} aria-label="Save" data-tut="save">
        <Save size={21} />
      </button>
      <button className="icon-btn" onClick={() => set({ hideUI: true })} aria-label="Hide panels">
        <EyeOff size={21} />
      </button>
      <button className="btn small" onClick={enterPerformer} data-tut="perform" style={{ borderColor: '#4da3ff' }}>
        <PersonStanding size={18} /> PERFORM
      </button>
      <button className="btn live small" onClick={enterLive} data-tut="live">
        <Radio size={18} /> LIVE
      </button>
      {renaming && <PromptModal title="Rename project" initial={name} onClose={() => setRenaming(false)} onDone={(v) => { edit.rename(v); setRenaming(false); }} />}
    </div>
  );
}

const ENV_LABEL = { construction: 'Work lights', preview: 'Preview', concert: 'Concert', cinematic: 'Cinematic' } as const;
function EnvButton() {
  const env = useUI((s) => s.lightEnv);
  const set = useUI((s) => s.set);
  const order = ['construction', 'preview', 'concert', 'cinematic'] as const;
  return (
    <button className="btn small hide-sm" onClick={() => set({ lightEnv: order[(order.indexOf(env) + 1) % order.length] })} aria-label="Lighting environment">
      <Sun size={16} /> {ENV_LABEL[env]}
    </button>
  );
}

export function Toolbar() {
  const tool = useUI((s) => s.tool);
  const left = useUI((s) => s.left);
  const rightOpen = useUI((s) => s.rightOpen);
  const rightTab = useUI((s) => s.rightTab);
  const deskOpen = useUI((s) => s.deskOpen);
  const cameraMenu = useUI((s) => s.cameraMenu);
  const set = useUI((s) => s.set);
  const small = () => window.innerWidth < 900 || window.innerHeight > window.innerWidth;
  const t = (id: typeof tool, icon: React.ReactNode, label: string) => (
    <button className={`tool ${tool === id ? 'on' : ''}`} onClick={() => set({ tool: id })} data-tut={`tool-${id}`}>
      {icon}
      {label}
    </button>
  );
  return (
    <div className="toolbar">
      {t('select', <MousePointer2 size={22} />, 'SELECT')}
      {t('move', <Move size={22} />, 'MOVE')}
      {t('rotate', <RotateCw size={22} />, 'ROTATE')}
      {t('scale', <Scaling size={22} />, 'SCALE')}
      <div className="tool-sep" />
      <button className={`tool ${left === 'add' ? 'on' : ''}`} data-tut="tool-add" onClick={() => set({ left: left === 'add' ? null : 'add', deskOpen: false, cameraMenu: false, ...(small() ? { rightOpen: false } : {}) })}>
        <Plus size={22} />
        ADD
      </button>
      <button
        className={`tool ${rightOpen && rightTab === 'material' ? 'on' : ''}`}
        data-tut="tool-materials"
        onClick={() => set({ rightOpen: !(rightOpen && rightTab === 'material'), rightTab: 'material', deskOpen: false, cameraMenu: false, ...(small() ? { left: null } : {}) })}
      >
        <Palette size={22} />
        MATERIAL
      </button>
      <button className={`tool ${deskOpen ? 'on' : ''}`} data-tut="tool-lighting" onClick={() => set({ deskOpen: !deskOpen, cameraMenu: false, ...(small() || !deskOpen ? { left: null, rightOpen: false } : {}) })}>
        <Lightbulb size={22} />
        LIGHTING
      </button>
      <button className={`tool ${cameraMenu ? 'on' : ''}`} data-tut="tool-camera" onClick={() => set({ cameraMenu: !cameraMenu, deskOpen: false, ...(small() ? { left: null, rightOpen: false } : {}) })}>
        <Video size={22} />
        CAMERA
      </button>
    </div>
  );
}

const PRESETS: { id: CameraPresetId; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'rear', label: 'Rear' },
  { id: 'left', label: 'Stage Left' },
  { id: 'right', label: 'Stage Right' },
  { id: 'bird', label: "Bird's-eye" },
  { id: 'top', label: 'Top-down' },
  { id: 'side', label: 'Side' },
  { id: 'performer', label: 'Performer' },
  { id: 'overview', label: 'Full Arena' },
  { id: 'audience', label: 'Audience' },
  { id: 'cinematic', label: 'Cinematic' },
];

function SavedCameras() {
  const cams = useProject((s) => s.project?.savedCameras ?? []);
  const requestCamera = useUI((s) => s.requestCamera);
  const save = () => {
    const cam = ctx.camera;
    const t = ctx.controls?.target as THREE.Vector3 | undefined;
    if (!cam || !t) return;
    const r = (v: number) => Math.round(v * 100) / 100;
    const entry = { id: uid('cam'), name: `View ${cams.length + 1}`, pos: cam.position.toArray().map(r) as Vec3, target: t.toArray().map(r) as Vec3 };
    useProject.getState().mutate((p) => ({ ...p, savedCameras: [...(p.savedCameras ?? []), entry] }));
    toast('Camera view saved');
  };
  return (
    <>
      <div className="section-title">My saved views</div>
      <div className="row wrap">
        {cams.map((c) => (
          <div key={c.id} className="row" style={{ gap: 2 }}>
            <button className="btn small" onClick={() => { requestCamera('custom', undefined, undefined, { pos: c.pos, target: c.target }); useUI.getState().set({ cameraMenu: false }); }}>{c.name}</button>
            <button className="icon-btn" aria-label="Delete view" onClick={() => useProject.getState().mutate((p) => ({ ...p, savedCameras: (p.savedCameras ?? []).filter((x) => x.id !== c.id) }))}>×</button>
          </div>
        ))}
        <button className="btn small" onClick={save}>+ Save this view</button>
      </div>
    </>
  );
}

function LightControls() {
  const st = useSettings();
  const ui = useUI();
  const arenaId = useProject((s) => s.project?.arenaId);
  const time = useProject((s) => s.project?.timeOfDay) ?? 'night';
  const outdoor = arenaId ? getArena(arenaId).sky !== 'indoor' : false;
  return (
    <>
      {outdoor && (
        <>
          <div className="section-title">Time of day</div>
          <Seg value={time} onChange={(v) => useProject.getState().mutate((p) => ({ ...p, timeOfDay: v as TimeOfDay }))} options={[{ v: 'day', label: 'Day' }, { v: 'evening', label: 'Evening' }, { v: 'night', label: 'Night' }]} />
        </>
      )}
      <div className="section-title">Visibility & lighting</div>
      <Slider label="Exposure" value={st.exposure} min={0.4} max={2.2} onChange={(v) => st.update({ exposure: v })} format={(v) => `${v.toFixed(2)}×`} />
      <Slider label="Ambient light" value={st.ambient} min={0.2} max={2.5} onChange={(v) => st.update({ ambient: v })} format={(v) => `${Math.round(v * 100)}%`} />
      <Slider label="Environment brightness" value={st.envBright} min={0} max={2.5} onChange={(v) => st.update({ envBright: v })} format={(v) => `${Math.round(v * 100)}%`} />
      <Slider label="Shadow strength" value={st.shadow} min={0} max={1} onChange={(v) => st.update({ shadow: v })} format={(v) => `${Math.round(v * 100)}%`} />
      <Toggle label="Outline objects in Work light" value={st.outlines} onChange={(v) => st.update({ outlines: v })} />
      <Toggle label="Show concert light beams" value={ui.showFixtures} onChange={(v) => ui.set({ showFixtures: v })} />
      <button className="btn small" onClick={() => st.update({ exposure: 1, ambient: 1, envBright: 1, shadow: 0.7 })}>Reset lighting</button>
    </>
  );
}

export function CameraMenu() {
  const set = useUI((s) => s.set);
  const requestCamera = useUI((s) => s.requestCamera);
  const ui = useUI();
  // picking a view closes the menu, which would otherwise cover it
  const go = (id: Parameters<typeof requestCamera>[0]) => {
    requestCamera(id);
    set({ cameraMenu: false });
  };
  return (
    <div className="panel cam-pop">
      <div className="panel-head">
        <div className="panel-title">Camera</div>
        <button className="btn small primary" onClick={() => { set({ view: 'persp' }); go('reset'); }}>
          Reset camera
        </button>
        <button className="icon-btn" onClick={() => set({ cameraMenu: false })} aria-label="Close">
          <X size={22} />
        </button>
      </div>
      <div className="panel-body">
        <div className="grid-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))' }}>
          {PRESETS.map((p) => (
            <button key={p.id} className="btn" onClick={() => go(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <SavedCameras />
        <div className="hint" style={{ margin: '12px 0' }}>Free camera: one finger rotates, two fingers pan, pinch zooms. Double-tap an object to focus on it.</div>
        <LightControls />
        <div className="field">
          <div className="field-label">Lighting environment</div>
          <Seg
            value={ui.lightEnv}
            onChange={(v) => set({ lightEnv: v })}
            options={[
              { v: 'construction', label: 'Work' },
              { v: 'preview', label: 'Preview' },
              { v: 'concert', label: 'Concert' },
              { v: 'cinematic', label: 'Cinematic' },
            ]}
          />
        </div>
        <Toggle label="Show grid" value={ui.showGrid} onChange={(v) => set({ showGrid: v })} />
        <Toggle label="Show crowd while editing" value={ui.showCrowd} onChange={(v) => set({ showCrowd: v })} />
        <Toggle label="Show speaker coverage" value={ui.showCoverage} onChange={(v) => set({ showCoverage: v })} />
        <Toggle label="Snap to grid" value={ui.snapGrid} onChange={(v) => set({ snapGrid: v })} />
        <Toggle label="Snap to objects & guides" value={ui.snapObjects} onChange={(v) => set({ snapObjects: v })} />
        <div className="field" style={{ marginTop: 8 }}>
          <div className="field-label">Grid size</div>
          <Seg
            value={String(ui.gridSize)}
            onChange={(v) => set({ gridSize: parseFloat(v) })}
            options={['0.25', '0.5', '1', '2'].map((v) => ({ v, label: `${v} m` }))}
          />
        </div>
        <button className="btn block" onClick={() => set({ settingsOpen: true })}>
          <Settings size={18} /> Graphics & controls
        </button>
      </div>
    </div>
  );
}
