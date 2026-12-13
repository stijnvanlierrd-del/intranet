import { useState } from 'react';
import { M6, Widget } from '../components/m6';
import { go, Modal } from '../components/ui';
import { itemsFor, occurrences, openVerantwoordingen } from '../lib/agenda';
import { addDays, capital, DAYS_LONG, fmtDayMonth, fmtLong, nowTime, shortTime, today, toMin, uid, weekday } from '../lib/dates';
import { leerlingen, tellingen } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { isMoment, momentPad, momenten } from '../lib/terugkomers';
import { Mededeling } from '../lib/types';
import { docentCode } from './Docenten';

const TAG: Record<string, string> = { toets: 'Proefwerk', so: 'SO', mondeling: 'MO', huiswerk: 'Huiswerk', informatie: 'Info' };

function Afsprakenlijst() {
  const d = useData();
  const t = today();
  const morgen = addDays(t, 1);
  const nu = toMin(nowTime());
  const [dicht, setDicht] = useState<string[]>([]);
  const dagen = [t, morgen].map((dag) => ({
    dag,
    lessen: [...occurrences(d, dag, dag).filter((o) => o.appt.isLesson), ...momenten(d, dag, dag)].sort((a, b) => a.start.localeCompare(b.start)),
  }));
  return (
    <Widget titel="Agenda" foot={<a href="#/agenda">afsprakenlijst</a>}>
      {dagen.map(({ dag, lessen }) => (
        <div key={dag}>
          <button className="vd-dag" aria-expanded={!dicht.includes(dag)} onClick={() => setDicht(dicht.includes(dag) ? dicht.filter((x) => x !== dag) : [...dicht, dag])}>
            {dag === t ? 'Vandaag' : 'Morgen'}, {DAYS_LONG[weekday(dag)]} {fmtDayMonth(dag)}
          </button>
          {!dicht.includes(dag) && (lessen.length ? lessen.map((o) => {
            const verantwoord = !!d.verantwoordingen[o.key];
            const voorbij = dag < t || (dag === t && toMin(o.end) <= nu);
            const bezig = dag === t && toMin(o.start) <= nu && nu < toMin(o.end);
            const items = itemsFor(d, o.key);
            return (
              <a key={o.key} href={isMoment(o.key) ? `#/${momentPad(o.key)}` : `#/agenda/les/${encodeURIComponent(o.key)}`} className={`vd-les ${bezig ? 'nu' : ''} ${o.cancelled ? 'vervallen' : ''}`}>
                <b>{shortTime(o.start)} - {shortTime(o.end)}</b>
                <span className="r">
                  {o.lesLabel && <span className="nr">{o.lesLabel}</span>}
                  <span>{[o.appt.title, docentCode(d, o.appt.personIds)].filter(Boolean).join(' - ')}{o.appt.location ? ` (${o.appt.location})` : ''}</span>
                  <span className="tags">
                    {items.map((x) => <span key={x.id} className="m6-pil">{TAG[x.kind]}</span>)}
                    {voorbij && !verantwoord && !o.cancelled && <span className="m6-uitroep" title="Niet verantwoord">!</span>}
                  </span>
                </span>
                {o.cancelled && <span className="st rood">vervallen</span>}
              </a>
            );
          }) : <div className="vd-melding leeg">Geen afspraken</div>)}
        </div>
      ))}
    </Widget>
  );
}

function Notificaties() {
  const d = useData();
  const t = today();
  const week = addDays(t, -7);
  const open = openVerantwoordingen(d).filter((o) => o.date >= week).length;
  const vandaag = Object.values(d.verantwoordingen).filter((v) => v.date === t);
  const ziek = new Set(vandaag.flatMap((v) => leerlingen(d).filter((l) => tellingen(v, l.id).some((x) => x.code === 'ZK')).map((l) => l.id))).size;
  const terug = new Set(d.maatregelen.filter((m) => m.date === t).map((m) => m.leerlingId)).size;
  const gemist = new Set(Object.values(d.cijfers).flatMap((rij) => Object.entries(rij).filter(([, w]) => w.inhalen).map(([id]) => id))).size;
  const opdrachtenOpen = d.opdrachten.filter((o) => !o.afgerond);
  const deadline = opdrachtenOpen.filter((o) => o.date >= t && o.date <= addDays(t, 7)).length;
  const ingeleverd = d.opdrachten.reduce((n, o) => n + Object.values(o.per).filter((p) => p.voortgang === 'Ingeleverd').length, 0);
  const regels: [number, string, string, string][] = [
    [open, 'lessen niet verantwoord afgelopen 7 dagen', 'geen lessen niet verantwoord afgelopen 7 dagen', 'verantwoorden'],
    [ziek, 'leerlingen die vandaag ziek geworden zijn', 'geen leerlingen die vandaag ziek geworden zijn', 'verantwoorden'],
    [terug, 'leerlingen die vandaag terug moeten komen', 'geen leerlingen die vandaag terug moeten komen', 'aanwezigheid/terugkomers'],
    [gemist, 'leerlingen hebben een toets gemist', 'geen leerlingen die een toets gemist hebben', 'cijfers/toetsinvoer'],
    [opdrachtenOpen.length, 'openstaande opdrachten', 'geen openstaande opdrachten', 'elo/opdrachten'],
    [deadline, 'openstaande opdrachten met deadline komende 7 dagen', 'geen openstaande opdrachten met deadline komende 7 dagen', 'elo/opdrachten'],
    [ingeleverd, 'ingeleverde opdrachten', 'geen ingeleverde opdrachten', 'elo/opdrachten'],
  ];
  return (
    <Widget titel="Notificaties">
      {regels.map(([n, tekst, leeg, pad]) => (
        <button key={tekst} className={`vd-melding ${n ? '' : 'leeg'}`} disabled={!n} onClick={() => go(pad)}>
          {n ? <><b>{n}</b><span>{tekst}</span></> : <span>{leeg}</span>}
        </button>
      ))}
    </Widget>
  );
}

