import { ReactNode, useEffect, useState } from 'react';
import { BookOpenText, CalendarCheck2, CalendarDays, ChartColumn, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronUp, CircleCheck, CircleHelp, CircleUserRound, ClipboardCheck, Clock3, Cloud, CloudOff, FileText, Flag, FolderOpen, GraduationCap, House, LogOut, Mail, Menu, MessagesSquare, School, Search, Shield, ShieldCheck, Users } from 'lucide-react';
import { HelpMenu } from './components/Help';
import NeonGate from './components/NeonGate';
import Zoeken from './components/Zoeken';
import { go, Modal, useRoute } from './components/ui';
import { openVerantwoordingen } from './lib/agenda';
import { openMomenten } from './lib/terugkomers';
import { mxNodig, mxVerwerk } from './lib/mx';
import { syncRoosterIfStale } from './components/Rooster';
import { NeonUser, signOut } from './lib/neon';
import { emptyData } from './lib/seed';
import { hasUnsaved, loadFromNeon, persistNow, setTestData, toast, useData, update, useMaybeData, useSync, useUi } from './lib/store';
import Activiteiten from './pages/Activiteiten';
import Aanwezigheid from './pages/Aanwezigheid';
import Berichten from './pages/Berichten';
import Bronnen from './pages/Bronnen';
import Cijfers from './pages/Cijfers';
import Docenten from './pages/Docenten';
import Keuzewerktijd from './pages/Keuzewerktijd';
import Toestemmingen from './pages/Toestemmingen';
import Vandaag from './pages/Vandaag';
import Verantwoorden from './pages/Verantwoorden';
import Agenda from './pages/Agenda';
import Elo from './pages/Elo';
import Instellingen from './pages/Instellingen';
import Leerlingen from './pages/Leerlingen';

interface NavDef {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
  sub?: { id: string; label: string; href: string }[];
}

const PAGINAS: Record<string, () => ReactNode> = {
  vandaag: () => <Vandaag />,
  leerlingen: () => <Leerlingen />,
  docenten: () => <Docenten />,
  agenda: () => <Agenda />,
  verantwoorden: () => <Verantwoorden />,
  aanwezigheid: () => <Aanwezigheid />,
  keuzewerktijd: () => <Keuzewerktijd />,
  cijfers: () => <Cijfers />,
  toestemmingen: () => <Toestemmingen />,
  elo: () => <Elo />,
  bronnen: () => <Bronnen />,
  activiteiten: () => <Activiteiten />,
  berichten: () => <Berichten />,
  instellingen: () => <Instellingen />,
};

const NAV: NavDef[] = [
  { id: 'vandaag', label: 'Vandaag', href: 'vandaag', icon: <House size={21} /> },
  { id: 'leerlingen', label: 'Leerlingen', href: 'leerlingen', icon: <GraduationCap size={21} /> },
  { id: 'docenten', label: 'Docenten', href: 'docenten', icon: <Users size={21} /> },
  { id: 'agenda', label: 'Agenda', href: 'agenda', icon: <CalendarDays size={21} /> },
  {
    id: 'verantwoorden',
    label: 'Aanwezigheid',
    href: 'aanwezigheid/meldingen',
    icon: <CalendarCheck2 size={21} />,
    sub: [
      { id: 'meldingen', label: 'Meldingen', href: 'aanwezigheid/meldingen' },
      { id: 'registraties', label: 'Registraties', href: 'aanwezigheid/registraties' },
      { id: 'verantwoordingen', label: 'Verantwoorden', href: 'verantwoorden' },
      { id: 'terugkomers', label: 'Terugkomers', href: 'aanwezigheid/terugkomers' },
      { id: 'maatregelen', label: 'Maatregelen', href: 'aanwezigheid/maatregelen' },
      { id: 'inzicht', label: 'Inzicht', href: 'aanwezigheid/inzicht' },
      { id: 'beheer', label: 'Beheer', href: 'aanwezigheid/beheer' },
    ],
  },
  { id: 'keuzewerktijd', label: 'Keuzewerktijd', href: 'keuzewerktijd', icon: <Clock3 size={21} /> },
  {
    id: 'cijfers',
    label: 'Cijfers',
    href: 'cijfers/invoer',
    icon: <ChartColumn size={21} />,
    sub: [
      { id: 'toetsinvoer', label: 'Toetsinvoer', href: 'cijfers/toetsinvoer' },
      { id: 'invoer', label: 'Invoer groep/vak', href: 'cijfers/invoer' },
      { id: 'overzicht', label: 'Overzicht', href: 'cijfers/overzicht' },
    ],
  },
  { id: 'toestemmingen', label: 'Toestemmingen', href: 'toestemmingen', icon: <ClipboardCheck size={21} /> },
  {
    id: 'elo',
    label: 'ELO',
    href: 'elo/opdrachten',
    icon: <BookOpenText size={21} />,
    sub: [
      { id: 'bronnen', label: 'Bronnen', href: 'bronnen' },
      { id: 'opdrachten', label: 'Opdrachten', href: 'elo/opdrachten' },
      { id: 'studiewijzers', label: 'Studiewijzers', href: 'elo/studiewijzers' },
    ],
  },
  { id: 'activiteiten', label: 'Activiteiten', href: 'activiteiten', icon: <Flag size={21} /> },
];

