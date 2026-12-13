import { useState } from 'react';
import { Link2, Pencil, Plus, Trash2, Unlink } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { M6, Paneel, Rij, Rond, Widget } from '../components/m6';
import { Field, Modal } from '../components/ui';
import { occurrences } from '../lib/agenda';
import { addDays, fmtShort, shortTime, today, uid } from '../lib/dates';
import { SUBJECTS } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { Person, VaultData } from '../lib/types';

const isDocent = (p: Person) => p.role === 'docent' || p.role === 'mentor';
const afkorting = (p: Person) => p.nr || p.name.split(/\s+/).filter(Boolean).map((x) => x[0]).join('').slice(0, 3).toUpperCase();

export const docentenVan = (d: VaultData, ids: string[]) => ids.map((id) => d.persons.find((p) => p.id === id)).filter((p): p is Person => !!p && isDocent(p));
export const docentCode = (d: VaultData, ids: string[]) => docentenVan(d, ids).map(afkorting).join(', ');

function koppel(d: VaultData, apptId: string, docentId: string, aan: boolean) {
  const a = d.appointments.find((x) => x.id === apptId);
  if (!a) return;
  a.personIds = aan ? [...new Set([...a.personIds, docentId])] : a.personIds.filter((x) => x !== docentId);
}

