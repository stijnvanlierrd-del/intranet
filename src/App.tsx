import { ReactNode, useEffect, useState } from 'react';
import { CalendarCheck2, CalendarDays, ChevronsLeft, ChevronsRight, Cloud, CloudOff, LogOut, Menu, Settings as SettingsIcon } from 'lucide-react';
import NeonGate from './components/NeonGate';
import { go, useRoute } from './components/ui';
import { openVerantwoordingen } from './lib/agenda';
import { syncRoosterIfStale } from './components/Rooster';
import { NeonUser, signOut } from './lib/neon';
import { emptyData } from './lib/seed';
import { hasUnsaved, loadFromNeon, persistNow, setTestData, useData, useMaybeData, useSync, useUi } from './lib/store';
import Agenda from './pages/Agenda';
import Instellingen from './pages/Instellingen';

interface NavDef {
  id: string;
  label: string;
  icon: ReactNode;
  el: () => ReactNode;
}

const NAV: NavDef[] = [
  { id: 'agenda', label: 'Agenda', icon: <CalendarDays size={21} />, el: () => <Agenda /> },
  { id: 'verantwoorden', label: 'Verantwoorden', icon: <CalendarCheck2 size={21} />, el: () => null },
  { id: 'instellingen', label: 'Instellingen', icon: <SettingsIcon size={21} />, el: () => <Instellingen /> },
];

function Shell() {
  const d = useData();
  const route = useRoute();
  const sync = useSync();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const onVerantwoorden = route[0] === 'agenda' && route[1] === 'verantwoorden';
  const page = NAV.find((n) => n.id === route[0]) ?? NAV[0];
  const activeId = onVerantwoorden ? 'verantwoorden' : page.id;
  const open = openVerantwoordingen(d).length;

  useEffect(() => {
    if (!route[0] || !NAV.some((n) => n.id === route[0])) go('agenda');
    if (route[0] === 'verantwoorden') go('agenda/verantwoorden');
  }, [route]);

  useEffect(() => {
    syncRoosterIfStale();
    const t = window.setInterval(syncRoosterIfStale, 30 * 60 * 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => setDrawer(false), [route[0], route[1]]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!hasUnsaved()) return;
      void persistNow();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const initials = (d.settings.name || 'Ik')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const status = sync.error
    ? sync.error
    : sync.saving
      ? 'Opslaan in Neon…'
      : sync.savedAt
        ? `Opgeslagen in Neon om ${new Date(sync.savedAt).toLocaleTimeString('nl-NL', { hour12: false, hour: '2-digit', minute: '2-digit' })}`
        : 'Nog niet opgeslagen';

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer' : ''}`}>
      <aside className="appbar">
        <div className="spacer" />
        <span className="ab-btn" title={status} aria-label={status}>
          {sync.error ? <CloudOff size={19} /> : <Cloud size={19} />}
        </span>
        <button className="ab-btn" title="Afmelden" aria-label="Afmelden" onClick={() => void persistNow().then(signOut)}>
          <LogOut size={18} />
        </button>
        <a className={`avatar ${sync.saving ? 'saving' : sync.savedAt && !sync.error ? 'ok' : ''}`} href="#/instellingen" title={`${d.settings.name} · ${status}`}>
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
          <a className="wordmark" href="#/agenda">
            Intranet<span className="dot">.</span>
          </a>
        </div>
        <nav>
          {NAV.map((n) => (
            <a key={n.id} href={n.id === 'verantwoorden' ? '#/agenda/verantwoorden' : `#/${n.id}`} className={`nav-item ${n.id === activeId ? 'active' : ''}`}>
              {n.icon}
              <span>{n.label}</span>
              {n.id === 'verantwoorden' && open > 0 ? <span className="count">{open}</span> : null}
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
          <a className="wordmark" href="#/agenda">
            Intranet<span className="dot">.</span>
          </a>
          <span style={{ flex: 1 }} />
        </div>
        {sync.error && <div className="sync-error">{sync.error}</div>}
        <div className={`content page-enter page-${page.id}`} key={page.id}>
          {page.el()}
        </div>
      </div>
    </div>
  );
}

function Loader({ user }: { user: NeonUser }) {
  const data = useMaybeData();
  const [error, setError] = useState('');
  useEffect(() => {
    loadFromNeon(user).catch((e: unknown) => setError(e instanceof Error ? e.message : 'De agenda kon niet worden geladen.'));
  }, [user]);
  if (error) {
    return (
      <div className="lock">
        <div className="podium-container">
          <main className="podium">
            <h1>Er ging iets mis</h1>
            <p className="lock-error">{error}</p>
            <button className="lbtn" onClick={() => location.reload()}>Opnieuw proberen</button>
          </main>
        </div>
      </div>
    );
  }
  return data ? <Shell /> : <div className="lock gate-wait" />;
}

function TestApp() {
  const data = useMaybeData();
  useEffect(() => {
    if (!data) setTestData(emptyData('Test'));
  }, [data]);
  return data ? <Shell /> : null;
}

const TEST = import.meta.env.DEV && new URLSearchParams(location.search).has('test');

export default function App() {
  const ui = useUi();
  return (
    <>
      {TEST ? <TestApp /> : <NeonGate>{(u) => <Loader user={u} />}</NeonGate>}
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