function Mededelingen() {
  const d = useData();
  const [open, setOpen] = useState<Mededeling | null>(null);
  const [nieuw, setNieuw] = useState<Mededeling | null>(null);
  const lijst = [...d.mededelingen].sort((a, b) => b.datum.localeCompare(a.datum));
  const ongelezen = lijst.filter((m) => !m.gelezen).length;
  return (
    <Widget titel={`Mededelingen (${ongelezen})`} foot={<button className="link" onClick={() => setNieuw({ id: uid(), van: d.settings.name || 'Ik', titel: '', tekst: '', datum: today(), gelezen: true })}>mededeling toevoegen</button>}>
      {lijst.length ? lijst.map((m) => (
        <button key={m.id} className={`vd-med ${m.gelezen ? '' : 'ongelezen'}`} onClick={() => { setOpen(m); if (!m.gelezen) update((dd) => { const x = dd.mededelingen.find((y) => y.id === m.id); if (x) x.gelezen = true; }); }}>
          <span className="k"><span>{m.titel}</span><small>{fmtDayMonth(m.datum)}</small></span>
          <small>{m.van}</small>
        </button>
      )) : <div className="vd-melding leeg">Geen mededelingen</div>}
      {open && (
        <Modal title={open.titel} onClose={() => setOpen(null)} foot={<>
          <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { update((dd) => { dd.mededelingen = dd.mededelingen.filter((x) => x.id !== open.id); }); setOpen(null); }}>Verwijderen</button>
          <button className="btn primary" onClick={() => setOpen(null)}>Sluiten</button>
        </>}>
          <p className="muted">{open.van} · {fmtLong(open.datum)}</p>
          <p className="mk-tekst">{open.tekst}</p>
        </Modal>
      )}
      {nieuw && (
        <Modal title="Nieuwe mededeling" onClose={() => setNieuw(null)} foot={<>
          <button className="btn ghost" onClick={() => setNieuw(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (!nieuw.titel.trim()) return toast('Geef de mededeling een titel.', 'fout');
            update((dd) => { dd.mededelingen.push(nieuw); });
            setNieuw(null);
          }}>Opslaan</button>
        </>}>
          <label className="field"><span>Titel</span><input className="input" value={nieuw.titel} onChange={(e) => setNieuw({ ...nieuw, titel: e.target.value })} /></label>
          <label className="field"><span>Tekst</span><textarea className="textarea" rows={6} value={nieuw.tekst} onChange={(e) => setNieuw({ ...nieuw, tekst: e.target.value })} /></label>
        </Modal>
      )}
    </Widget>
  );
}

function Logboek() {
  const d = useData();
  const ongelezen = d.logboek.filter((x) => !x.gelezen);
  return (
    <Widget titel={`Logboekformulieren (${ongelezen.length})`}>
      {ongelezen.length ? ongelezen.slice(0, 8).map((x) => {
        const l = leerlingen(d).find((y) => y.id === x.leerlingId);
        return (
          <button key={x.id} className="vd-med ongelezen" onClick={() => go(`leerlingen/${x.leerlingId}/begeleiding/logboek`)}>
            <span className="k"><span>{x.titel}</span><small>{fmtDayMonth(x.datum)}</small></span>
            <small>{l?.name ?? 'Onbekende leerling'} · {x.categorie}</small>
          </button>
        );
      }) : <div className="vd-melding leeg">Geen ongelezen logboekformulieren</div>}
    </Widget>
  );
}

export default function Vandaag() {
  const t = today();
  return (
    <M6 titel={capital(fmtLong(t))} tab="Vandaag">
      <div className="vd-raster">
        <Afsprakenlijst />
        <div>
          <Logboek />
          <Mededelingen />
        </div>
        <Notificaties />
      </div>
    </M6>
  );
}
