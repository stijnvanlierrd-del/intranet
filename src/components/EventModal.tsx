import { useState } from 'react';
import { Ban, BookOpen, CalendarClock, Check, Trash2, Undo2, UserPlus } from 'lucide-react';
import { lesLabel, Occ } from '../lib/agenda';
import { fmtLong, relDay, today, uid } from '../lib/dates';
import { SUBJECTS } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { Appointment, PersonRole, PresenceStatus, Repeat, REPEAT_LABEL, Verantwoording } from '../lib/types';
import { Field, go, Modal, TimeInput, WriteArea } from './ui';

const STATUSES: PresenceStatus[] = ['aanwezig', 'te laat', 'absent', 'uitgestuurd'];
const REASONS = ['', 'Ziek', 'Vrijstelling', 'Dokter of tandarts', 'Familie', 'Te laat opgestaan', 'Vervoer', 'Overig'];

export function emptyVerantwoording(o: Occ): Verantwoording {
  return {
    key: o.key, date: o.date, subject: o.appt.subject ?? o.appt.title, lesNr: o.lesNr, status: 'aanwezig', huiswerkVergeten: false,
    materiaalVergeten: false, mobiel: false, ziek: false, vrijstelling: false, geoorloofd: true, reden: '', notitie: '', personIds: [],
  };
}

export function PersonPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const d = useData();
  const [name, setName] = useState('');
  const [role, setRole] = useState<PersonRole>('docent');
  return (
    <div>
      <div className="row" style={{ gap: 6 }}>
        {d.persons.map((p) => {
          const on = value.includes(p.id);
          return (
            <button
              type="button"
              key={p.id}
              className={`pill ${on ? 'solid' : 'gray'}`}
              style={{ border: 0, cursor: 'pointer' }}
              onClick={() => onChange(on ? value.filter((x) => x !== p.id) : [...value, p.id])}
            >
              {p.name} · {p.role}
            </button>
          );
        })}
      </div>
      <div className="row" style={{ marginTop: 8, flexWrap: 'nowrap' }}>
        <input className="input" placeholder="Nieuwe persoon" value={name} onChange={(e) => setName(e.target.value)} />
        <select className="select" style={{ width: 140 }} value={role} onChange={(e) => setRole(e.target.value as PersonRole)}>
          {(['docent', 'mentor', 'klasgenoot', 'ouder', 'anders'] as PersonRole[]).map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <button
          type="button"
          className="btn icon"
          aria-label="Persoon toevoegen"
          onClick={() => {
            if (!name.trim()) return;
            const id = uid();
            update((dd) => {
              dd.persons.push({ id, name: name.trim(), role });
            });
            onChange([...value, id]);
            setName('');
          }}
        >
          <UserPlus size={16} />
        </button>
      </div>
    </div>
  );
}

