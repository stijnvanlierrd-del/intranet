import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Bot, Briefcase, CalendarCheck2, CalendarDays, ChevronsLeft, ChevronsRight, CircleHelp, FileText, FolderLock, GraduationCap,
  Home, ListTodo, Lock, Menu, Search, Settings as SettingsIcon, Users, Wallet, ClipboardList, Award, Plus,
} from 'lucide-react';
import LockScreen from './components/LockScreen';
import QuickAdd from './components/QuickAdd';
import SearchAsk from './components/SearchAsk';
import { go, useRoute } from './components/ui';
import { openVerantwoordingen } from './lib/agenda';
import { dirReady, getDir, readStickFromDir } from './lib/vault';
import { getSession, lock, persistNow, setSessionStick, setUi, toast, useData, useMaybeData, useSync, useUi } from './lib/store';
import Vandaag from './pages/Vandaag';
import Agenda from './pages/Agenda';
import Planner from './pages/Planner';
import Todo from './pages/Todo';
import School from './pages/School';
import Cijfers from './pages/Cijfers';
import Afwezigheid from './pages/Afwezigheid';
import Financien from './pages/Financien';
import WebGen from './pages/WebGen';
import Notities from './pages/Notities';
import Bestanden from './pages/Bestanden';
import Raden from './pages/Raden';
import AiPage from './pages/AiPage';
import Instellingen from './pages/Instellingen';

interface NavDef {
  id: string;
  label: string;
  icon: ReactNode;
  el: () => ReactNode;
}

const NAV: NavDef[] = [
  { id: 'vandaag', label: 'Vandaag', icon: <Home size={22} />, el: () => <Vandaag /> },
  { id: 'agenda', label: 'Agenda', icon: <CalendarDays size={22} />, el: () => <Agenda /> },
  { id: 'planner', label: 'Planner', icon: <CalendarCheck2 size={22} />, el: () => <Planner /> },
  { id: 'todo', label: "To-do's", icon: <ListTodo size={22} />, el: () => <Todo /> },
  { id: 'school', label: 'School', icon: <GraduationCap size={22} />, el: () => <School /> },
  { id: 'cijfers', label: 'Cijfers', icon: <Award size={22} />, el: () => <Cijfers /> },
  { id: 'afwezigheid', label: 'Afwezigheid', icon: <ClipboardList size={22} />, el: () => <Afwezigheid /> },
  { id: 'financien', label: 'Financiën', icon: <Wallet size={22} />, el: () => <Financien /> },
  { id: 'notities', label: 'Notities', icon: <FileText size={22} />, el: () => <Notities /> },
  { id: 'webgen', label: 'WebGen', icon: <Briefcase size={22} />, el: () => <WebGen /> },
  { id: 'bestanden', label: 'Bestanden', icon: <FolderLock size={22} />, el: () => <Bestanden /> },
  { id: 'raden', label: 'Leerlingenraden', icon: <Users size={22} />, el: () => <Raden /> },
  { id: 'ai', label: 'AI', icon: <Bot size={22} />, el: () => <AiPage /> },
  { id: 'instellingen', label: 'Instellingen', icon: <SettingsIcon size={22} />, el: () => <Instellingen /> },
];

let lockReason = '';

function lockWith(reason: string) {
  lockReason = reason;
  lock();
}

