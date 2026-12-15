import { ReactNode, useState } from 'react';
import { ArrowUpAZ, Ban, Camera, Check, ChevronDown, ChevronLeft, ChevronsLeft, ChevronsRight, ChevronUp, CircleAlert, CircleCheck, CircleHelp, Printer, RefreshCw, Trash2, UserRound, Video, X } from 'lucide-react';
import LessonItems from '../components/LessonItems';
import { AfspraakKlassen } from '../components/Klassen';
import WieIsWie from '../components/WieIsWie';
import { BevestigVerantwoorden, Foto, pasfoto } from '../components/Presentie';
import { Card, Empty, Field, go, Modal, PageHead, useTitel } from '../components/ui';
import { Occ, occurrences, openVerantwoordingen, setCancelled } from '../lib/agenda';
import { addDays, capital, DAYS_SHORT, fmtLong, MONTHS_SHORT, parseIso, schoolYearStart, shortTime, today, uid, weekday } from '../lib/dates';
import { CODES, concept, heeftAanwezigheid, tellingen, IK, leerlingen, leerlingenVan, REDENEN, redenVan, sorteer, splitNaam, vanVerantwoording, verantwoord, verwijderLeerling, wijzigConcept, wijzigLeerling, zetCode, zetReden } from '../lib/registraties';
import { getUser, hasUnsaved, loadFromNeon, persistNow, toast, update, useData } from '../lib/store';
import { Code, Leerling } from '../lib/types';
import { vakcode } from '../lib/vakken';
import { maatregelenVan, momentNaam, momentPad, openMomenten } from '../lib/terugkomers';
import '../verantwoorden.css';

const TABS = [
  ['fotoboek', 'Fotoboek'],
  ['lijst', 'Leerlinglijst'],
  ['huiswerk', 'Huiswerk en toetsen'],
  ['informatie', 'Informatie'],
  ['aantekening', 'Aantekening'],
  ['hulp', 'Hulpmiddelen'],
] as const;
type Tab = (typeof TABS)[number][0];
type Detail = 'registraties' | 'lesnotities' | 'kenmerken';

const pad = (key: string) => `agenda/verantwoorden/${encodeURIComponent(key)}`;
const lesKop = (o: Occ) => {
  const dt = parseIso(o.date);
  return `${capital(DAYS_SHORT[weekday(o.date)])}${o.lesLabel ?? ''} ${dt.getDate()} ${MONTHS_SHORT[dt.getMonth()]} ${vakcode(o.appt.subject ?? o.appt.title)}`;
};

