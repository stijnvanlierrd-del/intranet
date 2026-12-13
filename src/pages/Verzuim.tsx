import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Filter, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { M6, Paneel, Rij, Widget } from '../components/m6';
import { Field, go, Modal } from '../components/ui';
import { addDays, fmtLong, nowTime, today, uid } from '../lib/dates';
import { IK, leerlingen, sorteer, Telcode, tellingen, vanVerantwoording } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { Concept, Leerling, VaultData, Verzuimmelding } from '../lib/types';
import { vakcode } from '../lib/vakken';
import { ABSENT_KLEUR, beterMelden, geldtOp, pasToe, redenNaam, redenVanCode, ZIEK_KLEUR } from '../lib/verzuim';

const kleurVan = (m: Verzuimmelding) => (m.soort === 'ziek' ? ZIEK_KLEUR : ABSENT_KLEUR);
const tijdTekst = (m: Verzuimmelding, dag: string) => {
  const t = geldtOp(m, dag);
  if (!t) return '';
  if (t.start === '00:00' && t.end === '23:59') return m.soort === 'ziek' && !m.tot ? 'Hele dag (tot beter gemeld)' : 'Hele dag';
  return `${t.start === '00:00' ? 'begin dag' : t.start} - ${t.end === '23:59' ? 'einde dag' : t.end}`;
};

function Dagkiezer({ dag, setDag }: { dag: string; setDag: (d: string) => void }) {
  return (
    <span className="vz-dag">
      <button className="m6-rond" aria-label="Vorige dag" onClick={() => setDag(addDays(dag, -1))}><ChevronLeft size={18} /></button>
      <input className="m6-in" type="date" aria-label="Datum" value={dag} onChange={(e) => e.target.value && setDag(e.target.value)} />
      <button className="m6-rond" aria-label="Volgende dag" onClick={() => setDag(addDays(dag, 1))}><ChevronRight size={18} /></button>
      {dag !== today() && <button className="m6-tekstknop" onClick={() => setDag(today())}>vandaag</button>}
    </span>
  );
}

/* ---------- Meldingen ---------- */

