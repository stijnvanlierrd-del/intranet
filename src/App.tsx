import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Bot, Briefcase, CalendarCheck2, CalendarDays, ChevronsLeft, ChevronsRight, CircleHelp, FileText, FolderLock, GraduationCap,
  Home, ListTodo, Lock, Mail, Menu, Search, Settings as SettingsIcon, Users, Wallet, ClipboardList, Award, Plus,
} from 'lucide-react';
import LockScreen from './components/LockScreen';
import NeonGate from './components/NeonGate';
import { EXT } from './lib/mode';
import QuickAdd from './components/QuickAdd';
import SearchAsk from './components/SearchAsk';
import { go, useRoute } from './components/ui';
import { openVerantwoordingen } from './lib/agenda';
import { syncRoosterIfStale } from './components/Rooster';
import { dirReady, getDir, readStickFromDir } from './lib/vault';
import { getSession, lock, openLocal, persistNow, setSessionStick, setUi, toast, useData, useMaybeData, useSync, useUi } from './lib/store';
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
  { id: 'vandaag', label: 'Vandaag', icon: <Home size={21} />, el: () => <Vandaag /> },
  { id: 'agenda', label: 'Agenda', icon: <CalendarDays size={21} />, el: () => <Agenda /> },
  { id: 'planner', label: 'Planner', icon: <CalendarCheck2 size={21} />, el: () => <Planner /> },
  { id: 'todo', label: "To-do's", icon: <ListTodo size={21} />, el: () => <Todo /> },
  { id: 'school', label: 'School', icon: <GraduationCap size={21} />, el: () => <School /> },
  { id: 'cijfers', label: 'Cijfers', icon: <Award size={21} />, el: () => <Cijfers /> },
  { id: 'afwezigheid', label: 'Afwezigheid', icon: <ClipboardList size={21} />, el: () => <Afwezigheid /> },
  { id: 'financien', label: 'Financiën', icon: <Wallet size={21} />, el: () => <Financien /> },
  { id: 'notities', label: 'Notities', icon: <FileText size={21} />, el: () => <Notities /> },
  { id: 'webgen', label: 'WebGen', icon: <Briefcase size={21} />, el: () => <WebGen /> },
  { id: 'bestanden', label: 'Bestanden', icon: <FolderLock size={21} />, el: () => <Bestanden /> },
  { id: 'raden', label: 'Leerlingenraden', icon: <Users size={21} />, el: () => <Raden /> },
  { id: 'ai', label: 'AI', icon: <Bot size={21} />, el: () => <AiPage /> },
  { id: 'instellingen', label: 'Instellingen', icon: <SettingsIcon size={21} />, el: () => <Instellingen /> },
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

  useEffect(() => {
    syncRoosterIfStale();
    const t = window.setInterval(syncRoosterIfStale, 30 * 60 * 1000);
    return () => window.clearInterval(t);
  }, []);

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

  const saved = EXT ? (sync.stick ? 'opgeslagen op de USB-stick' : 'nog niet op de stick opgeslagen') : sync.icloud ? 'opgeslagen in iCloud Drive' : sync.local ? 'opgeslagen in deze browser' : 'nog niet opgeslagen';

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer' : ''}`}>
      <aside className="appbar">
        <div className="spacer" />
        <button className="ab-btn" title="Snel toevoegen (⌘K)" aria-label="Snel toevoegen" onClick={() => setUi({ quickAdd: true })}>
          <Plus size={20} />
        </button>
        <button className="ab-btn" title="Zoek of vraag (⌘J)" aria-label="Zoek of vraag" onClick={() => setUi({ search: true })}>
          <Search size={19} />
        </button>
        <button className="ab-btn" title="Te verantwoorden lessen" aria-label="Te verantwoorden lessen" onClick={() => go('agenda/verantwoorden')}>
          <Mail size={19} />
          {open > 0 && <span className="badge">{open > 99 ? '99+' : open}</span>}
        </button>
        <button className="ab-btn" title="Sneltoetsen" aria-label="Help" onClick={() => toast('⌘K snel toevoegen · ⌘J zoeken of vragen · ⌘1–9 naar een pagina · ⌘⇧L vergrendelen', 'info')}>
          <CircleHelp size={20} />
        </button>
        <button className="ab-btn" title="Vergrendelen (⌘⇧L)" aria-label="Vergrendelen" onClick={() => lockWith('')}>
          <Lock size={18} />
        </button>
        <a className={`avatar ${sync.saving ? 'saving' : (EXT ? sync.stick : sync.icloud) ? 'ok' : ''}`} href="#/instellingen" title={`${d.settings.name} · ${saved}`}>
          {initials}
        </a>
        {collapsed && (
          <button className="ab-btn hide-sm" title="Uitklappen" aria-label="Uitklappen" onClick={() => setCollapsed(false)}>
            <ChevronsRight size={20} />
          </button>
        )}
      </aside>
      <aside className="menu">
        <div className="logo">
          <a className="wordmark" href="#/vandaag">
            Intranet<span className="dot">.</span>
          </a>
        </div>
        <nav>
          {NAV.map((n, i) => (
            <a key={n.id} href={`#/${n.id}`} className={`nav-item ${n.id === page.id ? 'active' : ''}`} title={i < 9 ? `⌘${i + 1}` : undefined}>
              {n.icon}
              <span>{n.label}</span>
              {n.id === 'agenda' && open > 0 ? (
                <span className="count">{open}</span>
              ) : n.id === 'raden' && unreadCouncil > 0 ? (
                <span className="count">{unreadCouncil}</span>
              ) : null}
            </a>
          ))}
        </nav>
        <div className="bottom">
          <button className="menu-collapse" onClick={() => (drawer ? setDrawer(false) : setCollapsed(true))}>
            <ChevronsLeft size={24} /> Inklappen
          </button>
        </div>
      </aside>
      <div className="drawer-scrim" onClick={() => setDrawer(false)} />
      <div className="main">
        <div className="topbar">
          <button className="burger" onClick={() => setDrawer(true)} aria-label="Menu">
            <Menu size={22} />
          </button>
          <a className="wordmark" href="#/vandaag">
            Intranet<span className="dot">.</span>
          </a>
          <span style={{ flex: 1 }} />
          <button className="burger" onClick={() => setUi({ search: true })} aria-label="Zoek of vraag">
            <Search size={20} />
          </button>
          <button className="burger" onClick={() => setUi({ quickAdd: true })} aria-label="Snel toevoegen">
            <Plus size={22} />
          </button>
        </div>
        <div className={`content page-enter page-${page.id}`} key={page.id}>
          {page.el()}
        </div>
      </div>
      {ui.quickAdd && <QuickAdd />}
      {ui.search && <SearchAsk />}
    </div>
  );
}

