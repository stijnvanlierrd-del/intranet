import { useState } from 'react';
import { Check, CircleAlert, CircleCheck, Plus, X } from 'lucide-react';
import { BevestigVerantwoorden, Foto } from '../components/Presentie';
import { Empty, go, PageHead } from '../components/ui';
import { capital, fmtLong, uid } from '../lib/dates';
import { leerlingen, sorteer } from '../lib/registraties';
import { maatregelenVan, momentKlaar, momentNaam } from '../lib/terugkomers';
import { toast, update, useData } from '../lib/store';
import { Leerling } from '../lib/types';

export default function TerugkomMoment({ sleutel }: { sleutel: string }) {
  const d = useData();
  const [vraag, setVraag] = useState(false);
  const [toevoegen, setToevoegen] = useState('');
  const ms = maatregelenVan(d, sleutel);
  const leden = new Map(leerlingen(d).map((l) => [l.id, l]));
  const [date, tijd, soort] = sleutel.split('@');
  const [start, end] = (tijd ?? '').split('-');
  const titel = ms.length ? momentNaam(ms) : soort || 'Terugkommoment';
  if (!ms.length) {
    return (
      <>
        <PageHead title={titel} crumb="Terugkommoment" parent={{ label: 'Agenda', href: '#/agenda' }} />
        <Empty text="Dit terugkommoment heeft geen leerlingen (meer)." action="Naar de agenda" onAction={() => go('agenda')} />
      </>
    );
  }
  const klaar = momentKlaar(ms);
  const rows = sorteer(ms.map((m) => leden.get(m.leerlingId)).filter((l): l is Leerling => !!l), 'achternaam').map((l) => ({ l, m: ms.find((m) => m.leerlingId === l.id)! }));
  const meld = (id: string, gemeld: boolean) =>
    update((dd) => {
      const x = dd.maatregelen.find((y) => y.id === id);
      if (x) x.gemeld = x.gemeld === gemeld ? undefined : gemeld;
    });
  const zonder = sorteer([...leden.values()].filter((l) => !ms.some((m) => m.leerlingId === l.id)), 'achternaam');
  const gemeld = ms.filter((m) => m.gemeld === true).length;
  const niet = ms.filter((m) => m.gemeld === false).length;
  return (
    <div className="tm">
      <PageHead
        title={titel}
        crumb="Terugkommoment"
        parent={{ label: 'Agenda', href: '#/agenda' }}
        actions={<button className="btn primary" onClick={() => setVraag(true)}><Check size={17} /> {klaar ? 'Opnieuw verantwoorden' : 'Verantwoorden'}</button>}
      />
      <p className={`tm-status ${klaar ? 'klaar' : ''}`}>
        {klaar ? <CircleCheck size={16} /> : <CircleAlert size={16} />}
        {capital(fmtLong(date))}, {start} - {end}, {soort}. {klaar ? 'Dit terugkommoment is verantwoord.' : 'Dit terugkommoment is nog niet verantwoord.'}
        <span>{gemeld} gemeld, {niet} niet gemeld, {ms.length - gemeld - niet} open</span>
      </p>
      <div className="scrollx">
        <table className="mk-tabel tk-tabel">
          <thead><tr><th>Naam</th><th>Klas</th><th>Maatregel</th><th>Omschrijving</th><th>Gemeld?</th></tr></thead>
          <tbody>
            {rows.map(({ l, m }) => (
              <tr key={m.id}>
                <td><a className="mk-naam" href={`#/leerlingen/${l.id}/begeleiding`}><Foto name={l.name} photo={l.photo} /> <span>{l.name}</span></a></td>
                <td>{l.group ?? ''}</td>
                <td>{m.soort}</td>
                <td>{m.omschrijving}</td>
                <td>
                  <span className="tk-meld">
                    <button aria-label={`${l.name} heeft zich gemeld`} aria-pressed={m.gemeld === true} className={m.gemeld === true ? 'on' : ''} onClick={() => meld(m.id, true)}><Check size={18} /></button>
                    <button aria-label={`${l.name} heeft zich niet gemeld`} aria-pressed={m.gemeld === false} className={m.gemeld === false ? 'on' : ''} onClick={() => meld(m.id, false)}><X size={18} /></button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {zonder.length > 0 && (
        <div className="tm-toevoegen">
          <select className="select" aria-label="Leerling toevoegen aan dit terugkommoment" value={toevoegen} onChange={(e) => setToevoegen(e.target.value)}>
            <option value="">Leerling toevoegen…</option>
            {zonder.map((l) => <option key={l.id} value={l.id}>{l.name}{l.group ? ` (${l.group})` : ''}</option>)}
          </select>
          <button className="btn" disabled={!toevoegen} onClick={() => {
            update((dd) => { dd.maatregelen.push({ id: uid(), leerlingId: toevoegen, soort, date, start, end, omschrijving: '' }); });
            setToevoegen('');
          }}><Plus size={16} /> Toevoegen</button>
        </div>
      )}
      {vraag && (
        <BevestigVerantwoorden
          wat={`dit terugkommoment (${ms.length} ${ms.length === 1 ? 'leerling' : 'leerlingen'})${klaar ? ' opnieuw' : ''}`}
          onConfirm={() => {
            const nu = new Date().toISOString();
            update((dd) => dd.maatregelen.forEach((m) => {
              if (ms.some((x) => x.id === m.id)) {
                if (m.gemeld === undefined) m.gemeld = true;
                m.verantwoord = nu;
              }
            }));
            toast(`${soort} ${start} is verantwoord`);
          }}
          onClose={() => setVraag(false)}
        />
      )}
      {!klaar && <p className="muted small">Leerlingen zonder ✓ of ✕ worden bij het verantwoorden als gemeld opgeslagen.</p>}
    </div>
  );
}
