import { useEffect, useRef, useState } from 'react';
import { Folder, Forward, Inbox, Mail, Paperclip, Pencil, Reply, ReplyAll, Send, Trash2, Undo2 } from 'lucide-react';
import { M6 } from '../components/m6';
import { go, Modal, useRoute } from '../components/ui';
import { bytes, fmtShort, uid } from '../lib/dates';
import { IK, leerlingen } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { Bericht, VaultData } from '../lib/types';

const VASTE: [string, string][] = [['inbox', 'Postvak IN'], ['verzonden', 'Verzonden items'], ['concepten', 'Concepten'], ['verwijderd', 'Verwijderde items']];
const DAG = 24 * 60 * 60 * 1000;

interface Ontvanger { id: string; naam: string; soort: string }

function ontvangers(d: VaultData): Ontvanger[] {
  const ls = leerlingen(d).map((l) => ({ id: l.id, naam: l.id === IK ? `${l.name} (ikzelf)` : l.name, soort: l.group ? `Leerling ${l.group}` : 'Leerling' }));
  const ouders = leerlingen(d).flatMap((l) => (l.ouders ?? []).map((o) => ({ id: `ouder:${l.id}:${o.id}`, naam: `${o.name} (${o.relatie || 'ouder'} van ${l.name})`, soort: 'Ouder/verzorger' })));
  const anderen = d.persons.filter((p) => p.role !== 'klasgenoot').map((p) => ({ id: p.id, naam: p.name, soort: p.role === 'mentor' ? 'Mentor' : p.role === 'docent' ? 'Docent' : 'Medewerker' }));
  return [...ls, ...ouders, ...anderen];
}