const MAGISTER_PAGES = ['vandaag', 'agenda', 'cijfers', 'afwezigheid'];

function EmbedShell() {
  const route = useRoute();
  const ui = useUi();
  const page = NAV.find((n) => n.id === route[0] && !MAGISTER_PAGES.includes(n.id)) ?? NAV.find((n) => n.id === 'planner') ?? NAV[0];
  useEffect(() => {
    document.documentElement.classList.add('embed');
  }, []);
  useEffect(() => {
    if (MAGISTER_PAGES.includes(route[0] ?? '')) window.parent.postMessage({ intranet: 'magister', path: route[0] }, '*');
    else if (route[0]) window.parent.postMessage({ intranet: 'page', path: route[0] }, '*');
  }, [route]);
  return (
    <div className="embed-main">
      <div className={`content page-enter page-${page.id}`} key={page.id}>
        {page.el()}
      </div>
      {ui.quickAdd && <QuickAdd />}
      {ui.search && <SearchAsk />}
    </div>
  );
}

function EmbedApp() {
  const data = useMaybeData();
  useEffect(() => {
    void openLocal();
  }, []);
  return data ? <EmbedShell /> : null;
}

export default function App() {
  const data = useMaybeData();
  const ui = useUi();
  return (
    <>
      {EXT ? <EmbedApp /> : <NeonGate>{data ? <Shell /> : <LockScreen reason={lockReason} key={lockReason} />}</NeonGate>}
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