function Shell() {
  const d = useData();
  const route = useRoute();
  const sync = useSync();
  const ui = useUi();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const page = NAV.find((n) => n.id === route[0]) ?? NAV[0];
  const open = openVerantwoordingen(d).length;
  const idle = useRef(Date.now());

  useEffect(() => {
    if (!route[0]) go('vandaag');
  }, [route]);

  useEffect(() => setDrawer(false), [route[0]]);

  useEffect(() => {
    const bump = () => {
      idle.current = Date.now();
    };
    const evs = ['mousemove', 'keydown', 'pointerdown', 'scroll', 'touchstart'];
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = window.setInterval(() => {
      if (Date.now() - idle.current > d.settings.autoLockMinutes * 60000) lockWith(`Vergrendeld na ${d.settings.autoLockMinutes} minuten niets doen.`);
    }, 15000);
    return () => {
      evs.forEach((e) => window.removeEventListener(e, bump));
      window.clearInterval(t);
    };
  }, [d.settings.autoLockMinutes]);

  useEffect(() => {
    let seen = !!getSession()?.stick;
    let present = false;
    const probe = async () => {
      const dir = await getDir('stickDir');
      if (!dir || !(await dirReady(dir, false))) return;
      const s = await readStickFromDir(dir);
      const session = getSession();
      if (!session) return;
      if (s && s.stickId === session.header.stickId) {
        if (!present) {
          present = true;
          if (!session.stick) {
            setSessionStick(s);
            await persistNow();
            toast('Stick weer ingestoken.', 'ok');
          }
          seen = true;
        }
      } else if (present || seen) {
        present = false;
        seen = false;
        lockWith('Vergrendeld omdat de stick eruit is gehaald.');
      }
    };
    void probe();
    const t = window.setInterval(probe, 3000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (e.shiftKey && key === 'l') {
        e.preventDefault();
        lockWith('');
      } else if (key === 'k' && !e.shiftKey) {
        e.preventDefault();
        setUi({ quickAdd: true, search: false });
      } else if (key === 'j') {
        e.preventDefault();
        setUi({ search: true, quickAdd: false });
      } else if (/^[1-9]$/.test(e.key) && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        go(NAV[Number(e.key) - 1].id);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const initials = (d.settings.name || 'Ik')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const unreadCouncil = d.councils.reduce((s, c) => s + c.invites.filter((i) => !i.used).length, 0);

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer' : ''}`}>
      <div className="backdrop" />
      <aside className="appbar">
        <button className="ab-btn" title="Snel toevoegen (⌘K)" onClick={() => setUi({ quickAdd: true })}>
          <Plus size={20} />
        </button>
        <button className="ab-btn" title="Zoek of vraag (⌘J)" onClick={() => setUi({ search: true })}>
          <Search size={20} />
        </button>
        <div className="spacer" />
        <button className="ab-btn" title="Te verantwoorden lessen" onClick={() => go('agenda/verantwoorden')}>
          <ClipboardList size={20} />
          {open > 0 && <span className="badge">{open > 99 ? '99+' : open}</span>}
        </button>
        <button className="ab-btn" title="Sneltoetsen" onClick={() => toast('⌘K snel toevoegen · ⌘J zoeken of vragen · ⌘1–9 naar een pagina · ⌘⇧L vergrendelen', 'info')}>
          <CircleHelp size={20} />
        </button>
        <button className="ab-btn" title="Vergrendelen (⌘⇧L)" onClick={() => lockWith('')}>
          <Lock size={20} />
        </button>
        <a className="avatar" href="#/instellingen" title={d.settings.name}>
          {initials}
        </a>
      </aside>
      <aside className="menu">
        <div className="logo">
          <a className="wordmark" href="#/vandaag">
            Intranet<span className="dot">.</span>
          </a>
        </div>
        <nav>
          {NAV.map((n, i) => (
            <a key={n.id} href={`#/${n.id}`} className={`nav-item ${n.id === page.id ? 'active' : ''}`}>
              {n.icon}
              <span>{n.label}</span>
              {n.id === 'agenda' && open > 0 ? (
                <span className="count">{open}</span>
              ) : n.id === 'raden' && unreadCouncil > 0 ? (
                <span className="count">{unreadCouncil}</span>
              ) : i < 9 ? (
                <span className="kbd">⌘{i + 1}</span>
              ) : null}
            </a>
          ))}
        </nav>
        <div className="bottom">
          <button className="menu-collapse" onClick={() => lockWith('')}>
            <Lock size={20} color="var(--blue)" /> Vergrendelen
          </button>
          <button className="menu-collapse hide-sm" onClick={() => setCollapsed(true)}>
            <ChevronsLeft size={22} color="var(--blue)" /> Inklappen
          </button>
        </div>
      </aside>
      <div className="drawer-scrim" onClick={() => setDrawer(false)} />
      <div className="main">
        <div className="topbar">
          <button className="btn ghost icon burger" onClick={() => setDrawer(true)} aria-label="Menu">
            <Menu size={20} />
          </button>
          {collapsed && (
            <button className="btn ghost icon hide-sm" onClick={() => setCollapsed(false)} aria-label="Uitklappen">
              <ChevronsRight size={20} />
            </button>
          )}
          <button className="search-trigger" onClick={() => setUi({ search: true })}>
            <Search size={16} />
            <span>Zoek of vraag…</span>
            <kbd>⌘J</kbd>
          </button>
          <button className="btn primary sm" onClick={() => setUi({ quickAdd: true })}>
            <Plus size={16} /> <span className="hide-sm">Snel toevoegen</span>
          </button>
          <span className="sync-chip" title={`Geopend vanaf ${sync.openedFrom ?? ''}`}>
            <span className={`dot ${sync.icloud ? '' : 'off'}`} />
            <span className="txt">iCloud</span>
            <span className={`dot ${sync.stick ? '' : 'off'}`} />
            <span className="txt">Sleutel</span>
            <span className={`dot ${sync.local ? '' : 'off'}`} />
            <span className="txt">{sync.saving ? 'Opslaan…' : 'Mac'}</span>
          </span>
        </div>
        <div className="content page-enter" key={page.id}>
          {page.el()}
        </div>
      </div>
      {ui.quickAdd && <QuickAdd />}
      {ui.search && <SearchAsk />}
    </div>
  );
}

export default function App() {
  const data = useMaybeData();
  const ui = useUi();
  return (
    <>
      {data ? <Shell /> : <LockScreen reason={lockReason} key={lockReason} />}
      <div className="toasts">
        {ui.toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}