export function Meldingen() {
  const d = useData();
  const [dag, setDag] = useState(today());
  const [tab, setTab] = useState<'actueel' | 'laatste'>('actueel');
  const [zoek, setZoek] = useState('');
  const [filter, setFilter] = useState<{ open: boolean; studie: string[]; door: string[] }>({ open: false, studie: [], door: [] });
  const [open, setOpen] = useState<string[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [actief, setActief] = useState<string | null>(null);
  const [vorm, setVorm] = useState<Verzuimmelding[] | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [paneelTab, setPaneelTab] = useState('details');
  const leden = new Map(leerlingen(d).map((l) => [l.id, l]));
  const studies = [...new Set([...leden.values()].map((l) => l.studie).filter((s): s is string => !!s))];
  const doors = [...new Set(d.meldingen.map((m) => m.door))];
  const q = zoek.trim().toLowerCase();
  const past = (m: Verzuimmelding) => {
    const l = leden.get(m.leerlingId);
    if (!l) return false;
    if (q && !`${l.name} ${l.group ?? ''} ${l.nr ?? ''}`.toLowerCase().includes(q)) return false;
    if (filter.studie.length && !filter.studie.includes(l.studie ?? '')) return false;
    return !filter.door.length || filter.door.includes(m.door);
  };
  const vandaag = d.meldingen.filter((m) => geldtOp(m, dag) && past(m));
  const laatste = d.meldingen.filter((m) => m.aangemaakt.slice(0, 10) === dag && past(m)).sort((a, b) => b.aangemaakt.localeCompare(a.aangemaakt));
  const groepen = [...new Set(vandaag.map((m) => redenNaam(d, m)))].sort((a, b) => (a === 'Ziek' ? -1 : b === 'Ziek' ? 1 : a.localeCompare(b, 'nl')));
  const melding = d.meldingen.find((m) => m.id === actief);
  const gekozen = d.meldingen.filter((m) => sel.includes(m.id));
  const filters = filter.studie.length + filter.door.length;

  const nieuw = (ids: string[] = []): Verzuimmelding[] => (ids.length ? ids : ['']).map((id) => ({ id: uid(), leerlingId: id, soort: 'ziek', reden: 'Z', van: today(), vanTijd: nowTime(), opmerking: '', door: d.settings.name || 'Ik', aangemaakt: '' }));
  const intrekken = (ids: string[]) => {
    if (!window.confirm(ids.length === 1 ? 'Deze melding intrekken?' : `${ids.length} meldingen intrekken?`)) return;
    update((dd) => { dd.meldingen = dd.meldingen.filter((m) => !ids.includes(m.id)); });
    setSel([]);
    if (actief && ids.includes(actief)) setActief(null);
    toast(ids.length === 1 ? 'Melding ingetrokken' : `${ids.length} meldingen ingetrokken`);
  };
  const beter = (ids: string[], wanneer: 'vandaag' | 'nu') => {
    update((dd) => dd.meldingen.forEach((m) => { if (ids.includes(m.id)) beterMelden(m, wanneer); }));
    setSel([]);
    setMenu(null);
    toast(ids.length === 1 ? 'Beter gemeld' : `${ids.length} leerlingen beter gemeld`);
  };

  const rij = (m: Verzuimmelding, metDoor = false) => {
    const l = leden.get(m.leerlingId) as Leerling;
    return (
      <tr key={m.id} className={`klik ${m.id === actief ? 'sel' : ''}`} onClick={() => { setActief(m.id); setPaneelTab('details'); }}>
        <td className="mid" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`${l.name} kiezen`} checked={sel.includes(m.id)} onChange={() => setSel(sel.includes(m.id) ? sel.filter((x) => x !== m.id) : [...sel, m.id])} /></td>
        <td><span className="vz-streep" style={{ background: kleurVan(m) }} /><span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><span>{l.name}<small>{l.group ?? ''}{l.nr ? ` · ${l.nr}` : ''}</small></span></span></td>
        <td>{redenNaam(d, m)}</td>
        <td>{metDoor ? new Date(m.aangemaakt).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) : tijdTekst(m, dag)}</td>
        <td>{m.door}</td>
        <td className="rechts" onClick={(e) => e.stopPropagation()}>
          <span className="vz-acties">
            <button aria-label="Melding aanpassen" title="Aanpassen" onClick={() => setVorm([m])}><Pencil size={15} /></button>
            <button aria-label="Melding intrekken" title="Intrekken" onClick={() => intrekken([m.id])}><Trash2 size={15} /></button>
            <span className="m6-menu">
              <button aria-label="Meer acties" aria-expanded={menu === m.id} onClick={() => setMenu(menu === m.id ? null : m.id)}><MoreHorizontal size={16} /></button>
              {menu === m.id && (
                <div className="m6-menulijst">
                  {m.soort === 'ziek' && !m.beter && <><button onClick={() => beter([m.id], 'vandaag')} disabled={m.van === today()}>Beter melden per vandaag (hele dag)</button><button onClick={() => beter([m.id], 'nu')}>Beter melden vanaf nu</button></>}
                  <button onClick={() => go(`leerlingen/${l.id}/begeleiding/verzuim`)}>Detailkaart verzuim</button>
                  <button onClick={() => go(`leerlingen/${l.id}/basis/ouders`)}>Detailkaart ouders/verzorgers</button>
                </div>
              )}
            </span>
          </span>
        </td>
      </tr>
    );
  };

  const paneel = (
    <Paneel tabs={[['details', 'details']]} tab={paneelTab} onTab={setPaneelTab}>
      {melding && leden.get(melding.leerlingId) ? (() => {
        const l = leden.get(melding.leerlingId) as Leerling;
        return (
          <>
            <Widget titel="Melding" foot={<><button className="link" onClick={() => setVorm([melding])}>aanpassen</button><button className="link" onClick={() => intrekken([melding.id])}>intrekken</button></>}>
              <Rij label="Soort"><span className="vz-label" style={{ background: kleurVan(melding) }}>{melding.soort === 'ziek' ? 'Ziek' : 'Afwezig'}</span> {redenNaam(d, melding)}</Rij>
              <Rij label="Vanaf">{fmtLong(melding.van)} {melding.vanTijd}</Rij>
              <Rij label="Tot">{melding.tot ? `${fmtLong(melding.tot)} ${melding.totTijd ?? ''}` : melding.herhaalTot ? `${melding.totTijd} (elke week tot ${fmtLong(melding.herhaalTot)})` : melding.beter ? `beter gemeld ${melding.beter.replace('T', ' ')}` : 'tot beter gemeld'}</Rij>
              {melding.opmerking && <Rij label="Opmerking">{melding.opmerking}</Rij>}
              <Rij label="Gemeld door">{melding.door}, {new Date(melding.aangemaakt).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}</Rij>
            </Widget>
            <Widget titel="Leerling" foot={<a href={`#/leerlingen/${l.id}`}>meer details</a>}>
              <div className="m6-rij"><span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><span>{l.name}<small>{[l.group, l.studie].filter(Boolean).join(' · ')}</small></span></span></div>
            </Widget>
            <Widget titel="Ouders/verzorgers">
              {l.ouders?.length ? l.ouders.map((o) => <Rij key={o.id} label={`${o.name} (${o.relatie})`}>{[o.phone, o.email].filter(Boolean).join(' · ') || '–'}</Rij>) : <div className="vd-melding leeg">geen ouders/verzorgers bekend</div>}
            </Widget>
          </>
        );
      })() : <div className="m6-leeg">Klik op een melding om de details te zien.</div>}
    </Paneel>
  );

  return (
    <M6 titel="Meldingen" className="vz" paneel={paneel} acties={<><Dagkiezer dag={dag} setDag={setDag} /><button className="m6-knop" onClick={() => setVorm(nieuw())}><Plus size={16} /> Nieuwe verzuimmelding</button></>}>
      <div className="vz-balk">
        <div className="vz-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'actueel'} className={tab === 'actueel' ? 'on' : ''} onClick={() => setTab('actueel')}>Actueel ({vandaag.length})</button>
          <button role="tab" aria-selected={tab === 'laatste'} className={tab === 'laatste' ? 'on' : ''} onClick={() => setTab('laatste')}>Laatste meldingen ({laatste.length})</button>
        </div>
        <label className="vz-zoek"><Search size={15} /><input type="search" placeholder="Zoek op naam, groep of stamnummer" value={zoek} onChange={(e) => setZoek(e.target.value)} /></label>
        <button className={`m6-rond ${filters ? 'aan' : ''}`} aria-label="Filters" aria-expanded={filter.open} onClick={() => setFilter({ ...filter, open: !filter.open })}><Filter size={16} /></button>
        {tab === 'actueel' && <button className="m6-tekstknop" onClick={() => setOpen(open.length ? [] : groepen)}>{open.length ? 'Alles inklappen' : 'Alles uitklappen'}</button>}
      </div>
      {filter.open && (
        <div className="vz-filter">
          <fieldset><legend>Studie</legend>{studies.length ? studies.map((s) => <label key={s}><input type="checkbox" checked={filter.studie.includes(s)} onChange={() => setFilter({ ...filter, studie: filter.studie.includes(s) ? filter.studie.filter((x) => x !== s) : [...filter.studie, s] })} /> {s}</label>) : <i>Geen studies ingevuld</i>}</fieldset>
          <fieldset><legend>Gemeld door</legend>{doors.length ? doors.map((s) => <label key={s}><input type="checkbox" checked={filter.door.includes(s)} onChange={() => setFilter({ ...filter, door: filter.door.includes(s) ? filter.door.filter((x) => x !== s) : [...filter.door, s] })} /> {s}</label>) : <i>Nog geen meldingen</i>}</fieldset>
          {filters > 0 && <button className="vz-wis" aria-label="Filters wissen" onClick={() => setFilter({ open: false, studie: [], door: [] })}><X size={15} /></button>}
        </div>
      )}
      {sel.length > 0 && (
        <div className="vz-bulk">
          <b>{sel.length} gekozen</b>
          <button className="m6-knop licht" disabled={gekozen.some((m) => m.soort !== 'ziek' || m.van === today() || !!m.beter)} title="Alleen per vandaag (hele dag). Wie vandaag ziek is gemeld, meld je beter via de drie puntjes." onClick={() => beter(sel, 'vandaag')}>Beter melden per vandaag</button>
          <button className="m6-knop licht" onClick={() => intrekken(sel)}>Intrekken</button>
          <button className="m6-tekstknop" onClick={() => setSel([])}>Selectie wissen</button>
        </div>
      )}
      {tab === 'actueel' ? (
        groepen.length ? groepen.map((g) => {
          const ms = vandaag.filter((m) => redenNaam(d, m) === g);
          const isOpen = open.includes(g);
          return (
            <section key={g} className="vz-groep">
              <button className="vz-groepkop" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? open.filter((x) => x !== g) : [...open, g])}>
                <span className="vz-streep" style={{ background: kleurVan(ms[0]) }} />{g} <span className="m6-badge">{ms.length}</span>{isOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
              </button>
              {isOpen && <table className="m6-tabel vz-tabel"><tbody>{ms.map((m) => rij(m))}</tbody></table>}
            </section>
          );
        }) : <div className="m6-tabelwrap"><div className="m6-leeg">Er zijn geen meldingen op {fmtLong(dag)}.<br /><button className="m6-knop" onClick={() => setVorm(nieuw())}>Nieuwe verzuimmelding</button></div></div>
      ) : laatste.length ? (
        <div className="m6-tabelwrap">
          <table className="m6-tabel vz-tabel">
            <thead><tr><th /><th>Leerling</th><th>Reden</th><th>Gemeld om</th><th>Gemeld door</th><th /></tr></thead>
            <tbody>{laatste.map((m) => rij(m, true))}</tbody>
          </table>
        </div>
      ) : <div className="m6-tabelwrap"><div className="m6-leeg">Er zijn op {fmtLong(dag)} geen meldingen aangemaakt.</div></div>}
      {vorm && <MeldingModal start={vorm} onClose={() => setVorm(null)} />}
    </M6>
  );
}

