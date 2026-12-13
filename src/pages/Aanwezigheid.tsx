import { ReactNode, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronsUpDown, ChevronUp, Download, Filter, Plus, Search, Settings2, X } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { download, Empty, Field, go, Modal, PageHead, TimeInput, useRoute } from '../components/ui';
import { MONTHS_SHORT, parseIso, today, uid } from '../lib/dates';
import { Periode, periode, schuif } from '../lib/periode';
import { leerlingen, sorteer, Telcode, tellingen } from '../lib/registraties';
import { momentPad, momentSleutel } from '../lib/terugkomers';
import { toast, update, useData } from '../lib/store';
import { Leerling, Maatregel } from '../lib/types';
import { Meldingen, Registraties } from './Verzuim';
import { Beheer, MaatregelenMx } from './MaatregelenMx';

export default function Aanwezigheid() {
  const route = useRoute();
  if (route[1] === 'meldingen') return <Meldingen />;
  if (route[1] === 'registraties') return <Registraties />;
  if (route[1] === 'maatregelen') return <MaatregelenMx />;
  if (route[1] === 'beheer') return <Beheer />;
  return route[1] === 'inzicht' ? <Inzicht /> : <Terugkomers />;
}

/* ---------- Terugkommaatregelen ---------- */

const SOORTEN = ['Nablijven', 'Corvee', 'Vroeg melden', 'Inhalen', 'Anders'];
const STATUS = [['', 'Alles'], ['open', 'Nog niet afgehandeld'], ['ja', 'Gemeld'], ['nee', 'Niet gemeld']] as const;

