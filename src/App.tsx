import { ReactNode, useEffect, useState } from 'react';
import { BookOpenText, CalendarCheck2, CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronUp, CircleCheck, CircleUserRound, Cloud, CloudOff, GraduationCap, LogOut, Menu, MessagesSquare, Search, Settings as SettingsIcon } from 'lucide-react';
import NeonGate from './components/NeonGate';
import Zoeken from './components/Zoeken';
import { go, useRoute } from './components/ui';
import { openVerantwoordingen } from './lib/agenda';
import { openMomenten } from './lib/terugkomers';
import { syncRoosterIfStale } from './components/Rooster';
import { NeonUser, signOut } from './lib/neon';
import { emptyData } from './lib/seed';
import { hasUnsaved, loadFromNeon, persistNow, setTestData, useData, useMaybeData, useSync, useUi } from './lib/store';
import Aanwezigheid from './pages/Aanwezigheid';
import Agenda from './pages/Agenda';
import Elo from './pages/Elo';
import Instellingen from './pages/Instellingen';
import Leerlingen from './pages/Leerlingen';

interface NavDef {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
  el: () => ReactNode;
  sub?: { id: string; label: string; href: string }[];
}

const NAV: NavDef[] = [
  { id: 'leerlingen', label: 'Leerlingen', href: 'leerlingen', icon: <GraduationCap size={21} />, el: () => <Leerlingen /> },
  { id: 'agenda', label: 'Agenda', href: 'agenda', icon: <CalendarDays size={21} />, el: () => <Agenda /> },
  {
    id: 'aanwezigheid',
    label: 'Aanwezigheid',
    href: 'agenda/verantwoorden',
    icon: <CalendarCheck2 size={21} />,
    el: () => <Aanwezigheid />,
    sub: [
      { id: 'verantwoorden', label: 'Verantwoorden', href: 'agenda/verantwoorden' },
      { id: 'terugkomers', label: 'Terugkomers', href: 'aanwezigheid/terugkomers' },
      { id: 'inzicht', label: 'Inzicht', href: 'aanwezigheid/inzicht' },
    ],
  },
  {
    id: 'elo',
    label: 'ELO',
    href: 'elo/opdrachten',
    icon: <BookOpenText size={21} />,
    el: () => <Elo />,
    sub: [
      { id: 'studiewijzers', label: 'Studiewijzers', href: 'elo/studiewijzers' },
      { id: 'opdrachten', label: 'Opdrachten', href: 'elo/opdrachten' },
    ],
  },
  { id: 'instellingen', label: 'Instellingen', href: 'instellingen', icon: <SettingsIcon size={21} />, el: () => <Instellingen /> },
];

const LEERLING_NAV = [
  { id: 'basis', label: 'Basisgegevens', icon: <CircleUserRound size={21} /> },
  { id: 'agenda', label: 'Agenda', icon: <CalendarDays size={21} /> },
  { id: 'begeleiding', label: 'Begeleiding', icon: <MessagesSquare size={21} /> },
  { id: 'elo', label: 'ELO', icon: <BookOpenText size={21} /> },
];

function Shell() {
  const d = useData();
  const route = useRoute();
  const sync = useSync();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [uit, setUit] = useState<string | null>(null);
  const [zoeken, setZoeken] = useState(false);
  const [hoofdmenu, setHoofdmenu] = useState(false);
  // Het overzicht hoort bij Aanwezigheid, één les verantwoorden bij Agenda.
  const overzicht = route[0] === 'agenda' && route[1] === 'verantwoorden' && !route[2];
  const page = NAV.find((n) => n.id === route[0]) ?? NAV[1];
  const activeId = overzicht ? 'aanwezigheid' : page.id;
  const subId = overzicht ? 'verantwoorden' : route[1] ?? '';
  const leerling = route[0] === 'leerlingen' ? route[1] : undefined;
  const open = openVerantwoordingen(d).length + openMomenten(d).length;

  useEffect(() => {
    if (!route[0] || !NAV.some((n) => n.id === route[0])) go('agenda');
    if (route[0] === 'verantwoorden') go('agenda/verantwoorden');
    if (route[0] === 'aanwezigheid' && route[1] !== 'inzicht' && route[1] !== 'terugkomers') go('agenda/verantwoorden');
  }, [route]);

  useEffect(() => {
    syncRoosterIfStale();
    const t = window.setInterval(syncRoosterIfStale, 30 * 60 * 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => setDrawer(false), [route[0], route[1], route[2]]);
  useEffect(() => setUit(NAV.find((n) => n.id === activeId)?.sub ? activeId : null), [activeId]);
  useEffect(() => setHoofdmenu(false), [leerling]);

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
        <button className="ab-btn ab-zoek" title="Zoeken" aria-label="Zoeken" onClick={() => setZoeken(true)}>
          <Search size={19} />
        </button>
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
          {leerling && !hoofdmenu ? (
            <>
              <button className="nav-item" onClick={() => setHoofdmenu(true)}><ChevronLeft size={21} /><span>Hoofdmenu</span></button>
              {LEERLING_NAV.map((n) => (
                <a key={n.id} href={`#/leerlingen/${leerling}/${n.id}`} className={`nav-item ${n.id === (route[2] ?? 'basis') ? 'active' : ''}`}>
                  {n.icon}
                  <span>{n.label}</span>
                </a>
              ))}
            </>
          ) : NAV.map((n) => (
            <div key={n.id}>
              <a
                href={`#/${n.href}`}
                className={`nav-item ${n.id === activeId ? 'active' : ''}`}
                aria-expanded={n.sub ? uit === n.id : undefined}
                onClick={(e) => {
                  if (!n.sub) return;
                  if (uit === n.id || n.id === activeId) e.preventDefault();
                  setUit(uit === n.id ? null : n.id);
                }}
              >
                {n.icon}
                <span>{n.label}</span>
                {n.id === 'aanwezigheid' && open > 0 && uit !== n.id ? <span className="count">{open}</span> : null}
                {n.sub && (uit === n.id ? <ChevronUp className="pijl" size={19} /> : <ChevronRight className="pijl" size={19} />)}
              </a>
              {n.sub && uit === n.id && n.sub.map((x) => (
                <a key={x.id} href={`#/${x.href}`} className={`nav-sub ${n.id === activeId && x.id === subId ? 'on' : ''}`}>
                  {x.label}
                  {x.id === 'verantwoorden' && open > 0 ? <span className="count">{open}</span> : null}
                </a>
              ))}
            </div>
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
          <button className="tb-zoek" aria-label="Zoeken" onClick={() => setZoeken(true)}>
            <Search size={20} />
          </button>
        </div>
        {sync.error && <div className="sync-error">{sync.error}</div>}
        <div className={`content page-enter page-${page.id}`} key={page.id}>
          {page.el()}
        </div>
      </div>
      {zoeken && <Zoeken onClose={() => setZoeken(false)} />}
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
            {t.kind === 'ok' && <CircleCheck size={22} />}
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}