function MeldingModal({ start, onClose }: { start: Verzuimmelding[]; onClose: () => void }) {
  const d = useData();
  const bestaat = start.length === 1 && d.meldingen.some((m) => m.id === start[0].id);
  const [m, setM] = useState<Verzuimmelding>(start[0]);
  const [ids, setIds] = useState<string[]>(start.map((x) => x.leerlingId).filter(Boolean));
  const [zoek, setZoek] = useState('');
  const [herhaal, setHerhaal] = useState(!!start[0].herhaalTot);
  const alle = sorteer(leerlingen(d), 'achternaam');
  const q = zoek.trim().toLowerCase();
  const gevonden = q ? alle.filter((l) => `${l.name} ${l.group ?? ''} ${l.nr ?? ''}`.toLowerCase().includes(q)) : alle;
  const redenen = d.absredenen.filter((r) => !r.gearchiveerd && (m.soort === 'ziek' ? r.soort === 'ziek' : r.soort === 'absent'));
  const zetSoort = (soort: Verzuimmelding['soort']) => setM({ ...m, soort, reden: d.absredenen.find((r) => !r.gearchiveerd && r.soort === (soort === 'ziek' ? 'ziek' : 'absent'))?.code ?? '', tot: soort === 'afwezig' ? m.tot ?? m.van : m.tot, totTijd: soort === 'afwezig' ? m.totTijd ?? '16:30' : m.totTijd });
  const bewaar = () => {
    if (!ids.length) return toast('Kies minstens één leerling.', 'fout');
    if (!m.van || !m.vanTijd) return toast('Vul in vanaf wanneer de melding geldt.', 'fout');
    if (m.soort === 'afwezig' && !herhaal && (!m.tot || !m.totTijd)) return toast('Vul in tot wanneer de leerling afwezig is.', 'fout');
    if (m.tot && `${m.tot}${m.totTijd ?? ''}` <= `${m.van}${m.vanTijd}`) return toast('Het einde moet na het begin liggen.', 'fout');
    if (herhaal && (!m.herhaalTot || !m.totTijd || m.totTijd <= m.vanTijd)) return toast('Vul de eindtijd en de laatste herhaaldatum in.', 'fout');
    const basis: Verzuimmelding = { ...m, tot: herhaal ? undefined : m.tot || undefined, totTijd: m.tot || herhaal ? m.totTijd : undefined, herhaalTot: herhaal ? m.herhaalTot : undefined, aangemaakt: m.aangemaakt || new Date().toISOString() };
    let lessen = 0;
    update((dd) => {
      if (bestaat) {
        const x = { ...basis, leerlingId: ids[0] };
        dd.meldingen = dd.meldingen.map((y) => (y.id === x.id ? x : y));
        lessen = pasToe(dd, x);
      } else {
        for (const id of ids) {
          const x = { ...basis, id: uid(), leerlingId: id };
          dd.meldingen.push(x);
          lessen += pasToe(dd, x);
        }
      }
    });
    toast(`${bestaat ? 'Melding aangepast' : ids.length === 1 ? 'Melding doorgegeven' : `${ids.length} meldingen doorgegeven`}${lessen ? `, ${lessen} ${lessen === 1 ? 'les' : 'lessen'} bijgewerkt` : ''}`);
    onClose();
  };
  return (
    <Modal title={bestaat ? 'Melding aanpassen' : 'Nieuwe verzuimmelding'} onClose={onClose} foot={<>
      <button className="btn ghost" onClick={onClose}>Annuleren</button>
      <button className="btn primary" onClick={bewaar}>Melding doorgeven</button>
    </>}>
      {!bestaat && (
        <Field label="Leerling(en)">
          <input className="input" type="search" placeholder="Typ de naam van de leerling" value={zoek} onChange={(e) => setZoek(e.target.value)} />
          <div className="vz-kies">
            {gevonden.map((l) => (
              <label key={l.id} className={ids.includes(l.id) ? 'on' : ''}>
                <input type="checkbox" checked={ids.includes(l.id)} onChange={() => setIds(ids.includes(l.id) ? ids.filter((x) => x !== l.id) : [...ids, l.id])} />
                <Foto name={l.name} photo={l.photo} /> {l.name} <small>{l.group ?? ''}</small>
              </label>
            ))}
          </div>
          {ids.length > 0 && <p className="muted small">Gekozen: {ids.map((id) => alle.find((l) => l.id === id)?.name).join(', ')}</p>}
        </Field>
      )}
      <div className="vz-soort" role="radiogroup" aria-label="Soort melding">
        {(['ziek', 'afwezig'] as const).map((s) => <button key={s} role="radio" aria-checked={m.soort === s} className={m.soort === s ? 'on' : ''} onClick={() => zetSoort(s)}>{s === 'ziek' ? 'Ziek melden' : 'Afwezig melden'}</button>)}
      </div>
      <Field label="Absentiereden"><select className="select" value={m.reden} onChange={(e) => setM({ ...m, reden: e.target.value })}>{redenen.map((r) => <option key={r.code} value={r.code}>{r.omschrijving} ({r.code})</option>)}</select></Field>
      <div className="mk-vorm">
        <Field label="Vanaf datum"><input className="input" type="date" value={m.van} onChange={(e) => setM({ ...m, van: e.target.value })} /></Field>
        <Field label="Vanaf tijd"><input className="input" type="time" value={m.vanTijd} onChange={(e) => setM({ ...m, vanTijd: e.target.value })} /></Field>
        {!herhaal && <Field label={m.soort === 'ziek' ? 'Tot datum (leeg = tot beter gemeld)' : 'Tot datum'}><input className="input" type="date" value={m.tot ?? ''} onChange={(e) => setM({ ...m, tot: e.target.value || undefined })} /></Field>}
        {(m.tot || herhaal) && <Field label="Tot tijd"><input className="input" type="time" value={m.totTijd ?? ''} onChange={(e) => setM({ ...m, totTijd: e.target.value })} /></Field>}
      </div>
      {m.soort === 'afwezig' && (
        <label className="check"><input type="checkbox" checked={herhaal} onChange={(e) => { setHerhaal(e.target.checked); setM({ ...m, totTijd: m.totTijd ?? '16:30', herhaalTot: m.herhaalTot ?? addDays(m.van, 28) }); }} /> Elke week op hetzelfde tijdstip herhalen</label>
      )}
      {herhaal && <Field label="Herhalen tot en met"><input className="input" type="date" value={m.herhaalTot ?? ''} onChange={(e) => setM({ ...m, herhaalTot: e.target.value })} /></Field>}
      <Field label="Opmerking"><textarea className="textarea" rows={2} value={m.opmerking} onChange={(e) => setM({ ...m, opmerking: e.target.value })} /></Field>
      <p className="muted small">De melding wordt omgezet naar registraties op de lessen in deze periode. Afwezigheid meld je op klokuren.</p>
    </Modal>
  );
}

