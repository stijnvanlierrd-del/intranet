import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { M6, Paneel, Rij, Rond, Widget } from '../components/m6';
import { Field, Modal } from '../components/ui';
import { addDays, fmtLong, today, uid } from '../lib/dates';
import { leerlingen, sorteer } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { KwtUur, Leerling } from '../lib/types';

function Kiezen({ l, nr, uren, onClose }: { l: Leerling; nr: number; uren: KwtUur[]; onClose: () => void }) {
  const huidig = uren.find((u) => u.inschrijvingen[l.id]);
  const [keuze, setKeuze] = useState(huidig?.id ?? '');
  return (
    <Modal title={`${l.name}, ${nr}e uur`} onClose={onClose} foot={<>
      {huidig && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { update((dd) => { const u = dd.kwt.find((x) => x.id === huidig.id); if (u) delete u.inschrijvingen[l.id]; }); toast(`${l.name} is uitgeschreven`); onClose(); }}>Uitschrijven</button>}
      <button className="btn ghost" onClick={onClose}>Annuleren</button>
      <button className="btn primary" disabled={!keuze} onClick={() => {
        update((dd) => dd.kwt.filter((u) => u.date === uren[0].date && u.lesNr === nr).forEach((u) => {
          if (u.id === keuze) u.inschrijvingen[l.id] = 'verplicht';
          else delete u.inschrijvingen[l.id];
        }));
        toast(`${l.name} is ingeschreven`);
        onClose();
      }}>Bevestigen</button>
    </>}>
      <p className="muted">Kies een keuzeles. Volle lessen kun je niet kiezen.</p>
      <ul className="m6-keuzes" style={{ border: '1px solid #d9dde1' }}>
        {uren.map((u) => {
          const n = Object.keys(u.inschrijvingen).length;
          const vol = n >= u.max && !u.inschrijvingen[l.id];
          return (
            <li key={u.id}>
              <button className={keuze === u.id ? 'on' : ''} disabled={vol} onClick={() => setKeuze(u.id)}>
                <b>{u.titel}</b> · {u.docent} · {u.lokaal} <span style={{ float: 'right' }}>{n}/{u.max}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

export default function Keuzewerktijd() {
  const d = useData();
  const [dag, setDag] = useState(today());
  const [tab, setTab] = useState('details');
  const [kies, setKies] = useState<{ l: Leerling; nr: number } | null>(null);
  const [vorm, setVorm] = useState<KwtUur | null>(null);
  const uren = d.kwt.filter((u) => u.date === dag);
  const nrs = [...new Set(uren.map((u) => u.lesNr))].sort((a, b) => a - b);
  const rows = sorteer(leerlingen(d), 'achternaam');
  const nieuw = () => setVorm({ id: uid(), date: dag, lesNr: d.settings.lessons[0]?.nr ?? 1, titel: '', docent: d.settings.name || '', lokaal: '', max: 30, inschrijvingen: {} });

  const paneel = (
    <Paneel tabs={[['details', 'details']]} tab={tab} onTab={setTab}>
      <div className="m6-legenda"><i style={{ background: '#2a5bd7' }} /> ingeschreven</div>
      <div className="m6-legenda"><i style={{ background: 'repeating-linear-gradient(45deg,#9fd8ab 0 3px,#fff 3px 6px)' }} /> nog niet ingeschreven</div>
      {nrs.map((nr) => (
        <Widget key={nr} titel={`${nr}e uur`}>
          {uren.filter((u) => u.lesNr === nr).map((u) => (
            <button key={u.id} className="vd-med" onClick={() => setVorm(u)}>
              <span className="k"><span>{u.titel}</span><small>{Object.keys(u.inschrijvingen).length}/{u.max}</small></span>
              <small>{u.docent} · {u.lokaal}</small>
            </button>
          ))}
        </Widget>
      ))}
    </Paneel>
  );

  return (
    <M6 titel="Keuzewerktijd" sub={fmtLong(dag)} paneel={paneel} acties={
      <>
        <button className="m6-knop" onClick={nieuw}><Plus size={16} /> Keuzeles toevoegen</button>
        <span className="m6-rondjes">
          <Rond titel="Vorige dag" onClick={() => setDag(addDays(dag, -1))}><ChevronLeft size={20} /></Rond>
          <Rond titel="Vandaag" onClick={() => setDag(today())}><CalendarDays size={18} /></Rond>
          <Rond titel="Volgende dag" onClick={() => setDag(addDays(dag, 1))}><ChevronRight size={20} /></Rond>
        </span>
      </>
    }>
      {!nrs.length ? (
        <div className="m6-tabelwrap"><div className="m6-leeg">Er zijn geen keuzewerktijduren op deze dag.<br /><button className="m6-knop" onClick={nieuw}>Keuzeles toevoegen</button></div></div>
      ) : (
        <div className="m6-tabelwrap">
          <table className="m6-tabel">
            <thead><tr><th>Leerling</th>{nrs.map((nr) => <th key={nr}>{nr}e uur</th>)}</tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td><span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><span>{l.name}<small>{l.group ?? ''}</small></span></span></td>
                  {nrs.map((nr) => {
                    const keuze = uren.find((u) => u.lesNr === nr && u.inschrijvingen[l.id]);
                    return (
                      <td key={nr} style={{ padding: 3 }}>
                        <button className={`tb-les ${keuze ? 'kwt' : 'kwt-open'}`} style={{ width: '100%' }} onClick={() => setKies({ l, nr })}>
                          <span>{keuze ? keuze.titel : 'Nog niet ingeschreven'}</span>
                          <span>{keuze ? `${keuze.docent} · ${keuze.lokaal}` : 'kies een keuzeles'}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {kies && <Kiezen l={kies.l} nr={kies.nr} uren={uren.filter((u) => u.lesNr === kies.nr)} onClose={() => setKies(null)} />}
      {vorm && (
        <Modal title={d.kwt.some((u) => u.id === vorm.id) ? 'Keuzeles wijzigen' : 'Nieuwe keuzeles'} onClose={() => setVorm(null)} foot={<>
          {d.kwt.some((u) => u.id === vorm.id) && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { update((dd) => { dd.kwt = dd.kwt.filter((u) => u.id !== vorm.id); }); setVorm(null); }}>Verwijderen</button>}
          <button className="btn ghost" onClick={() => setVorm(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (!vorm.titel.trim()) return toast('Geef de keuzeles een naam.', 'fout');
            update((dd) => { dd.kwt = [...dd.kwt.filter((u) => u.id !== vorm.id), vorm]; });
            setVorm(null);
            toast('Keuzeles opgeslagen');
          }}>Opslaan</button>
        </>}>
          <Field label="Naam"><input className="input" value={vorm.titel} onChange={(e) => setVorm({ ...vorm, titel: e.target.value })} /></Field>
          <Field label="Datum"><input className="input" type="date" value={vorm.date} onChange={(e) => setVorm({ ...vorm, date: e.target.value })} /></Field>
          <Field label="Lesuur"><input className="input" type="number" min={1} max={12} value={vorm.lesNr} onChange={(e) => setVorm({ ...vorm, lesNr: Number(e.target.value) || 1 })} /></Field>
          <Field label="Docent"><input className="input" value={vorm.docent} onChange={(e) => setVorm({ ...vorm, docent: e.target.value })} /></Field>
          <Field label="Lokaal"><input className="input" value={vorm.lokaal} onChange={(e) => setVorm({ ...vorm, lokaal: e.target.value })} /></Field>
          <Field label="Maximaal aantal leerlingen"><input className="input" type="number" min={1} value={vorm.max} onChange={(e) => setVorm({ ...vorm, max: Number(e.target.value) || 1 })} /></Field>
          <Rij label="Ingeschreven">{Object.keys(vorm.inschrijvingen).length} leerlingen</Rij>
        </Modal>
      )}
    </M6>
  );
}
