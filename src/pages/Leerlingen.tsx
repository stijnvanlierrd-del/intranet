import { ReactNode, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { Empty, Field, go, PageHead, useRoute } from '../components/ui';
import { occurrences } from '../lib/agenda';
import { addDays, capital, DAYS_LONG, fmtDayMonth, fmtLong, shortTime, startOfWeek, today, uid, weekday } from '../lib/dates';
import { periode, schuif } from '../lib/periode';
import { CODES, leerlingen, sorteer, vanVerantwoording, verwijderLeerling, wijzigLeerling } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { Leerling, Ouder } from '../lib/types';
import { LeerlingElo } from './Elo';
import { FotoKiezer, LeerlingenBeheer } from './LesVerantwoorden';

const opgeslagen = () => toast('Wijzigingen zijn opgeslagen.');

export default function Leerlingen() {
  const d = useData();
  const route = useRoute();
  const l = route[1] ? leerlingen(d).find((x) => x.id === route[1]) : undefined;
  if (!route[1]) return <Overzicht />;
  if (!l) {
    return (
      <>
        <PageHead title="Leerlingen" crumb="Leerlingen" />
        <Empty text="Deze leerling bestaat niet (meer)." action="Naar alle leerlingen" onAction={() => go('leerlingen')} />
      </>
    );
  }
  if (route[2] === 'elo') return <LeerlingElo key={l.id} l={l} />;
  if (route[2] === 'agenda') return <Kaart l={l} deel="Agenda"><LesAgenda l={l} /></Kaart>;
  if (route[2] === 'begeleiding') return <Kaart l={l} deel="Begeleiding"><Begeleiding l={l} /></Kaart>;
  return <Basisgegevens key={l.id} l={l} />;
}

function Overzicht() {
  const d = useData();
  const [zoek, setZoek] = useState('');
  const [klas, setKlas] = useState('');
  const alle = sorteer(leerlingen(d), 'achternaam');
  const klassen = [...new Set(alle.map((l) => l.group).filter((g) => g !== undefined))].sort();
  const q = zoek.trim().toLowerCase();
  const rows = alle.filter((l) => (!klas || l.group === klas) && (!q || `${l.name} ${l.group ?? ''} ${l.nr ?? ''}`.toLowerCase().includes(q)));
  return (
    <div className="vw">
      <PageHead title="Leerlingen" crumb="Leerlingen" />
      <div className="mk-filterrij">
        <input className="input" type="search" placeholder="Zoek op leerlingnaam, groep of stamnummer" aria-label="Zoek leerling" value={zoek} onChange={(e) => setZoek(e.target.value)} />
        <select className="select" aria-label="Klas" value={klas} onChange={(e) => setKlas(e.target.value)}>
          <option value="">Alle klassen</option>
          {klassen.map((k) => <option key={k}>{k}</option>)}
        </select>
      </div>
      <LeerlingenBeheer rows={rows} />
    </div>
  );
}

export function GroepPaneel({ l, tab }: { l: Leerling; tab?: boolean }) {
  const d = useData();
  const route = useRoute();
  const [open, setOpen] = useState(true);
  const rows = sorteer(leerlingen(d).filter((x) => x.group === l.group), 'achternaam');
  if (!open) return <button className="pl-open" aria-label="Leerlingen uitklappen" onClick={() => setOpen(true)}><ChevronsLeft size={18} /></button>;
  return (
    <aside className={`pl-paneel ${tab ? 'met-tab' : ''}`}>
      <header>
        <h2>{tab ? 'leerlingen' : 'Leerlingen'}</h2>
        <button aria-label="Leerlingen inklappen" onClick={() => setOpen(false)}><ChevronsRight size={18} /></button>
      </header>
      <div className="pl-groep">
        <h3>{l.group ? `Groep ${l.group}` : 'Zonder groep'}</h3>
        <ul className="pl-lijst">
          {rows.map((x) => (
            <li key={x.id}>
              <a href={`#/${['leerlingen', x.id, ...route.slice(2)].join('/')}`} className={x.id === l.id ? 'on' : ''} aria-current={x.id === l.id ? 'page' : undefined}>
                <Foto name={x.name} photo={x.photo} />
                <span>{x.name}<small>{x.group ?? ''}</small></span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

export const leerlingTitel = (l: Leerling) => `${l.name}${l.nr ? ` (${l.nr})` : ''}${l.group ? ` – ${l.group}` : ''}`;

function Kaart({ l, deel, children }: { l: Leerling; deel: string; children: ReactNode }) {
  return (
    <div className="pl">
      <div className="pl-main">
        <PageHead title={leerlingTitel(l)} crumb={deel} parent={{ label: 'Leerlingen', href: '#/leerlingen' }} />
        {children}
      </div>
      <GroepPaneel l={l} />
    </div>
  );
}

function Box({ title, acties, children }: { title: string; acties?: ReactNode; children: ReactNode }) {
  return (
    <section className="mk-box">
      <header><h3>{title}</h3>{acties}</header>
      <div className="mk-box-in">{children}</div>
    </section>
  );
}

function Wijzig({ onWijzig, onVerwijder }: { onWijzig: () => void; onVerwijder?: () => void }) {
  return (
    <span className="mk-acties">
      <button onClick={onWijzig}><Pencil size={15} /> Wijzigen</button>
      {onVerwijder && <button onClick={onVerwijder}><Trash2 size={15} /> Verwijderen</button>}
    </span>
  );
}

const TABS = [['algemeen', 'Algemeen'], ['ouders', 'Ouders/verzorgers'], ['aanvullend', 'Aanvullend'], ['intern', 'Interne info']] as const;

function Basisgegevens({ l }: { l: Leerling }) {
  const route = useRoute();
  const tab = TABS.find(([k]) => k === route[3])?.[0] ?? 'algemeen';
  return (
    <Kaart l={l} deel="Basisgegevens">
      <div className="mk-tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => go(`leerlingen/${l.id}/basis/${k}`)}>{label}</button>
        ))}
      </div>
      {tab === 'algemeen' && <Algemeen l={l} />}
      {tab === 'ouders' && <Ouders l={l} />}
      {tab === 'aanvullend' && <Tekst l={l} veld="aanvullend" title="Aanvullende gegevens" leeg="Er zijn geen aanvullende gegevens." />}
      {tab === 'intern' && <Tekst l={l} veld="kenmerk" title="Kenmerken" leeg="Er zijn geen kenmerken. Een kenmerk geeft het blauwe uitroepteken bij het verantwoorden." />}
    </Kaart>
  );
}

const VELDEN: [keyof Omit<Leerling, 'ouders' | 'photo' | 'id' | 'kenmerk' | 'aanvullend'>, string, string][] = [
  ['name', 'Naam', 'text'], ['nr', 'Stamnummer', 'text'], ['group', 'Groep', 'text'], ['birthday', 'Geboortedatum', 'date'], ['email', 'E-mailadres', 'email'], ['phone', 'Telefoon', 'tel'], ['address', 'Adres', 'text'],
];

function Algemeen({ l }: { l: Leerling }) {
  const [vorm, setVorm] = useState<Leerling | null>(null);
  const bewaar = () => {
    if (!vorm) return;
    if (!vorm.name.trim()) return toast('Vul een naam in.', 'fout');
    const patch = Object.fromEntries(VELDEN.map(([k]) => [k, vorm[k]?.trim() || undefined]));
    update((dd) => wijzigLeerling(dd, l.id, patch));
    setVorm(null);
    opgeslagen();
  };
  return (
    <Box title="Persoonlijke gegevens" acties={!vorm && <Wijzig onWijzig={() => setVorm({ ...l })} onVerwijder={l.id === 'ik' ? undefined : () => {
      if (!window.confirm(`${l.name} verwijderen uit je leerlinglijst?`)) return;
      update((dd) => verwijderLeerling(dd, l.id));
      go('leerlingen');
      toast(`${l.name} is verwijderd.`);
    }} />}>
      <div className="mk-persoon">
        <div><Foto name={l.name} photo={l.photo} /><FotoKiezer l={l} /></div>
        {vorm ? (
          <form onSubmit={(e) => { e.preventDefault(); bewaar(); }}>
            {VELDEN.map(([k, label, type]) => (
              <Field key={k} label={label}><input className="input" type={type} value={vorm[k] ?? ''} onChange={(e) => setVorm({ ...vorm, [k]: e.target.value })} /></Field>
            ))}
            <Knoppen onStop={() => setVorm(null)} />
          </form>
        ) : (
          <dl>
            {VELDEN.map(([k, label]) => (
              <div key={k}><dt>{label}</dt><dd>{(k === 'birthday' && l.birthday ? fmtLong(l.birthday).replace(/^\S+ /, '') : l[k]) || '–'}</dd></div>
            ))}
          </dl>
        )}
      </div>
    </Box>
  );
}

export function Knoppen({ onStop }: { onStop: () => void }) {
  return (
    <div className="mk-knoppen">
      <button type="button" className="btn ghost" onClick={onStop}>Annuleren</button>
      <button type="submit" className="btn primary">Opslaan</button>
    </div>
  );
}

function Tekst({ l, veld, title, leeg }: { l: Leerling; veld: 'aanvullend' | 'kenmerk'; title: string; leeg: string }) {
  const [tekst, setTekst] = useState<string | null>(null);
  return (
    <Box title={title} acties={tekst === null && <Wijzig onWijzig={() => setTekst(l[veld] ?? '')} onVerwijder={l[veld] ? () => { update((dd) => wijzigLeerling(dd, l.id, { [veld]: undefined })); opgeslagen(); } : undefined} />}>
      {tekst === null ? <p className={l[veld] ? 'mk-tekst' : 'mk-leeg'}>{l[veld] || leeg}</p> : (
        <form onSubmit={(e) => { e.preventDefault(); update((dd) => wijzigLeerling(dd, l.id, { [veld]: tekst.trim() || undefined })); setTekst(null); opgeslagen(); }}>
          <textarea className="textarea" rows={6} autoFocus aria-label={title} value={tekst} onChange={(e) => setTekst(e.target.value)} />
          <Knoppen onStop={() => setTekst(null)} />
        </form>
      )}
    </Box>
  );
}

const OUDER: [keyof Omit<Ouder, 'id'>, string, string][] = [['name', 'Naam', 'text'], ['relatie', 'Relatie', 'text'], ['phone', 'Telefoon', 'tel'], ['email', 'E-mailadres', 'email']];

function Ouders({ l }: { l: Leerling }) {
  const [vorm, setVorm] = useState<Ouder | null>(null);
  const ouders = l.ouders ?? [];
  const zet = (xs: Ouder[]) => { update((dd) => wijzigLeerling(dd, l.id, { ouders: xs })); opgeslagen(); };
  const formulier = vorm && (
    <form className="mk-vorm" onSubmit={(e) => {
      e.preventDefault();
      if (!vorm.name.trim()) return toast('Vul een naam in.', 'fout');
      zet(ouders.some((o) => o.id === vorm.id) ? ouders.map((o) => (o.id === vorm.id ? vorm : o)) : [...ouders, vorm]);
      setVorm(null);
    }}>
      {OUDER.map(([k, label, type]) => <Field key={k} label={label}><input className="input" type={type} value={vorm[k]} onChange={(e) => setVorm({ ...vorm, [k]: e.target.value })} /></Field>)}
      <Knoppen onStop={() => setVorm(null)} />
    </form>
  );
  const nieuw = !!vorm && !ouders.some((o) => o.id === vorm.id);
  return (
    <>
      {ouders.map((o) => (
        <Box key={o.id} title={o.name} acties={vorm?.id !== o.id && <Wijzig onWijzig={() => setVorm(o)} onVerwijder={() => zet(ouders.filter((x) => x.id !== o.id))} />}>
          {vorm?.id === o.id ? formulier : <dl>{OUDER.slice(1).map(([k, label]) => <div key={k}><dt>{label}</dt><dd>{o[k] || '–'}</dd></div>)}</dl>}
        </Box>
      ))}
      {nieuw ? <Box title="Nieuwe ouder/verzorger">{formulier}</Box> : (
        <button className="btn" onClick={() => setVorm({ id: uid(), name: '', relatie: '', phone: '', email: '' })}><Plus size={16} /> Ouder/verzorger</button>
      )}
    </>
  );
}

function LesAgenda({ l }: { l: Leerling }) {
  const d = useData();
  const [dag, setDag] = useState(today());
  const van = startOfWeek(dag);
  const p = periode('week', dag);
  const lessen = occurrences(d, van, addDays(van, 6), false).filter((o) => o.appt.isLesson);
  const dagen = [...new Set(lessen.map((o) => o.date))];
  return (
    <>
      <div className="mk-week">
        <button className="mk-rond" aria-label="Vorige week" onClick={() => setDag(schuif('week', dag, -1))}><ChevronLeft size={20} /></button>
        <div><b>{capital(p.label)}</b><i>{p.nu || ' '}</i></div>
        <button className="mk-rond" aria-label="Volgende week" onClick={() => setDag(schuif('week', dag, 1))}><ChevronRight size={20} /></button>
      </div>
      {!dagen.length && <Empty text="Er staan geen lessen in deze week." action="Naar de agenda" onAction={() => go('agenda')} />}
      {dagen.map((dg) => (
        <Box key={dg} title={`${capital(DAYS_LONG[weekday(dg)])} ${fmtDayMonth(dg)}`}>
          <ul className="mk-lessen">
            {lessen.filter((o) => o.date === dg).map((o) => {
              const v = d.verantwoordingen[o.key];
              const codes = v ? vanVerantwoording(v).regs[l.id] ?? [] : [];
              return (
                <li key={o.key} className={o.cancelled ? 'vervalt' : ''}>
                  <a href={`#/agenda/verantwoorden/${encodeURIComponent(o.key)}`}>
                    <span className="nr">{o.lesLabel ?? '–'}</span>
                    <b>{o.appt.title}</b>
                    <span>{shortTime(o.start)} - {shortTime(o.end)}{o.appt.location ? ` • ${o.appt.location}` : ''}</span>
                    <em>{o.cancelled ? 'Vervalt' : v ? CODES.filter((c) => codes.includes(c.code)).map((c) => c.lang).join(', ') || '–' : 'Niet verantwoord'}</em>
                  </a>
                </li>
              );
            })}
          </ul>
        </Box>
      ))}
    </>
  );
}

function Begeleiding({ l }: { l: Leerling }) {
  const d = useData();
  const notities = Object.values(d.verantwoordingen)
    .map((v) => ({ v, tekst: vanVerantwoording(v).notities[l.id] }))
    .filter((x) => x.tekst)
    .sort((a, b) => b.v.date.localeCompare(a.v.date));
  const maatregelen = d.maatregelen.filter((m) => m.leerlingId === l.id).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <Box title="Lesnotities (LVS)">
        {notities.length ? <dl>{notities.map(({ v, tekst }) => <div key={v.key}><dt>{v.subject}, {fmtDayMonth(v.date)}</dt><dd>{tekst}</dd></div>)}</dl> : <p className="mk-leeg">Er zijn geen lesnotities.</p>}
      </Box>
      <Box title="Terugkommaatregelen" acties={<span className="mk-acties"><button onClick={() => go('aanwezigheid/terugkomers')}>Bekijken</button></span>}>
        {maatregelen.length ? <dl>{maatregelen.map((m) => <div key={m.id}><dt>{m.soort}, {fmtDayMonth(m.date)}</dt><dd>{m.start} - {m.end}{m.omschrijving ? ` • ${m.omschrijving}` : ''} • {m.gemeld === undefined ? 'Nog niet afgehandeld' : m.gemeld ? 'Gemeld' : 'Niet gemeld'}</dd></div>)}</dl> : <p className="mk-leeg">Er zijn geen terugkommaatregelen.</p>}
      </Box>
    </>
  );
}
