import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { csv, M6, Menu } from '../components/m6';
import { download, Field, Modal } from '../components/ui';
import { uid } from '../lib/dates';
import { leerlingen, sorteer } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';

type Antwoord = 'ja' | 'nee' | 'nvt' | undefined;
const VOLGENDE: Record<string, Antwoord> = { leeg: 'ja', ja: 'nee', nee: 'nvt', nvt: undefined };

function Cel({ a }: { a: Antwoord }) {
  if (a === 'ja') return <Check size={18} color="#2f9e4a" strokeWidth={3} aria-label="Toestemming gegeven" />;
  if (a === 'nee') return <X size={18} color="#d9363e" strokeWidth={3} aria-label="Geen toestemming" />;
  if (a === 'nvt') return <span style={{ fontSize: 11, color: '#777' }}>N.V.T.</span>;
  return <X size={18} color="#b9bec4" aria-label="Niet ingevuld" />;
}

export default function Toestemmingen() {
  const d = useData();
  const [groep, setGroep] = useState('');
  const [naam, setNaam] = useState<string | null>(null);
  const rows = sorteer(leerlingen(d).filter((l) => !groep || l.group === groep), 'achternaam');
  const groepen = [...new Set(leerlingen(d).map((l) => l.group).filter((g): g is string => !!g))].sort();
  const lijst = d.toestemmingen;
  return (
    <M6 titel="Toestemmingen" acties={<>
      <select className="m6-in" aria-label="Groep" value={groep} onChange={(e) => setGroep(e.target.value)}>
        <option value="">Alle groepen</option>
        {groepen.map((g) => <option key={g}>{g}</option>)}
      </select>
      <button className="m6-knop" onClick={() => setNaam('')}><Plus size={16} /> Toestemming toevoegen</button>
      <Menu label="export" items={[['CSV', () => download('toestemmingen.csv', csv([['Leerling', 'Groep', ...lijst.map((t) => t.naam)], ...rows.map((l) => [l.name, l.group ?? '', ...lijst.map((t) => ({ ja: 'Ja', nee: 'Nee', nvt: 'N.v.t.' }[t.antwoorden[l.id] ?? ''] ?? 'Niet ingevuld'))])]), 'text/csv')]]} />
    </>}>
      <p className="muted" style={{ marginTop: -8 }}>Klik op een vakje om te wisselen tussen niet ingevuld, gegeven, geweigerd en niet van toepassing.</p>
      <div className="m6-tabelwrap">
        {lijst.length && rows.length ? (
          <table className="m6-tabel">
            <thead>
              <tr>
                <th>Leerling</th>
                {lijst.map((t) => (
                  <th key={t.id} className="mid" style={{ whiteSpace: 'normal', minWidth: 110 }}>
                    {t.naam}
                    <button className="m6-tekstknop" aria-label={`${t.naam} verwijderen`} title="Verwijderen" style={{ marginLeft: 6 }} onClick={() => { if (window.confirm(`Toestemming “${t.naam}” verwijderen?`)) update((dd) => { dd.toestemmingen = dd.toestemmingen.filter((x) => x.id !== t.id); }); }}><X size={13} /></button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td><span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><span>{l.name}<small>{l.group ?? ''}</small></span></span></td>
                  {lijst.map((t) => {
                    const a = t.antwoorden[l.id];
                    return (
                      <td key={t.id} className="mid">
                        <button className="m6-tekstknop" aria-label={`${t.naam} voor ${l.name} wijzigen`} onClick={() => update((dd) => {
                          const x = dd.toestemmingen.find((y) => y.id === t.id);
                          if (!x) return;
                          const n = VOLGENDE[a ?? 'leeg'];
                          if (n) x.antwoorden[l.id] = n;
                          else delete x.antwoorden[l.id];
                        })}><Cel a={a} /></button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="m6-leeg">{lijst.length ? 'Er zijn geen leerlingen in deze groep.' : 'Er zijn nog geen toestemmingen, zoals “Foto op website” of “Gebruik beeldmateriaal”.'}<br /><button className="m6-knop" onClick={() => setNaam('')}>Toestemming toevoegen</button></div>}
      </div>
      {naam !== null && (
        <Modal title="Nieuwe toestemming" onClose={() => setNaam(null)} foot={<>
          <button className="btn ghost" onClick={() => setNaam(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (!naam.trim()) return toast('Geef de toestemming een naam.', 'fout');
            update((dd) => { dd.toestemmingen.push({ id: uid(), naam: naam.trim(), antwoorden: {} }); });
            setNaam(null);
          }}>Opslaan</button>
        </>}>
          <Field label="Naam"><input className="input" autoFocus placeholder="Bijvoorbeeld: Foto op website" value={naam} onChange={(e) => setNaam(e.target.value)} /></Field>
        </Modal>
      )}
    </M6>
  );
}