export function TeVerantwoorden() {
  const d = useData();
  const open = openVerantwoordingen(d);
  const [vraag, setVraag] = useState<Occ[] | null>(null);
  const klaar = Object.values(d.verantwoordingen).sort((a, b) => (a.date === b.date ? (a.lesNr ?? 0) - (b.lesNr ?? 0) : a.date < b.date ? 1 : -1)).slice(0, 12);
  return (
    <>
      <PageHead title="Verantwoorden" crumb="Verantwoorden" />
      <Card
        title={`Nog te verantwoorden (${open.length})`}
        sub="Klik op een les om het fotoboek of de leerlinglijst te openen."
        actions={open.length > 1 ? <button className="btn" onClick={() => setVraag(open)}><Check size={16} /> Alles verantwoorden</button> : undefined}
      >
        {open.length ? (
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>Uur</th><th>Les</th><th>Datum</th><th>Tijd</th><th /></tr></thead>
              <tbody>
                {open.map((o) => (
                  <tr key={o.key}>
                    <td><b>{o.lesLabel ?? '–'}</b></td>
                    <td><a href={`#/${pad(o.key)}`}>{o.appt.title}</a></td>
                    <td>{fmtLong(o.date)}</td>
                    <td>{o.start} - {o.end}</td>
                    <td>
                      <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <button className="btn sm ghost" onClick={() => { update((dd) => setCancelled(dd, o.appt.id, o.date, true)); toast(`${o.appt.title} is vervallen`, 'info'); }}>
                          <Ban size={14} /> Les vervallen
                        </button>
                        <button className="btn sm primary" onClick={() => go(pad(o.key))}>Openen</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="Je hebt alle lessen verantwoord." action="Naar de agenda" onAction={() => go('agenda')} />
        )}
      </Card>
      {openMomenten(d).length > 0 && (
        <Card title={`Terugkommomenten te verantwoorden (${openMomenten(d).length})`} sub="Leerlingen met een terugkommaatregel die zich moesten melden.">
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>Maatregel</th><th>Datum</th><th>Tijd</th><th>Leerlingen</th><th /></tr></thead>
              <tbody>
                {openMomenten(d).map((k) => {
                  const ms = maatregelenVan(d, k);
                  return (
                    <tr key={k}>
                      <td><a href={`#/${momentPad(k)}`}>{momentNaam(ms)}</a></td>
                      <td>{fmtLong(ms[0].date)}</td>
                      <td>{ms[0].start} - {ms[0].end}</td>
                      <td>{ms.length}</td>
                      <td><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sm primary" onClick={() => go(momentPad(k))}>Openen</button></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {klaar.length > 0 && (
        <Card title="Laatst verantwoord" className="vw-klaar">
          <ul className="list">
            {klaar.map((v) => (
              <li key={v.key}>
                <a style={{ flex: 1 }} href={`#/${pad(v.key)}`}>{v.subject}</a>
                <span className="muted small">{fmtLong(v.date)}</span>
                <span className="pill">{v.status}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {vraag && (
        <BevestigVerantwoorden
          wat={`${vraag.length} lessen`}
          onConfirm={() => {
            update((dd) => vraag.forEach((o) => verantwoord(dd, o)));
            toast(`${vraag.length} lessen verantwoord`);
          }}
          onClose={() => setVraag(null)}
        />
      )}
    </>
  );
}

function Blok({ title, children, vast }: { title: string; children: ReactNode; vast?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="vw-blok">
      <header>
        <h3>{title}</h3>
        {!vast && (
          <button aria-label={open ? `${title} inklappen` : `${title} uitklappen`} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        )}
      </header>
      {open && children}
    </section>
  );
}

export function FotoKiezer({ l }: { l: Leerling }) {
  return (
    <div className="vw-fotokiezer">
      <label className="btn sm">
        <Camera size={14} /> Foto kiezen
        <input
          type="file"
          accept="image/*"
          aria-label={`Foto kiezen voor ${l.name}`}
          onChange={async (e) => {
            const input = e.target;
            const f = input.files?.[0];
            input.value = '';
            if (!f) return;
            try {
              const photo = await pasfoto(f);
              update((dd) => wijzigLeerling(dd, l.id, { photo }));
            } catch {
              toast('Deze foto kan niet worden gelezen. Kies een JPG of PNG.', 'fout');
            }
          }}
        />
      </label>
      {l.photo && (
        <button className="btn sm icon ghost" aria-label={`Foto van ${l.name} verwijderen`} onClick={() => update((dd) => wijzigLeerling(dd, l.id, { photo: undefined }))}>
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function LeerlingenBeheer({ rows, groep = '' }: { rows: Leerling[]; groep?: string }) {
  const [namen, setNamen] = useState('');
  const [klas, setKlas] = useState(groep);
  const add = () => {
    const xs = namen.split(/[\n;]/).map((x) => x.trim()).filter(Boolean);
    if (!xs.length) return toast('Vul minstens één naam in.', 'fout');
    update((dd) => {
      for (const name of xs) dd.persons.push({ id: uid(), name, role: 'klasgenoot', group: klas.trim() || undefined });
    });
    setNamen('');
    toast(xs.length === 1 ? `${xs[0]} toegevoegd` : `${xs.length} leerlingen toegevoegd`);
  };
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="vw-toevoegen">
        <Field label="Leerlingen toevoegen (één naam per regel)">
          <textarea className="textarea" rows={4} value={namen} onChange={(e) => setNamen(e.target.value)} />
        </Field>
        <Field label="Groep">
          <input className="input" value={klas} onChange={(e) => setKlas(e.target.value)} placeholder="Bijv. 4V1" />
        </Field>
        <button className="btn primary" onClick={add}>Toevoegen</button>
      </div>
      <div className="vw-tabel-wrap">
        <table className="vw-tabel vw-beheer">
          <thead><tr><th>Naam</th><th>Groep</th><th>Geboortedatum</th><th>Foto</th><th /></tr></thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td><div className="vw-naam"><Foto name={l.name} photo={l.photo} /><input aria-label="Naam" value={l.name} onChange={(e) => update((dd) => wijzigLeerling(dd, l.id, { name: e.target.value }))} /></div></td>
                <td><input aria-label={`Groep van ${l.name}`} key={l.group ?? ''} defaultValue={l.group ?? ''} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} onBlur={(e) => { const g = e.target.value.trim() || undefined; if (g !== l.group) update((dd) => wijzigLeerling(dd, l.id, { group: g })); }} /></td>
                <td><input type="date" aria-label={`Geboortedatum van ${l.name}`} value={l.birthday ?? ''} onChange={(e) => update((dd) => wijzigLeerling(dd, l.id, { birthday: e.target.value || undefined }))} /></td>
                <td><FotoKiezer l={l} /></td>
                <td className="vw-rijacties">
                  <button className="btn sm ghost" onClick={() => go(`leerlingen/${l.id}`)}>Openen</button>
                  {l.id !== IK && (
                    <button
                      className="btn sm icon ghost danger"
                      aria-label={`${l.name} verwijderen`}
                      onClick={() => {
                        if (window.confirm(`${l.name} verwijderen uit je leerlinglijst?`)) update((dd) => verwijderLeerling(dd, l.id));
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Hulpmiddelen({ rows }: { rows: Leerling[] }) {
  const [beurt, setBeurt] = useState('');
  const [grootte, setGrootte] = useState(4);
  const [groepen, setGroepen] = useState<string[][]>([]);
  const maak = () => {
    const xs = rows.map((r) => r.name);
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    const n = Math.ceil(xs.length / grootte);
    setGroepen(Array.from({ length: n }, (_, g) => xs.filter((_x, i) => i % n === g)));
  };
  return (
    <div className="vw-hulp">
      <Blok title="Beurtenkiezer" vast>
        <div className="vw-blok-in">
          <p>Kies een willekeurige aanwezige leerling.</p>
          <button className="btn" disabled={!rows.length} onClick={() => setBeurt(rows[Math.floor(Math.random() * rows.length)].name)}>Kies een leerling</button>
          {beurt && <p className="vw-beurt" aria-live="polite">{beurt}</p>}
        </div>
      </Blok>
      <Blok title="Groepjes maken" vast>
        <div className="vw-blok-in">
          <div className="row">
            <label>Leerlingen per groepje <input className="input" style={{ width: 70 }} type="number" min={2} max={10} value={grootte} onChange={(e) => setGrootte(Math.min(10, Math.max(2, Number(e.target.value) || 2)))} /></label>
            <button className="btn" disabled={!rows.length} onClick={maak}>Maak groepjes</button>
          </div>
          {groepen.length > 0 && <ol>{groepen.map((g, i) => <li key={i}>{g.join(', ')}</li>)}</ol>}
        </div>
      </Blok>
    </div>
  );
}

export default function LesVerantwoorden({ occKey }: { occKey: string }) {
  const d = useData();
  const date = occKey.slice(occKey.lastIndexOf('@') + 1);
  const geldig = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const buurt = geldig ? occurrences(d, addDays(date, -21), addDays(date, 21), false).filter((x) => x.appt.isLesson) : [];
  const o = buurt.find((x) => x.key === occKey);
  const [sub, setSub] = useState<'registraties' | 'verantwoorden' | 'leerlingen'>('verantwoorden');
  const [tab, setTab] = useState<Tab>(d.settings.presentieView ?? 'fotoboek');
  const [paneel, setPaneel] = useState(true);
  const [paneelTab, setPaneelTab] = useState<'weergave' | 'details'>('weergave');
  const [detail, setDetail] = useState<Detail>('registraties');
  const [sel, setSel] = useState<string[]>([]);
  const [focus, setFocus] = useState(IK);
  const [melden, setMelden] = useState(false);
  const [vraag, setVraag] = useState(false);
  const [uitleg, setUitleg] = useState(false);
  const [spel, setSpel] = useState(false);
  useTitel('Les verantwoorden');

  if (!o) {
    return (
      <>
        <PageHead title="Verantwoorden" crumb="Verantwoorden" />
        <Empty text="Deze les bestaat niet (meer)." action="Naar het overzicht" onAction={() => go('agenda/verantwoorden')} />
      </>
    );
  }

  const sort = d.settings.presentieSort ?? 'achternaam';
  const klassen = o.appt.klassen ?? [];
  const rows = sorteer(leerlingenVan(d, klassen), sort);
  const c = concept(d, o.key);
  const codes = (id: string): Code[] => c.regs[id] ?? [];
  const gedaan = d.verantwoordingen[o.key];
  const gewijzigd = !!d.concepten[o.key];
  const kop = `${lesKop(o)}${klassen.length || d.settings.klas ? ` – ${klassen.join(', ') || d.settings.klas}` : ''}`;
  const lessen = buurt.filter((x) => !x.cancelled || x.key === o.key);
  const at = lessen.findIndex((x) => x.key === o.key);
  const jarig = rows.filter((l) => l.birthday?.slice(5) === o.date.slice(5));
  const persoon = rows.find((l) => l.id === focus) ?? rows[0] ?? leerlingen(d)[0];
  const leeftijd = (l: Leerling) => (l.birthday ? Number(o.date.slice(0, 4)) - Number(l.birthday.slice(0, 4)) : undefined);
  const jaarStart = schoolYearStart(o.date);
  const vakVan = (s: string) => vakcode(s);
  const telVan = (id: string, code: 'AB' | 'TL', alleenMijn: boolean) => Object.values(d.verantwoordingen)
    .filter((v) => v.date >= jaarStart && v.date <= o.date && (!alleenMijn || vakVan(v.subject) === vakVan(o.appt.subject ?? o.appt.title)))
    .reduce((n, v) => n + tellingen(v, id).filter((t) => (code === 'AB' ? t.code === 'AB' || t.code === 'ZK' : t.code === code)).length, 0);
  const dagLessen = occurrences(d, o.date, o.date, false).filter((x) => x.appt.isLesson).sort((a, b) => a.start.localeCompare(b.start));
  const melding = (l: Leerling) => [l.kenmerk, c.notities[l.id]].filter(Boolean).join(' · ');

  const zet = (ids: string[], code: Code, aan: boolean) =>
    update((dd) => wijzigConcept(dd, o.key, (x) => ids.forEach((id) => { x.regs[id] = zetCode(x.regs[id], code, aan); })));
  const notitie = (id: string, t: string) => update((dd) => wijzigConcept(dd, o.key, (x) => { x.notities[id] = t; }));
  const kies = (id: string) => {
    setFocus(id);
    setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  };
  const kiesTab = (t: Tab) => {
    setTab(t);
    if (t === 'fotoboek' || t === 'lijst') update((dd) => { dd.settings.presentieView = t; });
  };
  const ververs = async () => {
    const u = getUser();
    if (!u || u.id === 'test') return toast('Alles is bijgewerkt.');
    try {
      if (hasUnsaved()) await persistNow();
      await loadFromNeon(u);
      toast('Alles is bijgewerkt.');
    } catch {
      toast('Verversen is niet gelukt.', 'fout');
    }
  };
  const stopMelden = () => {
    const rest = rows.filter((l) => !heeftAanwezigheid(codes(l.id))).map((l) => l.id);
    const iemand = rows.some((l) => codes(l.id).includes('P'));
    setMelden(false);
    if (!iemand || !rest.length) return;
    zet(rest, 'AB', true);
    toast(`${rest.length} niet gemelde ${rest.length === 1 ? 'leerling staat' : 'leerlingen staan'} nu op absent. Controleer dit voor je verantwoordt.`, 'info');
  };

  const actiebalk = (
    <div className="vw-acties">
      {sel.length ? (
        <>
          <b>{sel.length} gekozen</b>
          {CODES.map(({ code, kort, lang }) => {
            const aan = sel.every((id) => codes(id).includes(code));
            return <button key={code} title={lang} aria-label={lang} aria-pressed={aan} className={aan ? 'on' : ''} onClick={() => zet(sel, code, !aan)}>{kort}</button>;
          })}
          <button className="tekst" onClick={() => setSel([])}><X size={14} /> Deselecteren</button>
        </>
      ) : (
        <button className={`vw-present ${melden ? 'on' : ''}`} onClick={() => (melden ? stopMelden() : setMelden(true))}>
          <Check size={17} /> {melden ? 'Present melden stoppen' : 'Present melden starten'}
        </button>
      )}
      {melden && !sel.length && <span className="muted">Klik op iedereen die er is.</span>}
      <button className="vw-knop" onClick={() => setVraag(true)}>Verantwoorden</button>
    </div>
  );

  const regelDetail = (l: Leerling) =>
    detail === 'lesnotities' ? c.notities[l.id] : detail === 'kenmerken' ? l.kenmerk : '';

  return (
    <div className="vw">
      <header className="vw-kop">
        <button className="vw-terug" aria-label="Terug" onClick={() => go('agenda/verantwoorden')}><ChevronLeft size={22} /></button>
        <h1>{kop}<span>.</span></h1>
        <nav aria-label="Onderdelen">
          {(['registraties', 'verantwoorden', 'leerlingen'] as const).map((s) => (
            <button key={s} className={sub === s ? 'on' : ''} aria-current={sub === s ? 'page' : undefined} onClick={() => setSub(s)}>{s}</button>
          ))}
        </nav>
        <div className="vw-rond">
          <button aria-label="Uitleg" title="Uitleg" onClick={() => setUitleg(true)}><CircleHelp size={18} /></button>
          <button aria-label="Afdrukken" title="Afdrukken" onClick={() => window.print()}><Printer size={18} /></button>
          <button aria-label="Verversen" title="Verversen" onClick={() => void ververs()}><RefreshCw size={18} /></button>
        </div>
      </header>
      <p className={`vw-status ${gedaan && !gewijzigd ? 'ok' : ''}`} role="status">
        {gedaan && !gewijzigd ? <CircleCheck size={15} /> : <CircleAlert size={15} />}
        {o.cancelled ? 'Deze les vervalt.' : !gedaan ? 'De les is nog niet verantwoord.' : gewijzigd ? 'Je wijzigingen zijn nog niet verantwoord.' : 'De les is verantwoord.'}
      </p>

      <div className="vw-raster">
        <div className="vw-hoofd">
          {sub === 'verantwoorden' && (
            <>
              <div className="vw-tabs" role="tablist">
                {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => kiesTab(k)}>{l}</button>)}
              </div>
              {(tab === 'fotoboek' || tab === 'lijst') && actiebalk}
              {tab === 'fotoboek' && (
                <ul className="vw-boek">
                  {rows.map((l) => {
                    const [voor, achter] = splitNaam(l.name);
                    const cs = codes(l.id);
                    const gekozen = sel.includes(l.id);
                    return (
                      <li key={l.id} className={`${gekozen ? 'sel' : ''} ${cs.includes('P') ? 'present' : ''}`}>
                        <button className="vw-kaart" aria-label={melden ? `${l.name} present melden` : `${l.name} kiezen`} aria-pressed={melden ? cs.includes('P') : gekozen} onClick={() => (melden ? zet([l.id], 'P', !cs.includes('P')) : kies(l.id))}>
                          <span className="vw-foto">{l.photo ? <img src={l.photo} alt="" /> : <UserRound size={30} strokeWidth={2.2} />}</span>
                          <span className="vw-vak">{(melden ? cs.includes('P') : gekozen) && <Check size={14} strokeWidth={3} />}</span>
                          {melding(l) && <span className="vw-let" title={melding(l)}>!</span>}
                          {detail === 'registraties' && cs.length > 0 && <span className="vw-codes">{CODES.filter((x) => cs.includes(x.code)).map((x) => <i key={x.code} title={x.lang} className={`c-${x.code}`}>{x.kort}</i>)}</span>}
                          <span className="vw-kaartnaam">{voor}<br />{achter || ' '}</span>
                          {regelDetail(l) && <span className="vw-regel">{regelDetail(l)}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {tab === 'lijst' && (
                <div className="vw-tabel-wrap">
                  <table className="vw-tabel">
                    <thead>
                      <tr>
                        <th className="smal"><input type="checkbox" aria-label="Iedereen kiezen" checked={sel.length === rows.length} onChange={() => setSel(sel.length === rows.length ? [] : rows.map((r) => r.id))} /></th>
                        <th className="smal" title="Let op">!</th>
                        <th>Naam</th>
                        {detail === 'registraties' && <th className="cel" title="Volgt de les online"><Video size={15} aria-label="Online" /></th>}
                        <th>Groep</th>
                        {detail === 'registraties' ? CODES.slice(1).map(({ code, kort, lang }) => (
                          <th key={code} className="cel" title={lang}>
                            {code === 'P' ? (
                              <button title="Iedereen zonder registratie present melden" aria-label="Iedereen zonder registratie present melden" onClick={() => zet(rows.filter((l) => !heeftAanwezigheid(codes(l.id))).map((l) => l.id), 'P', true)}><Check size={15} /></button>
                            ) : kort}
                          </th>
                        )) : <th style={{ width: '50%' }}>{detail === 'lesnotities' ? 'Lesnotitie' : 'Kenmerken'}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((l) => {
                        const cs = codes(l.id);
                        const cel = ({ code, lang }: (typeof CODES)[number]) => (
                          <td key={code} className="cel">
                            <button role="checkbox" aria-checked={cs.includes(code)} aria-label={`${l.name}: ${lang}`} title={lang} className={`c-${code}`} onClick={() => { setFocus(l.id); zet([l.id], code, !cs.includes(code)); }}>
                              {cs.includes(code) && <Check size={13} strokeWidth={3} />}
                            </button>
                          </td>
                        );
                        return (
                          <tr key={l.id} className={sel.includes(l.id) ? 'sel' : ''}>
                            <td className="smal"><input type="checkbox" aria-label={`${l.name} kiezen`} checked={sel.includes(l.id)} onChange={() => kies(l.id)} /></td>
                            <td className="smal">{melding(l) && <span className="vw-let" title={melding(l)}>!</span>}</td>
                            <td><button className="vw-naam" onClick={() => { setFocus(l.id); setPaneel(true); setPaneelTab('details'); }}><Foto name={l.name} photo={l.photo} /> {l.name}</button></td>
                            {detail === 'registraties' && cel(CODES[0])}
                            <td>{l.group ?? ''}</td>
                            {detail === 'registraties' ? CODES.slice(1).map(cel) : (
                              <td>
                                <input
                                  className="vw-invoer"
                                  aria-label={`${detail === 'lesnotities' ? 'Lesnotitie' : 'Kenmerken'} van ${l.name}`}
                                  value={(detail === 'lesnotities' ? c.notities[l.id] : l.kenmerk) ?? ''}
                                  onChange={(e) => (detail === 'lesnotities' ? notitie(l.id, e.target.value) : update((dd) => wijzigLeerling(dd, l.id, { kenmerk: e.target.value || undefined })))}
                                />
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={3}>{rows.length} {rows.length === 1 ? 'leerling' : 'leerlingen'}</td>
                        {detail === 'registraties' && <td className="cel">{rows.filter((l) => codes(l.id).includes('OL')).length}</td>}
                        <td />
                        {detail === 'registraties' ? CODES.slice(1).map(({ code }) => <td key={code} className="cel">{rows.filter((l) => codes(l.id).includes(code)).length}</td>) : <td />}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
              {(tab === 'fotoboek' || tab === 'lijst') && !rows.length && <p className="vw-leeg">Er zitten geen leerlingen in {klassen.join(', ')}.</p>}
              {(tab === 'fotoboek' || tab === 'lijst') && rows.length === 1 && !klassen.length && (
                <p className="vw-leeg">Je klas staat er nog niet in. <button className="linkbtn" onClick={() => setSub('leerlingen')}>Leerlingen toevoegen</button></p>
              )}
              {tab === 'huiswerk' && <div className="vw-in"><LessonItems key="hw" occ={o} kinds={['huiswerk', 'toets', 'so', 'mondeling']} /></div>}
              {tab === 'informatie' && <div className="vw-in">{o.appt.note && <p style={{ whiteSpace: 'pre-line' }}>{o.appt.note}</p>}<LessonItems key="info" occ={o} kinds={['informatie']} /></div>}
              {tab === 'aantekening' && (
                <div className="vw-in">
                  <Field label="Aantekening bij deze les">
                    <textarea className="textarea" rows={10} value={d.lessonNotes[o.key] ?? ''} onChange={(e) => update((dd) => { dd.lessonNotes[o.key] = e.target.value; })} />
                  </Field>
                  <p className="muted small">Wordt automatisch opgeslagen.</p>
                </div>
              )}
              {tab === 'hulp' && <Hulpmiddelen rows={rows.filter((l) => !codes(l.id).some((x) => x === 'AB' || x === 'VR'))} />}
            </>
          )}
          {sub === 'leerlingen' && <LeerlingenBeheer key={klassen.join()} rows={rows} groep={klassen[0]} />}
          {sub === 'registraties' && <Registraties rows={rows} />}
        </div>

        {paneel ? (
          <aside className="vw-paneel">
            <div className="vw-paneeltabs">
              <button className={paneelTab === 'weergave' ? 'on' : ''} onClick={() => setPaneelTab('weergave')}>weergave</button>
              <button className={paneelTab === 'details' ? 'on' : ''} onClick={() => setPaneelTab('details')}>details</button>
              <button className="dicht" aria-label="Paneel inklappen" onClick={() => setPaneel(false)}><ChevronsRight size={17} /></button>
            </div>
            {paneelTab === 'weergave' || !rows.length ? (
              <>
                <Blok title="Deze les" vast>
                  <dl>
                    <div><dt>Omschrijving</dt><dd>{kop}</dd></div>
                    <div><dt>Tijdstip</dt><dd>{o.start} - {o.end}</dd></div>
                    <div><dt>Aantal leerlingen</dt><dd>{rows.length}</dd></div>
                  </dl>
                  <div className="vw-bladeren">
                    <button disabled={at <= 0} onClick={() => go(pad(lessen[at - 1].key))}>vorige</button>
                    <button disabled={at >= lessen.length - 1} onClick={() => go(pad(lessen[at + 1].key))}>volgende</button>
                  </div>
                </Blok>
                <Blok title="Klassen" vast>
                  <div className="vw-blok-in"><AfspraakKlassen o={o} onWijzig={() => setSel([])} /></div>
                </Blok>
                <Blok title="Leerlingen sorteren">
                  {(['achternaam', 'voornaam'] as const).map((s) => (
                    <button key={s} className={`vw-optie ${sort === s ? 'on' : ''}`} aria-pressed={sort === s} onClick={() => update((dd) => { dd.settings.presentieSort = s; })}>
                      <ArrowUpAZ size={15} /> Sorteren op {s}
                    </button>
                  ))}
                </Blok>
                <Blok title="Details" vast>
                  {([['registraties', 'Registraties'], ['lesnotities', 'Lesnotities (LVS)'], ['kenmerken', 'Kenmerken']] as [Detail, string][]).map(([k, l]) => (
                    <button key={k} className={`vw-optie ${detail === k ? 'on' : ''}`} aria-pressed={detail === k} onClick={() => setDetail(k)}>{l}</button>
                  ))}
                </Blok>
                <Blok title="Jarig">
                  {jarig.length ? <p className="vw-blok-in">{jarig.map((l) => `${l.name}${leeftijd(l) ? ` (${leeftijd(l)} jaar)` : ''}`).join(', ')}</p> : <p className="vw-blok-in leeg">Er zijn geen jarige leerlingen</p>}
                </Blok>
                <Blok title="Tools">
                  <button className="vw-optie" onClick={() => setSpel(true)}><CircleHelp size={15} /> Wie is wie?</button>
                </Blok>
              </>
            ) : (
              <>
                <Blok title="Leerlingpas" vast key={`pas-${persoon.id}`}>
                  <div className="vw-blok-in vw-pas">
                    <Foto name={persoon.name} photo={persoon.photo} />
                    <div>
                      <b>{persoon.name}</b>
                      {persoon.nr && <span>{persoon.nr}</span>}
                      <span>{[persoon.group, persoon.studie].filter(Boolean).join(' · ') || 'Geen groep'}</span>
                      <a href={`#/leerlingen/${persoon.id}`}>meer details</a>
                    </div>
                  </div>
                </Blok>
              <Blok title="Deze les" vast key={persoon.id}>
                <div className="vw-blok-in stack" style={{ gap: 12 }}>
                  <div className="vw-persoon"><FotoKiezer l={persoon} /></div>
                  <div className="vw-persooncodes">{codes(persoon.id).length ? CODES.filter((x) => codes(persoon.id).includes(x.code)).map((x) => x.lang).join(', ') : 'Nog geen registratie'}</div>
                  {codes(persoon.id).some((x) => ['AB', 'TL', 'UI'].includes(x)) && (
                    <>
                      <Field label="Reden">
                        <select className="select" value={redenVan(c, persoon.id).reden} onChange={(e) => update((dd) => wijzigConcept(dd, o.key, (x) => zetReden(x, persoon.id, e.target.value)))}>
                          <option value="">Kies een reden</option>
                          {REDENEN.map((r) => <option key={r}>{r}</option>)}
                        </select>
                      </Field>
                      <label className="check"><input type="checkbox" checked={redenVan(c, persoon.id).geoorloofd} onChange={(e) => update((dd) => wijzigConcept(dd, o.key, (x) => zetReden(x, persoon.id, redenVan(x, persoon.id).reden, e.target.checked)))} /> Geoorloofd</label>
                    </>
                  )}
                  <Field label="Lesnotitie"><textarea className="textarea" rows={3} value={c.notities[persoon.id] ?? ''} onChange={(e) => notitie(persoon.id, e.target.value)} /></Field>
                  <Field label="Kenmerken"><input className="input" value={persoon.kenmerk ?? ''} onChange={(e) => update((dd) => wijzigLeerling(dd, persoon.id, { kenmerk: e.target.value || undefined }))} /></Field>
                </div>
              </Blok>
                <Blok title="Registraties dit schooljaar">
                  <table className="vw-telling">
                    <thead><tr><th /><th>Mijn lessen</th><th>Totaal</th></tr></thead>
                    <tbody>
                      <tr><td>Absent</td><td>{telVan(persoon.id, 'AB', true)}</td><td>{telVan(persoon.id, 'AB', false)}</td></tr>
                      <tr><td>Te laat</td><td>{telVan(persoon.id, 'TL', true)}</td><td>{telVan(persoon.id, 'TL', false)}</td></tr>
                    </tbody>
                  </table>
                </Blok>
                <Blok title="Extra informatie">
                  <div className="vw-blok-in">
                    {persoon.zorg || persoon.medisch || persoon.kenmerk ? (
                      <dl>
                        {persoon.kenmerk && <div><dt>Kenmerk</dt><dd>{persoon.kenmerk}</dd></div>}
                        {persoon.zorg && <div><dt>Zorg</dt><dd>{persoon.zorg}</dd></div>}
                        {persoon.medisch && <div><dt>Medisch</dt><dd>{persoon.medisch}</dd></div>}
                      </dl>
                    ) : <p className="leeg">Geen extra informatie</p>}
                    <div className="vw-bladeren">
                      <button onClick={() => go(`berichten/nieuw/${persoon.id}`)}>bericht sturen</button>
                      <button onClick={() => go(`leerlingen/${persoon.id}/begeleiding/logboek`)}>logboek</button>
                    </div>
                  </div>
                </Blok>
                <Blok title={`Agenda van ${splitNaam(persoon.name)[0] || persoon.name}`}>
                  <ul className="vw-dagagenda">
                    {dagLessen.map((x) => (
                      <li key={x.key} className={x.key === o.key ? 'nu' : ''}>
                        <span>{x.lesLabel ?? '–'}</span>
                        <a href={`#/${pad(x.key)}`}>{x.appt.title}</a>
                        <small>{shortTime(x.start)}</small>
                      </li>
                    ))}
                  </ul>
                </Blok>
              </>
            )}
          </aside>
        ) : (
          <button className="vw-paneelopen" aria-label="Paneel uitklappen" onClick={() => setPaneel(true)}><ChevronsLeft size={18} /></button>
        )}
      </div>

      {vraag && (
        <BevestigVerantwoorden
          wat={`${o.appt.title} (${fmtLong(o.date)}, ${o.start}–${o.end})`}
          onConfirm={() => {
            update((dd) => verantwoord(dd, o));
            setSel([]);
            setMelden(false);
            toast(`${o.appt.title} verantwoord`);
          }}
          onClose={() => setVraag(false)}
        />
      )}
      {spel && <WieIsWie rows={rows.filter((l) => l.id !== IK)} onClose={() => setSpel(false)} />}
      {uitleg && (
        <Modal title="Uitleg" onClose={() => setUitleg(false)}>
          <p>Kies leerlingen in het fotoboek of vink ze aan in de leerlinglijst. Wie je niets geeft, wordt bij het verantwoorden present gemeld.</p>
          <ul className="vw-legenda">{CODES.map((x) => <li key={x.code}><b>{x.kort}</b> {x.lang}</li>)}</ul>
        </Modal>
      )}
    </div>
  );
}

function Registraties({ rows }: { rows: Leerling[] }) {
  const d = useData();
  const lessen = Object.values(d.verantwoordingen).filter((v) => v.date <= today()).map((v) => vanVerantwoording(v).regs);
  return (
    <>
      <p className="muted">Totaal over {lessen.length} {lessen.length === 1 ? 'verantwoorde les' : 'verantwoorde lessen'}.</p>
      <div className="vw-tabel-wrap">
        <table className="vw-tabel">
          <thead><tr><th>Naam</th><th>Groep</th>{CODES.map((x) => <th key={x.code} className="cel" title={x.lang}>{x.kort}</th>)}</tr></thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td><span className="vw-naam"><Foto name={l.name} photo={l.photo} /> {l.name}</span></td>
                <td>{l.group ?? ''}</td>
                {CODES.map((x) => <td key={x.code} className="cel">{lessen.filter((r) => r[l.id]?.includes(x.code)).length || ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
