import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { BevestigVerantwoorden, Foto } from '../components/Presentie';
import { Keuzes, M6, Paneel, Rij, Rond, Widget } from '../components/m6';
import { go } from '../components/ui';
import { occurrences, Occ, openVerantwoordingen } from '../lib/agenda';
import { addDays, capital, fmtLong, fmtShort, shortTime, today } from '../lib/dates';
import { CODES, concept, inAfspraak, leerlingen, sorteer, verantwoord, vanVerantwoording, wijzigConcept, zetCode } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { momentPad, openMomenten } from '../lib/terugkomers';
import { Code, VaultData } from '../lib/types';
import { vakcode } from '../lib/vakken';
import { docentCode } from './Docenten';

function regsVan(d: VaultData, key: string) {
  const v = d.verantwoordingen[key];
  return v && !d.concepten[key] ? vanVerantwoording(v) : concept(d, key);
}

function wijzig(d: VaultData, key: string, id: string, code: Code, aan: boolean, opmerking?: string) {
  const v = d.verantwoordingen[key];
  if (v && !d.concepten[key]) {
    const c = vanVerantwoording(v);
    v.regs = { ...c.regs, [id]: zetCode(c.regs[id], code, aan) };
    v.notities = opmerking ? { ...c.notities, [id]: opmerking } : c.notities;
    return;
  }
  wijzigConcept(d, key, (c) => {
    c.regs[id] = zetCode(c.regs[id], code, aan);
    if (opmerking) c.notities[id] = opmerking;
  });
}

const kleur = (codes: Code[]) => (codes.includes('AB') ? 'abs' : codes.some((c) => c === 'TL' || c === 'UI') ? 'reden' : codes.length ? '' : 'leeg');