export function VerantwoordForm({ occ, onSaved, compact }: { occ: Occ; onSaved?: () => void; compact?: boolean }) {
  const d = useData();
  const [v, setV] = useState<Verantwoording>(() => d.verantwoordingen[occ.key] ?? emptyVerantwoording(occ));
  const set = (patch: Partial<Verantwoording>) => setV((x) => ({ ...x, ...patch }));
  const save = () => {
    update((dd) => {
      dd.verantwoordingen[occ.key] = { ...v, ziek: v.reden === 'Ziek', vrijstelling: v.reden === 'Vrijstelling' };
    });
    toast(`${occ.appt.title} verantwoord`);
    onSaved?.();
  };
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="seg" style={{ alignSelf: 'flex-start', flexWrap: 'wrap' }}>
        {STATUSES.map((s) => (
          <button key={s} type="button" className={v.status === s ? 'on' : ''} onClick={() => set({ status: s, geoorloofd: s === 'aanwezig' ? true : v.geoorloofd })}>
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>
      <div className="row">
        <label className="check">
          <input type="checkbox" checked={v.huiswerkVergeten} onChange={(e) => set({ huiswerkVergeten: e.target.checked })} /> Huiswerk vergeten
        </label>
        <label className="check">
          <input type="checkbox" checked={v.materiaalVergeten} onChange={(e) => set({ materiaalVergeten: e.target.checked })} /> Materiaal vergeten
        </label>
        <label className="check">
          <input type="checkbox" checked={v.mobiel} onChange={(e) => set({ mobiel: e.target.checked })} /> Mobiel in de klas
        </label>
      </div>
      {v.status !== 'aanwezig' && (
        <div className="grid2">
          <Field label="Reden">
            <select className="select" value={v.reden} onChange={(e) => set({ reden: e.target.value, geoorloofd: ['Ziek', 'Vrijstelling', 'Dokter of tandarts', 'Familie'].includes(e.target.value) })}>
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {r || 'Kies een reden'}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <label className="check" style={{ height: 38 }}>
              <input type="checkbox" checked={v.geoorloofd} onChange={(e) => set({ geoorloofd: e.target.checked })} /> Geoorloofd
            </label>
          </Field>
        </div>
      )}
      {!compact && (
        <Field label="Personen">
          <PersonPicker value={v.personIds} onChange={(ids) => set({ personIds: ids })} />
        </Field>
      )}
      <Field label="Notitie">
        <WriteArea value={v.notitie} onChange={(t) => set({ notitie: t })} rows={2} placeholder="Wat gebeurde er?" />
      </Field>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn primary" onClick={save}>
          <Check size={16} /> Opslaan
        </button>
      </div>
    </div>
  );
}

function blankAppt(date: string, start = '12:00', end = '13:00'): Appointment {
  return { id: '', calendarId: 'eigen', title: '', date, start, end, repeat: 'none', cancelledDates: [], personIds: [] };
}

export default function EventModal({ occ, newAt, onClose }: { occ?: Occ; newAt?: { date: string; start?: string; end?: string }; onClose: () => void }) {
  const d = useData();
  const isNew = !occ;
  const [tab, setTab] = useState<'details' | 'verantwoord' | 'huiswerk'>(occ?.appt.isLesson && occ.date <= today() && !d.verantwoordingen[occ.key] ? 'verantwoord' : 'details');
  const [a, setA] = useState<Appointment>(() => (occ ? { ...occ.appt } : blankAppt(newAt?.date ?? '', newAt?.start, newAt?.end)));
  const [hw, setHw] = useState({ kind: 'huiswerk' as 'huiswerk' | 'toets', title: '' });
  const set = (p: Partial<Appointment>) => setA((x) => ({ ...x, ...p }));
  const cancelled = occ ? a.cancelledDates.includes(occ.date) : false;
  const subject = a.subject ?? a.title;
  const related = occ ? d.school.filter((s) => s.date === occ.date && s.subject === subject) : [];

  if (occ?.appt.plannerSessionId) {
    return (
      <Modal title={occ.appt.title} onClose={onClose} foot={<button className="btn primary" onClick={() => go('planner')}>Openen in Planner</button>}>
        <p>
          Leersessie op {fmtLong(occ.date)} van {occ.start} tot {occ.end}. Deze staat in de agenda “Schoolplanner” en beheer je in de Planner.
        </p>
      </Modal>
    );
  }

  const save = () => {
    if (!a.title.trim()) return toast('Geef de afspraak een titel.', 'fout');
    if (a.end <= a.start) return toast('De eindtijd moet na de begintijd liggen.', 'fout');
    update((dd) => {
      if (isNew) dd.appointments.push({ ...a, id: uid(), title: a.title.trim() });
      else {
        const i = dd.appointments.findIndex((x) => x.id === a.id);
        if (i >= 0) dd.appointments[i] = { ...a };
      }
    });
    toast(isNew ? 'Afspraak toegevoegd' : 'Afspraak opgeslagen');
    onClose();
  };

  const toggleCancel = () => {
    if (!occ) return;
    update((dd) => {
      const x = dd.appointments.find((y) => y.id === a.id);
      if (!x) return;
      x.cancelledDates = cancelled ? x.cancelledDates.filter((c) => c !== occ.date) : [...x.cancelledDates, occ.date];
    });
    set({ cancelledDates: cancelled ? a.cancelledDates.filter((c) => c !== occ.date) : [...a.cancelledDates, occ.date] });
    toast(cancelled ? 'Afspraak gaat weer door' : a.repeat !== 'none' ? 'Deze keer vervalt' : 'Afspraak vervalt');
  };

  const remove = () => {
    update((dd) => {
      dd.appointments = dd.appointments.filter((x) => x.id !== a.id);
    });
    toast('Afspraak verwijderd', 'info');
    onClose();
  };

  const addHw = () => {
    if (!occ || !hw.title.trim()) return;
    update((dd) => {
      dd.school.push({ id: uid(), kind: hw.kind, subject, title: hw.title.trim(), date: occ.date, done: false });
    });
    setHw({ ...hw, title: '' });
    toast(hw.kind === 'toets' ? 'Toets toegevoegd' : 'Huiswerk toegevoegd');
  };

  const nr = lesLabel(d.settings, a.start, a.end);

  return (
    <Modal
      wide
      title={isNew ? 'Nieuwe afspraak' : a.title}
      onClose={onClose}
      foot={
        tab === 'details' ? (
          <>
            {!isNew && (
              <>
                <button className="btn danger" onClick={remove}>
                  <Trash2 size={16} /> Verwijderen
                </button>
                <button className="btn" onClick={toggleCancel}>
                  {cancelled ? <Undo2 size={16} /> : <Ban size={16} />} {cancelled ? 'Gaat toch door' : a.repeat !== 'none' ? 'Deze keer vervalt' : 'Vervalt'}
                </button>
              </>
            )}
            <button className="btn primary" onClick={save}>
              Opslaan
            </button>
          </>
        ) : undefined
      }
    >
      {occ && (
        <div className="row small muted">
          <CalendarClock size={15} /> {fmtLong(occ.date)} · {occ.start}–{occ.end}
          {nr ? <span className="pill">{nr.replace('-', 'e–')}e lesuur</span> : null}
          {cancelled && <span className="pill red">Vervalt</span>}
          {occ.appt.isLesson && d.verantwoordingen[occ.key] && <span className="pill green">Verantwoord: {d.verantwoordingen[occ.key].status}</span>}
        </div>
      )}
      {occ && (
        <div className="seg" style={{ alignSelf: 'flex-start' }}>
          <button className={tab === 'details' ? 'on' : ''} onClick={() => setTab('details')}>Details</button>
          {occ.appt.isLesson && <button className={tab === 'verantwoord' ? 'on' : ''} onClick={() => setTab('verantwoord')}>Verantwoorden</button>}
          <button className={tab === 'huiswerk' ? 'on' : ''} onClick={() => setTab('huiswerk')}>Huiswerk en toetsen</button>
        </div>
      )}
      {tab === 'details' && (
        <>
          <div className="grid2">
            <Field label="Titel">
              <input className="input" autoFocus={isNew} value={a.title} onChange={(e) => set({ title: e.target.value })} placeholder="Bijv. Tandarts" />
            </Field>
            <Field label="Agenda">
              <select className="select" value={a.calendarId} onChange={(e) => set({ calendarId: e.target.value })}>
                {d.calendars.filter((c) => c.kind !== 'planner' && c.kind !== 'abonnement').map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid3">
            <Field label="Datum">
              <input className="input" type="date" value={a.date} onChange={(e) => set({ date: e.target.value })} />
            </Field>
            <Field label="Van">
              <TimeInput className="input" value={a.start} onChange={(e) => set({ start: e.target.value })} />
            </Field>
            <Field label="Tot">
              <TimeInput className="input" value={a.end} onChange={(e) => set({ end: e.target.value })} />
            </Field>
          </div>
          <div className="grid3">
            <Field label="Lokaal of plaats">
              <input className="input" value={a.location ?? ''} onChange={(e) => set({ location: e.target.value })} />
            </Field>
            <Field label="Herhalen">
              <select className="select" value={a.repeat} onChange={(e) => set({ repeat: e.target.value as Repeat })}>
                {(Object.keys(REPEAT_LABEL) as Repeat[]).map((r) => (
                  <option key={r} value={r}>{REPEAT_LABEL[r]}</option>
                ))}
              </select>
            </Field>
            <Field label="Herhalen tot">
              <input className="input" type="date" disabled={a.repeat === 'none'} value={a.repeatUntil ?? ''} onChange={(e) => set({ repeatUntil: e.target.value || undefined })} />
            </Field>
          </div>
          <div className="grid2">
            <Field label="Vak">
              <select className="select" value={a.subject ?? ''} onChange={(e) => set({ subject: e.target.value || undefined })}>
                <option value="">Geen vak</option>
                {SUBJECTS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Soort">
              <label className="check" style={{ height: 38 }}>
                <input type="checkbox" checked={!!a.isLesson} onChange={(e) => set({ isLesson: e.target.checked })} /> Dit is een les (verantwoorden)
              </label>
            </Field>
          </div>
          <Field label="Personen">
            <PersonPicker value={a.personIds} onChange={(ids) => set({ personIds: ids })} />
          </Field>
          <Field label="Notitie">
            <WriteArea value={a.note ?? ''} onChange={(t) => set({ note: t })} rows={2} />
          </Field>
        </>
      )}
      {tab === 'verantwoord' && occ && <VerantwoordForm occ={occ} onSaved={onClose} />}
      {tab === 'huiswerk' && occ && (
        <>
          <ul className="list">
            {related.map((s) => (
              <li key={s.id}>
                <input
                  type="checkbox"
                  checked={s.done}
                  onChange={() => update((dd) => {
                    const x = dd.school.find((y) => y.id === s.id);
                    if (x) x.done = !x.done;
                  })}
                />
                <span className={`pill ${s.kind === 'toets' ? 'orange' : ''}`}>
                  <BookOpen size={12} /> {s.kind === 'toets' ? 'Toets' : 'Huiswerk'}
                </span>
                <span style={{ textDecoration: s.done ? 'line-through' : undefined }}>{s.title}</span>
              </li>
            ))}
            {!related.length && <li className="muted">Nog geen huiswerk of toets voor deze les ({relDay(occ.date)}).</li>}
          </ul>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <select className="select" style={{ width: 130 }} value={hw.kind} onChange={(e) => setHw({ ...hw, kind: e.target.value as 'huiswerk' | 'toets' })}>
              <option value="huiswerk">Huiswerk</option>
              <option value="toets">Toets</option>
            </select>
            <input className="input" placeholder="Wat moet er af?" value={hw.title} onChange={(e) => setHw({ ...hw, title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addHw()} />
            <button className="btn primary" onClick={addHw}>Toevoegen</button>
          </div>
        </>
      )}
    </Modal>
  );
}
