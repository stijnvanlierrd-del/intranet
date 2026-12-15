import { useState } from 'react';
import { Ban, CalendarClock, Trash2, Undo2, UserPlus } from 'lucide-react';
import { lesLabel, Occ } from '../lib/agenda';
import { fmtLong, uid } from '../lib/dates';
import { SUBJECTS } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { Appointment, PersonRole, Repeat, REPEAT_LABEL } from '../lib/types';
import { Field, go, Modal, TimeInput, WriteArea } from './ui';
import LessonItems from './LessonItems';
import { KlasKiezer, KlasLeerlingen } from './Klassen';

export function PersonPicker({ value, onChange, klassen }: { value: string[]; onChange: (ids: string[]) => void; klassen?: string[] }) {
  const d = useData();
  const [name, setName] = useState('');
  const [role, setRole] = useState<PersonRole>('docent');
  return (
    <div>
      <div className="row" style={{ gap: 6 }}>
        {d.persons.filter((p) => p.role !== 'klasgenoot' || !klassen?.length || value.includes(p.id) || (!!p.group && klassen.includes(p.group))).map((p) => {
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

function blankAppt(date: string, start = '12:00', end = '13:00'): Appointment {
  return { id: '', calendarId: 'eigen', title: '', date, start, end, repeat: 'none', cancelledDates: [], personIds: [] };
}

export default function EventModal({ occ, newAt, onClose }: { occ?: Occ; newAt?: { date: string; start?: string; end?: string }; onClose: () => void }) {
  const d = useData();
  const isNew = !occ;
  const [tab, setTab] = useState<'details' | 'huiswerk'>('details');
  const [a, setA] = useState<Appointment>(() => (occ ? { ...occ.appt } : blankAppt(newAt?.date ?? '', newAt?.start, newAt?.end)));
  const set = (p: Partial<Appointment>) => setA((x) => ({ ...x, ...p }));
  const cancelled = occ ? a.cancelledDates.includes(occ.date) : false;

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
          {occ.appt.isLesson && <button onClick={() => { onClose(); go(`agenda/verantwoorden/${encodeURIComponent(occ.key)}`); }}>Verantwoorden</button>}
          <button className={tab === 'huiswerk' ? 'on' : ''} onClick={() => setTab('huiswerk')}>Huiswerk, toetsen en info</button>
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
                {d.calendars.filter((c) => c.kind !== 'abonnement').map((c) => (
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
          <div className="field">
            <span>Klassen</span>
            <KlasKiezer value={a.klassen ?? []} onChange={(k) => set({ klassen: k.length ? k : undefined })} />
            <div style={{ marginTop: 8 }}><KlasLeerlingen klassen={a.klassen} /></div>
          </div>
          <Field label="Personen">
            <PersonPicker klassen={a.klassen} value={a.personIds} onChange={(ids) => set({ personIds: ids })} />
          </Field>
          <Field label="Notitie">
            <WriteArea value={a.note ?? ''} onChange={(t) => set({ note: t })} rows={2} />
          </Field>
        </>
      )}
      {tab === 'huiswerk' && occ && <LessonItems occ={occ} />}
    </Modal>
  );
}
