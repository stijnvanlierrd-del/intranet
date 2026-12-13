import { useRef, useState } from 'react';
import { FileText, Folder, FolderOpen, Link2, Plus, Trash2 } from 'lucide-react';
import { M6, Menu, Paneel, Rij, Widget } from '../components/m6';
import { Field, Modal } from '../components/ui';
import { bytes, uid } from '../lib/dates';
import { toast, update, useData } from '../lib/store';
import { Bron, VaultData } from '../lib/types';

const RUIMTE = 10 * 1024 * 1024;
const MAX_BESTAND = 2 * 1024 * 1024;
const BIBS: [string, string][] = [['mijn', 'Mijn ELO documenten'], ['gedeeld', 'Gedeelde documenten'], ['prullenbak', 'Prullenbak']];

const kinderen = (d: VaultData, parent: string) => d.bronnen.filter((b) => b.parent === parent).sort((a, b) => Number(b.soort === 'map') - Number(a.soort === 'map') || a.naam.localeCompare(b.naam, 'nl'));
const gebruikt = (d: VaultData) => d.bronnen.reduce((n, b) => n + (b.grootte ?? 0), 0);

function pad(d: VaultData, id: string): string[] {
  const uit: string[] = [];
  let cur = id;
  while (cur && !BIBS.some(([k]) => k === cur)) {
    uit.unshift(cur);
    cur = d.bronnen.find((b) => b.id === cur)?.parent ?? '';
  }
  return [cur, ...uit];
}

function typeVan(b: Bron) {
  if (b.soort === 'map') return 'Map';
  if (b.soort === 'url') return 'Link';
  return (b.naam.split('.').pop() ?? '').toUpperCase() || 'Bestand';
}

function Boom({ d, parent, map, setMap, diepte }: { d: VaultData; parent: string; map: string; setMap: (m: string) => void; diepte: number }) {
  const open = pad(d, map);
  return (
    <>
      {kinderen(d, parent).filter((b) => b.soort === 'map').map((b) => (
        <li key={b.id}>
          <button className={`${map === b.id ? 'on' : ''}`} style={{ paddingLeft: 12 + diepte * 18 }} onClick={() => setMap(b.id)}>
            {open.includes(b.id) ? <FolderOpen size={16} /> : <Folder size={16} />} {b.naam}
          </button>
          {open.includes(b.id) && <ul className="m6-lijst"><Boom d={d} parent={b.id} map={map} setMap={setMap} diepte={diepte + 1} /></ul>}
        </li>
      ))}
    </>
  );
}