export default function Docenten() {
  const d = useData();
  const docenten = d.persons.filter(isDocent).sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  const [selId, setSelId] = useState<string | null>(docenten[0]?.id ?? null);
  const [vorm, setVorm] = useState<Person | null>(null);
  const [tab, setTab] = useState('afspraken');
  const [zoek, setZoek] = useState('');
  const [kies, setKies] = useState('');
  const sel = docenten.find((p) => p.id === selId) ?? null;
  const komend = occurrences(d, today(), addDays(today(), 28), false).filter((o) => !o.key.startsWith('tk:')).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  const reeksen = [...new Map(komend.map((o) => [o.appt.id, o])).values()];
  const gekoppeld = sel ? komend.filter((o) => o.appt.personIds.includes(sel.id)) : [];
  const vrij = sel ? reeksen.filter((o) => !o.appt.personIds.includes(sel.id)) : [];
  const rows = docenten.filter((p) => `${p.name} ${p.subject ?? ''} ${afkorting(p)}`.toLowerCase().includes(zoek.toLowerCase()));
  const nieuw = (): Person => ({ id: uid(), name: '', role: 'docent' });

  const paneel = (
    <Paneel tabs={[['afspraken', 'afspraken'], ['details', 'details']]} tab={tab} onTab={setTab}>
      {!sel ? <div className="m6-leeg">Kies een docent.</div> : tab === 'details' ? (
        <Widget titel={sel.name}>
          <Rij label="Afkorting">{afkorting(sel)}</Rij>
          <Rij label="Rol">{sel.role === 'mentor' ? 'Mentor' : 'Docent'}</Rij>
          <Rij label="Vak">{sel.subject ?? '–'}</Rij>
          <Rij label="E-mailadres">{sel.email ? <a href={`mailto:${sel.email}`}>{sel.email}</a> : '–'}</Rij>
          <Rij label="Telefoon">{sel.phone ?? '–'}</Rij>
          <div className="m6-knoppen"><button className="m6-knop licht" onClick={() => setVorm(sel)}><Pencil size={14} /> Wijzigen</button></div>
        </Widget>
      ) : (
        <>
          <Widget titel="Koppelen aan afspraak">
            <div className="m6-filter" style={{ padding: 10 }}>
              <select className="m6-in" aria-label="Afspraak" value={kies} onChange={(e) => setKies(e.target.value)}>
                <option value="">Kies een afspraak</option>
                {vrij.map((o) => <option key={o.appt.id} value={o.appt.id}>{o.appt.title} · {fmtShort(o.date)} {shortTime(o.start)}{o.appt.repeat !== 'none' ? ' (herhalend)' : ''}</option>)}
              </select>
              <button className="m6-knop" disabled={!kies} onClick={() => { update((dd) => koppel(dd, kies, sel.id, true)); setKies(''); toast(`${sel.name} is aan de afspraak gekoppeld`); }}><Link2 size={15} /> Koppelen</button>
            </div>
          </Widget>
          <Widget titel={`Komende afspraken (${gekoppeld.length})`}>
            {gekoppeld.length ? gekoppeld.slice(0, 30).map((o) => (
              <div key={o.key} className="m6-rij" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ flex: 1 }}><b>{o.appt.title}</b><span style={{ display: 'block', fontSize: 12, color: '#666' }}>{fmtShort(o.date)}, {shortTime(o.start)} - {shortTime(o.end)}{o.appt.location ? ` · ${o.appt.location}` : ''}</span></span>
                <button className="m6-tekstknop" title="Ontkoppelen" aria-label={`${sel.name} loskoppelen van ${o.appt.title}`} onClick={() => update((dd) => koppel(dd, o.appt.id, sel.id, false))}><Unlink size={15} /></button>
              </div>
            )) : <div className="vd-melding leeg">nog niet gekoppeld aan afspraken</div>}
          </Widget>
        </>
      )}
    </Paneel>
  );

  return (
    <M6 titel="Docenten" paneel={paneel} acties={<button className="m6-knop" onClick={() => setVorm(nieuw())}><Plus size={16} /> Docent toevoegen</button>}>
      <div className="m6-filter" style={{ gridTemplateColumns: 'minmax(0, 320px)' }}>
        <input className="m6-in" type="search" placeholder="Zoek op naam, afkorting of vak" value={zoek} onChange={(e) => setZoek(e.target.value)} />
      </div>
      <div className="m6-tabelwrap">
        {rows.length ? (
          <table className="m6-tabel">
            <thead><tr><th>Naam</th><th>Afkorting</th><th>Vak</th><th>E-mailadres</th><th className="mid">Afspraken</th><th /></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className={`klik ${p.id === selId ? 'sel' : ''}`} onClick={() => setSelId(p.id)}>
                  <td><span className="m6-persoon"><Foto name={p.name} photo={p.photo} /><span>{p.name}<small>{p.role === 'mentor' ? 'Mentor' : 'Docent'}</small></span></span></td>
                  <td>{afkorting(p)}</td>
                  <td>{p.subject ?? '–'}</td>
                  <td>{p.email ?? '–'}</td>
                  <td className="mid">{d.appointments.filter((a) => a.personIds.includes(p.id)).length}</td>
                  <td className="rechts" onClick={(e) => e.stopPropagation()}>
                    <span className="m6-rondjes" style={{ justifyContent: 'flex-end' }}>
                      <Rond titel="Wijzigen" onClick={() => setVorm(p)}><Pencil size={15} /></Rond>
                      <Rond titel="Verwijderen" onClick={() => {
                        if (!window.confirm(`${p.name} verwijderen? De docent wordt ook van alle afspraken losgekoppeld.`)) return;
                        update((dd) => { dd.persons = dd.persons.filter((x) => x.id !== p.id); dd.appointments.forEach((a) => { a.personIds = a.personIds.filter((x) => x !== p.id); }); });
                        if (selId === p.id) setSelId(null);
                      }}><Trash2 size={15} /></Rond>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="m6-leeg">{docenten.length ? 'Geen docenten gevonden.' : 'Er zijn nog geen docenten.'}<br /><button className="m6-knop" onClick={() => setVorm(nieuw())}>Docent toevoegen</button></div>}
      </div>
      {vorm && (
        <Modal title={d.persons.some((p) => p.id === vorm.id) ? 'Docent wijzigen' : 'Docent toevoegen'} onClose={() => setVorm(null)} foot={<>
          <button className="btn ghost" onClick={() => setVorm(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (!vorm.name.trim()) return toast('Vul een naam in.', 'fout');
            if (vorm.email && !/^\S+@\S+\.\S+$/.test(vorm.email)) return toast('Vul een geldig e-mailadres in.', 'fout');
            const x = { ...vorm, name: vorm.name.trim(), nr: vorm.nr?.trim().toUpperCase() || undefined };
            update((dd) => { dd.persons = dd.persons.some((p) => p.id === x.id) ? dd.persons.map((p) => (p.id === x.id ? x : p)) : [...dd.persons, x]; });
            setSelId(x.id);
            setVorm(null);
            toast('Docent opgeslagen');
          }}>Opslaan</button>
        </>}>
          <Field label="Naam"><input className="input" autoFocus value={vorm.name} onChange={(e) => setVorm({ ...vorm, name: e.target.value })} /></Field>
          <Field label="Afkorting"><input className="input" maxLength={5} placeholder="Bijvoorbeeld: JAN" value={vorm.nr ?? ''} onChange={(e) => setVorm({ ...vorm, nr: e.target.value })} /></Field>
          <Field label="Rol"><select className="select" value={vorm.role} onChange={(e) => setVorm({ ...vorm, role: e.target.value as Person['role'] })}><option value="docent">Docent</option><option value="mentor">Mentor</option></select></Field>
          <Field label="Vak"><select className="select" value={vorm.subject ?? ''} onChange={(e) => setVorm({ ...vorm, subject: e.target.value || undefined })}><option value="">Geen vak</option>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="E-mailadres"><input className="input" type="email" value={vorm.email ?? ''} onChange={(e) => setVorm({ ...vorm, email: e.target.value || undefined })} /></Field>
          <Field label="Telefoon"><input className="input" type="tel" value={vorm.phone ?? ''} onChange={(e) => setVorm({ ...vorm, phone: e.target.value || undefined })} /></Field>
        </Modal>
      )}
    </M6>
  );
}
