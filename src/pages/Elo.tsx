import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { csv, Keuzes, M6, Menu, Paneel, Rij, Rond, Widget } from '../components/m6';
import { Foto } from '../components/Presentie';
import { download, Empty, Field, go, Modal, TimeInput, useRoute, useTitel } from '../components/ui';
import { fmtDM, nowTime, schoolYearStart, today, uid } from '../lib/dates';
import { leerlingen, sorteer } from '../lib/registraties';
import { SUBJECTS } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { Leerling, Opdracht, Studiewijzer, SwOnderdeel, VaultData, Voortgang } from '../lib/types';
import { vakcode } from '../lib/vakken';
import { GroepPaneel, leerlingTitel } from './Leerlingen';

const VOORTGANG: Voortgang[] = ['Niet gestart', 'Mee bezig', 'Ingeleverd', 'Beoordeeld'];
const van = (o: Opdracht, id: string) => o.per[id] ?? { voortgang: 'Niet gestart' as Voortgang };
const jaarVan = (datum: string) => { const j = Number(schoolYearStart(datum).slice(0, 4)); return `${j}-${j + 1}`; };
const teLaat = (o: Opdracht) => `${o.date} ${o.time}` < `${today()} ${nowTime()}`;
const klaar = (v: Voortgang) => v === 'Ingeleverd' || v === 'Beoordeeld';

const nieuw = (): Opdracht => ({ id: uid(), subject: SUBJECTS[0], name: '', date: today(), time: '23:59', tekst: '', afgerond: false, per: {} });

/* ---------- Kaart van één leerling ---------- */

export function LeerlingElo({ l }: { l: Leerling }) {
  const d = useData();
  const route = useRoute();
  const tab = route[3] === 'studiewijzers' ? 'studiewijzers' : 'opdrachten';
  const jaren = [...new Set([jaarVan(today()), ...d.opdrachten.map((o) => jaarVan(o.date))])].sort().reverse();
  const [jaar, setJaar] = useState(jaren[0]);
  useTitel(`ELO ${l.name}`);
  const alle = d.opdrachten.filter((o) => jaarVan(o.date) === jaar);
  return (
    <div className="vw pl">
      <div className="pl-main">
        <header className="vw-kop">
          <button className="vw-terug" aria-label="Terug naar de leerling" onClick={() => go(`leerlingen/${l.id}`)}><ChevronLeft size={22} /></button>
          <h1>{leerlingTitel(l)}<span>.</span></h1>
        </header>
        <div className="vw-tabs el-tabs" role="tablist">
          {(['studiewijzers', 'opdrachten'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => go(`leerlingen/${l.id}/elo/${t}`)}>{t === 'opdrachten' ? 'Opdrachten' : 'Studiewijzers'}</button>
          ))}
        </div>
        {tab === 'studiewijzers' ? <StudiewijzerLijst /> : (
          <>
            <label className="el-jaar">Opdrachten voor schooljaar
              <select className="select" value={jaar} onChange={(e) => setJaar(e.target.value)}>{jaren.map((j) => <option key={j}>{j}</option>)}</select>
            </label>
            <Statistieken l={l} opdrachten={alle} />
            <OpdrachtTabel l={l} opdrachten={alle} />
          </>
        )}
      </div>
      <GroepPaneel l={l} tab />
    </div>
  );
}