/* ---------- Registraties ---------- */

const TEGELS: [Telcode, string][] = [['AB', 'Absent'], ['TL', 'Te laat'], ['UI', 'Uitgestuurd'], ['HV', 'Huiswerk vergeten'], ['MV', 'Materiaal vergeten'], ['MK', 'Mobiel']];
const KAN_REDEN: Telcode[] = ['AB', 'TL', 'UI'];

function schrijf(d: VaultData, key: string, fn: (c: Concept) => void) {
  const v = d.verantwoordingen[key];
  if (!v) return;
  const c = vanVerantwoording(v);
  fn(c);
  const ik = c.regs[IK] ?? [];
  Object.assign(v, {
    regs: c.regs,
    redenen: c.redenen,
    reden: c.reden,
    geoorloofd: c.geoorloofd,
    huiswerkVergeten: ik.includes('HV'),
    materiaalVergeten: ik.includes('MV'),
    mobiel: ik.includes('MK'),
    vrijstelling: ik.includes('VR'),
    ziek: c.reden === 'Ziek',
    status: ik.includes('AB') || ik.includes('VR') ? 'absent' : ik.includes('TL') ? 'te laat' : ik.includes('UI') ? 'uitgestuurd' : 'aanwezig',
  });
}

function zetReden(c: Concept, id: string, reden: string, geoorloofd: boolean) {
  if (id === IK) { c.reden = reden; c.geoorloofd = geoorloofd; }
  else c.redenen = { ...(c.redenen ?? {}), [id]: { reden, geoorloofd } };
}

