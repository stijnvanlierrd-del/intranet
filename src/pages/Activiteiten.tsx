import { useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Download, Mail, Pencil, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { csv, M6, Paneel, Rond, Widget } from '../components/m6';
import { download, Field, go, Modal } from '../components/ui';
import { fmtLong, today, uid } from '../lib/dates';
import { leerlingen, sorteer } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { ActOnderdeel, Activiteit, VaultData } from '../lib/types';

const KLEUREN = ['#1a8cf0', '#2f9e4a', '#e08a1e', '#b046d6', '#d9363e', '#1f9ea0'];
const zichtbaar = (a: Activiteit) => a.zichtbaarVan <= today() && today() <= a.zichtbaarTot;
const aantal = (a: Activiteit, id: string) => a.onderdelen.filter((o) => o.inschrijvingen[id]).length;
const tekort = (a: Activiteit) => a.deelnemers.filter((id) => aantal(a, id) < a.min);

function wijzigAct(d: VaultData, id: string, fn: (a: Activiteit) => void) {
  const a = d.activiteiten.find((x) => x.id === id);
  if (a) fn(a);
}

function leeg(): Activiteit {
  const t = today();
  return { id: uid(), titel: '', inleiding: '', zichtbaarVan: t, zichtbaarTot: t, inschrijfVan: t, inschrijfTot: t, min: 1, max: 1, deelnemers: [], onderdelen: [] };
}

function OnderdeelKaart({ a, o, i }: { a: Activiteit; o: ActOnderdeel; i: number }) {
  const d = useData();
  const [tab, setTab] = useState<'inschrijvingen' | 'info'>('inschrijvingen');
  const [zoek, setZoek] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [vorm, setVorm] = useState<ActOnderdeel | null>(null);
  const ids = Object.keys(o.inschrijvingen);
  const mensen = sorteer(leerlingen(d).filter((l) => ids.includes(l.id) && l.name.toLowerCase().includes(zoek.toLowerCase())), 'achternaam');
  return (
    <section className="ac-onderdeel" style={{ ['--kleur' as string]: o.kleur }}>
      <header>
        <h3>{o.titel}</h3>
        <span className="m6-rondjes">
          <Rond titel="Bericht sturen" onClick={() => go(`berichten/nieuw/${ids.join(',')}`)} disabled={!ids.length}><Mail size={16} /></Rond>
          <Rond titel="Omhoog" onClick={() => update((dd) => wijzigAct(dd, a.id, (x) => { if (i > 0) [x.onderdelen[i - 1], x.onderdelen[i]] = [x.onderdelen[i], x.onderdelen[i - 1]]; }))} disabled={i === 0}><ArrowUp size={16} /></Rond>
          <Rond titel="Omlaag" onClick={() => update((dd) => wijzigAct(dd, a.id, (x) => { if (i < x.onderdelen.length - 1) [x.onderdelen[i + 1], x.onderdelen[i]] = [x.onderdelen[i], x.onderdelen[i + 1]]; }))} disabled={i === a.onderdelen.length - 1}><ArrowDown size={16} /></Rond>
          <Rond titel="Wijzigen" onClick={() => setVorm(o)}><Pencil size={16} /></Rond>
          <Rond titel="Verwijderen" onClick={() => { if (window.confirm(`Onderdeel “${o.titel}” verwijderen?`)) update((dd) => wijzigAct(dd, a.id, (x) => { x.onderdelen = x.onderdelen.filter((y) => y.id !== o.id); })); }}><Trash2 size={16} /></Rond>
        </span>
      </header>
      <div className="ac-tel">Deelnemers: <b>{ids.length}</b> | Maximaal: <b>{o.max}</b> | Gewenst: <b>{o.gewenst}</b></div>
      <div className="vw-tabs" style={{ padding: '0 12px' }}>
        <button className={tab === 'inschrijvingen' ? 'on' : ''} onClick={() => setTab('inschrijvingen')}>inschrijvingen</button>
        <button className={tab === 'info' ? 'on' : ''} onClick={() => setTab('info')}>omschrijving</button>
      </div>
      {tab === 'info' ? <div className="ac-inschr"><p className={o.inhoud ? 'mk-tekst' : 'mk-leeg'} style={{ gridColumn: '1/-1', margin: 0 }}>{o.inhoud || 'Geen omschrijving.'}</p></div> : (
        <>
          <div className="ac-bar">
            <input className="m6-in" type="search" placeholder="Zoeken" value={zoek} onChange={(e) => setZoek(e.target.value)} />
            <button disabled={!sel.length} onClick={() => { update((dd) => wijzigAct(dd, a.id, (x) => { const y = x.onderdelen.find((z) => z.id === o.id); if (y) sel.forEach((id) => delete y.inschrijvingen[id]); })); setSel([]); toast('Uitgeschreven'); }}>Uitschrijven</button>
          </div>
          <div className="ac-inschr">
            {mensen.map((l) => (
              <button key={l.id} className={sel.includes(l.id) ? 'sel' : ''} aria-pressed={sel.includes(l.id)} onClick={() => setSel(sel.includes(l.id) ? sel.filter((x) => x !== l.id) : [...sel, l.id])}>
                <Foto name={l.name} photo={l.photo} /><span>{l.name}<br /><small>{o.inschrijvingen[l.id] === 'verplicht' ? 'door docent' : 'zelf'}</small></span>
              </button>
            ))}
            {!mensen.length && <span className="mk-leeg">Nog geen inschrijvingen.</span>}
          </div>
        </>
      )}
      {vorm && <OnderdeelModal a={a} start={vorm} onClose={() => setVorm(null)} />}
    </section>
  );
}

function OnderdeelModal({ a, start, onClose }: { a: Activiteit; start: ActOnderdeel; onClose: () => void }) {
  const [o, setO] = useState(start);
  return (
    <Modal title={a.onderdelen.some((x) => x.id === o.id) ? 'Onderdeel wijzigen' : 'Onderdeel toevoegen'} onClose={onClose} foot={<>
      <button className="btn ghost" onClick={onClose}>Annuleren</button>
      <button className="btn primary" onClick={() => {
        if (!o.titel.trim()) return toast('Geef het onderdeel een titel.', 'fout');
        update((dd) => wijzigAct(dd, a.id, (x) => { x.onderdelen = x.onderdelen.some((y) => y.id === o.id) ? x.onderdelen.map((y) => (y.id === o.id ? o : y)) : [...x.onderdelen, o]; }));
        onClose();
      }}>Opslaan</button>
    </>}>
      <Field label="Titel"><input className="input" autoFocus value={o.titel} onChange={(e) => setO({ ...o, titel: e.target.value })} /></Field>
      <Field label="Omschrijving"><textarea className="textarea" rows={4} value={o.inhoud} onChange={(e) => setO({ ...o, inhoud: e.target.value })} /></Field>
      <Field label="Maximaal aantal deelnemers"><input className="input" type="number" min={1} value={o.max} onChange={(e) => setO({ ...o, max: Number(e.target.value) || 1 })} /></Field>
      <Field label="Gewenst aantal deelnemers"><input className="input" type="number" min={0} value={o.gewenst} onChange={(e) => setO({ ...o, gewenst: Number(e.target.value) || 0 })} /></Field>
      <Field label="Kleur">
        <span style={{ display: 'flex', gap: 8 }}>{KLEUREN.map((k) => <button key={k} type="button" aria-label={`Kleur ${k}`} aria-pressed={o.kleur === k} onClick={() => setO({ ...o, kleur: k })} style={{ width: 26, height: 26, borderRadius: '50%', background: k, border: o.kleur === k ? '3px solid #222' : '0', cursor: 'pointer' }} />)}</span>
      </Field>
    </Modal>
  );
}

function Instellen({ start, onClose }: { start: Activiteit; onClose: (id?: string) => void }) {
  const d = useData();
  const [a, setA] = useState(start);
  const bestaat = d.activiteiten.some((x) => x.id === a.id);
  return (
    <Modal wide title={bestaat ? 'Activiteit wijzigen' : 'Activiteit toevoegen'} onClose={() => onClose()} foot={<>
      <button className="btn ghost" onClick={() => onClose()}>Annuleren</button>
      <button className="btn primary" onClick={() => {
        if (!a.titel.trim()) return toast('Geef de activiteit een titel.', 'fout');
        if (a.min > a.max) return toast('Het minimum mag niet hoger zijn dan het maximum.', 'fout');
        if (a.zichtbaarTot < a.zichtbaarVan || a.inschrijfTot < a.inschrijfVan) return toast('Een einddatum ligt voor de begindatum.', 'fout');
        update((dd) => { dd.activiteiten = bestaat ? dd.activiteiten.map((x) => (x.id === a.id ? a : x)) : [...dd.activiteiten, a]; });
        onClose(a.id);
      }}>Opslaan</button>
    </>}>
      <Field label="Titel"><input className="input" autoFocus value={a.titel} onChange={(e) => setA({ ...a, titel: e.target.value })} /></Field>
      <Field label="Inleiding"><textarea className="textarea" rows={3} value={a.inleiding} onChange={(e) => setA({ ...a, inleiding: e.target.value })} /></Field>
      <div className="grid2">
        <Field label="Zichtbaar vanaf"><input className="input" type="date" value={a.zichtbaarVan} onChange={(e) => setA({ ...a, zichtbaarVan: e.target.value })} /></Field>
        <Field label="Zichtbaar tot en met"><input className="input" type="date" value={a.zichtbaarTot} onChange={(e) => setA({ ...a, zichtbaarTot: e.target.value })} /></Field>
        <Field label="Inschrijven vanaf"><input className="input" type="date" value={a.inschrijfVan} onChange={(e) => setA({ ...a, inschrijfVan: e.target.value })} /></Field>
        <Field label="Inschrijven tot en met"><input className="input" type="date" value={a.inschrijfTot} onChange={(e) => setA({ ...a, inschrijfTot: e.target.value })} /></Field>
        <Field label="Minimaal aantal onderdelen"><input className="input" type="number" min={0} value={a.min} onChange={(e) => setA({ ...a, min: Number(e.target.value) || 0 })} /></Field>
        <Field label="Maximaal aantal onderdelen"><input className="input" type="number" min={1} value={a.max} onChange={(e) => setA({ ...a, max: Number(e.target.value) || 1 })} /></Field>
      </div>
    </Modal>
  );
}

export default function Activiteiten() {
  const d = useData();
  const [selId, setSelId] = useState<string | null>(d.activiteiten[0]?.id ?? null);
  const [zoek, setZoek] = useState('');
  const [vorm, setVorm] = useState<Activiteit | null>(null);
  const [onderdeel, setOnderdeel] = useState<ActOnderdeel | null>(null);
  const [tab, setTab] = useState('deelnemers');
  const [status, setStatus] = useState('alle');
  const [groep, setGroep] = useState('');
  const [vink, setVink] = useState<string[]>([]);
  const [naar, setNaar] = useState('');
  const a = d.activiteiten.find((x) => x.id === selId) ?? null;
  const lijst = d.activiteiten.filter((x) => x.titel.toLowerCase().includes(zoek.toLowerCase()));
  const alle = sorteer(leerlingen(d), 'achternaam');
  const groepen = [...new Set(alle.map((l) => l.group).filter((g): g is string => !!g))].sort();

  const deelnemers = a ? alle.filter((l) => a.deelnemers.includes(l.id)).filter((l) => (!groep || l.group === groep) && (status === 'alle' || (status === 'niet' ? aantal(a, l.id) === 0 : status === 'tekort' ? aantal(a, l.id) < a.min : aantal(a, l.id) >= a.min))) : [];

  const paneel = a && (
    <Paneel tabs={[['deelnemers', 'deelnemers'], ['toevoegen', 'toevoegen']]} tab={tab} onTab={(t) => { setTab(t); setVink([]); }}>
      {tab === 'deelnemers' ? (
        <>
          <div className="m6-filter">
            <select className="m6-in" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="alle">Alle statussen</option><option value="niet">Niet ingeschreven</option><option value="tekort">Te weinig inschrijvingen</option><option value="klaar">Voldoende ingeschreven</option>
            </select>
            <select className="m6-in" aria-label="Groep" value={groep} onChange={(e) => setGroep(e.target.value)}><option value="">Alle groepen</option>{groepen.map((g) => <option key={g}>{g}</option>)}</select>
          </div>
          <Widget titel={`Deelnemers (${deelnemers.length})`} inklap={false}>
            {deelnemers.map((l) => {
              const n = aantal(a, l.id);
              return (
                <label key={l.id} className="m6-rij" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={vink.includes(l.id)} onChange={(e) => setVink(e.target.checked ? [...vink, l.id] : vink.filter((x) => x !== l.id))} />
                  <Foto name={l.name} photo={l.photo} /><span style={{ flex: 1 }}>{l.name}</span>
                  <span className={`m6-teller ${n < a.min ? 'rood' : 'groen'}`}>{n}</span>
                </label>
              );
            })}
            {!deelnemers.length && <div className="vd-melding leeg">geen deelnemers</div>}
          </Widget>
          {vink.length > 0 && a.onderdelen.length > 0 && (
            <div className="m6-filter">
              <select className="m6-in" aria-label="Onderdeel" value={naar} onChange={(e) => setNaar(e.target.value)}><option value="">Kies een onderdeel</option>{a.onderdelen.map((o) => <option key={o.id} value={o.id}>{o.titel}</option>)}</select>
              <button className="m6-knop" disabled={!naar} onClick={() => {
                const o = a.onderdelen.find((x) => x.id === naar);
                if (!o) return;
                const vrij = o.max - Object.keys(o.inschrijvingen).length;
                const nieuw = vink.filter((id) => !o.inschrijvingen[id]);
                if (nieuw.length > vrij) return toast(`Er is nog plek voor ${Math.max(0, vrij)} deelnemer(s).`, 'fout');
                const vol = nieuw.filter((id) => aantal(a, id) >= a.max);
                if (vol.length) return toast(`${vol.length} deelnemer(s) zitten al aan het maximum van ${a.max} onderdelen.`, 'fout');
                update((dd) => wijzigAct(dd, a.id, (x) => { const y = x.onderdelen.find((z) => z.id === naar); if (y) nieuw.forEach((id) => { y.inschrijvingen[id] = 'verplicht'; }); }));
                toast(`${nieuw.length} deelnemer(s) ingeschreven`);
                setVink([]);
              }}>inschrijven</button>
              <button className="m6-knop licht" onClick={() => { update((dd) => wijzigAct(dd, a.id, (x) => { x.deelnemers = x.deelnemers.filter((id) => !vink.includes(id)); x.onderdelen.forEach((o) => vink.forEach((id) => delete o.inschrijvingen[id])); })); setVink([]); }}>verwijderen als deelnemer</button>
            </div>
          )}
        </>
      ) : (
        <Widget titel="Deelnemers toevoegen" inklap={false}>
          <select className="m6-in" style={{ margin: 8, width: 'calc(100% - 16px)' }} aria-label="Groep" value={groep} onChange={(e) => setGroep(e.target.value)}><option value="">Alle groepen</option>{groepen.map((g) => <option key={g}>{g}</option>)}</select>
          {alle.filter((l) => !a.deelnemers.includes(l.id) && (!groep || l.group === groep)).map((l) => (
            <label key={l.id} className="m6-rij" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={vink.includes(l.id)} onChange={(e) => setVink(e.target.checked ? [...vink, l.id] : vink.filter((x) => x !== l.id))} />
              <Foto name={l.name} photo={l.photo} /><span>{l.name}<small style={{ display: 'block', color: '#888' }}>{l.group ?? ''}</small></span>
            </label>
          ))}
          <div className="m6-knoppen"><button className="m6-knop" disabled={!vink.length} onClick={() => { update((dd) => wijzigAct(dd, a.id, (x) => { x.deelnemers = [...new Set([...x.deelnemers, ...vink])]; })); toast(`${vink.length} deelnemer(s) toegevoegd`); setVink([]); setTab('deelnemers'); }}>Toevoegen</button></div>
        </Widget>
      )}
    </Paneel>
  );

  const groepLijst = (titel: string, xs: Activiteit[]) => (
    <>
      <div className="m6-groepkop">{titel} <span className="m6-teller blauw">{xs.length}</span></div>
      <ul className="m6-lijst">{xs.map((x) => <li key={x.id}><button className={x.id === selId ? 'on' : ''} onClick={() => setSelId(x.id)}><span style={{ flex: 1 }}>{x.titel}<br /><small style={{ color: '#888' }}>{fmtLong(x.inschrijfVan)} t/m {fmtLong(x.inschrijfTot)}</small></span></button></li>)}</ul>
    </>
  );

  return (
    <M6 titel="Activiteiten" sub={a?.titel} paneel={paneel ?? undefined}>
      <div className="m6-kolommen">
        <div className="m6-links">
          <div style={{ padding: 10, display: 'grid', gap: 8 }}>
            <button className="m6-knop" onClick={() => setVorm(leeg())}><Plus size={16} /> Activiteit toevoegen</button>
            <input className="m6-in" type="search" placeholder="Filteren in deze lijst" value={zoek} onChange={(e) => setZoek(e.target.value)} />
          </div>
          {groepLijst('Zichtbaar', lijst.filter(zichtbaar))}
          {groepLijst('Niet zichtbaar', lijst.filter((x) => !zichtbaar(x)))}
        </div>
        <div style={{ padding: '14px 18px' }}>
          {a ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: 20, color: '#1a8cf0' }}>{a.titel}</h2>
                <span className="m6-rondjes">
                  <Rond titel="Wijzigen" onClick={() => setVorm(a)}><Pencil size={16} /></Rond>
                  <Rond titel="Kopie maken" onClick={() => { const k = { ...structuredClone(a), id: uid(), titel: `${a.titel} (kopie)`, deelnemers: [], onderdelen: a.onderdelen.map((o) => ({ ...o, id: uid(), inschrijvingen: {} })) }; update((dd) => { dd.activiteiten.push(k); }); setSelId(k.id); }}><Copy size={16} /></Rond>
                  <Rond titel="Exporteren" onClick={() => download(`${a.titel}.csv`, csv([['Leerling', 'Groep', ...a.onderdelen.map((o) => o.titel)], ...alle.filter((l) => a.deelnemers.includes(l.id)).map((l) => [l.name, l.group ?? '', ...a.onderdelen.map((o) => (o.inschrijvingen[l.id] ? 'X' : ''))])]), 'text/csv')}><Download size={16} /></Rond>
                  <Rond titel="Verwijderen" onClick={() => { if (window.confirm(`Activiteit “${a.titel}” met alle inschrijvingen verwijderen?`)) { update((dd) => { dd.activiteiten = dd.activiteiten.filter((x) => x.id !== a.id); }); setSelId(null); } }}><Trash2 size={16} /></Rond>
                </span>
              </div>
              {a.inleiding && <p className="mk-tekst">{a.inleiding}</p>}
              <div className="ac-info">
                <div><b>Inschrijfverplichtingen</b>Minimaal {a.min}, maximaal {a.max} onderdelen</div>
                <div><b>Inschrijfperiode</b>{fmtLong(a.inschrijfVan)} t/m {fmtLong(a.inschrijfTot)}</div>
                <div><b>Zichtbaar</b>{fmtLong(a.zichtbaarVan)} t/m {fmtLong(a.zichtbaarTot)}</div>
              </div>
              {tekort(a).length > 0 && <div className="ac-waarschuwing"><TriangleAlert size={17} color="#e08a1e" /><button className="link" style={{ fontSize: 13 }} onClick={() => { setTab('deelnemers'); setStatus('tekort'); }}>{tekort(a).length} deelnemer(s) voldoen niet aan het minimale aantal inschrijvingen</button></div>}
              <button className="m6-knop" onClick={() => setOnderdeel({ id: uid(), titel: '', kleur: KLEUREN[a.onderdelen.length % KLEUREN.length], max: 30, gewenst: 15, inhoud: '', inschrijvingen: {} })}><Plus size={16} /> Onderdeel toevoegen</button>
              {a.onderdelen.map((o, i) => <OnderdeelKaart key={o.id} a={a} o={o} i={i} />)}
              {!a.onderdelen.length && <div className="m6-leeg">Deze activiteit heeft nog geen onderdelen.</div>}
            </>
          ) : <div className="m6-leeg">Er is nog geen activiteit gekozen.<br /><button className="m6-knop" onClick={() => setVorm(leeg())}>Activiteit toevoegen</button></div>}
        </div>
      </div>
      {vorm && <Instellen start={vorm} onClose={(id) => { if (id) setSelId(id); setVorm(null); }} />}
      {onderdeel && a && <OnderdeelModal a={a} start={onderdeel} onClose={() => setOnderdeel(null)} />}
    </M6>
  );
}