export default function Bronnen() {
  const d = useData();
  const [map, setMap] = useState('mijn');
  const [sel, setSel] = useState<string[]>([]);
  const [tab, setTab] = useState('details');
  const [vorm, setVorm] = useState<{ soort: 'map' | 'url' | 'naam'; naam: string; url: string; id?: string } | null>(null);
  const [sleep, setSleep] = useState(false);
  const bestand = useRef<HTMLInputElement>(null);
  const items = kinderen(d, map);
  const gekozen = d.bronnen.find((b) => b.id === sel[sel.length - 1]);
  const prullenbak = pad(d, map)[0] === 'prullenbak';
  const vrij = RUIMTE - gebruikt(d);

  const upload = async (files: FileList | File[]) => {
    for (const f of Array.from(files)) {
      if (f.size > MAX_BESTAND) { toast(`${f.name} is groter dan ${bytes(MAX_BESTAND)}.`, 'fout'); continue; }
      if (f.size > RUIMTE - gebruikt(d)) { toast('Er is niet genoeg ruimte meer.', 'fout'); break; }
      const data = await new Promise<string>((ok, fout) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => fout(r.error); r.readAsDataURL(f); });
      update((dd) => { dd.bronnen.push({ id: uid(), parent: map, naam: f.name, soort: 'bestand', data, type: f.type, grootte: f.size }); });
      toast(`${f.name} is geüpload`);
    }
  };

  const naarPrullenbak = (ids: string[]) => update((dd) => {
    for (const b of dd.bronnen) if (ids.includes(b.id)) { b.verwijderdUit = b.parent; b.parent = 'prullenbak'; }
  });
  const definitief = (ids: string[]) => update((dd) => {
    const weg = new Set(ids);
    let groei = true;
    while (groei) { groei = false; for (const b of dd.bronnen) if (!weg.has(b.id) && weg.has(b.parent)) { weg.add(b.id); groei = true; } }
    dd.bronnen = dd.bronnen.filter((b) => !weg.has(b.id));
  });

  const paneel = (
    <Paneel tabs={[['details', 'details']]} tab={tab} onTab={setTab}>
      {gekozen ? (
        <Widget titel="Preview" inklap={false}>
          <div className="br-preview">
            {gekozen.type?.startsWith('image/') && gekozen.data ? <img src={gekozen.data} alt={gekozen.naam} /> : <div className="m6-leeg">Geen voorbeeld beschikbaar</div>}
          </div>
          <Rij label="Naam">{gekozen.naam}</Rij>
          <Rij label="Type">{typeVan(gekozen)}</Rij>
          {gekozen.grootte !== undefined && <Rij label="Grootte">{bytes(gekozen.grootte)}</Rij>}
          {gekozen.url && <Rij label="Adres"><a href={gekozen.url} target="_blank" rel="noreferrer">{gekozen.url}</a></Rij>}
          <div className="m6-knoppen">
            {gekozen.data && <a className="m6-knop licht" href={gekozen.data} download={gekozen.naam}>downloaden</a>}
            {gekozen.url && <a className="m6-knop licht" href={gekozen.url} target="_blank" rel="noreferrer">openen</a>}
          </div>
        </Widget>
      ) : <div className="m6-leeg">Kies een bestand om de details te zien.</div>}
    </Paneel>
  );

  return (
    <M6 titel="Bronnen" tab="ELO Bronnen" paneel={paneel}>
      <div className="m6-kolommen">
        <div className="m6-links">
          <div className="br-kopregel">Bibliotheken</div>
          <ul className="m6-lijst">
            {BIBS.map(([k, label]) => (
              <li key={k}>
                <button className={map === k ? 'on' : ''} onClick={() => { setMap(k); setSel([]); }}>{k === 'prullenbak' ? <Trash2 size={16} /> : <Folder size={16} />} {label}</button>
                {k !== 'prullenbak' && pad(d, map)[0] === k && <ul className="m6-lijst"><Boom d={d} parent={k} map={map} setMap={(m) => { setMap(m); setSel([]); }} diepte={1} /></ul>}
              </li>
            ))}
          </ul>
        </div>
        <div className={sleep ? 'm6-drop' : ''} onDragOver={(e) => { if (prullenbak) return; e.preventDefault(); setSleep(true); }} onDragLeave={() => setSleep(false)} onDrop={(e) => { e.preventDefault(); setSleep(false); if (!prullenbak) void upload(e.dataTransfer.files); }}>
          <div className="br-kopregel">
            <span>{pad(d, map).map((x) => BIBS.find(([k]) => k === x)?.[1] ?? d.bronnen.find((b) => b.id === x)?.naam).join(' › ')}</span>
            <span style={{ fontWeight: 400, fontSize: 12 }}>Beschikbare ruimte: {bytes(Math.max(0, vrij))} van {bytes(RUIMTE)}</span>
          </div>
          <div className="bm-balk">
            {!prullenbak && <Menu label="+ toevoegen" items={[
              ['Map', () => setVorm({ soort: 'map', naam: '', url: '' })],
              ['Bestand uploaden', () => bestand.current?.click()],
              ['Link', () => setVorm({ soort: 'url', naam: '', url: 'https://' })],
            ]} />}
            <Menu label="opties" items={prullenbak ? [
              ['Terugzetten', () => { update((dd) => { for (const b of dd.bronnen) if (sel.includes(b.id)) { b.parent = b.verwijderdUit && dd.bronnen.some((x) => x.id === b.verwijderdUit) || BIBS.some(([k]) => k === b.verwijderdUit) ? b.verwijderdUit ?? 'mijn' : 'mijn'; delete b.verwijderdUit; } }); setSel([]); }, !sel.length],
              ['Definitief verwijderen', () => { if (window.confirm(`${sel.length} item(s) definitief verwijderen? Dit kan niet ongedaan worden.`)) { definitief(sel); setSel([]); } }, !sel.length],
              ['Prullenbak legen', () => { if (window.confirm('De prullenbak definitief legen? Dit kan niet ongedaan worden.')) definitief(items.map((b) => b.id)); }, !items.length],
            ] : [
              ['Hernoemen', () => gekozen && setVorm({ soort: 'naam', naam: gekozen.naam, url: '', id: gekozen.id }), sel.length !== 1],
              ['Verwijderen', () => { naarPrullenbak(sel); toast(`${sel.length} item(s) naar de prullenbak verplaatst`); setSel([]); }, !sel.length],
            ]} />
            <input ref={bestand} type="file" multiple hidden onChange={(e) => { if (e.target.files) void upload(e.target.files); e.target.value = ''; }} />
          </div>
          <table className="m6-tabel">
            <thead><tr>
              <th className="vink"><input type="checkbox" aria-label="Alles kiezen" checked={!!items.length && sel.length === items.length} onChange={(e) => setSel(e.target.checked ? items.map((b) => b.id) : [])} /></th>
              <th>Naam</th><th>Type</th><th className="rechts">Grootte</th>
            </tr></thead>
            <tbody>
              {items.map((b) => (
                <tr key={b.id} className={`klik ${sel.includes(b.id) ? 'sel' : ''}`} onClick={() => setSel([b.id])} onDoubleClick={() => b.soort === 'map' ? (setMap(b.id), setSel([])) : b.url ? window.open(b.url, '_blank', 'noopener') : undefined}>
                  <td className="vink" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`${b.naam} kiezen`} checked={sel.includes(b.id)} onChange={(e) => setSel(e.target.checked ? [...sel, b.id] : sel.filter((x) => x !== b.id))} /></td>
                  <td>
                    <span className="m6-persoon">
                      <span className="br-icoon">{b.type?.startsWith('image/') && b.data ? <img src={b.data} alt="" /> : b.soort === 'map' ? <Folder size={18} /> : b.soort === 'url' ? <Link2 size={18} /> : <FileText size={18} />}</span>
                      {b.soort === 'map' ? <button className="link" style={{ fontSize: 13 }} onClick={(e) => { e.stopPropagation(); setMap(b.id); setSel([]); }}>{b.naam}</button> : b.naam}
                    </span>
                  </td>
                  <td>{typeVan(b)}</td>
                  <td className="rechts">{b.grootte !== undefined ? bytes(b.grootte) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <div className="m6-leeg">{prullenbak ? 'De prullenbak is leeg.' : 'Deze map is leeg. Sleep bestanden hierheen of kies + toevoegen.'}{!prullenbak && <><br /><button className="m6-knop" onClick={() => bestand.current?.click()}><Plus size={15} /> Bestand uploaden</button></>}</div>}
        </div>
      </div>
      {vorm && (
        <Modal title={vorm.soort === 'map' ? 'Nieuwe map' : vorm.soort === 'url' ? 'Nieuwe link' : 'Hernoemen'} onClose={() => setVorm(null)} foot={<>
          <button className="btn ghost" onClick={() => setVorm(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (!vorm.naam.trim()) return toast('Vul een naam in.', 'fout');
            if (vorm.soort === 'url' && !/^https?:\/\/\S+\.\S+/.test(vorm.url)) return toast('Vul een geldig webadres in.', 'fout');
            update((dd) => {
              if (vorm.soort === 'naam') { const b = dd.bronnen.find((x) => x.id === vorm.id); if (b) b.naam = vorm.naam.trim(); }
              else dd.bronnen.push({ id: uid(), parent: map, naam: vorm.naam.trim(), soort: vorm.soort, url: vorm.soort === 'url' ? vorm.url : undefined });
            });
            setVorm(null);
          }}>Opslaan</button>
        </>}>
          <Field label="Naam"><input className="input" autoFocus value={vorm.naam} onChange={(e) => setVorm({ ...vorm, naam: e.target.value })} /></Field>
          {vorm.soort === 'url' && <Field label="Webadres"><input className="input" type="url" value={vorm.url} onChange={(e) => setVorm({ ...vorm, url: e.target.value })} /></Field>}
        </Modal>
      )}
    </M6>
  );
}
