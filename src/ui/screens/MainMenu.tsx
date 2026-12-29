import { useEffect, useState } from 'react';
import { Plus, Building2, FolderOpen, Settings, GraduationCap, Play, Library, Sparkles, Mic2, Trophy } from 'lucide-react';
import { useCareer } from '../../life/careerStore';
import { lifeActions } from '../../life/actions';
import { enterPerformer } from '../../performer/flow';
import { Viewport } from '../../three/Viewport';
import { ErrorBoundary } from '../components';
import { useUI } from '../../state/uiStore';
import { setPreview, openProjectById, createProject } from '../flow';
import { TEMPLATE_BY_ID } from '../../data/templates';
import { useAutoShow } from '../useAutoShow';
import { lastProjectId } from '../../storage/autosave';
import { listProjects } from '../../storage/db';
import type { ProjectMeta } from '../../types';
import { currentTier } from '../../life/careerStore';
import { timeAgo } from '../../util/misc';
import { InstallHint } from '../controls/InstallHint';

export function MainMenu() {
  const set = useUI((s) => s.set);
  const [ready, setReady] = useState(false);
  const [last, setLast] = useState<ProjectMeta | null>(null);
  const [saved, setSaved] = useState(0);
  const career = useCareer((s) => s.career);

  useEffect(() => {
    setPreview('megadome', TEMPLATE_BY_ID.stadium.build());
    setReady(true);
    const id = lastProjectId();
    listProjects()
      .then((list) => {
        setLast(list.find((p) => p.id === id) ?? list[0] ?? null);
        setSaved(list.length);
      })
      .catch(() => setLast(null));
  }, []);
  useAutoShow(ready, 6000, 2);

  const performNow = async () => {
    useCareer.getState().set({ live: null });
    const ok = last ? await openProjectById(last.id) : false;
    if (!ok) await createProject('basketball', TEMPLATE_BY_ID.futuristic.build(), 'My Performance Stage');
    enterPerformer();
  };

  const item = (icon: React.ReactNode, title: string, sub: string, onClick: () => void, primary = false, tut?: string) => (
    <button className={`menu-item ${primary ? 'primary' : ''}`} onClick={onClick} data-tut={tut}>
      {icon}
      <div className="mi-text">
        <div className="mi-title">{title}</div>
        <div className="mi-sub">{sub}</div>
      </div>
    </button>
  );

  return (
    <div className="fill">
      <ErrorBoundary label="3D preview">{ready && <Viewport mode="menu" arenaId="megadome" />}</ErrorBoundary>
      <div className="menu-shade" />
      <InstallHint />
      <div className="menu">
        <div className="brand">Concert Studio</div>
        <div className="brand-title">
          Design the{' '}
          <br />
          show.
        </div>
        <div className="brand-sub">Build stages, rig lights, program the show, then run it live.</div>
        {last &&
          item(
            last.thumbnail ? <img className="mi-pic" src={last.thumbnail} alt="" /> : <Play size={26} />,
            'CONTINUE', `${last.name} · ${timeAgo(last.updatedAt)}`, () => openProjectById(last.id), true)}
        {item(<Plus size={26} />, 'CREATE CONCERT', 'Design a new production', () => set({ screen: 'arenas' }), !last, 'create')}
        {item(<Library size={26} />, 'ARTIST ARCHIVE', '46 artists · 84 historical & inspired stages', () => set({ screen: 'gallery' }))}
        {item(<Sparkles size={26} />, 'ARTIST LIFE', 'Home, motorcade, red carpet, show', () => (useCareer.getState().career.started ? lifeActions.startDay() : set({ screen: 'career' })))}
        {item(<Mic2 size={26} />, 'PERFORMER MODE', last ? `Perform on “${last.name}”` : 'Perform on a new stage', performNow)}
        {item(<Trophy size={26} />, 'CAREER MODE', career.started ? `${career.name} · ${currentTier().label} · Day ${career.day}` : 'From emerging artist to superstar', () => set({ screen: 'career' }))}
        {item(<FolderOpen size={26} />, 'MY PROJECTS', saved ? `${saved} saved concert${saved === 1 ? '' : 's'}` : 'Saved concerts', () => set({ screen: 'projects' }))}
        <div className="menu-foot">
          <button className="btn" onClick={() => set({ settingsOpen: true })}>
            <Settings size={18} /> Settings
          </button>
          <button className="btn" onClick={() => set({ screen: 'arenas' })}>
            <Building2 size={18} /> Explore arenas
          </button>
          <button className="btn" onClick={() => set({ tutorialStep: 0, screen: 'arenas' })}>
            <GraduationCap size={18} /> Tutorial
          </button>
        </div>
      </div>
    </div>
  );
}