const naamVan = (d: VaultData, id: string) => ontvangers(d).find((o) => o.id === id)?.naam ?? id;
const tijd = (iso: string) => new Date(iso).toLocaleString('nl-NL', { hour12: false, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Kiezer({ label, waarde, onChange }: { label: string; waarde: string[]; onChange: (v: string[]) => void }) {
  const d = useData();
  const [q, setQ] = useState('');
  const opties = q.trim() ? ontvangers(d).filter((o) => !waarde.includes(o.id) && `${o.naam} ${o.soort}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
  return (
    <label>
      <span>{label}</span>
      <span style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center', minHeight: 32, padding: 3, border: '1px solid #c9ced3', background: '#fff' }}>
        {waarde.map((id) => <span key={id} className="m6-pil rand">{naamVan(d, id)} <button type="button" className="m6-tekstknop" aria-label={`${naamVan(d, id)} verwijderen`} onClick={() => onChange(waarde.filter((x) => x !== id))}>×</button></span>)}
        <input style={{ flex: 1, minWidth: 120, border: 0, outline: 0, font: 'inherit' }} aria-label={label} value={q} placeholder="Typ een naam of groep" onChange={(e) => setQ(e.target.value)} />
        {opties.length > 0 && (
          <span className="m6-menulijst" style={{ left: 0, right: 'auto', top: '100%' }}>
            {opties.map((o) => <button type="button" key={o.id} onClick={() => { onChange([...waarde, o.id]); setQ(''); }}>{o.naam} <small style={{ color: '#888' }}>{o.soort}</small></button>)}
          </span>
        )}
      </span>
    </label>
  );
}

function Schrijven({ start, onKlaar }: { start: Bericht; onKlaar: () => void }) {
  const [b, setB] = useState(start);
  const [cc, setCc] = useState(start.cc.length > 0);
  const bestand = useRef<HTMLInputElement>(null);
  const bewaar = (map: string) => update((dd) => { dd.berichten = [...dd.berichten.filter((x) => x.id !== b.id), { ...b, map, datum: new Date().toISOString(), van: dd.settings.name || 'Ik', gelezen: true }]; });
  const verstuur = () => {
    if (!b.aan.length) return toast('Kies minstens één ontvanger.', 'fout');
    if (!b.onderwerp.trim()) return toast('Vul een onderwerp in.', 'fout');
    bewaar('verzonden');
    if ([...b.aan, ...b.cc].includes(IK)) update((dd) => { dd.berichten.push({ ...b, id: uid(), map: 'inbox', datum: new Date().toISOString(), van: dd.settings.name || 'Ik', gelezen: false }); });
    toast('Bericht verzonden');
    onKlaar();
  };
  return (
    <div className="bm-schrijf">
      <Kiezer label="Aan" waarde={b.aan} onChange={(aan) => setB({ ...b, aan })} />
      {cc ? <Kiezer label="CC" waarde={b.cc} onChange={(x) => setB({ ...b, cc: x })} /> : <button className="link" style={{ justifySelf: 'start' }} onClick={() => setCc(true)}>CC toevoegen</button>}
      <label><span>Onderwerp</span><input className="m6-in" value={b.onderwerp} onChange={(e) => setB({ ...b, onderwerp: e.target.value })} /></label>
      <label><span>Prioriteit</span><span><input type="checkbox" checked={!!b.prioriteit} onChange={(e) => setB({ ...b, prioriteit: e.target.checked })} /> hoge prioriteit</span></label>
      <label className="top"><span>Bericht</span><textarea className="m6-in" rows={12} value={b.inhoud} onChange={(e) => setB({ ...b, inhoud: e.target.value })} /></label>
      <label><span>Bijlagen</span>
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {(b.bijlagen ?? []).map((x) => <span key={x.naam} className="m6-pil rand">{x.naam} <button type="button" className="m6-tekstknop" aria-label={`${x.naam} verwijderen`} onClick={() => setB({ ...b, bijlagen: b.bijlagen?.filter((y) => y.naam !== x.naam) })}>×</button></span>)}
          <button type="button" className="m6-knop licht" onClick={() => bestand.current?.click()}><Paperclip size={15} /> Bijlage toevoegen</button>
          <input ref={bestand} type="file" hidden onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            if (f.size > 1024 * 1024) return toast(`Bijlagen mogen maximaal ${bytes(1024 * 1024)} zijn.`, 'fout');
            const r = new FileReader();
            r.onload = () => setB((x) => ({ ...x, bijlagen: [...(x.bijlagen ?? []), { naam: f.name, data: String(r.result) }] }));
            r.readAsDataURL(f);
          }} />
        </span>
      </label>
      <div className="m6-knoppen">
        <button className="m6-tekstknop" onClick={onKlaar}>Annuleren</button>
        <button className="m6-knop licht" onClick={() => { bewaar('concepten'); toast('Opgeslagen als concept'); onKlaar(); }}>Opslaan als concept</button>
        <button className="m6-knop" onClick={verstuur}><Send size={15} /> Versturen</button>
      </div>
    </div>
  );
}

const leeg = (aan: string[] = []): Bericht => ({ id: uid(), map: 'concepten', van: '', aan, cc: [], onderwerp: '', inhoud: '', datum: new Date().toISOString(), gelezen: true });

export default function Berichten() {
  const d = useData();
  const route = useRoute();
  const [map, setMap] = useState('inbox');
  const [sel, setSel] = useState<string | null>(null);
  const [zoek, setZoek] = useState('');
  const [schrijf, setSchrijf] = useState<Bericht | null>(null);
  const [nieuweMap, setNieuweMap] = useState<string | null>(null);
  const [intrek, setIntrek] = useState(false);

  useEffect(() => {
    if (route[1] === 'nieuw') {
      setSchrijf(leeg(route[2] ? decodeURIComponent(route[2]).split(',').filter(Boolean) : []));
      go('berichten');
    }
  }, [route]);

  const mappen: [string, string][] = [...VASTE, ...d.mappen.map((m): [string, string] => [`eigen:${m}`, m])];
  const q = zoek.toLowerCase();
  const lijst = d.berichten.filter((b) => b.map === map && (!q || `${b.onderwerp} ${b.inhoud} ${b.van} ${b.aan.map((x) => naamVan(d, x)).join(' ')}`.toLowerCase().includes(q))).sort((a, b) => b.datum.localeCompare(a.datum));
  const b = d.berichten.find((x) => x.id === sel && x.map === map) ?? null;
  const ongelezen = (m: string) => d.berichten.filter((x) => x.map === m && !x.gelezen).length;
  const verplaats = (naar: string) => b && update((dd) => { const x = dd.berichten.find((y) => y.id === b.id); if (x) x.map = naar; });
  const kanIntrekken = b?.map === 'verzonden' && Date.now() - new Date(b.datum).getTime() < DAG;
  const citaat = (x: Bericht) => `\n\n-----\nVan: ${x.van}\nVerzonden: ${tijd(x.datum)}\nOnderwerp: ${x.onderwerp}\n\n${x.inhoud}`;

  return (
    <M6 titel="Berichten" acties={<button className="m6-knop" onClick={() => setSchrijf(leeg())}><Pencil size={15} /> Nieuw bericht</button>}>
      <div className="m6-kolommen bm-raster">
        <div className="m6-links">
          <ul className="m6-lijst">
            {mappen.map(([k, l]) => (
              <li key={k}><button className={map === k && !schrijf ? 'on' : ''} onClick={() => { setMap(k); setSel(null); setSchrijf(null); }}>
                {k === 'inbox' ? <Inbox size={16} /> : k === 'verzonden' ? <Send size={16} /> : k === 'verwijderd' ? <Trash2 size={16} /> : k === 'concepten' ? <Pencil size={16} /> : <Folder size={16} />}
                <span style={{ flex: 1 }}>{l}</span>{ongelezen(k) > 0 && <span className="m6-teller blauw">{ongelezen(k)}</span>}
              </button></li>
            ))}
          </ul>
          <div style={{ padding: 10 }}><button className="link" onClick={() => setNieuweMap('')}>map toevoegen</button></div>
        </div>
        {schrijf ? <div style={{ gridColumn: 'span 2' }}><Schrijven key={schrijf.id} start={schrijf} onKlaar={() => setSchrijf(null)} /></div> : (
          <>
            <div className="m6-links">
              <div style={{ padding: 8 }}><input className="m6-in" style={{ width: '100%' }} type="search" placeholder="Zoeken in deze map" value={zoek} onChange={(e) => setZoek(e.target.value)} /></div>
              <ul className="bm-lijst">
                {lijst.map((x) => (
                  <li key={x.id}><button className={`${x.id === sel ? 'on' : ''} ${x.gelezen ? '' : 'ongelezen'}`} onClick={() => {
                    if (x.map === 'concepten') { setSchrijf(x); return; }
                    setSel(x.id);
                    if (!x.gelezen) update((dd) => { const y = dd.berichten.find((z) => z.id === x.id); if (y) y.gelezen = true; });
                  }}>
                    <span className="k"><span>{map === 'verzonden' || map === 'concepten' ? x.aan.map((id) => naamVan(d, id)).join(', ') || '(geen ontvanger)' : x.van}</span><small style={{ margin: 0 }}>{tijd(x.datum)}</small></span>
                    <small>{x.prioriteit ? '! ' : ''}{x.bijlagen?.length ? '📎 ' : ''}{x.onderwerp}</small>
                  </button></li>
                ))}
                {!lijst.length && <li className="m6-leeg">Er staan geen berichten in deze map.</li>}
              </ul>
            </div>
            <div>
              {b ? (
                <>
                  <div className="bm-balk">
                    <button onClick={() => setSchrijf({ ...leeg([b.map === 'verzonden' ? b.aan[0] : IK].filter(Boolean)), onderwerp: `RE: ${b.onderwerp}`, inhoud: citaat(b) })}><Reply size={15} /> Beantwoorden</button>
                    <button onClick={() => setSchrijf({ ...leeg([...new Set([...b.aan, ...b.cc])]), onderwerp: `RE: ${b.onderwerp}`, inhoud: citaat(b) })}><ReplyAll size={15} /> Allen beantwoorden</button>
                    <button onClick={() => setSchrijf({ ...leeg(), onderwerp: `FW: ${b.onderwerp}`, inhoud: citaat(b), bijlagen: b.bijlagen })}><Forward size={15} /> Doorsturen</button>
                    <button onClick={() => update((dd) => { const x = dd.berichten.find((y) => y.id === b.id); if (x) x.gelezen = false; })}><Mail size={15} /> Ongelezen</button>
                    <select className="m6-in" aria-label="Verplaatsen naar" value="" onChange={(e) => { if (e.target.value) { verplaats(e.target.value); setSel(null); } }}>
                      <option value="">Verplaatsen naar…</option>
                      {mappen.filter(([k]) => k !== map && k !== 'concepten').map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                    {kanIntrekken && <button onClick={() => setIntrek(true)}><Undo2 size={15} /> Dit bericht intrekken</button>}
                    <button onClick={() => {
                      if (map === 'verwijderd') { if (window.confirm('Dit bericht definitief verwijderen?')) update((dd) => { dd.berichten = dd.berichten.filter((x) => x.id !== b.id); }); }
                      else verplaats('verwijderd');
                      setSel(null);
                    }}><Trash2 size={15} /> Verwijderen</button>
                  </div>
                  <div className="bm-lezen">
                    <h2>{b.prioriteit && <span style={{ color: '#d9363e' }}>! </span>}{b.onderwerp}</h2>
                    <div className="meta">
                      <div><b>Van:</b> {b.van}</div>
                      <div><b>Aan:</b> {b.aan.map((id) => naamVan(d, id)).join(', ')}</div>
                      {b.cc.length > 0 && <div><b>CC:</b> {b.cc.map((id) => naamVan(d, id)).join(', ')}</div>}
                      <div><b>Verzonden:</b> {fmtShort(b.datum.slice(0, 10))} {tijd(b.datum).split(' ').pop()}</div>
                    </div>
                    {(b.bijlagen ?? []).length > 0 && <p>{b.bijlagen?.map((x) => <a key={x.naam} className="m6-pil rand" style={{ marginRight: 6 }} href={x.data} download={x.naam}><Paperclip size={12} /> {x.naam}</a>)}</p>}
                    <div className="tekst">{b.inhoud}</div>
                  </div>
                </>
              ) : <div className="m6-leeg">Kies een bericht om het te lezen.</div>}
            </div>
          </>
        )}
      </div>
      {intrek && b && (
        <Modal title="Bericht intrekken" onClose={() => setIntrek(false)} foot={<>
          <button className="btn ghost" onClick={() => setIntrek(false)}>Annuleren</button>
          <button className="btn danger" onClick={() => { update((dd) => { dd.berichten = dd.berichten.filter((x) => x.id !== b.id); }); setSel(null); setIntrek(false); toast('Het bericht is ingetrokken'); }}>intrekken</button>
        </>}>
          <p>Weet je zeker dat je “{b.onderwerp}” wilt intrekken? Ontvangers zien het bericht daarna niet meer. Dit kan tot 24 uur na verzenden.</p>
        </Modal>
      )}
      {nieuweMap !== null && (
        <Modal title="Nieuwe map" onClose={() => setNieuweMap(null)} foot={<>
          <button className="btn ghost" onClick={() => setNieuweMap(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            const n = nieuweMap.trim();
            if (!n) return toast('Geef de map een naam.', 'fout');
            if (d.mappen.includes(n)) return toast('Deze map bestaat al.', 'fout');
            update((dd) => { dd.mappen.push(n); });
            setNieuweMap(null);
          }}>Opslaan</button>
        </>}>
          <label className="field"><span>Naam</span><input className="input" autoFocus value={nieuweMap} onChange={(e) => setNieuweMap(e.target.value)} /></label>
        </Modal>
      )}
    </M6>
  );
}