export function Registraties() {
  const d = useData();
  const [dag, setDag] = useState(today());
  const [zoek, setZoek] = useState('');
  const [type, setType] = useState<Telcode | ''>('');
  const [menu, setMenu] = useState<string | null>(null);
  const geoorloofd = d.absredenen.filter((r) => r.geoorloofd && !r.gearchiveerd);
  const q = zoek.trim().toLowerCase();
  const lessen = Object.values(d.verantwoordingen).filter((v) => v.date === dag).sort((a, b) => (a.lesNr ?? 99) - (b.lesNr ?? 99));
  const alle = sorteer(leerlingen(d), 'achternaam').filter((l) => !q || `${l.name} ${l.group ?? ''} ${l.nr ?? ''}`.toLowerCase().includes(q));
  const regels = alle.flatMap((l) => lessen.flatMap((v) => tellingen(v, l.id).filter((t) => !t.ge && t.code !== 'ZK' && t.code !== 'VR').map((t) => ({ l, v, code: t.code }))));
  const tel = (c: Telcode) => regels.filter((r) => r.code === c).length;
  const zichtbaar = regels.filter((r) => !type || r.code === type);
  const perLeerling = [...new Set(zichtbaar.map((r) => r.l.id))].map((id) => ({ l: zichtbaar.find((r) => r.l.id === id)?.l as Leerling, rs: zichtbaar.filter((r) => r.l.id === id) }));

  const geef = (rs: typeof regels, code: string) => {
    const r = redenVanCode(d, code);
    if (!r) return;
    update((dd) => rs.filter((x) => KAN_REDEN.includes(x.code)).forEach((x) => schrijf(dd, x.v.key, (c) => zetReden(c, x.l.id, r.omschrijving, true))));
    setMenu(null);
    toast(`Aangepast naar ${r.omschrijving}`);
  };
  const weg = (x: (typeof regels)[number]) => {
    update((dd) => schrijf(dd, x.v.key, (c) => {
      const codes = (c.regs[x.l.id] ?? []).filter((y) => y !== x.code);
      c.regs[x.l.id] = codes.some((y) => y === 'AB' || y === 'TL' || y === 'UI' || y === 'VR') ? codes : ['P', ...codes.filter((y) => y !== 'P')];
    }));
    toast('Registratie verwijderd');
  };

  return (
    <M6 titel="Registraties" sub="Ongeoorloofde registraties" className="vz" acties={<Dagkiezer dag={dag} setDag={setDag} />}>
      <div className="vz-balk">
        <label className="vz-zoek"><Search size={15} /><input type="search" placeholder="Zoek op naam, groep of stamnummer" value={zoek} onChange={(e) => setZoek(e.target.value)} /></label>
      </div>
      <div className="vz-tegels">
        <button className={!type ? 'on' : ''} onClick={() => setType('')}><span>Totaal</span><b>{regels.length}</b></button>
        {TEGELS.map(([c, n]) => <button key={c} className={type === c ? 'on' : ''} onClick={() => setType(type === c ? '' : c)}><span>{n}</span><b>{tel(c)}</b></button>)}
      </div>
      {perLeerling.length ? (
        <div className="m6-tabelwrap">
          <table className="m6-tabel vz-tabel">
            <thead><tr><th>Leerling</th><th>Les</th><th>Registratie</th><th>Reden</th><th /></tr></thead>
            <tbody>
              {perLeerling.map(({ l, rs }) => rs.map((x, i) => (
                <tr key={`${l.id}${x.v.key}${x.code}`}>
                  <td>{i === 0 && <span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><span>{l.name}<small>{l.group ?? ''}</small></span></span>}</td>
                  <td>{x.v.lesNr ? `${x.v.lesNr}e uur ` : ''}{vakcode(x.v.subject)}</td>
                  <td>{TEGELS.find(([c]) => c === x.code)?.[1]}</td>
                  <td>
                    {KAN_REDEN.includes(x.code) ? (
                      <select className="m6-in" aria-label={`Reden voor ${l.name}`} value="" onChange={(e) => e.target.value && update((dd) => schrijf(dd, x.v.key, (c) => { const r = redenVanCode(dd, e.target.value); if (r) zetReden(c, l.id, r.omschrijving, true); }))}>
                        <option value="">Ongeoorloofd – kies reden</option>
                        {geoorloofd.map((r) => <option key={r.code} value={r.code}>{r.omschrijving}</option>)}
                      </select>
                    ) : <span className="muted">telt altijd mee</span>}
                  </td>
                  <td className="rechts">
                    <span className="vz-acties">
                      <button aria-label="Registratie verwijderen" title="Verwijderen" onClick={() => weg(x)}><Trash2 size={15} /></button>
                      {i === 0 && (
                        <span className="m6-menu">
                          <button aria-label={`Snelmenu ${l.name}`} aria-expanded={menu === l.id} onClick={() => setMenu(menu === l.id ? null : l.id)}><MoreHorizontal size={16} /></button>
                          {menu === l.id && (
                            <div className="m6-menulijst">
                              {geoorloofd.map((r) => <button key={r.code} onClick={() => geef(rs, r.code)}>Alles: {r.omschrijving}</button>)}
                              <button onClick={() => go(`leerlingen/${l.id}/begeleiding/verzuim`)}>Detailkaart verzuim</button>
                            </div>
                          )}
                        </span>
                      )}
                    </span>
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      ) : <div className="m6-tabelwrap"><div className="m6-leeg">Er zijn geen ongeoorloofde registraties op {fmtLong(dag)}.<br /><button className="m6-knop licht" onClick={() => go('verantwoorden')}>Naar verantwoorden</button></div></div>}
    </M6>
  );
}
