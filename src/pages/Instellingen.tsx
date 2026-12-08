import { useEffect, useState } from 'react';
import { Cloud, CloudOff, Download, LogOut, Plus, RotateCcw, Trash2, UserPlus } from 'lucide-react';
import { signOut } from '../lib/neon';
import { Card, download, Empty, Field, PageHead, TimeInput, useRoute } from '../components/ui';
import { RoosterKoppelen } from '../components/Rooster';
import { iso, uid } from '../lib/dates';
import { DEFAULT_SETTINGS, SUBJECTS } from '../lib/seed';
import { getUser, persistNow, toast, update, useData, useSync } from '../lib/store';
import { PersonRole, Settings } from '../lib/types';

type Tab = 'rooster' | 'personen' | 'account';
const TABS: [Tab, string][] = [
  ['rooster', 'Rooster en lesuren'],
  ['personen', 'Personen'],
  ['account', 'Account'],
];
const ROLES: PersonRole[] = ['docent', 'mentor', 'klasgenoot', 'ouder', 'anders'];

function setS(fn: (s: Settings) => void) {
  update((d) => fn(d.settings));
}

function Lestijden() {
  const d = useData();
  const s = d.settings;
  return (
    <div className="dash">
      <RoosterKoppelen />
      <Card title="Lesuren" sub="Na het laatste lesuur tellen de nummers gewoon door in je agenda." className="span2">
        <table className="t">
          <thead>
            <tr>
              <th>Uur</th>
              <th>Begin</th>
              <th>Einde</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {s.lessons.map((l, i) => (
              <tr key={i}>
                <td><b>{l.nr}</b></td>
                <td><TimeInput className="input" style={{ height: 32 }} value={l.start} onChange={(e) => setS((x) => { x.lessons[i].start = e.target.value; })} /></td>
                <td><TimeInput className="input" style={{ height: 32 }} value={l.end} onChange={(e) => setS((x) => { x.lessons[i].end = e.target.value; })} /></td>
                <td>
                  <button className="btn sm icon ghost danger" aria-label="Lesuur verwijderen" onClick={() => setS((x) => {
                    x.lessons.splice(i, 1);
                    x.lessons.forEach((y, j) => { y.nr = j + 1; });
                  })}>
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn sm" onClick={() => setS((x) => {
            const last = x.lessons[x.lessons.length - 1];
            const [h, m] = (last?.end ?? '08:30').split(':').map(Number);
            const start = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
            const e = h * 60 + m + 50;
            x.lessons.push({ nr: x.lessons.length + 1, start, end: `${String(Math.floor(e / 60)).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}` });
          })}>
            <Plus size={14} /> Lesuur toevoegen
          </button>
          <button className="btn sm ghost" onClick={() => setS((x) => { x.lessons = structuredClone(DEFAULT_SETTINGS.lessons); x.breaks = structuredClone(DEFAULT_SETTINGS.breaks); })}>
            <RotateCcw size={14} /> Standaardtijden
          </button>
        </div>
      </Card>
      <Card title="Pauzes">
        <ul className="list">
          {s.breaks.map((b, i) => (
            <li key={i} style={{ flexWrap: 'wrap' }}>
              <input className="input" style={{ height: 32, flex: '1 1 100%' }} value={b.label} onChange={(e) => setS((x) => { x.breaks[i].label = e.target.value; })} />
              <TimeInput className="input" style={{ height: 32, flex: 1 }} value={b.start} onChange={(e) => setS((x) => { x.breaks[i].start = e.target.value; })} />
              <TimeInput className="input" style={{ height: 32, flex: 1 }} value={b.end} onChange={(e) => setS((x) => { x.breaks[i].end = e.target.value; })} />
              <button className="btn sm icon ghost danger" aria-label="Pauze verwijderen" onClick={() => setS((x) => { x.breaks.splice(i, 1); })}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
        <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setS((x) => { x.breaks.push({ label: 'Pauze', start: '12:10', end: '12:40' }); })}>
          <Plus size={14} /> Pauze toevoegen
        </button>
      </Card>
    </div>
  );
}

function Personen() {
  const d = useData();
  const [name, setName] = useState('');
  const [role, setRole] = useState<PersonRole>('docent');
  const [subject, setSubject] = useState('');
  const add = () => {
    if (!name.trim()) return toast('Vul een naam in.', 'fout');
    update((dd) => {
      dd.persons.push({ id: uid(), name: name.trim(), role, subject: subject || undefined });
    });
    setName('');
    setSubject('');
  };
  return (
    <Card title="Personen" sub="Koppel docenten, mentoren, klasgenoten en ouders aan afspraken en verantwoordingen.">
      <div className="row" style={{ marginBottom: 12 }}>
        <input className="input" style={{ flex: '2 1 180px' }} placeholder="Naam" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <select className="select" style={{ flex: '1 1 120px' }} value={role} onChange={(e) => setRole(e.target.value as PersonRole)}>
          {ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select className="select" style={{ flex: '1 1 140px' }} value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">Geen vak</option>
          {SUBJECTS.map((x) => <option key={x}>{x}</option>)}
        </select>
        <button className="btn primary" onClick={add}><UserPlus size={16} /> Toevoegen</button>
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr><th>Naam</th><th>Rol</th><th>Vak</th><th /></tr>
          </thead>
          <tbody>
            {d.persons.map((p) => (
              <tr key={p.id}>
                <td><input className="input" style={{ height: 32 }} value={p.name} onChange={(e) => update((dd) => { const x = dd.persons.find((y) => y.id === p.id); if (x) x.name = e.target.value; })} /></td>
                <td>
                  <select className="select" style={{ height: 32 }} value={p.role} onChange={(e) => update((dd) => { const x = dd.persons.find((y) => y.id === p.id); if (x) x.role = e.target.value as PersonRole; })}>
                    {ROLES.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </td>
                <td>{p.subject ?? '—'}</td>
                <td>
                  <button className="btn sm icon ghost danger" aria-label="Verwijderen" onClick={() => update((dd) => { dd.persons = dd.persons.filter((x) => x.id !== p.id); })}>
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!d.persons.length && <Empty text="Nog geen personen." />}
      </div>
    </Card>
  );
}

function Account() {
  const d = useData();
  const sync = useSync();
  const user = getUser();
  const s = d.settings;
  return (
    <div className="dash">
      <Card title="Account">
        <div className="grid2">
          <Field label="Je naam">
            <input className="input" value={s.name} onChange={(e) => setS((x) => { x.name = e.target.value; })} />
          </Field>
          <Field label="Aangemeld als">
            <input className="input" value={user?.email ?? ''} readOnly />
          </Field>
          <Field label="Standaardweergave agenda">
            <select className="select" value={s.agendaView} onChange={(e) => setS((x) => { x.agendaView = e.target.value as Settings['agendaView']; })}>
              <option value="dag">Dag</option>
              <option value="schoolweek">Schoolweek</option>
              <option value="week">Week</option>
              <option value="maand">Maand</option>
            </select>
          </Field>
        </div>
        <p className="muted small">Nieuwe accounts aanmaken is uitgeschakeld. Alleen bestaande accounts kunnen zich aanmelden.</p>
        <button
          className="btn outline"
          onClick={async () => {
            await persistNow();
            await signOut();
          }}
        >
          <LogOut size={16} /> Afmelden
        </button>
      </Card>
      <Card title="Opslag">
        <p className="row" style={{ gap: 8 }}>
          {sync.error ? <CloudOff size={18} /> : <Cloud size={18} />}
          {sync.error
            ? `Opslaan mislukt: ${sync.error}. Er wordt opnieuw geprobeerd.`
            : sync.saving
              ? 'Bezig met opslaan…'
              : sync.savedAt
                ? `Opgeslagen in de cloud om ${new Date(sync.savedAt).toLocaleTimeString('nl-NL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })}`
                : 'Alles staat in de cloud.'}
        </p>
        <p className="muted small">Je agenda, huiswerk, verantwoordingen en lesuren worden bewaard in je account, niet meer op dit apparaat.</p>
        <div className="row">
          <button className="btn sm" onClick={() => persistNow().then(() => toast('Opgeslagen.'))}>
            <Cloud size={14} /> Nu opslaan
          </button>
          <button className="btn sm ghost" onClick={() => download(`agenda-${iso(new Date())}.json`, JSON.stringify(d, null, 2), 'application/json')}>
            <Download size={14} /> Kopie downloaden
          </button>
        </div>
      </Card>
    </div>
  );
}

export default function Instellingen() {
  const route = useRoute();
  const [tab, setTab] = useState<Tab>(TABS.some(([k]) => k === route[1]) ? (route[1] as Tab) : 'rooster');
  useEffect(() => {
    if (TABS.some(([k]) => k === route[1])) setTab(route[1] as Tab);
  }, [route[1]]);
  return (
    <>
      <PageHead title="Instellingen" crumb="Instellingen" />
      <div className="tabs" style={{ marginBottom: 16 }}>
        {TABS.map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'rooster' && <Lestijden />}
      {tab === 'personen' && <Personen />}
      {tab === 'account' && <Account />}
    </>
  );
}