export default function Verantwoorden() {
  const d = useData();
  const [dag, setDag] = useState(today());
  const [tab, setTab] = useState('details');
  const [sel, setSel] = useState<{ key: string; id: string } | null>(null);
  const [vinkjes, setVinkjes] = useState<string[]>([]);
  const [filter, setFilter] = useState('alle');
  const [nieuw, setNieuw] = useState<{ code: Code; opmerking: string }>({ code: 'AB', opmerking: '' });
  const [vraag, setVraag] = useState<Occ[] | null>(null);
  const lessen = occurrences(d, dag, dag, false).filter((o) => o.appt.isLesson && !o.cancelled).sort((a, b) => a.start.localeCompare(b.start));
  const alle = sorteer(leerlingen(d), 'achternaam');
  const rows = alle.filter((l) => lessen.some((o) => inAfspraak(d, o.key, l.id))).filter((l) => filter === 'alle' || lessen.some((o) => inAfspraak(d, o.key, l.id) && (regsVan(d, o.key).regs[l.id] ?? []).some((c) => c !== 'P')));
  const open = openVerantwoordingen(d);
  const les = sel && lessen.find((o) => o.key === sel.key);
  const persoon = sel && alle.find((l) => l.id === sel.id);
  const selCodes = sel ? regsVan(d, sel.key).regs[sel.id] ?? [] : [];
  const doelen = (vinkjes.length ? vinkjes : sel ? [sel.id] : []).filter((id) => sel && inAfspraak(d, sel.key, id));

  const paneel = (
    <Paneel tabs={[['weergave', 'weergave'], ['details', 'details']]} tab={tab} onTab={setTab}>
      {tab === 'weergave' ? (
        <>
          <Widget titel="Leerlingen tonen">
            <Keuzes opties={[['alle', 'alle leerlingen'], ['regs', 'alleen met registraties']]} waarde={filter} onKies={setFilter} />
          </Widget>
          <Widget titel={`Nog te verantwoorden (${open.length})`} foot={open.length > 1 ? <button className="link" onClick={() => setVraag(open)}>alles verantwoorden</button> : undefined}>
            {open.length ? open.slice(0, 12).map((o) => (
              <button key={o.key} className="vd-melding" onClick={() => go(`agenda/verantwoorden/${encodeURIComponent(o.key)}`)}>
                <b>{o.lesLabel ?? '–'}</b><span>{o.appt.title}<br /><small>{fmtShort(o.date)}, {shortTime(o.start)}</small></span>
              </button>
            )) : <div className="vd-melding leeg">alle lessen zijn verantwoord</div>}
            {openMomenten(d).map((k) => (
              <button key={k} className="vd-melding" onClick={() => go(momentPad(k))}><b>TK</b><span>Terugkommoment {k.split('@')[0]}</span></button>
            ))}
          </Widget>
        </>
      ) : les && persoon ? (
        <>
          <Widget titel={`${les.appt.title}`}>
            <Rij label="Tijdstip">{les.lesLabel ? `${les.lesLabel}e uur, ` : ''}{shortTime(les.start)} - {shortTime(les.end)}</Rij>
            <Rij label="Leerling">{doelen.length > 1 ? `${doelen.length} leerlingen geselecteerd` : persoon.name}</Rij>
            <Rij label="Status">{d.verantwoordingen[les.key] ? 'Verantwoord' : 'Nog niet verantwoord'}</Rij>
          </Widget>
          <Widget titel="Nieuwe registratie">
            <Rij label="Registratie">
              <select className="m6-in" style={{ width: '100%' }} value={nieuw.code} onChange={(e) => setNieuw({ ...nieuw, code: e.target.value as Code })}>
                {CODES.map((c) => <option key={c.code} value={c.code}>{c.lang}</option>)}
              </select>
            </Rij>
            <Rij label="Opmerking"><textarea className="m6-in" rows={3} value={nieuw.opmerking} onChange={(e) => setNieuw({ ...nieuw, opmerking: e.target.value })} /></Rij>
            <div className="m6-knoppen">
              <button className="m6-tekstknop" onClick={() => setNieuw({ code: 'AB', opmerking: '' })}>Annuleren</button>
              <button className="m6-knop" onClick={() => {
                update((dd) => doelen.forEach((id) => wijzig(dd, les.key, id, nieuw.code, true, nieuw.opmerking.trim() || undefined)));
                toast(`${CODES.find((c) => c.code === nieuw.code)?.lang} geregistreerd`);
                setNieuw({ code: 'AB', opmerking: '' });
              }}>Toevoegen</button>
            </div>
          </Widget>
          <Widget titel="Registraties">
            {selCodes.length ? selCodes.map((c) => (
              <div key={c} className="m6-rij" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{CODES.find((x) => x.code === c)?.lang}</span>
                <button className="m6-tekstknop" aria-label="Registratie verwijderen" onClick={() => update((dd) => wijzig(dd, les.key, persoon.id, c, false))}><Trash2 size={15} /></button>
              </div>
            )) : <div className="vd-melding leeg">geen registraties</div>}
            {!d.verantwoordingen[les.key] && <div className="m6-knoppen"><button className="m6-knop licht" onClick={() => setVraag([les])}>Les verantwoorden</button></div>}
          </Widget>
        </>
      ) : <div className="m6-leeg">Kies een les van een leerling om registraties toe te voegen.</div>}
    </Paneel>
  );

  return (
    <M6 className="vt6" titel="Verantwoordingen" sub={`voor ${fmtLong(dag)}`} paneel={paneel} acties={
      <span className="m6-rondjes">
        <Rond titel="Vorige dag" onClick={() => setDag(addDays(dag, -1))}><ChevronLeft size={20} /></Rond>
        <Rond titel="Vandaag" onClick={() => setDag(today())}><CalendarDays size={18} /></Rond>
        <Rond titel="Volgende dag" onClick={() => setDag(addDays(dag, 1))}><ChevronRight size={20} /></Rond>
        <input className="m6-in" type="date" aria-label="Datum" value={dag} onChange={(e) => e.target.value && setDag(e.target.value)} />
      </span>
    }>
      {!lessen.length ? <div className="m6-tabelwrap"><div className="m6-leeg">Er zijn geen lessen op {fmtLong(dag)}.</div></div> : !rows.length ? (
        <div className="m6-tabelwrap"><div className="m6-leeg">Er zijn geen leerlingen met registraties op deze dag.</div></div>
      ) : (
        <div className="m6-tabelwrap">
          <table className="m6-tabel">
            <thead>
              <tr>
                <th className="vink"><input type="checkbox" aria-label="Alle leerlingen kiezen" checked={vinkjes.length === rows.length} onChange={(e) => setVinkjes(e.target.checked ? rows.map((l) => l.id) : [])} /></th>
                <th>Leerling</th>
                {lessen.map((o) => <th key={o.key}>{o.lesLabel ? `${o.lesLabel}e uur ` : ''}<span style={{ fontWeight: 400, color: '#777' }}>{shortTime(o.start)} - {shortTime(o.end)}</span></th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className={vinkjes.includes(l.id) ? 'sel' : ''}>
                  <td className="vink"><input type="checkbox" aria-label={`${l.name} kiezen`} checked={vinkjes.includes(l.id)} onChange={(e) => setVinkjes(e.target.checked ? [...vinkjes, l.id] : vinkjes.filter((x) => x !== l.id))} /></td>
                  <td><span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><span>{l.name}<small>{l.group ?? ''}</small></span></span></td>
                  {lessen.map((o) => {
                    if (!inAfspraak(d, o.key, l.id)) return <td key={o.key} />;
                    const codes = regsVan(d, o.key).regs[l.id] ?? [];
                    const klaar = !!d.verantwoordingen[o.key];
                    const tekst = codes.length ? CODES.filter((c) => codes.includes(c.code)).map((c) => c.lang).join(', ') : klaar ? 'Present' : 'Geen registratie';
                    return (
                      <td key={o.key} style={{ padding: 3 }}>
                        <button className={`tb-les ${klaar && !codes.length ? '' : kleur(codes)} ${sel?.key === o.key && sel.id === l.id ? 'sel' : ''}`} style={{ width: '100%' }} onClick={() => { setSel({ key: o.key, id: l.id }); setTab('details'); }}>
                          <span>{[vakcode(o.appt.subject ?? o.appt.title), docentCode(d, o.appt.personIds), o.appt.location].filter(Boolean).join(' - ')}</span>
                          <span>{tekst}</span>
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
      {vraag && <BevestigVerantwoorden wat={vraag.length === 1 ? capital(vraag[0].appt.title) : `${vraag.length} lessen`} onConfirm={() => { update((dd) => vraag.forEach((o) => verantwoord(dd, o))); toast(vraag.length === 1 ? 'Les verantwoord' : `${vraag.length} lessen verantwoord`); }} onClose={() => setVraag(null)} />}
    </M6>
  );
}
