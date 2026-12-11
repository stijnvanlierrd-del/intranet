import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, Plus } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { Empty, Field, go, Modal, PageHead, TimeInput, useRoute, useTitel } from '../components/ui';
import { fmtDM, nowTime, schoolYearStart, today, uid } from '../lib/dates';
import { leerlingen, sorteer } from '../lib/registraties';
import { SUBJECTS } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { Leerling, Opdracht, Studiewijzer, VaultData, Voortgang } from '../lib/types';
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
  return route[1] === 'studiewijzers' ? (
    <>
      <PageHead title="Studiewijzers" crumb="Studiewijzers" parent={{ label: 'ELO', href: '#/elo/opdrachten' }} />
      <StudiewijzerLijst />
    </>
  ) : <AlleOpdrachten />;
}

const perStatus = (d: VaultData, o: Opdracht, v: Voortgang) => leerlingen(d).filter((l) => van(o, l.id).voortgang === v).length;

function AlleOpdrachten() {
  const d = useData();
  const [open, setOpen] = useState<Opdracht | null>(null);
  const leden = sorteer(leerlingen(d), 'achternaam');
  const rows = [...d.opdrachten].sort((a, b) => Number(a.afgerond) - Number(b.afgerond) || `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  return (
    <>
      <PageHead title="Opdrachten" crumb="Opdrachten" parent={{ label: 'ELO', href: '#/elo/opdrachten' }} actions={<button className="btn primary" onClick={() => setOpen(nieuw())}><Plus size={17} /> Opdracht</button>} />
      {rows.length ? (
        <div className="scrollx">
          <table className="mk-tabel">
            <thead><tr><th>Vak</th><th>Naam</th><th>Inleveren voor</th><th>Ingeleverd</th><th>Beoordeeld</th><th>Opdrachtstatus</th></tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>{vakcode(o.subject)}</td>
                  <td className="naam"><button onClick={() => setOpen(o)}>{o.name}</button></td>
                  <td>{fmtDM(o.date)} - {o.time}</td>
                  <td>{perStatus(d, o, 'Ingeleverd')}/{leden.length}</td>
                  <td>{perStatus(d, o, 'Beoordeeld')}/{leden.length}</td>
                  <td>{o.afgerond ? 'Afgerond' : 'Openstaand'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty text="Er zijn nog geen opdrachten." action="Opdracht toevoegen" onAction={() => setOpen(nieuw())} />}
      {open && <OpdrachtModal start={open} leden={leden} onClose={() => setOpen(null)} />}
    </>
  );
}

function StudiewijzerLijst() {
  const d = useData();
  const [vorm, setVorm] = useState<Studiewijzer | null>(null);
  const bestaat = !!vorm && d.studiewijzers.some((s) => s.id === vorm.id);
  const start = () => setVorm({ id: uid(), subject: SUBJECTS[0], name: '', tekst: '' });
  return (
    <div className="el-wijzers">
      {d.studiewijzers.length > 0 && <button className="btn" onClick={start}><Plus size={16} /> Studiewijzer</button>}
      {!d.studiewijzers.length && <Empty text="Er zijn nog geen studiewijzers." action="Studiewijzer toevoegen" onAction={start} />}
      {[...d.studiewijzers].sort((a, b) => a.subject.localeCompare(b.subject, 'nl')).map((s) => (
        <details key={s.id} className="mk-box">
          <summary><h3>{s.name}</h3><span>{s.subject}</span></summary>
          <div className="mk-box-in">
            <p className={s.tekst ? 'mk-tekst' : 'mk-leeg'}>{s.tekst || 'Deze studiewijzer heeft nog geen inhoud.'}</p>
            <button className="btn sm" onClick={() => setVorm(s)}>Wijzigen</button>
          </div>
        </details>
      ))}
      {vorm && (
        <Modal title={bestaat ? 'Studiewijzer wijzigen' : 'Nieuwe studiewijzer'} onClose={() => setVorm(null)} foot={
          <>
            {bestaat && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { if (window.confirm(`Studiewijzer “${vorm.name}” verwijderen?`)) { update((dd) => { dd.studiewijzers = dd.studiewijzers.filter((x) => x.id !== vorm.id); }); setVorm(null); } }}>Verwijderen</button>}
            <button className="btn ghost" onClick={() => setVorm(null)}>Annuleren</button>
            <button className="btn primary" onClick={() => {
              if (!vorm.name.trim()) return toast('Geef de studiewijzer een naam.', 'fout');
              update((dd) => { dd.studiewijzers = bestaat ? dd.studiewijzers.map((x) => (x.id === vorm.id ? vorm : x)) : [...dd.studiewijzers, vorm]; });
              toast('Wijzigingen zijn opgeslagen.');
              setVorm(null);
            }}>Opslaan</button>
          </>
        }>
          <Field label="Naam"><input className="input" value={vorm.name} onChange={(e) => setVorm({ ...vorm, name: e.target.value })} /></Field>
          <Field label="Vak"><select className="select" value={vorm.subject} onChange={(e) => setVorm({ ...vorm, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Inhoud"><textarea className="textarea" rows={8} value={vorm.tekst} onChange={(e) => setVorm({ ...vorm, tekst: e.target.value })} /></Field>
        </Modal>
      )}
    </div>
  );
}