function Statistieken({ l, opdrachten }: { l: Leerling; opdrachten: Opdracht[] }) {
  const rij = (label: string, xs: Opdracht[]) => {
    const tel = (test: (v: Voortgang) => boolean) => xs.filter((o) => test(van(o, l.id).voortgang)).length;
    return (
      <tr>
        <td>{label} ({xs.length})</td>
        {[tel((v) => !klaar(v)), tel((v) => v === 'Ingeleverd'), tel((v) => v === 'Beoordeeld')].map((n, i) => {
          const pct = xs.length ? Math.round((n / xs.length) * 100) : 0;
          return (
            <td key={i}>
              <div className="el-stat"><span><b>{pct}%</b><i><i style={{ width: `${pct}%` }} /></i></span>{n}/{xs.length}</div>
            </td>
          );
        })}
      </tr>
    );
  };
  return (
    <section className="mk-box">
      <header><h3>Opdrachtstatistieken</h3></header>
      <div className="mk-box-in scrollx">
        <table className="el-stats">
          <thead><tr><th /><th>Niet-ingeleverde opdrachten</th><th>Ingeleverde opdrachten</th><th>Beoordeelde opdrachten</th></tr></thead>
          <tbody>
            {rij('Openstaande opdrachten', opdrachten.filter((o) => !o.afgerond))}
            {rij('Afgeronde opdrachten', opdrachten.filter((o) => o.afgerond))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

type Kolom = 'vak' | 'naam' | 'datum' | 'beoordeling' | 'status' | 'voortgang';
const KOLOMMEN: [Kolom, string][] = [['vak', 'Vak'], ['naam', 'Naam'], ['datum', 'Inleveren voor'], ['beoordeling', 'Beoordeling'], ['status', 'Opdrachtstatus'], ['voortgang', 'Voortgang']];
const START = { status: 'open', voortgang: '', vak: '' };

function OpdrachtTabel({ l, opdrachten }: { l: Leerling; opdrachten: Opdracht[] }) {
  const [filter, setFilter] = useState(START);
  const [sort, setSort] = useState<{ op: Kolom; af: boolean }>({ op: 'datum', af: false });
  const [open, setOpen] = useState<Opdracht | null>(null);
  const waarde = (o: Opdracht): Record<Kolom, string> => {
    const v = van(o, l.id);
    return { vak: vakcode(o.subject), naam: o.name, datum: `${o.date} ${o.time}`, beoordeling: v.beoordeling ?? '', status: o.afgerond ? 'Afgerond' : 'Openstaand', voortgang: v.voortgang };
  };
  const rows = opdrachten
    .filter((o) => (!filter.status || (filter.status === 'open') === !o.afgerond) && (!filter.voortgang || van(o, l.id).voortgang === filter.voortgang) && (!filter.vak || o.subject === filter.vak))
    .sort((a, b) => waarde(a)[sort.op].localeCompare(waarde(b)[sort.op], 'nl', { numeric: true }) * (sort.af ? -1 : 1));
  return (
    <section className="mk-box">
      <header><h3>Opdrachten</h3><span className="mk-acties"><button onClick={() => setOpen(nieuw())}><Plus size={15} /> Opdracht</button></span></header>
      <div className="mk-box-in">
        <div className="el-filters">
          <span>Filters:</span>
          <select className="select" aria-label="Status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
            <option value="open">Openstaande opdrachten</option><option value="klaar">Afgeronde opdrachten</option><option value="">Alle opdrachten</option>
          </select>
          <select className="select" aria-label="Voortgang" value={filter.voortgang} onChange={(e) => setFilter({ ...filter, voortgang: e.target.value })}>
            <option value="">Alle voortgang</option>{VOORTGANG.map((v) => <option key={v}>{v}</option>)}
          </select>
          <select className="select" aria-label="Vak" value={filter.vak} onChange={(e) => setFilter({ ...filter, vak: e.target.value })}>
            <option value="">Alle vakken</option>{[...new Set(opdrachten.map((o) => o.subject))].sort().map((v) => <option key={v}>{v}</option>)}
          </select>
          <button className="linkbtn" onClick={() => setFilter(START)}>Reset filters</button>
        </div>
        {rows.length ? (
          <div className="scrollx">
            <table className="mk-tabel el-tabel">
              <thead>
                <tr>{KOLOMMEN.map(([k, label]) => (
                  <th key={k} aria-sort={sort.op === k ? (sort.af ? 'descending' : 'ascending') : 'none'}>
                    <button onClick={() => setSort({ op: k, af: sort.op === k && !sort.af })}>{label}{sort.op === k && (sort.af ? <ArrowDown size={14} /> : <ArrowUp size={14} />)}</button>
                  </th>
                ))}</tr>
              </thead>
              <tbody>
                {rows.map((o) => {
                  const w = waarde(o);
                  return (
                    <tr key={o.id}>
                      <td>{w.vak}</td>
                      <td className="naam"><button onClick={() => setOpen(o)}>{w.naam}</button></td>
                      <td className={!o.afgerond && teLaat(o) && !klaar(van(o, l.id).voortgang) ? 'laat' : ''}>{fmtDM(o.date)} - {o.time}</td>
                      <td>{w.beoordeling}</td>
                      <td>{w.status}</td>
                      <td>{w.voortgang}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Empty text={opdrachten.length ? 'Geen opdrachten met deze filters.' : 'Er zijn nog geen opdrachten.'} action="Opdracht toevoegen" onAction={() => setOpen(nieuw())} />}
      </div>
      {open && <OpdrachtModal start={open} leden={[l]} onClose={() => setOpen(null)} />}
    </section>
  );
}

function OpdrachtModal({ start, leden, onClose }: { start: Opdracht; leden: Leerling[]; onClose: () => void }) {
  const d = useData();
  const bestaat = d.opdrachten.some((o) => o.id === start.id);
  const [o, setO] = useState(start);
  const zet = (id: string, patch: Partial<Opdracht['per'][string]>) => setO({ ...o, per: { ...o.per, [id]: { ...van(o, id), ...patch } } });
  const bewaar = () => {
    if (!o.name.trim()) return toast('Geef de opdracht een naam.', 'fout');
    if (!o.date) return toast('Kies een inleverdatum.', 'fout');
    update((dd) => { dd.opdrachten = bestaat ? dd.opdrachten.map((x) => (x.id === o.id ? o : x)) : [...dd.opdrachten, o]; });
    toast('Wijzigingen zijn opgeslagen.');
    onClose();
  };
  return (
    <Modal
      title={bestaat ? start.name : 'Nieuwe opdracht'}
      onClose={onClose}
      wide
      foot={
        <>
          {bestaat && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { if (window.confirm(`Opdracht “${start.name}” verwijderen?`)) { update((dd) => { dd.opdrachten = dd.opdrachten.filter((x) => x.id !== o.id); }); onClose(); } }}>Verwijderen</button>}
          <button className="btn ghost" onClick={onClose}>Annuleren</button>
          <button className="btn primary" onClick={bewaar}>Opslaan</button>
        </>
      }
    >
      <div className="mk-vorm">
        <Field label="Naam"><input className="input" value={o.name} onChange={(e) => setO({ ...o, name: e.target.value })} /></Field>
        <Field label="Vak"><select className="select" value={o.subject} onChange={(e) => setO({ ...o, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Inleveren voor"><input className="input" type="date" value={o.date} onChange={(e) => setO({ ...o, date: e.target.value })} /></Field>
        <Field label="Tijd"><TimeInput className="input" value={o.time} onChange={(e) => setO({ ...o, time: e.target.value })} /></Field>
      </div>
      <Field label="Omschrijving"><textarea className="textarea" rows={3} value={o.tekst} onChange={(e) => setO({ ...o, tekst: e.target.value })} /></Field>
      <label className="check" style={{ margin: '12px 0' }}><input type="checkbox" checked={o.afgerond} onChange={(e) => setO({ ...o, afgerond: e.target.checked })} /> Opdracht afgerond</label>
      <div className="scrollx el-leden">
        <table className="mk-tabel">
          <thead><tr><th>Naam</th><th>Voortgang</th><th>Beoordeling</th></tr></thead>
          <tbody>
            {leden.map((l) => (
              <tr key={l.id}>
                <td><span className="mk-naam"><Foto name={l.name} photo={l.photo} /> {l.name}</span></td>
                <td><select className="select" aria-label={`Voortgang van ${l.name}`} value={van(o, l.id).voortgang} onChange={(e) => zet(l.id, { voortgang: e.target.value as Voortgang })}>{VOORTGANG.map((v) => <option key={v}>{v}</option>)}</select></td>
                <td><input className="input" aria-label={`Beoordeling van ${l.name}`} maxLength={12} value={van(o, l.id).beoordeling ?? ''} onChange={(e) => zet(l.id, { beoordeling: e.target.value || undefined, ...(e.target.value ? { voortgang: 'Beoordeeld' } : {}) })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

/* ---------- ELO voor iedereen ---------- */

export default function Elo() {
  const route = useRoute();
  return route[1] === 'studiewijzers' ? <Studiewijzers /> : <AlleOpdrachten />;
}

const perStatus = (d: VaultData, o: Opdracht, v: Voortgang) => leerlingen(d).filter((l) => van(o, l.id).voortgang === v).length;

function AlleOpdrachten() {
  const d = useData();
  const [open, setOpen] = useState<Opdracht | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [status, setStatus] = useState('open');
  const [vak, setVak] = useState('');
  const [zoek, setZoek] = useState('');
  const [tab, setTab] = useState('details');
  const leden = sorteer(leerlingen(d), 'achternaam');
  const rows = d.opdrachten
    .filter((o) => (!status || (status === 'open') === !o.afgerond) && (!vak || o.subject === vak) && o.name.toLowerCase().includes(zoek.toLowerCase()))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const sel = d.opdrachten.find((o) => o.id === selId) ?? null;
  const nietIn = sel ? leden.filter((l) => !klaar(van(sel, l.id).voortgang)) : [];

  const paneel = (
    <Paneel tabs={[['details', 'details']]} tab={tab} onTab={setTab}>
      {sel ? (
        <>
          <Widget titel={sel.name}>
            <Rij label="Vak">{sel.subject}</Rij>
            <Rij label="Inleveren voor">{fmtDM(sel.date)} - {sel.time}</Rij>
            <Rij label="Omschrijving">{sel.tekst || '–'}</Rij>
            <Rij label="Status">{sel.afgerond ? 'Afgerond' : 'Openstaand'}</Rij>
          </Widget>
          <Widget titel="Voortgang">
            {VOORTGANG.map((v) => <Rij key={v} label={v}>{perStatus(d, sel, v)} van {leden.length}</Rij>)}
          </Widget>
          <Widget titel="Acties">
            <ul className="m6-keuzes">
              <li><button onClick={() => setOpen(sel)}>Wijzigen en beoordelen</button></li>
              <li><button onClick={() => update((dd) => { const x = dd.opdrachten.find((y) => y.id === sel.id); if (x) x.afgerond = !x.afgerond; })}>{sel.afgerond ? 'Heropenen' : 'Afronden'}</button></li>
              <li><button disabled={!nietIn.length || sel.afgerond} onClick={() => {
                update((dd) => { dd.berichten.push({ id: uid(), map: 'verzonden', van: dd.settings.name || 'Ik', aan: nietIn.map((l) => l.id), cc: [], onderwerp: `Herinnering: ${sel.name}`, inhoud: `Vergeet niet de opdracht “${sel.name}” (${sel.subject}) in te leveren vóór ${fmtDM(sel.date)} ${sel.time}.`, datum: new Date().toISOString(), gelezen: true }); });
                toast(`Herinnering verstuurd naar ${nietIn.length} leerling(en)`);
              }}>Herinnering sturen ({nietIn.length})</button></li>
              <li><button onClick={() => download(`${sel.name}.csv`, csv([['Leerling', 'Groep', 'Voortgang', 'Beoordeling'], ...leden.map((l) => [l.name, l.group ?? '', van(sel, l.id).voortgang, van(sel, l.id).beoordeling ?? ''])]), 'text/csv')}>Exporteer ingeleverd werk</button></li>
            </ul>
          </Widget>
        </>
      ) : <div className="m6-leeg">Kies een opdracht om de details te zien.</div>}
    </Paneel>
  );

  return (
    <M6 titel="Opdrachten" paneel={paneel} acties={<button className="m6-knop" onClick={() => setOpen(nieuw())}><Plus size={16} /> Opdracht opgeven</button>}>
      <div className="m6-filter" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 220px))' }}>
        <select className="m6-in" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="open">Openstaande opdrachten</option><option value="klaar">Afgeronde opdrachten</option><option value="">Alle opdrachten</option></select>
        <select className="m6-in" aria-label="Vak" value={vak} onChange={(e) => setVak(e.target.value)}><option value="">Alle vakken</option>{[...new Set(d.opdrachten.map((o) => o.subject))].sort().map((v) => <option key={v}>{v}</option>)}</select>
        <input className="m6-in" type="search" placeholder="Zoeken" value={zoek} onChange={(e) => setZoek(e.target.value)} />
      </div>
      <div className="m6-tabelwrap">
        {rows.length ? (
          <table className="m6-tabel">
            <thead><tr><th>Vak</th><th>Opdracht</th><th>Inleveren voor</th><th className="mid">Ingeleverd</th><th className="mid">Beoordeeld</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className={`klik ${o.id === selId ? 'sel' : ''}`} onClick={() => setSelId(o.id)} onDoubleClick={() => setOpen(o)}>
                  <td>{vakcode(o.subject)}</td>
                  <td>{o.name}</td>
                  <td style={{ color: !o.afgerond && teLaat(o) ? '#d9363e' : undefined }}>{fmtDM(o.date)} - {o.time}</td>
                  <td className="mid">{perStatus(d, o, 'Ingeleverd') + perStatus(d, o, 'Beoordeeld')}/{leden.length}</td>
                  <td className="mid">{perStatus(d, o, 'Beoordeeld')}/{leden.length}</td>
                  <td>{o.afgerond ? 'Afgerond' : 'Openstaand'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="m6-leeg">{d.opdrachten.length ? 'Geen opdrachten met deze filters.' : 'Er zijn nog geen opdrachten.'}<br /><button className="m6-knop" onClick={() => setOpen(nieuw())}>Opdracht opgeven</button></div>}
      </div>
      {open && <OpdrachtModal start={open} leden={leden} onClose={() => setOpen(null)} />}
    </M6>
  );
}

const SW_KLEUREN = ['#1a8cf0', '#2f9e4a', '#e08a1e', '#b046d6', '#d9363e', '#1f9ea0', '#6b7480'];
const swZichtbaar = (s: Studiewijzer) => (!s.van || s.van <= today()) && (!s.tot || today() <= s.tot);
const ondActief = (o: SwOnderdeel) => o.zichtbaar && (!o.van || o.van <= today()) && (!o.tot || today() <= o.tot);

function Studiewijzers() {
  const d = useData();
  const [selId, setSelId] = useState<string | null>(d.studiewijzers[0]?.id ?? null);
  const [zoek, setZoek] = useState('');
  const [vorm, setVorm] = useState<Studiewijzer | null>(null);
  const [ond, setOnd] = useState<SwOnderdeel | null>(null);
  const [snel, setSnel] = useState('');
  const [tab, setTab] = useState('weergave');
  const [alleOnd, setAlleOnd] = useState('alle');
  const s = d.studiewijzers.find((x) => x.id === selId) ?? null;
  const lijst = d.studiewijzers.filter((x) => `${x.name} ${x.subject}`.toLowerCase().includes(zoek.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  const onderdelen = (s?.onderdelen ?? []).filter((o) => alleOnd === 'alle' || ondActief(o));
  const groepen = [...new Set(leerlingen(d).map((l) => l.group).filter((g): g is string => !!g))].sort();
  const zetOnd = (fn: (xs: SwOnderdeel[]) => SwOnderdeel[]) => s && update((dd) => { const x = dd.studiewijzers.find((y) => y.id === s.id); if (x) x.onderdelen = fn(x.onderdelen ?? []); });
  const nieuweSw = (): Studiewijzer => ({ id: uid(), subject: SUBJECTS[0], name: '', tekst: '', van: today(), tot: '', groepen: [], onderdelen: [] });

  const paneel = (
    <Paneel tabs={[['weergave', 'weergave']]} tab={tab} onTab={setTab}>
      <Widget titel="Onderdelen"><Keuzes opties={[['alle', 'alle onderdelen'], ['actief', 'alleen actieve onderdelen']]} waarde={alleOnd} onKies={setAlleOnd} /></Widget>
      {s && <Widget titel="Zichtbaar voor">{(s.groepen ?? []).length ? (s.groepen ?? []).map((g) => <Rij key={g} label={`Groep ${g}`}>{leerlingen(d).filter((l) => l.group === g).length} leerlingen</Rij>) : <div className="vd-melding leeg">alle leerlingen</div>}</Widget>}
    </Paneel>
  );

  const groepLijst = (titel: string, xs: Studiewijzer[]) => (
    <>
      <div className="m6-groepkop">{titel} <span className="m6-teller blauw">{xs.length}</span></div>
      <ul className="m6-lijst">{xs.map((x) => <li key={x.id}><button className={x.id === selId ? 'on' : ''} onClick={() => setSelId(x.id)}><span style={{ flex: 1 }}>{x.name}<br /><small style={{ color: '#888' }}>{x.subject}</small></span></button></li>)}</ul>
    </>
  );

  return (
    <M6 titel="Studiewijzers" sub={s?.name} paneel={paneel} acties={
      <Menu label="studiewijzer" items={[
        ['Nieuw', () => setVorm(nieuweSw())],
        ['Bewerken', () => s && setVorm(s), !s],
        ['Kopie maken', () => { if (!s) return; const k = { ...structuredClone(s), id: uid(), name: `${s.name} (kopie)`, onderdelen: (s.onderdelen ?? []).map((o) => ({ ...o, id: uid() })) }; update((dd) => { dd.studiewijzers.push(k); }); setSelId(k.id); }, !s],
        ['Verwijderen', () => { if (s && window.confirm(`Studiewijzer “${s.name}” verwijderen?`)) { update((dd) => { dd.studiewijzers = dd.studiewijzers.filter((x) => x.id !== s.id); }); setSelId(null); } }, !s],
      ]} />
    }>
      <div className="m6-kolommen">
        <div className="m6-links">
          <div style={{ padding: 10, display: 'grid', gap: 8 }}>
            <button className="m6-knop" onClick={() => setVorm(nieuweSw())}><Plus size={16} /> Studiewijzer toevoegen</button>
            <input className="m6-in" type="search" placeholder="Filteren in deze lijst" value={zoek} onChange={(e) => setZoek(e.target.value)} />
          </div>
          {groepLijst('Zichtbaar', lijst.filter(swZichtbaar))}
          {groepLijst('Niet zichtbaar', lijst.filter((x) => !swZichtbaar(x)))}
        </div>
        <div style={{ padding: '14px 18px' }}>
          {s ? (
            <>
              {s.tekst && <p className="mk-tekst">{s.tekst}</p>}
              <form className="m6-filter" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }} onSubmit={(e) => {
                e.preventDefault();
                if (!snel.trim()) return;
                zetOnd((xs) => [...xs, { id: uid(), titel: snel.trim(), kleur: SW_KLEUREN[xs.length % SW_KLEUREN.length], inhoud: '', zichtbaar: true }]);
                setSnel('');
              }}>
                <input className="m6-in" placeholder="Snel toevoegen: titel van een onderdeel" aria-label="Snel onderdeel toevoegen" value={snel} onChange={(e) => setSnel(e.target.value)} />
                <button className="m6-knop" type="submit"><Plus size={15} /> Onderdeel</button>
              </form>
              {onderdelen.map((o) => {
                const i = (s.onderdelen ?? []).indexOf(o);
                return (
                  <section key={o.id} className="ac-onderdeel" style={{ ['--kleur' as string]: o.kleur, opacity: ondActief(o) ? 1 : 0.6 }}>
                    <header>
                      <h3>{o.titel}</h3>
                      <span className="m6-rondjes">
                        {!ondActief(o) && <span className="m6-pil rand">niet zichtbaar</span>}
                        <Rond titel="Omhoog" disabled={i === 0} onClick={() => zetOnd((xs) => { const ys = [...xs]; [ys[i - 1], ys[i]] = [ys[i], ys[i - 1]]; return ys; })}><ArrowUp size={16} /></Rond>
                        <Rond titel="Omlaag" disabled={i === (s.onderdelen ?? []).length - 1} onClick={() => zetOnd((xs) => { const ys = [...xs]; [ys[i + 1], ys[i]] = [ys[i], ys[i + 1]]; return ys; })}><ArrowDown size={16} /></Rond>
                        <Rond titel="Wijzigen" onClick={() => setOnd(o)}><Pencil size={16} /></Rond>
                        <Rond titel="Verwijderen" onClick={() => { if (window.confirm(`Onderdeel “${o.titel}” verwijderen?`)) zetOnd((xs) => xs.filter((x) => x.id !== o.id)); }}><Trash2 size={16} /></Rond>
                      </span>
                    </header>
                    <div className="ac-tel">
                      {(o.van || o.tot) && <small style={{ display: 'block', color: '#777', marginBottom: 4 }}>{o.van ? fmtDM(o.van) : '…'} t/m {o.tot ? fmtDM(o.tot) : '…'}</small>}
                      <span className={o.inhoud ? 'mk-tekst' : 'mk-leeg'}>{o.inhoud || 'Nog geen inhoud. Klik op wijzigen om inhoud toe te voegen.'}</span>
                    </div>
                  </section>
                );
              })}
              {!onderdelen.length && <div className="m6-leeg">{(s.onderdelen ?? []).length ? 'Er zijn geen actieve onderdelen.' : 'Deze studiewijzer heeft nog geen onderdelen.'}</div>}
            </>
          ) : <div className="m6-leeg">Er zijn nog geen studiewijzers.<br /><button className="m6-knop" onClick={() => setVorm(nieuweSw())}>Studiewijzer toevoegen</button></div>}
        </div>
      </div>
      {vorm && (
        <Modal title={d.studiewijzers.some((x) => x.id === vorm.id) ? 'Studiewijzer bewerken' : 'Nieuwe studiewijzer'} onClose={() => setVorm(null)} foot={<>
          <button className="btn ghost" onClick={() => setVorm(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (!vorm.name.trim()) return toast('Geef de studiewijzer een naam.', 'fout');
            update((dd) => { dd.studiewijzers = dd.studiewijzers.some((x) => x.id === vorm.id) ? dd.studiewijzers.map((x) => (x.id === vorm.id ? vorm : x)) : [...dd.studiewijzers, vorm]; });
            setSelId(vorm.id);
            setVorm(null);
          }}>Opslaan</button>
        </>}>
          <Field label="Naam"><input className="input" autoFocus value={vorm.name} onChange={(e) => setVorm({ ...vorm, name: e.target.value })} /></Field>
          <Field label="Vak"><select className="select" value={vorm.subject} onChange={(e) => setVorm({ ...vorm, subject: e.target.value })}>{SUBJECTS.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Inleiding"><textarea className="textarea" rows={3} value={vorm.tekst} onChange={(e) => setVorm({ ...vorm, tekst: e.target.value })} /></Field>
          <div className="grid2">
            <Field label="Zichtbaar vanaf"><input className="input" type="date" value={vorm.van ?? ''} onChange={(e) => setVorm({ ...vorm, van: e.target.value })} /></Field>
            <Field label="Zichtbaar tot en met"><input className="input" type="date" value={vorm.tot ?? ''} onChange={(e) => setVorm({ ...vorm, tot: e.target.value })} /></Field>
          </div>
          {groepen.length > 0 && <Field label="Toegang voor groepen">
            <span style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{groepen.map((g) => <label key={g}><input type="checkbox" checked={(vorm.groepen ?? []).includes(g)} onChange={(e) => setVorm({ ...vorm, groepen: e.target.checked ? [...(vorm.groepen ?? []), g] : (vorm.groepen ?? []).filter((x) => x !== g) })} /> {g}</label>)}</span>
          </Field>}
        </Modal>
      )}
      {ond && (
        <Modal wide title="Onderdeel wijzigen" onClose={() => setOnd(null)} foot={<>
          <button className="btn ghost" onClick={() => setOnd(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (!ond.titel.trim()) return toast('Geef het onderdeel een titel.', 'fout');
            zetOnd((xs) => xs.map((x) => (x.id === ond.id ? ond : x)));
            setOnd(null);
          }}>Opslaan</button>
        </>}>
          <Field label="Titel"><input className="input" value={ond.titel} onChange={(e) => setOnd({ ...ond, titel: e.target.value })} /></Field>
          <Field label="Inhoud"><textarea className="textarea" rows={8} value={ond.inhoud} onChange={(e) => setOnd({ ...ond, inhoud: e.target.value })} /></Field>
          <div className="grid2">
            <Field label="Zichtbaar vanaf"><input className="input" type="date" value={ond.van ?? ''} onChange={(e) => setOnd({ ...ond, van: e.target.value })} /></Field>
            <Field label="Zichtbaar tot en met"><input className="input" type="date" value={ond.tot ?? ''} onChange={(e) => setOnd({ ...ond, tot: e.target.value })} /></Field>
          </div>
          <label className="check" style={{ margin: '10px 0' }}><input type="checkbox" checked={ond.zichtbaar} onChange={(e) => setOnd({ ...ond, zichtbaar: e.target.checked })} /> Beschikbaar voor leerlingen</label>
          <Field label="Kleur">
            <span style={{ display: 'flex', gap: 8 }}>{SW_KLEUREN.map((k) => <button key={k} type="button" aria-label={`Kleur ${k}`} aria-pressed={ond.kleur === k} onClick={() => setOnd({ ...ond, kleur: k })} style={{ width: 26, height: 26, borderRadius: '50%', background: k, border: ond.kleur === k ? '3px solid #222' : 0, cursor: 'pointer' }} />)}</span>
          </Field>
        </Modal>
      )}
    </M6>
  );
}

function StudiewijzerLijst() {
  const d = useData();
  const lijst = d.studiewijzers.filter(swZichtbaar);
  if (!lijst.length) return <Empty text="Er zijn geen zichtbare studiewijzers." action="Naar studiewijzers" onAction={() => go('elo/studiewijzers')} />;
  return (
    <div className="el-wijzers">
      {lijst.map((s) => (
        <details key={s.id} className="mk-box">
          <summary><h3>{s.name}</h3><span>{s.subject}</span></summary>
          <div className="mk-box-in">
            {s.tekst && <p className="mk-tekst">{s.tekst}</p>}
            {(s.onderdelen ?? []).filter(ondActief).map((o) => <p key={o.id} style={{ borderLeft: `4px solid ${o.kleur}`, paddingLeft: 10 }}><b>{o.titel}</b><br /><span className="mk-tekst">{o.inhoud}</span></p>)}
          </div>
        </details>
      ))}
    </div>
  );
}