function Terugkomers() {
  const d = useData();
  const [soort, setSoort] = useState<Exclude<Periode, 'jaar'>>('maand');
  const [dag, setDag] = useState(today());
  const [paneel, setPaneel] = useState(true);
  const [f, setF] = useState({ status: '', klas: '', soort: '' });
  const [vorm, setVorm] = useState<Maatregel | null>(null);
  const p = periode(soort, dag);
  const leden = new Map(leerlingen(d).map((l) => [l.id, l]));
  const klassen = [...new Set([...leden.values()].map((l) => l.group).filter((g) => g !== undefined))].sort();
  const status = (m: Maatregel) => (m.gemeld === undefined ? 'open' : m.gemeld ? 'ja' : 'nee');
  const rows = d.maatregelen
    .filter((m) => m.status !== 'ingetrokken' && m.date && m.date >= p.van && m.date <= p.tot && leden.has(m.leerlingId))
    .filter((m) => (!f.status || status(m) === f.status) && (!f.klas || leden.get(m.leerlingId)?.group === f.klas) && (!f.soort || m.soort === f.soort))
    .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  const meld = (m: Maatregel, gemeld: boolean) => update((dd) => { const x = dd.maatregelen.find((y) => y.id === m.id); if (x) x.gemeld = m.gemeld === gemeld ? undefined : gemeld; });
  const nieuw = () => {
    const eerste = sorteer([...leden.values()], 'achternaam')[0];
    setVorm({ id: uid(), leerlingId: eerste.id, soort: SOORTEN[0], date: today(), start: '07:30', end: '08:00', omschrijving: '' });
  };
  return (
    <div className="tk">
      <div className="tk-main">
        <PageHead title="Terugkommaatregelen" crumb="Terugkommaatregelen" actions={<button className="btn primary tk-nieuw" onClick={nieuw}><Plus size={19} /> Terugkommaatregel</button>} />
        <div className="tk-balk">
          <div className="tk-seg" role="group" aria-label="Periode">
            {(['dag', 'week', 'maand'] as const).map((s) => <button key={s} aria-pressed={soort === s} className={soort === s ? 'on' : ''} onClick={() => setSoort(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}
          </div>
          <button className="mk-rond" aria-label="Vorige" onClick={() => setDag(schuif(soort, dag, -1))}><ChevronLeft size={20} /></button>
          <div className="tk-label"><b>{p.label}</b><i>{p.nu || ' '}</i></div>
          <button className="mk-rond" aria-label="Volgende" onClick={() => setDag(schuif(soort, dag, 1))}><ChevronRight size={20} /></button>
        </div>
        {rows.length ? (
          <div className="scrollx">
            <table className="mk-tabel tk-tabel">
              <thead><tr><th>Naam</th><th>Klas</th><th>Maatregel</th><th>Tijdstip van/tot</th><th>Omschrijving</th><th>Gemeld?</th></tr></thead>
              <tbody>
                {rows.map((m) => {
                  const l = leden.get(m.leerlingId) as Leerling;
                  const dt = parseIso(m.date);
                  return (
                    <tr key={m.id}>
                      <td><button className="mk-naam" title={`${l.name}: maatregel wijzigen`} onClick={() => setVorm(m)}><Foto name={l.name} photo={l.photo} /> <span>{l.name}</span></button></td>
                      <td>{l.group ?? ''}</td>
                      <td>{m.soort}</td>
                      <td><a href={`#/${momentPad(momentSleutel(m))}`} title="Openen in de agenda om te verantwoorden">{dt.getDate()} {MONTHS_SHORT[dt.getMonth()]}. {m.start} - {m.end}</a>{m.verantwoord ? <Check className="tk-ok" size={14} aria-label="Verantwoord" /> : null}</td>
                      <td>{m.omschrijving}</td>
                      <td>
                        <span className="tk-meld">
                          <button aria-label={`${l.name} heeft zich gemeld`} aria-pressed={m.gemeld === true} className={m.gemeld === true ? 'on' : ''} onClick={() => meld(m, true)}><Check size={18} /></button>
                          <button aria-label={`${l.name} heeft zich niet gemeld`} aria-pressed={m.gemeld === false} className={m.gemeld === false ? 'on' : ''} onClick={() => meld(m, false)}><X size={18} /></button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Empty text="Er zijn geen terugkommaatregelen in deze periode." action="Terugkommaatregel toevoegen" onAction={nieuw} />}
      </div>
      {paneel ? (
        <aside className="tk-filter">
          <header><h2>Filteren op</h2><button aria-label="Filters inklappen" onClick={() => setPaneel(false)}><ChevronsRight size={18} /></button></header>
          <Field label="Status"><select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Klas"><select className="select" value={f.klas} onChange={(e) => setF({ ...f, klas: e.target.value })}><option value="">Alle klassen</option>{klassen.map((k) => <option key={k}>{k}</option>)}</select></Field>
          <Field label="Maatregel"><select className="select" value={f.soort} onChange={(e) => setF({ ...f, soort: e.target.value })}><option value="">Alle maatregelen</option>{SOORTEN.map((k) => <option key={k}>{k}</option>)}</select></Field>
        </aside>
      ) : <button className="pl-open" aria-label="Filters uitklappen" onClick={() => setPaneel(true)}><ChevronsLeft size={18} /></button>}
      {vorm && <MaatregelModal start={vorm} leden={sorteer([...leden.values()], 'achternaam')} onClose={() => setVorm(null)} />}
    </div>
  );
}

function MaatregelModal({ start, leden, onClose }: { start: Maatregel; leden: Leerling[]; onClose: () => void }) {
  const d = useData();
  const [m, setM] = useState(start);
  const bestaat = d.maatregelen.some((x) => x.id === m.id);
  const bewaar = () => {
    if (!m.date) return toast('Kies een datum.', 'fout');
    if (m.end <= m.start) return toast('De eindtijd moet na de begintijd liggen.', 'fout');
    update((dd) => { dd.maatregelen = bestaat ? dd.maatregelen.map((x) => (x.id === m.id ? m : x)) : [...dd.maatregelen, m]; });
    toast('Wijzigingen zijn opgeslagen.');
    onClose();
  };
  return (
    <Modal title={bestaat ? 'Terugkommaatregel wijzigen' : 'Nieuwe terugkommaatregel'} onClose={onClose} foot={
      <>
        {bestaat && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { if (window.confirm('Deze terugkommaatregel verwijderen?')) { update((dd) => { dd.maatregelen = dd.maatregelen.filter((x) => x.id !== m.id); }); onClose(); } }}>Verwijderen</button>}
        <button className="btn ghost" onClick={onClose}>Annuleren</button>
        <button className="btn primary" onClick={bewaar}>Opslaan</button>
      </>
    }>
      <div className="mk-vorm">
        <Field label="Leerling"><select className="select" value={m.leerlingId} onChange={(e) => setM({ ...m, leerlingId: e.target.value })}>{leden.map((l) => <option key={l.id} value={l.id}>{l.name}{l.group ? ` (${l.group})` : ''}</option>)}</select></Field>
        <Field label="Maatregel"><select className="select" value={m.soort} onChange={(e) => setM({ ...m, soort: e.target.value })}>{SOORTEN.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Datum"><input className="input" type="date" value={m.date} onChange={(e) => setM({ ...m, date: e.target.value })} /></Field>
        <Field label="Omschrijving"><input className="input" placeholder="Bijv. 3 keer" value={m.omschrijving} onChange={(e) => setM({ ...m, omschrijving: e.target.value })} /></Field>
        <Field label="Van"><TimeInput className="input" value={m.start} onChange={(e) => setM({ ...m, start: e.target.value })} /></Field>
        <Field label="Tot"><TimeInput className="input" value={m.end} onChange={(e) => setM({ ...m, end: e.target.value })} /></Field>
      </div>
      {leden.length === 1 && <p className="muted small">Je klasgenoten voeg je toe bij <button className="linkbtn" onClick={() => go('leerlingen')}>Leerlingen</button>.</p>}
    </Modal>
  );
}

/* ---------- Inzicht ---------- */

const TEGELS: [Telcode, string][] = [['AB', 'Absentie'], ['UI', 'Uitgestuurd'], ['TL', 'Te laat'], ['ZK', 'Ziek'], ['MK', 'Mobiel in klas'], ['VR', 'Vrijstelling'], ['HV', 'Huiswerk vergeten'], ['MV', 'Materiaal vergeten']];
type Kolom = Telcode | 'ON' | 'GE';
const KOLOMMEN: Kolom[] = ['AB', 'UI', 'TL', 'ZK', 'VR', 'HV', 'MV', 'MK', 'ON', 'GE'];
const LANG: Record<Kolom, string> = { ...(Object.fromEntries(TEGELS) as Record<Telcode, string>), ON: 'Ongeoorloofd', GE: 'Geoorloofd' };
const leeg = (): Record<Kolom, number> => ({ AB: 0, UI: 0, TL: 0, ZK: 0, VR: 0, HV: 0, MV: 0, MK: 0, ON: 0, GE: 0 });
const STANDAARD: Record<string, number> = { AB: 20 };

function Inzicht() {
  const d = useData();
  const [soort, setSoort] = useState<Exclude<Periode, 'dag'>>('jaar');
  const [dag, setDag] = useState(today());
  const [zoek, setZoek] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [klas, setKlas] = useState('');
  const [alleen, setAlleen] = useState(false);
  const [sort, setSort] = useState<{ op: Kolom | 'naam' | 'klas'; af: boolean }>({ op: 'naam', af: false });
  const [kleur, setKleur] = useState(false);
  const grenzen = d.settings.signalering ?? STANDAARD;
  const p = periode(soort, dag);
  const alle = sorteer(leerlingen(d), 'achternaam');
  const klassen = [...new Set(alle.map((l) => l.group).filter((g) => g !== undefined))].sort();
  const lessen = Object.values(d.verantwoordingen).filter((v) => v.date >= p.van && v.date <= p.tot);
  const totaal = leeg();
  const tegel = Object.fromEntries(TEGELS.map(([c]) => [c, { on: 0, ge: 0 }])) as Record<Telcode, { on: number; ge: number }>;
  const q = zoek.trim().toLowerCase();
  const rows = alle
    .filter((l) => (!klas || l.group === klas) && (!q || `${l.name} ${l.group ?? ''} ${l.nr ?? ''}`.toLowerCase().includes(q)))
    .map((l) => {
      const n = leeg();
      for (const v of lessen) {
        for (const { code, ge } of tellingen(v, l.id)) {
          n[code]++;
          n[ge ? 'GE' : 'ON']++;
          totaal[ge ? 'GE' : 'ON']++;
          tegel[code][ge ? 'ge' : 'on']++;
        }
      }
      return { l, n };
    })
    .filter(({ n }) => !alleen || n.ON + n.GE > 0);
  if (sort.op === 'naam') { if (sort.af) rows.reverse(); }
  else {
    const op = sort.op;
    rows.sort((a, b) => (op === 'klas' ? (a.l.group ?? '').localeCompare(b.l.group ?? '', 'nl') : a.n[op] - b.n[op]) * (sort.af ? -1 : 1));
  }
  const naam = (l: Leerling) => `${l.name}${l.nr ? ` (${l.nr})` : ''}`;
  const kop = (op: typeof sort.op, inhoud: ReactNode, title?: string) => (
    <th key={op} title={title} aria-sort={sort.op === op ? (sort.af ? 'descending' : 'ascending') : 'none'}>
      <button onClick={() => setSort({ op, af: sort.op === op ? !sort.af : op !== 'naam' && op !== 'klas' })}>
        {inhoud}
        {sort.op === op ? (sort.af ? <ChevronDown size={14} /> : <ChevronUp size={14} />) : <ChevronsUpDown size={14} />}
      </button>
    </th>
  );
  const exporteer = () => {
    const cel = (x: string | number) => `"${String(x).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const regels = [['Naam', 'Klas', ...KOLOMMEN], ...rows.map(({ l, n }) => [naam(l), l.group ?? '', ...KOLOMMEN.map((k) => n[k])])];
    download(`inzicht-${p.van}-${p.tot}.csv`, `﻿${regels.map((r) => r.map(cel).join(';')).join('\r\n')}`, 'text/csv');
  };
  return (
    <div className="iz">
      <PageHead title="Inzicht – Mentorleerlingen" crumb="Inzicht" parent={{ label: 'Aanwezigheid', href: '#/agenda/verantwoorden' }} band />
      <div className="iz-balk">
        <div className="iz-seg" role="group" aria-label="Periode">
          {(['week', 'maand', 'jaar'] as const).map((s) => <button key={s} aria-pressed={soort === s} className={soort === s ? 'on' : ''} onClick={() => setSoort(s)}>{soort === s && <Check size={15} />} {s[0].toUpperCase() + s.slice(1)}</button>)}
        </div>
        <button className="iz-pijl" aria-label="Vorige periode" onClick={() => setDag(schuif(soort, dag, -1))}><ArrowLeft size={17} /></button>
        <button className="iz-periode" title="Naar de huidige periode" onClick={() => setDag(today())}>{p.label}{p.nu ? ` (${p.nu.toLowerCase()})` : ''}</button>
        <button className="iz-pijl" aria-label="Volgende periode" onClick={() => setDag(schuif(soort, dag, 1))}><ArrowRight size={17} /></button>
        <label className="iz-zoek"><Search size={16} /><input type="search" aria-label="Zoeken" placeholder="Zoek op leerlingnaam, groep of stamnummer" value={zoek} onChange={(e) => setZoek(e.target.value)} /></label>
        <button className={`iz-pijl ${filterOpen || klas || alleen ? 'on' : ''}`} aria-label="Filters" aria-expanded={filterOpen} onClick={() => setFilterOpen(!filterOpen)}><Filter size={15} /></button>
      </div>
      {filterOpen && (
        <div className="iz-filter">
          <select className="select" aria-label="Klas" value={klas} onChange={(e) => setKlas(e.target.value)}><option value="">Alle klassen</option>{klassen.map((k) => <option key={k}>{k}</option>)}</select>
          <label className="check"><input type="checkbox" checked={alleen} onChange={(e) => setAlleen(e.target.checked)} /> Alleen leerlingen met registraties</label>
          <button className="linkbtn" onClick={() => { setKlas(''); setAlleen(false); }}>Reset filters</button>
        </div>
      )}
      <div className="iz-tegels">
        <div className="iz-totaal">
          <span>Totaal registraties</span>
          <b>{totaal.ON + totaal.GE} x</b>
          <dl><div><i className="k-ON" /><dt>ongeoorloofd</dt><dd>{totaal.ON}x</dd></div><div><i className="k-GE" /><dt>geoorloofd</dt><dd>{totaal.GE}x</dd></div></dl>
        </div>
        {TEGELS.map(([c, label]) => (
          <div key={c} className={`iz-tegel r-${c}`}>
            <span>{label}</span><b>{tegel[c].on + tegel[c].ge} x</b>
            <small title="Ongeoorloofd"><i className="k-ON" />{tegel[c].on}</small>
            <small title="Geoorloofd"><i className="k-GE" />{tegel[c].ge}</small>
          </div>
        ))}
      </div>
      <div className="iz-kop">
        <span>Totale registraties voor {rows.length} {rows.length === 1 ? 'leerling' : 'leerlingen'}</span>
        <button onClick={() => setKleur(true)}><Settings2 size={14} /> Kleursignalering</button>
        <button aria-label="Downloaden als CSV" title="Downloaden als CSV" onClick={exporteer}><Download size={15} /></button>
      </div>
      <div className="iz-tabel">
        <table>
          <thead><tr>{kop('naam', 'Naam')}{kop('klas', 'Klas')}{KOLOMMEN.map((k) => kop(k, <><i className={`k-${k}`} />{k}</>, LANG[k]))}</tr></thead>
          <tbody>
            {rows.map(({ l, n }) => (
              <tr key={l.id}>
                <td><a className="mk-naam" href={`#/leerlingen/${l.id}`}><Foto name={l.name} photo={l.photo} /> {naam(l)}</a></td>
                <td>{l.group ?? ''}</td>
                {KOLOMMEN.map((k) => <td key={k} className={grenzen[k] && n[k] >= grenzen[k] ? 'rood' : ''}>{n[k] || ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty text="Geen leerlingen gevonden." action="Alles tonen" onAction={() => { setZoek(''); setKlas(''); setAlleen(false); }} />}
      </div>
      {kleur && <Signalering start={grenzen} onClose={() => setKleur(false)} />}
    </div>
  );
}

function Signalering({ start, onClose }: { start: Record<string, number>; onClose: () => void }) {
  const [g, setG] = useState(start);
  return (
    <Modal title="Kleursignalering" onClose={onClose} foot={
      <>
        <button className="btn ghost" onClick={onClose}>Annuleren</button>
        <button className="btn primary" onClick={() => { update((dd) => { dd.settings.signalering = g; }); toast('Wijzigingen zijn opgeslagen.'); onClose(); }}>Opslaan</button>
      </>
    }>
      <p>Een vakje wordt rood vanaf dit aantal. Laat leeg om geen kleur te tonen.</p>
      <div className="mk-vorm">
        {KOLOMMEN.map((k) => (
          <Field key={k} label={`${LANG[k]} (${k})`}>
            <input className="input" type="number" min={1} value={g[k] || ''} onChange={(e) => setG({ ...g, [k]: Math.max(0, Math.floor(Number(e.target.value)) || 0) })} />
          </Field>
        ))}
      </div>
    </Modal>
  );
}
