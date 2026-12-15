import { ReactNode, useState } from 'react';
import { Ban, Check, ChevronLeft, ChevronRight, Download, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { excel, M6, Paneel, Rij, Widget } from '../components/m6';
import { download, Field, go, Modal } from '../components/ui';
import { occurrences } from '../lib/agenda';
import { addDays, fmtLong, fromMin, MONTHS_SHORT, parseIso, today, toMin, uid } from '../lib/dates';
import { BERICHT_SOORTEN, berichtTekst, defsVoor, geschiedenis, inplannen, intrekken, isOpenMx, MX_TYPES, standaardBericht, statusVan, studiesVan, telling, typeNaam, zoekMoment } from '../lib/mx';
import { periode, Periode, schuif } from '../lib/periode';
import { inAfspraak, IK, leerlingen, sorteer } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { AbsReden, Leerling, Maatregel, MxBerichtTekst, MxDef, MxInstellingen, VaultData } from '../lib/types';
import { meldingOp } from '../lib/verzuim';

const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const kortDatum = (s: string) => { const dt = parseIso(s); return `${DAGEN[dt.getDay()].slice(0, 2)} ${dt.getDate()} ${MONTHS_SHORT[dt.getMonth()]}`; };
const momentKort = (m: { date: string; start: string; end: string }) => (m.date ? `${kortDatum(m.date)}, ${m.start} - ${m.end}` : 'Niet ingepland');

/* ---------- Agenda van de leerling (bij inplannen) ---------- */

function LeerlingAgenda({ d, l, dag, setDag, keuze }: { d: VaultData; l: Leerling; dag: string; setDag: (s: string) => void; keuze?: { start: string; end: string } }) {
  const items: { start: string; end: string; titel: string; soort: string }[] = [
    ...(l.id === IK ? occurrences(d, dag, dag).filter((o) => !o.cancelled && inAfspraak(d, o.key, l.id)).map((o) => ({ start: o.start, end: o.end, titel: o.appt.title, soort: 'les' })) : []),
    ...d.maatregelen.filter((m) => m.leerlingId === l.id && m.date === dag && statusVan(m) === 'gepland').map((m) => ({ start: m.start, end: m.end, titel: m.soort, soort: 'mx' })),
    ...d.meldingen.filter((m) => m.leerlingId === l.id && meldingOp(d, l.id, dag, '00:00', '23:59')?.id === m.id).map((m) => ({ start: m.vanTijd, end: m.totTijd ?? '23:59', titel: m.soort === 'ziek' ? 'Ziek gemeld' : 'Afwezig gemeld', soort: 'melding' })),
  ].sort((a, b) => a.start.localeCompare(b.start));
  return (
    <div className="mx-agenda">
      <header>
        <button className="m6-rond" aria-label="Vorige dag" onClick={() => setDag(addDays(dag, -1))}><ChevronLeft size={16} /></button>
        <b>{fmtLong(dag)}</b>
        <button className="m6-rond" aria-label="Volgende dag" onClick={() => setDag(addDays(dag, 1))}><ChevronRight size={16} /></button>
      </header>
      <p className="muted small">Agenda van {l.name}{l.id !== IK ? ' (alleen maatregelen en meldingen bekend)' : ''}</p>
      <ul>
        {items.map((x, i) => <li key={i} className={x.soort}><span>{x.start} - {x.end}</span>{x.titel}</li>)}
        {keuze && <li className="keuze"><span>{keuze.start} - {keuze.end}</span>Nieuw terugkommoment</li>}
        {!items.length && !keuze && <li className="leeg">Geen afspraken</li>}
      </ul>
    </div>
  );
}

function PlanModal({ ms, titel, knop, reden, onClose }: { ms: Maatregel[]; titel: string; knop: string; reden: string; onClose: () => void }) {
  const d = useData();
  const m = ms[0];
  const def = d.mxDefs.find((x) => x.id === m.defId);
  const duur = m.start && m.end ? toMin(m.end) - toMin(m.start) : def?.duur ?? 60;
  const voorstel = m.date && m.date >= today() ? m : zoekMoment(d, m.leerlingId, duur, m.id) ?? { date: today(), start: '15:30', end: fromMin(toMin('15:30') + duur) };
  const [p, setP] = useState({ date: voorstel.date, start: voorstel.start });
  const [dag, setDag] = useState(voorstel.date);
  const l = leerlingen(d).find((x) => x.id === m.leerlingId);
  const end = fromMin(Math.min(toMin(p.start) + duur, 24 * 60 - 1));
  const bewaar = () => {
    if (!p.date || p.date < today()) return toast('Een terugkommoment kan niet in het verleden liggen.', 'fout');
    update((dd) => ms.forEach((x) => { const y = dd.maatregelen.find((z) => z.id === x.id); if (y) inplannen(dd, y, { date: p.date, start: p.start, end }, reden); }));
    toast(ms.length === 1 ? 'Maatregel ingepland' : `${ms.length} maatregelen ingepland`);
    onClose();
  };
  return (
    <Modal title={titel} onClose={onClose} foot={<><button className="btn ghost" onClick={onClose}>Annuleren</button><button className="btn primary" onClick={bewaar}>{knop}</button></>}>
      <div className="mx-plan">
        <div>
          <Rij label="Leerling">{ms.length === 1 ? l?.name : `${ms.length} leerlingen`}</Rij>
          <Rij label="Maatregel">{m.soort}</Rij>
          <Field label="Datum"><input className="input" type="date" min={today()} value={p.date} onChange={(e) => { setP({ ...p, date: e.target.value }); if (e.target.value) setDag(e.target.value); }} /></Field>
          <Field label="Tijdstip"><input className="input" type="time" value={p.start} onChange={(e) => setP({ ...p, start: e.target.value })} /></Field>
          <Rij label="Duur">{duur} minuten (tot {end})</Rij>
          {l && !meldingOp(d, l.id, p.date, p.start, end) ? null : <p className="vz-let">Let op: de leerling is op dit moment ziek of afwezig gemeld.</p>}
        </div>
        {l && <LeerlingAgenda d={d} l={l} dag={dag} setDag={setDag} keuze={dag === p.date ? { start: p.start, end } : undefined} />}
      </div>
    </Modal>
  );
}

function NietGemeldModal({ ms, onClose }: { ms: Maatregel[]; onClose: () => void }) {
  const d = useData();
  const [keuze, setKeuze] = useState<'auto' | 'hand' | 'ongepland'>(d.mx.doorNietGemeld ? 'auto' : 'ongepland');
  const [hand, setHand] = useState(false);
  const plekken = ms.map((m) => zoekMoment(d, m.leerlingId, m.start && m.end ? toMin(m.end) - toMin(m.start) : 60, m.id));
  const lukt = plekken.filter(Boolean).length;
  if (hand) return <PlanModal ms={ms} titel="Handmatig inplannen" knop="Wijzigen" reden="verplaatst omdat de leerling zich niet heeft gemeld" onClose={onClose} />;
  const bevestig = () => {
    if (keuze === 'hand') return setHand(true);
    update((dd) => ms.forEach((x) => {
      const y = dd.maatregelen.find((z) => z.id === x.id);
      if (!y) return;
      const plek = keuze === 'auto' ? zoekMoment(dd, y.leerlingId, y.start && y.end ? toMin(y.end) - toMin(y.start) : 60, y.id) : null;
      inplannen(dd, y, plek, 'verplaatst omdat de leerling zich niet heeft gemeld');
    }));
    toast('Niet gemeld vastgelegd');
    onClose();
  };
  return (
    <Modal title="Niet gemeld" onClose={onClose} foot={<><button className="btn ghost" onClick={onClose}>Annuleren</button><button className="btn primary" onClick={bevestig}>Bevestigen</button></>}>
      <p>{ms.length === 1 ? 'De leerling is niet verschenen en moet alsnog terugkomen.' : `${ms.length} leerlingen zijn niet verschenen en moeten alsnog terugkomen.`} Wat wil je doen?</p>
      <div className="mx-keuzes" role="radiogroup">
        <label><input type="radio" checked={keuze === 'auto'} onChange={() => setKeuze('auto')} /> <span><b>Automatisch inplannen</b>Het eerstvolgende beschikbare terugkommoment.{ms.length > 1 ? ` ${lukt} worden ingepland, ${ms.length - lukt} gaan naar Ongepland.` : lukt ? '' : ' Er is geen moment gevonden; de maatregel gaat naar Ongepland.'}</span></label>
        <label><input type="radio" checked={keuze === 'hand'} onChange={() => setKeuze('hand')} /> <span><b>Handmatig inplannen</b>Zelf datum en tijd kiezen, met de agenda van de leerling ernaast.</span></label>
        <label><input type="radio" checked={keuze === 'ongepland'} onChange={() => setKeuze('ongepland')} /> <span><b>Verplaatsen naar Ongepland</b>Zonder datum terug naar het overzicht Ongepland.</span></label>
      </div>
    </Modal>
  );
}

function ToewijzenModal({ onClose }: { onClose: () => void }) {
  const d = useData();
  const alle = sorteer(leerlingen(d), 'achternaam');
  const [zoek, setZoek] = useState('');
  const [lid, setLid] = useState('');
  const [defId, setDefId] = useState('');
  const [p, setP] = useState({ date: today(), start: '15:30', notitie: '' });
  const [dag, setDag] = useState(today());
  const l = alle.find((x) => x.id === lid);
  const defs = l ? defsVoor(d, l) : [];
  const def = defs.find((x) => x.id === defId);
  const duur = def?.duur ?? 60;
  const end = fromMin(Math.min(toMin(p.start) + duur, 24 * 60 - 1));
  const q = zoek.trim().toLowerCase();
  const bewaar = () => {
    if (!l || !def) return toast('Kies een leerling en een maatregel.', 'fout');
    if (p.date < today()) return toast('Een terugkommoment kan niet in het verleden liggen.', 'fout');
    update((dd) => {
      const m: Maatregel = { id: uid(), leerlingId: l.id, soort: def.titel, date: '', start: '', end: '', omschrijving: def.omschrijving, defId: def.id, status: 'ongepland', notitie: p.notitie || undefined, historie: [] };
      dd.maatregelen.push(m);
      inplannen(dd, m, { date: p.date, start: p.start, end }, 'handmatig toegewezen');
    });
    toast(`${def.titel} toegewezen aan ${l.name}`);
    onClose();
  };
  return (
    <Modal title="Nieuwe maatregel" onClose={onClose} foot={<><button className="btn ghost" onClick={onClose}>Annuleren</button><button className="btn primary" onClick={bewaar}>Maatregel toewijzen</button></>}>
      {!l ? (
        <Field label="Leerling zoeken">
          <input className="input" autoFocus type="search" placeholder="Typ de naam van de leerling" value={zoek} onChange={(e) => setZoek(e.target.value)} />
          <div className="vz-kies">{alle.filter((x) => !q || `${x.name} ${x.group ?? ''}`.toLowerCase().includes(q)).map((x) => <label key={x.id}><input type="radio" name="ll" onChange={() => { setLid(x.id); setDefId(defsVoor(d, x)[0]?.id ?? ''); }} /><Foto name={x.name} photo={x.photo} /> {x.name} <small>{x.group ?? ''}</small></label>)}</div>
        </Field>
      ) : (
        <div className="mx-plan">
          <div>
            <Rij label="Leerling"><span>{l.name} <button className="link" onClick={() => setLid('')}>wijzigen</button></span></Rij>
            {defs.length ? (
              <Field label="Maatregel"><select className="select" value={defId} onChange={(e) => setDefId(e.target.value)}>{defs.map((x) => <option key={x.id} value={x.id}>{x.titel} ({x.duur} min)</option>)}</select></Field>
            ) : <p className="vz-let">Er zijn geen maatregelen voor de studie van deze leerling. Maak ze aan bij <button className="link" onClick={() => go('aanwezigheid/beheer')}>Beheer</button>.</p>}
            <Field label="Datum"><input className="input" type="date" min={today()} value={p.date} onChange={(e) => { setP({ ...p, date: e.target.value }); if (e.target.value) setDag(e.target.value); }} /></Field>
            <Field label="Tijdstip"><input className="input" type="time" value={p.start} onChange={(e) => setP({ ...p, start: e.target.value })} /></Field>
            <Field label="Notitie (optioneel)"><textarea className="textarea" rows={2} value={p.notitie} onChange={(e) => setP({ ...p, notitie: e.target.value })} /></Field>
            <p className="muted small">Handmatig toewijzen telt niet mee in de tellingen en houdt geen rekening met de vaste terugkommomenten.</p>
          </div>
          <LeerlingAgenda d={d} l={l} dag={dag} setDag={setDag} keuze={dag === p.date ? { start: p.start, end } : undefined} />
        </div>
      )}
    </Modal>
  );
}

/* ---------- Overzicht Maatregelen ---------- */

export function MaatregelenMx() {
  const d = useData();
  const [lijst, setLijst] = useState<'gepland' | 'ongepland'>('gepland');
  const [soort, setSoort] = useState<Exclude<Periode, 'jaar'>>('dag');
  const [dag, setDag] = useState(today());
  const [f, setF] = useState({ maatregel: '', studie: '', klas: '' });
  const [sel, setSel] = useState<string[]>([]);
  const [actief, setActief] = useState<string | null>(null);
  const [tab, setTab] = useState('filters');
  const [plan, setPlan] = useState<{ ms: Maatregel[]; titel: string; knop: string; reden: string } | null>(null);
  const [niet, setNiet] = useState<Maatregel[] | null>(null);
  const [nieuw, setNieuw] = useState(false);
  const p = periode(soort, dag);
  const leden = new Map(leerlingen(d).map((l) => [l.id, l]));
  const klassen = [...new Set([...leden.values()].map((l) => l.group).filter((g): g is string => !!g))].sort();
  const past = (m: Maatregel) => {
    const l = leden.get(m.leerlingId);
    return !!l && (!f.maatregel || m.soort === f.maatregel) && (!f.klas || l.group === f.klas) && (!f.studie || l.studie === f.studie);
  };
  const inPeriode = (date: string) => date >= p.van && date <= p.tot;
  const alle = d.maatregelen.filter(past).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  const secties: [string, Maatregel[]][] = lijst === 'ongepland'
    ? [['Ongepland', alle.filter((m) => statusVan(m) === 'ongepland')]]
    : [
      ['Gepland', alle.filter((m) => statusVan(m) === 'gepland' && inPeriode(m.date))],
      ['Gemeld', alle.filter((m) => statusVan(m) === 'gemeld' && inPeriode(m.date))],
      ['Ingetrokken', alle.filter((m) => statusVan(m) === 'ingetrokken' && inPeriode(m.historie?.at(-1)?.date || m.date))],
      ...(soort === 'dag' ? [['Verplaatst', alle.filter((m) => (m.historie ?? []).some((h) => h.date === dag && h.reden.startsWith('verplaatst')) && m.date !== dag)] as [string, Maatregel[]]] : []),
    ];
  const zichtbaar = secties.flatMap(([, ms]) => ms);
  const gekozen = zichtbaar.filter((m) => sel.includes(m.id));
  const m = d.maatregelen.find((x) => x.id === actief);
  const soorten = [...new Set([...d.mxDefs.map((x) => x.titel), ...d.maatregelen.map((x) => x.soort)])].sort();

  const meld = (ids: string[]) => {
    update((dd) => dd.maatregelen.forEach((x) => { if (ids.includes(x.id)) { x.status = 'gemeld'; x.gemeld = true; } }));
    setSel([]);
    toast(ids.length === 1 ? 'Gemeld' : `${ids.length} leerlingen gemeld`);
  };
  const terug = (x: Maatregel) => update((dd) => { const y = dd.maatregelen.find((z) => z.id === x.id); if (y) { y.status = 'gepland'; y.gemeld = undefined; } });
  const trekIn = (ids: string[]) => {
    if (!window.confirm(`${ids.length === 1 ? 'Deze maatregel' : `${ids.length} maatregelen`} intrekken? Dit is niet terug te draaien.`)) return;
    update((dd) => dd.maatregelen.forEach((x) => { if (ids.includes(x.id)) intrekken(dd, x); }));
    setSel([]);
    toast('Ingetrokken');
  };
  const exporteer = () => {
    const rijen = [['Sectie', 'Naam', 'Klas', 'Studie', 'Maatregel', 'Datum', 'Van', 'Tot', 'Status'], ...secties.flatMap(([s, ms]) => ms.map((x) => { const l = leden.get(x.leerlingId); return [s, l?.name ?? '', l?.group ?? '', l?.studie ?? '', x.soort, x.date, x.start, x.end, statusVan(x)]; }))];
    download(`maatregelen-${lijst}-${p.van}.xls`, excel(`Maatregelen ${lijst}`, rijen), 'application/vnd.ms-excel');
  };

  const rij = (x: Maatregel, sectie: string) => {
    const l = leden.get(x.leerlingId) as Leerling;
    const st = statusVan(x);
    const knop = (label: string, icoon: ReactNode, fn: () => void, extra = '') => <button className={extra} aria-label={`${label}: ${l.name}`} title={label} onClick={fn}>{icoon}</button>;
    return (
      <tr key={`${sectie}${x.id}`} className={`klik ${x.id === actief ? 'sel' : ''}`} onClick={() => { setActief(x.id); setTab('details'); }}>
        <td className="mid" onClick={(e) => e.stopPropagation()}>{sectie !== 'Ingetrokken' && sectie !== 'Verplaatst' && <input type="checkbox" aria-label={`${l.name} kiezen`} checked={sel.includes(x.id)} onChange={() => setSel(sel.includes(x.id) ? sel.filter((y) => y !== x.id) : [...sel, x.id])} />}</td>
        <td><span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><span>{l.name}<small>{[l.group, l.studie].filter(Boolean).join(' · ')}</small></span></span></td>
        <td>{x.soort}{!x.defId && <small className="muted"> (oud)</small>}</td>
        <td>{sectie === 'Verplaatst' ? <><s>{momentKort(x.historie?.filter((h) => h.date === dag).at(-1) ?? x)}</s><small className="muted"> → {momentKort(x)}</small></> : momentKort(x)}</td>
        <td className="rechts" onClick={(e) => e.stopPropagation()}>
          <span className="vz-acties">
            {st === 'gepland' && sectie === 'Gepland' && <>
              {knop('Gemeld', <Check size={16} />, () => meld([x.id]), 'ja')}
              {knop('Niet gemeld', <X size={16} />, () => setNiet([x]), 'nee')}
              {knop('Verplaatsen', <Pencil size={15} />, () => setPlan({ ms: [x], titel: 'Terugkommoment verplaatsen', knop: 'Wijzigen', reden: 'verplaatst door een medewerker' }))}
              {knop('Intrekken', <Ban size={15} />, () => trekIn([x.id]))}
            </>}
            {st === 'ongepland' && <>
              {knop('Inplannen', <Pencil size={15} />, () => setPlan({ ms: [x], titel: 'Maatregel inplannen', knop: 'Wijzigen', reden: 'handmatig ingepland' }))}
              {knop('Intrekken', <Ban size={15} />, () => trekIn([x.id]))}
            </>}
            {st === 'gemeld' && sectie === 'Gemeld' && <>
              {knop('Terugzetten naar Gepland', <RotateCcw size={15} />, () => terug(x))}
              {knop('Alsnog niet gemeld', <X size={16} />, () => setNiet([x]), 'nee')}
            </>}
          </span>
        </td>
      </tr>
    );
  };

  const paneel = (
    <Paneel tabs={[['filters', 'filters'], ['details', 'details']]} tab={tab} onTab={setTab}>
      {tab === 'filters' ? (
        <Widget titel="Filteren op">
          <div className="m6-rij" style={{ display: 'grid', gap: 8 }}>
            <select className="m6-in" aria-label="Locatie" disabled><option>Alle locaties</option></select>
            <select className="m6-in" aria-label="Maatregel" value={f.maatregel} onChange={(e) => setF({ ...f, maatregel: e.target.value })}><option value="">Alle maatregelen</option>{soorten.map((s) => <option key={s}>{s}</option>)}</select>
            <select className="m6-in" aria-label="Studie" value={f.studie} onChange={(e) => setF({ ...f, studie: e.target.value })}><option value="">Alle studies</option>{studiesVan(d).map((s) => <option key={s}>{s}</option>)}</select>
            <select className="m6-in" aria-label="Klas" value={f.klas} onChange={(e) => setF({ ...f, klas: e.target.value })}><option value="">Alle klassen</option>{klassen.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
        </Widget>
      ) : m && leden.get(m.leerlingId) ? (
        <>
          <Widget titel={m.soort} foot={<button className="link" onClick={() => go(`leerlingen/${m.leerlingId}/begeleiding/verzuim`)}>Alle afwezigheid</button>}>
            <Rij label="Leerling">{leden.get(m.leerlingId)?.name}</Rij>
            <Rij label="Status">{statusVan(m)[0].toUpperCase() + statusVan(m).slice(1)}</Rij>
            <Rij label="Moment">{momentKort(m)}</Rij>
            {m.omschrijving && <Rij label="Omschrijving">{m.omschrijving}</Rij>}
            {m.notitie && <Rij label="Notitie">{m.notitie}</Rij>}
          </Widget>
          <Widget titel="Historie">
            {m.historie?.length ? m.historie.slice().reverse().map((h, i) => <Rij key={i} label={new Date(h.op).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}>{h.reden}{h.date ? ` (was ${momentKort(h)})` : ''}</Rij>) : <div className="vd-melding leeg">nog geen wijzigingen</div>}
          </Widget>
        </>
      ) : <div className="m6-leeg">Klik op een maatregel voor de details.</div>}
    </Paneel>
  );

  return (
    <M6 titel="Maatregelen" className="vz mx" paneel={paneel} acties={<>
      <button className="m6-rond" aria-label="Huidige weergave exporteren naar Excel" title="Huidige weergave exporteren naar Excel" onClick={exporteer}><Download size={17} /></button>
      <button className="m6-knop" onClick={() => setNieuw(true)}><Plus size={16} /> Nieuwe maatregel</button>
    </>}>
      <div className="vz-balk">
        <div className="vz-tabs" role="tablist">
          <button role="tab" aria-selected={lijst === 'gepland'} className={lijst === 'gepland' ? 'on' : ''} onClick={() => { setLijst('gepland'); setSel([]); }}>Gepland</button>
          <button role="tab" aria-selected={lijst === 'ongepland'} className={lijst === 'ongepland' ? 'on' : ''} onClick={() => { setLijst('ongepland'); setSel([]); }}>Ongepland ({d.maatregelen.filter((x) => statusVan(x) === 'ongepland').length})</button>
        </div>
        {lijst === 'gepland' && <>
          <div className="tk-seg" role="group" aria-label="Weergave">{(['dag', 'week', 'maand'] as const).map((s) => <button key={s} aria-pressed={soort === s} className={soort === s ? 'on' : ''} onClick={() => setSoort(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}</div>
          <button className="m6-rond" aria-label="Vorige" onClick={() => setDag(schuif(soort, dag, -1))}><ChevronLeft size={17} /></button>
          <b className="mx-periode">{p.label}</b>
          <button className="m6-rond" aria-label="Volgende" onClick={() => setDag(schuif(soort, dag, 1))}><ChevronRight size={17} /></button>
          {!p.nu && <button className="m6-tekstknop" onClick={() => setDag(today())}>vandaag</button>}
        </>}
      </div>
      {gekozen.length > 0 && (
        <div className="vz-bulk">
          <b>{gekozen.length} gekozen</b>
          {lijst === 'gepland' && <>
            <button className="m6-knop licht" disabled={!gekozen.every((x) => statusVan(x) === 'gepland')} onClick={() => meld(gekozen.map((x) => x.id))}>Gemeld</button>
            <button className="m6-knop licht" onClick={() => setNiet(gekozen)}>Niet gemeld</button>
          </>}
          <button className="m6-knop licht" disabled={!gekozen.every(isOpenMx)} onClick={() => trekIn(gekozen.map((x) => x.id))}>Intrekken</button>
          <button className="m6-tekstknop" onClick={() => setSel([])}>Selectie wissen</button>
        </div>
      )}
      {secties.map(([s, ms]) => (
        <section key={s} className="vz-groep">
          <h2 className="mx-sectie">{s} <span className="m6-badge">{ms.length}</span></h2>
          {ms.length ? <table className="m6-tabel vz-tabel"><tbody>{ms.map((x) => rij(x, s))}</tbody></table> : <div className="vd-melding leeg">geen maatregelen</div>}
        </section>
      ))}
      {!d.mxDefs.length && <p className="muted small">Nog geen maatregelen ingericht. Doe dat bij <button className="link" onClick={() => go('aanwezigheid/beheer')}>Beheer</button>; daarna maakt het intranet ze automatisch aan op basis van registraties.</p>}
      {plan && <PlanModal {...plan} onClose={() => setPlan(null)} />}
      {niet && <NietGemeldModal ms={niet} onClose={() => { setNiet(null); setSel([]); }} />}
      {nieuw && <ToewijzenModal onClose={() => setNieuw(false)} />}
    </M6>
  );
}

/* ---------- Beheer ---------- */

export function Beheer() {
  const [tab, setTab] = useState<'redenen' | 'automatisering' | 'globaal' | 'berichten' | 'maatregelen'>('maatregelen');
  const TABS: [typeof tab, string][] = [['maatregelen', 'Maatregelen'], ['automatisering', 'Automatisering'], ['globaal', 'Globale instellingen'], ['berichten', 'Berichten'], ['redenen', 'Absentieredenen']];
  return (
    <M6 titel="Beheer" sub="Aanwezigheid" className="vz mx">
      <div className="vz-tabs breed" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'redenen' && <Absentieredenen />}
      {tab === 'automatisering' && <Automatisering />}
      {tab === 'globaal' && <Globaal />}
      {tab === 'berichten' && <Berichten />}
      {tab === 'maatregelen' && <Definities />}
    </M6>
  );
}

function Absentieredenen() {
  const d = useData();
  const [vorm, setVorm] = useState<{ r: AbsReden; nieuw: boolean } | null>(null);
  const [actief, setActief] = useState<string | null>(null);
  const bewaar = () => {
    if (!vorm) return;
    const code = vorm.r.code.trim().toUpperCase();
    if (!code || code.length > 4) return toast('De code is 1 tot 4 tekens.', 'fout');
    if (!vorm.r.omschrijving.trim()) return toast('Vul een omschrijving in.', 'fout');
    if (vorm.nieuw && d.absredenen.some((r) => r.code === code)) return toast(`Code ${code} bestaat al (ook gearchiveerde codes tellen mee).`, 'fout');
    const r = { ...vorm.r, code, omschrijving: vorm.r.omschrijving.trim() };
    update((dd) => { dd.absredenen = vorm.nieuw ? [...dd.absredenen, r] : dd.absredenen.map((x) => (x.code === r.code ? r : x)); });
    setVorm(null);
    toast('Absentiereden opgeslagen');
  };
  return (
    <>
      <div className="m6-knoppen" style={{ justifyContent: 'flex-start', margin: '12px 0' }}><button className="m6-knop" onClick={() => setVorm({ r: { code: '', omschrijving: '', soort: 'absent', geoorloofd: true }, nieuw: true })}><Plus size={16} /> Nieuwe absentiereden</button></div>
      <div className="m6-tabelwrap">
        <table className="m6-tabel">
          <thead><tr><th>Code</th><th>Omschrijving</th><th>Type</th><th>Geoorloofd</th><th>Status</th><th /></tr></thead>
          <tbody>
            {d.absredenen.map((r) => (
              <tr key={r.code} className={`klik ${actief === r.code ? 'sel' : ''} ${r.gearchiveerd ? 'grijs' : ''}`} onClick={() => setActief(actief === r.code ? null : r.code)}>
                <td><b>{r.code}</b></td><td>{r.omschrijving}</td><td>{r.soort === 'ziek' ? 'Ziek' : 'Absent'}</td><td>{r.geoorloofd ? 'Ja' : 'Nee'}</td><td>{r.gearchiveerd ? 'Vervallen' : 'Actief'}</td>
                <td className="rechts" onClick={(e) => e.stopPropagation()}>
                  {actief === r.code && <span className="vz-acties tekst">
                    <button onClick={() => setVorm({ r, nieuw: false })}>Wijzigen</button>
                    <button onClick={() => update((dd) => { dd.absredenen = dd.absredenen.map((x) => (x.code === r.code ? { ...x, gearchiveerd: !x.gearchiveerd } : x)); })}>{r.gearchiveerd ? 'Terugzetten' : 'Archiveren'}</button>
                  </span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {vorm && (
        <Modal title={vorm.nieuw ? 'Nieuwe absentiereden' : 'Absentiereden wijzigen'} onClose={() => setVorm(null)} foot={<><button className="btn ghost" onClick={() => setVorm(null)}>Annuleren</button><button className="btn primary" onClick={bewaar}>Opslaan</button></>}>
          <div className="mk-vorm">
            <Field label="Code (max. 4 tekens)"><input className="input" maxLength={4} disabled={!vorm.nieuw} value={vorm.r.code} onChange={(e) => setVorm({ ...vorm, r: { ...vorm.r, code: e.target.value.toUpperCase() } })} /></Field>
            <Field label="Type"><select className="select" value={vorm.r.soort} onChange={(e) => setVorm({ ...vorm, r: { ...vorm.r, soort: e.target.value as AbsReden['soort'] } })}><option value="absent">Absent</option><option value="ziek">Ziek</option></select></Field>
          </div>
          <Field label="Omschrijving"><input className="input" value={vorm.r.omschrijving} onChange={(e) => setVorm({ ...vorm, r: { ...vorm.r, omschrijving: e.target.value } })} /></Field>
          <label className="check"><input type="checkbox" checked={vorm.r.geoorloofd} onChange={(e) => setVorm({ ...vorm, r: { ...vorm.r, geoorloofd: e.target.checked } })} /> Geoorloofd</label>
        </Modal>
      )}
    </>
  );
}

const zetMx = (fn: (mx: MxInstellingen) => void) => update((dd) => fn(dd.mx));

function Automatisering() {
  const d = useData();
  const mx = d.mx;
  const [u, setU] = useState({ van: '', tot: '', naam: '' });
  return (
    <div className="mx-beheer">
      <Widget titel="Inplannen" inklap={false}>
        <label className="m6-rij check"><input type="checkbox" checked={mx.auto} onChange={(e) => zetMx((x) => { x.auto = e.target.checked; })} /> Maatregelen automatisch inplannen</label>
        {mx.auto && <div className="m6-rij">
          <label className="check"><input type="radio" checked={mx.planOp === 'moment'} onChange={() => zetMx((x) => { x.planOp = 'moment'; })} /> Op het eerstvolgende beschikbare moment</label>
          <label className="check"><input type="radio" checked={mx.planOp === 'dag'} onChange={() => zetMx((x) => { x.planOp = 'dag'; })} /> Op de eerstvolgende beschikbare dag</label>
        </div>}
      </Widget>
      <Widget titel="Doorschuiven" inklap={false}>
        <label className="m6-rij check"><input type="checkbox" checked={mx.doorZiek} onChange={(e) => zetMx((x) => { x.doorZiek = e.target.checked; })} /> Bij een ziekmelding doorschuiven naar Ongepland</label>
        <label className="m6-rij check"><input type="checkbox" checked={mx.doorAfwezig} onChange={(e) => zetMx((x) => { x.doorAfwezig = e.target.checked; })} /> Bij een afwezigheidsmelding doorschuiven naar Ongepland</label>
        <label className="m6-rij check"><input type="checkbox" checked={mx.doorNietGemeld} onChange={(e) => zetMx((x) => { x.doorNietGemeld = e.target.checked; })} /> Bij niet gemeld automatisch opnieuw inplannen</label>
      </Widget>
      <Widget titel="Uitzonderingsdagen" inklap={false}>
        {mx.uitzonderingen.map((x) => <div key={x.id} className="m6-rij mx-regel"><span><b>{x.naam || 'Uitzondering'}</b>{fmtLong(x.van)}{x.tot && x.tot !== x.van ? ` t/m ${fmtLong(x.tot)}` : ''}</span><button className="m6-tekstknop" aria-label="Verwijderen" onClick={() => zetMx((m) => { m.uitzonderingen = m.uitzonderingen.filter((y) => y.id !== x.id); })}><Trash2 size={15} /></button></div>)}
        <div className="m6-rij mx-nieuw">
          <input className="m6-in" placeholder="Bijv. sportdag" value={u.naam} onChange={(e) => setU({ ...u, naam: e.target.value })} />
          <input className="m6-in" type="date" aria-label="Van" value={u.van} onChange={(e) => setU({ ...u, van: e.target.value })} />
          <input className="m6-in" type="date" aria-label="Tot en met" value={u.tot} onChange={(e) => setU({ ...u, tot: e.target.value })} />
          <button className="m6-knop licht" onClick={() => { if (!u.van) return toast('Kies een datum.', 'fout'); if (u.tot && u.tot < u.van) return toast('De einddatum ligt voor de begindatum.', 'fout'); zetMx((m) => { m.uitzonderingen.push({ id: uid(), van: u.van, tot: u.tot || u.van, naam: u.naam.trim() }); }); setU({ van: '', tot: '', naam: '' }); }}>Toevoegen</button>
        </div>
        <p className="muted small" style={{ padding: '0 12px 10px' }}>Op deze dagen worden geen maatregelen automatisch ingepland. Voeg ook de schoolvakanties toe.</p>
      </Widget>
    </div>
  );
}

function Globaal() {
  const d = useData();
  const mx = d.mx;
  const [r, setR] = useState('');
  const dagen = mx.afwijkend ? [1, 2, 3, 4, 5] : [-1];
  return (
    <div className="mx-beheer">
      <Widget titel="Terugkommomenten" inklap={false}>
        <label className="m6-rij check"><input type="checkbox" checked={mx.afwijkend} onChange={(e) => zetMx((x) => {
          x.afwijkend = e.target.checked;
          if (e.target.checked && !x.momenten.some((m) => m.dag > 0)) x.momenten.push(...[1, 2, 3, 4, 5].flatMap((dg) => x.momenten.filter((m) => m.dag === -1).map((m) => ({ ...m, id: uid(), dag: dg }))));
        })} /> Afwijkende tijden per dag</label>
        {dagen.map((dg) => (
          <div key={dg} className="m6-rij">
            <b>{dg === -1 ? 'Elke schooldag' : DAGEN[dg]}</b>
            {mx.momenten.filter((m) => m.dag === dg).map((m) => (
              <div key={m.id} className="mx-nieuw">
                <input className="m6-in" type="time" aria-label="Van" value={m.start} onChange={(e) => zetMx((x) => { const y = x.momenten.find((z) => z.id === m.id); if (y) y.start = e.target.value; })} />
                <span>tot</span>
                <input className="m6-in" type="time" aria-label="Tot" value={m.end} onChange={(e) => zetMx((x) => { const y = x.momenten.find((z) => z.id === m.id); if (y) y.end = e.target.value; })} />
                <button className="m6-tekstknop" aria-label="Moment verwijderen" onClick={() => zetMx((x) => { x.momenten = x.momenten.filter((z) => z.id !== m.id); })}><Trash2 size={15} /></button>
              </div>
            ))}
            <button className="m6-tekstknop" onClick={() => zetMx((x) => { x.momenten.push({ id: uid(), dag: dg, start: '15:30', end: '16:30' }); })}>+ moment toevoegen</button>
          </div>
        ))}
      </Widget>
      <Widget titel="Globale schone lei" inklap={false}>
        <div className="m6-rij"><b>31 juli</b>Vast moment aan het einde van ieder schooljaar; niet te wijzigen.</div>
        {mx.resets.map((x) => <div key={x} className="m6-rij mx-regel"><span>{fmtLong(x)}</span><button className="m6-tekstknop" aria-label="Verwijderen" onClick={() => zetMx((m) => { m.resets = m.resets.filter((y) => y !== x); })}><Trash2 size={15} /></button></div>)}
        <div className="m6-rij mx-nieuw">
          <input className="m6-in" type="date" aria-label="Extra resetmoment" value={r} onChange={(e) => setR(e.target.value)} />
          <button className="m6-knop licht" onClick={() => { if (!r) return; zetMx((m) => { if (!m.resets.includes(r)) m.resets = [...m.resets, r].sort(); }); setR(''); }}>Resetmoment toevoegen</button>
        </div>
        <p className="muted small" style={{ padding: '0 12px 10px' }}>Een schone lei zet alle tellingen terug naar nul. Openstaande maatregelen blijven staan.</p>
      </Widget>
    </div>
  );
}

function Berichten() {
  const d = useData();
  const [k, setK] = useState('gepland-leerling');
  const [bewerk, setBewerk] = useState<MxBerichtTekst | null>(null);
  const b = d.mx.berichten[k] ?? standaardBericht();
  const voor = k.endsWith('ouder') ? 'ouder' : 'leerling';
  const voorbeeld = berichtTekst({ ...d, mx: { ...d.mx, berichten: { ...d.mx.berichten, [k]: bewerk ?? b } } }, k.split('-')[0] as (typeof BERICHT_SOORTEN)[number][0], voor, voor === 'ouder' ? 'mevrouw De Vries' : 'Sem', { maatregel: 'Plein vegen', leerling: 'Sem', moment: '17-12-2026 van 15:30 tot 16:30' });
  return (
    <div className="mx-berichten">
      <ul className="m6-keuzes">
        {BERICHT_SOORTEN.flatMap(([s, n]) => (['leerling', 'ouder'] as const).map((v) => [`${s}-${v}`, `${n} (${v === 'ouder' ? 'ouder/verzorger' : 'leerling'})`])).map(([key, n]) => <li key={key}><button className={k === key ? 'on' : ''} onClick={() => { setK(key); setBewerk(null); }}>{n}</button></li>)}
      </ul>
      <div>
        <pre className="mx-voorbeeld">{voorbeeld}</pre>
        {bewerk ? (
          <div className="mx-beheer">
            <Field label="Aanhef"><select className="select" value={bewerk.aanhef} onChange={(e) => setBewerk({ ...bewerk, aanhef: e.target.value as MxBerichtTekst['aanhef'] })}>{(['Hallo', 'Beste', 'Geachte'] as const).map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Aanvullende tekst"><textarea className="textarea" rows={4} value={bewerk.extra} onChange={(e) => setBewerk({ ...bewerk, extra: e.target.value })} /></Field>
            <Field label="Afsluiting"><textarea className="textarea" rows={2} value={bewerk.afsluiting} onChange={(e) => setBewerk({ ...bewerk, afsluiting: e.target.value })} /></Field>
            <div className="m6-knoppen"><button className="m6-tekstknop" onClick={() => setBewerk(null)}>Annuleren</button><button className="m6-knop" onClick={() => { update((dd) => { dd.mx.berichten[k] = bewerk; }); setBewerk(null); toast('Bericht opgeslagen'); }}>Opslaan</button></div>
          </div>
        ) : (
          <div className="m6-knoppen" style={{ justifyContent: 'flex-start' }}>
            <button className="m6-knop" onClick={() => setBewerk(b)}>Bericht bewerken</button>
            {d.mx.berichten[k] && <button className="m6-knop licht" onClick={() => update((dd) => { delete dd.mx.berichten[k]; })}>Zet terug naar standaard</button>}
          </div>
        )}
        <p className="muted small">Berichten gaan via Berichten, namens Intranet Verzuim. Leerlingen en ouders kunnen er niet op reageren.</p>
      </div>
    </div>
  );
}

const leegDef = (type: MxDef['type']): MxDef => ({ id: uid(), type, titel: '', omschrijving: '', drempel: 3, registratie: 'TL', schoneLei: true, aantal: 1, duur: 60, berichtLeerling: true, berichtOuder: false, studies: ['alle'], aangemaakt: today() });

function Definities() {
  const d = useData();
  const [vorm, setVorm] = useState<{ x: MxDef; nieuw: boolean } | null>(null);
  const [kies, setKies] = useState(false);
  const studies = studiesVan(d);
  const bewaar = () => {
    if (!vorm) return;
    const x = vorm.x;
    if (!x.titel.trim()) return toast('Geef de maatregel een titel.', 'fout');
    if (x.drempel < 1) return toast('Het aantal registraties is minstens 1.', 'fout');
    if (!x.studies.length) return toast('Koppel de maatregel aan minstens één studie.', 'fout');
    if (x.type === 'logboek' && x.taak !== undefined && !x.taak.trim()) return toast('Vul de omschrijving van de taak in.', 'fout');
    update((dd) => { dd.mxDefs = vorm.nieuw ? [...dd.mxDefs, { ...x, titel: x.titel.trim() }] : dd.mxDefs.map((y) => (y.id === x.id ? x : y)); });
    toast('Maatregel opgeslagen');
    setVorm(null);
  };
  const vast = !!vorm && !vorm.nieuw;
  return (
    <>
      <div className="m6-knoppen" style={{ justifyContent: 'flex-start', margin: '12px 0' }}><button className="m6-knop" onClick={() => setKies(true)}><Plus size={16} /> Nieuwe maatregel</button></div>
      <div className="m6-tabelwrap">
        {d.mxDefs.length ? (
          <table className="m6-tabel">
            <thead><tr><th>Titel</th><th>Type</th><th>Vanaf</th><th>Schone lei</th><th>Terugkommomenten</th><th>Bericht</th><th>Studies</th><th /></tr></thead>
            <tbody>
              {d.mxDefs.map((x) => (
                <tr key={x.id} className="klik" onClick={() => setVorm({ x, nieuw: false })}>
                  <td><b>{x.titel}</b>{x.omschrijving && <small className="muted"> {x.omschrijving}</small>}</td>
                  <td>{x.type === 'terugkom' ? 'Terugkommoment' : 'Logboekformulier'}</td>
                  <td>{x.drempel}x {typeNaam(x.registratie).toLowerCase()}</td>
                  <td>{x.schoneLei ? 'Ja' : 'Nee'}</td>
                  <td>{x.type === 'terugkom' ? `${x.aantal}x ${x.duur} min` : x.taak ? `Taak voor ${x.toewijzen || 'niemand'}` : '–'}</td>
                  <td>{x.type === 'terugkom' ? [x.berichtLeerling && 'leerling', x.berichtOuder && 'ouder'].filter(Boolean).join(', ') || '–' : '–'}</td>
                  <td>{x.studies.includes('alle') ? 'Alle studies' : x.studies.join(', ')}</td>
                  <td className="rechts" onClick={(e) => e.stopPropagation()}><button className="m6-tekstknop" aria-label={`${x.titel} verwijderen`} onClick={() => { if (window.confirm(`${x.titel} verwijderen? De tellingen vervallen; openstaande maatregelen blijven staan.`)) update((dd) => { dd.mxDefs = dd.mxDefs.filter((y) => y.id !== x.id); }); }}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="m6-leeg">Er zijn nog geen maatregelen ingericht.<br /><button className="m6-knop" onClick={() => setKies(true)}>Nieuwe maatregel</button></div>}
      </div>
      {kies && (
        <Modal title="Nieuwe maatregel" onClose={() => setKies(false)}>
          <div className="mx-keuzes">
            <button onClick={() => { setKies(false); setVorm({ x: leegDef('terugkom'), nieuw: true }); }}><b>Terugkommoment</b>De leerling komt terug op een vast moment, bijvoorbeeld plein vegen.</button>
            <button onClick={() => { setKies(false); setVorm({ x: { ...leegDef('logboek'), registratie: 'AB', drempel: 3, taak: '', toewijzen: 'Mentor' }, nieuw: true }); }}><b>Logboekformulier</b>Een stille maatregel: er komt een verzuimformulier met taak in het logboek.</button>
          </div>
        </Modal>
      )}
      {vorm && (() => {
        const x = vorm.x;
        const zet = (p: Partial<MxDef>) => setVorm({ ...vorm, x: { ...x, ...p } });
        const leden = leerlingen(d);
        return (
          <Modal title={`${vorm.nieuw ? 'Nieuwe' : 'Wijzig'} ${x.type === 'terugkom' ? 'maatregel' : 'logboekformulier'}`} onClose={() => setVorm(null)} foot={<><button className="btn ghost" onClick={() => setVorm(null)}>Annuleren</button><button className="btn primary" onClick={bewaar}>Opslaan</button></>}>
            {vast && <p className="muted small">Titel, type registratie, aantal registraties en schone lei liggen vast na opslaan.</p>}
            <Field label="Titel"><input className="input" disabled={vast} value={x.titel} onChange={(e) => zet({ titel: e.target.value })} /></Field>
            <Field label="Omschrijving"><input className="input" value={x.omschrijving} onChange={(e) => zet({ omschrijving: e.target.value })} /></Field>
            <div className="mk-vorm">
              <Field label="Vanaf aantal registraties"><input className="input" type="number" min={1} disabled={vast} value={x.drempel} onChange={(e) => zet({ drempel: Math.max(1, Math.floor(Number(e.target.value)) || 1) })} /></Field>
              <Field label="Type registratie"><select className="select" disabled={vast} value={x.registratie} onChange={(e) => zet({ registratie: e.target.value as MxDef['registratie'] })}>{MX_TYPES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Field>
            </div>
            <Field label="Schone lei"><select className="select" disabled={vast} value={x.schoneLei ? 'ja' : 'nee'} onChange={(e) => zet({ schoneLei: e.target.value === 'ja' })}><option value="ja">Ja: teller begint opnieuw na iedere maatregel</option><option value="nee">Nee: maatregel geldt één keer</option></select></Field>
            {x.type === 'terugkom' ? (
              <>
                <div className="mk-vorm">
                  <Field label="Aantal terugkommomenten"><input className="input" type="number" min={1} max={10} value={x.aantal} onChange={(e) => zet({ aantal: Math.min(10, Math.max(1, Math.floor(Number(e.target.value)) || 1)) })} /></Field>
                  <Field label="Duur (minuten)"><input className="input" type="number" min={5} step={5} value={x.duur} onChange={(e) => zet({ duur: Math.max(5, Math.floor(Number(e.target.value)) || 5) })} /></Field>
                </div>
                <label className="check"><input type="checkbox" checked={x.berichtLeerling} onChange={(e) => zet({ berichtLeerling: e.target.checked })} /> Bericht sturen naar de leerling</label>
                <label className="check"><input type="checkbox" checked={x.berichtOuder} onChange={(e) => zet({ berichtOuder: e.target.checked })} /> Bericht sturen naar ouder/verzorger</label>
              </>
            ) : (
              <>
                <label className="check"><input type="checkbox" checked={x.taak !== undefined} onChange={(e) => zet({ taak: e.target.checked ? '' : undefined })} /> Taak toevoegen aan het logboekformulier</label>
                {x.taak !== undefined && <div className="mk-vorm">
                  <Field label="Omschrijving van de taak"><input className="input" placeholder="Verstuur een brief naar de ouders/verzorgers" value={x.taak} onChange={(e) => zet({ taak: e.target.value })} /></Field>
                  <Field label="Toewijzen aan"><select className="select" value={x.toewijzen ?? ''} onChange={(e) => zet({ toewijzen: e.target.value })}>{['Mentor', 'Verzuimcoördinator', 'Teamleider', ...d.persons.filter((p) => p.role === 'docent' || p.role === 'mentor').map((p) => p.name)].map((n) => <option key={n}>{n}</option>)}</select></Field>
                </div>}
              </>
            )}
            <Field label="Geldt voor studies">
              <div className="vz-kies klein">
                <label><input type="checkbox" checked={x.studies.includes('alle')} onChange={(e) => zet({ studies: e.target.checked ? ['alle'] : [] })} /> Alle studies</label>
                {studies.map((s) => <label key={s}><input type="checkbox" disabled={x.studies.includes('alle')} checked={x.studies.includes(s)} onChange={() => zet({ studies: x.studies.includes(s) ? x.studies.filter((y) => y !== s) : [...x.studies, s] })} /> {s}</label>)}
              </div>
            </Field>
            {vast && <details className="muted small"><summary>Huidige tellingen</summary>{leden.map((l) => <div key={l.id}>{l.name}: {telling(d, x, l.id)}</div>)}</details>}
          </Modal>
        );
      })()}
    </>
  );
}

export function MaatregelenKaart({ l }: { l: Leerling }) {
  const d = useData();
  const [actief, setActief] = useState<string | null>(null);
  const ms = d.maatregelen.filter((m) => m.leerlingId === l.id).sort((a, b) => (b.date || '9').localeCompare(a.date || '9'));
  const stil = d.logboek.filter((x) => x.leerlingId === l.id && x.categorie === 'Verzuimformulier');
  const m = ms.find((x) => x.id === actief);
  return (
    <div className="mx-kaart">
      <div>
        {ms.length ? (
          <table className="m6-tabel">
            <thead><tr><th>Maatregel</th><th>Moment</th><th>Status</th></tr></thead>
            <tbody>{ms.map((x) => <tr key={x.id} className={`klik ${x.id === actief ? 'sel' : ''}`} onClick={() => setActief(x.id)}><td>{x.soort}</td><td>{momentKort(x)}</td><td>{statusVan(x)}</td></tr>)}</tbody>
          </table>
        ) : <p className="mk-leeg">Er zijn geen maatregelen.</p>}
        {stil.length > 0 && <><h3 className="mx-sectie">Stille maatregelen</h3>{stil.map((x) => <div key={x.id} className="m6-rij"><b>{x.titel}</b>{new Date(x.datum).toLocaleDateString('nl-NL')} · <a href={`#/leerlingen/${l.id}/begeleiding/logboek`}>bekijk in logboek</a></div>)}</>}
      </div>
      {m && (
        <aside className="m6-widget">
          <header><h3>{m.soort}</h3><button aria-label="Sluiten" onClick={() => setActief(null)}><X size={16} /></button></header>
          <div className="m6-widgetin">
            <Rij label="Status">{statusVan(m)}</Rij>
            <Rij label="Moment">{momentKort(m)}</Rij>
            {m.omschrijving && <Rij label="Omschrijving">{m.omschrijving}</Rij>}
            <Rij label="Historie">{m.historie?.length ? m.historie.map((h, i) => <div key={i}>{new Date(h.op).toLocaleDateString('nl-NL')}: {h.reden}{h.date ? ` (was ${momentKort(h)})` : ''}</div>) : 'Geen wijzigingen'}</Rij>
          </div>
        </aside>
      )}
    </div>
  );
}

export { geschiedenis };