const LEERLING_NAV = [
  { id: 'basis', label: 'Basisgegevens', icon: <CircleUserRound size={21} /> },
  { id: 'agenda', label: 'Agenda', icon: <CalendarDays size={21} /> },
  { id: 'begeleiding', label: 'Begeleiding', icon: <MessagesSquare size={21} /> },
  { id: 'opp', label: 'OPP', icon: <FileText size={21} /> },
  { id: 'opleiding', label: 'Opleiding', icon: <School size={21} /> },
  { id: 'resultaten', label: 'Resultaten', icon: <ChartColumn size={21} /> },
  { id: 'portfolio', label: 'Portfolio', icon: <FolderOpen size={21} /> },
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
  const [help, setHelp] = useState(false);
  const [beperkt, setBeperkt] = useState(() => localStorage.getItem('beperkt') === '1');
  const [terugVraag, setTerugVraag] = useState(false);
  const overzicht = route[0] === 'agenda' && route[1] === 'verantwoorden' && !route[2];
  const pageId = route[0] && PAGINAS[route[0]] ? route[0] : 'vandaag';
  const activeId = overzicht || pageId === 'aanwezigheid' ? 'verantwoorden' : pageId === 'bronnen' ? 'elo' : pageId;
  const subId = overzicht || pageId === 'verantwoorden' ? 'verantwoordingen' : pageId === 'bronnen' ? 'bronnen' : pageId === 'cijfers' ? route[1] ?? 'invoer' : route[1] ?? '';
  const leerling = route[0] === 'leerlingen' ? route[1] : undefined;
  const open = openVerantwoordingen(d).length + openMomenten(d).length;
  const post = d.berichten.filter((b) => b.map === 'inbox' && !b.gelezen).length;

  useEffect(() => {
    if (!route[0] || !PAGINAS[route[0]]) go('vandaag');
    if (route[0] === 'aanwezigheid' && !['inzicht', 'terugkomers', 'meldingen', 'registraties', 'maatregelen', 'beheer'].includes(route[1] ?? '')) go('aanwezigheid/meldingen');
  }, [route]);

  useEffect(() => {
    const t = window.setTimeout(() => { if (mxNodig(d)) update((dd) => { mxVerwerk(dd); }); }, 1200);
    return () => window.clearTimeout(t);
  }, [d.verantwoordingen, d.meldingen, d.mxDefs, d.mx, d.maatregelen]);

  useEffect(() => {
    localStorage.setItem('beperkt', beperkt ? '1' : '0');
  }, [beperkt]);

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
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer' : ''} ${beperkt ? 'beperkt' : ''}`}>
      <aside className="appbar">
        <button className="ab-btn ab-zoek" title="Zoeken" aria-label="Zoeken" onClick={() => setZoeken(true)}>
          <Search size={19} />
        </button>
        <a className="ab-btn" href="#/berichten" title="Berichten" aria-label={post ? `Berichten, ${post} ongelezen` : 'Berichten'}>
          <Mail size={19} />
          {post > 0 && <span className="teller">{post}</span>}
        </a>
        <button className="ab-btn" title="Help" aria-label="Help" onClick={() => setHelp(true)}>
          <CircleHelp size={19} />
        </button>
        <div className="spacer" />
        <button className="ab-btn" title={beperkt ? 'Beperkte modus staat aan' : 'Beperkte modus'} aria-label={beperkt ? 'Beperkte modus uitzetten' : 'Beperkte modus aanzetten'} aria-pressed={beperkt} onClick={() => (beperkt ? setTerugVraag(true) : (setBeperkt(true), toast('Beperkte modus staat aan', 'info')))}>
          {beperkt ? <ShieldCheck size={19} /> : <Shield size={19} />}
          {beperkt && <span className="stip" />}
        </button>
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
          <a className="wordmark" href="#/vandaag">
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
                {n.id === 'verantwoorden' && open > 0 && uit !== n.id ? <span className="count">{open}</span> : null}
                {n.sub && (uit === n.id ? <ChevronUp className="pijl" size={19} /> : <ChevronRight className="pijl" size={19} />)}
              </a>
              {n.sub && uit === n.id && n.sub.map((x) => (
                <a key={x.id} href={`#/${x.href}`} className={`nav-sub ${n.id === activeId && x.id === subId ? 'on' : ''}`}>
                  {x.label}
                  {x.id === 'verantwoordingen' && open > 0 ? <span className="count">{open}</span> : null}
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
          <a className="wordmark" href="#/vandaag">
            Intranet<span className="dot">.</span>
          </a>
          <span style={{ flex: 1 }} />
          <button className="tb-zoek" aria-label="Zoeken" onClick={() => setZoeken(true)}>
            <Search size={20} />
          </button>
        </div>
        {sync.error && <div className="sync-error">{sync.error}</div>}
        <div className={`content page-enter page-${pageId}`} key={pageId}>
          {PAGINAS[pageId]()}
        </div>
      </div>
      {zoeken && <Zoeken onClose={() => setZoeken(false)} />}
      {help && <HelpMenu onClose={() => setHelp(false)} />}
      {terugVraag && (
        <Modal title="Volledige modus" onClose={() => setTerugVraag(false)} foot={<>
          <button className="btn ghost" onClick={() => setTerugVraag(false)}>Annuleren</button>
          <button className="btn primary" onClick={() => { setBeperkt(false); setTerugVraag(false); }}>Naar volledige modus</button>
        </>}>
          <p>Wil je terug naar de volledige modus? Foto’s en persoonlijke gegevens van leerlingen worden dan weer getoond. Controleer of je scherm niet gedeeld wordt.</p>
        </Modal>
      )}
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
