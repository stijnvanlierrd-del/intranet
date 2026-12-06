import { useState } from 'react';
import { BookOpen, Plus, Sparkles, Trash2 } from 'lucide-react';
import { AiBox, Card, Empty, go, GradeCell, PageHead } from '../components/ui';
import { studyPlan, subjectAverages } from '../lib/ai';
import { nextSchoolDay, occurrences, repeatsOn } from '../lib/agenda';
import { addDays, fmtDayMonth, relDay, today, uid } from '../lib/dates';
import { SUBJECTS } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { SchoolKind } from '../lib/types';

export default function School() {
  const d = useData();
  const t = today();
  const [tab, setTab] = useState<SchoolKind>('huiswerk');
  const [showDone, setShowDone] = useState(false);
  const [form, setForm] = useState({ subject: 'Wiskunde', title: '', date: addDays(t, 1) });
  const [plan, setPlan] = useState<{ date: string; start: string; end: string; subject: string; what: string }[] | null>(null);

  const items = d.school.filter((s) => s.kind === tab && (showDone || !s.done)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const day = nextSchoolDay(d, t);
  const lessons = occurrences(d, day, day).filter((o) => o.appt.isLesson);
  const planning = d.planner.filter((p) => repeatsOn(p.date, p.repeat, t));
  const avgs = subjectAverages(d);

  const add = () => {
    if (!form.title.trim()) return toast('Vul in wat er moet gebeuren.', 'fout');
    update((dd) => {
      dd.school.push({ id: uid(), kind: tab, subject: form.subject, title: form.title.trim(), date: form.date, done: false });
    });
    setForm({ ...form, title: '' });
    toast(tab === 'toets' ? 'Toets toegevoegd' : 'Huiswerk toegevoegd');
  };

  const makePlan = () => {
    const tests = d.school.filter((s) => s.kind === 'toets' && !s.done && s.date > t);
    const all = tests.flatMap((x, i) => studyPlan(x.subject, x.title, t, x.date, ['18:30', '19:30', '20:30'][i % 3]));
    const hw = d.school
      .filter((s) => s.kind === 'huiswerk' && !s.done && s.date > t)
      .map((s) => ({ date: addDays(s.date, -1) < t ? t : addDays(s.date, -1), start: '16:30', end: '17:15', subject: s.subject, what: s.title }));
    const res = [...hw, ...all].sort((a, b) => (a.date === b.date ? (a.start < b.start ? -1 : 1) : a.date < b.date ? -1 : 1));
    if (!res.length) return toast('Geen toetsen of huiswerk om te plannen.', 'info');
    setPlan(res);
  };

  return (
    <>
      <PageHead
        title="School"
        crumb="School"
        actions={
          <button className="btn primary" onClick={makePlan}>
            <Sparkles size={16} /> Maak studieplanning
          </button>
        }
      />
      {plan && (
        <div style={{ marginBottom: 16 }}>
          <AiBox label="Studieplanning (op je Mac)">
            <ul className="list">
              {plan.map((p, i) => (
                <li key={i}>
                  <span className="pill">{relDay(p.date)} {p.start}</span>
                  <span>
                    <b>{p.subject}</b> · {p.what}
                  </span>
                </li>
              ))}
            </ul>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn sm ghost" onClick={() => setPlan(null)}>Sluiten</button>
              <button
                className="btn sm primary"
                onClick={() => {
                  update((dd) => {
                    for (const p of plan) dd.planner.push({ id: uid(), ...p, repeat: 'none', evaluations: {} });
                  });
                  toast(`${plan.length} sessies in je planner gezet`);
                  setPlan(null);
                }}
              >
                In planner zetten
              </button>
            </div>
          </AiBox>
        </div>
      )}
      <div className="dash">
        <Card
          className="span2"
          title={
            <span className="seg" style={{ display: 'inline-flex' }}>
              <button className={tab === 'huiswerk' ? 'on' : ''} onClick={() => setTab('huiswerk')}>Huiswerk</button>
              <button className={tab === 'toets' ? 'on' : ''} onClick={() => setTab('toets')}>Toetsen</button>
            </span>
          }
          actions={
            <label className="check small">
              <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Afgevinkt tonen
            </label>
          }
        >
          <div className="grid3" style={{ gridTemplateColumns: '170px 1fr 160px auto', marginBottom: 12 }}>
            <select className="select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} aria-label="Vak">
              {SUBJECTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <input className="input" placeholder={tab === 'toets' ? 'Bijv. proefwerk hoofdstuk 4' : 'Bijv. opgaven 3.1 t/m 3.6'} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} />
            <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} aria-label="Datum" />
            <button className="btn primary" onClick={add}>
              <Plus size={16} />
            </button>
          </div>
          <ul className="list">
            {items.map((s) => (
              <li key={s.id}>
                <input
                  type="checkbox"
                  checked={s.done}
                  onChange={() => update((dd) => {
                    const x = dd.school.find((y) => y.id === s.id);
                    if (x) x.done = !x.done;
                  })}
                  aria-label="Afvinken"
                />
                <span className={`pill ${s.kind === 'toets' ? 'orange' : ''}`}>{s.subject}</span>
                <span style={{ flex: 1, textDecoration: s.done ? 'line-through' : undefined }}>{s.title}</span>
                <span className={`small ${s.date < t && !s.done ? '' : 'muted'}`} style={{ color: s.date < t && !s.done ? 'var(--red)' : undefined }}>
                  {relDay(s.date)} · {fmtDayMonth(s.date)}
                </span>
                <button
                  className="btn sm icon ghost danger"
                  aria-label="Verwijderen"
                  onClick={() => update((dd) => {
                    dd.school = dd.school.filter((x) => x.id !== s.id);
                  })}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
          {!items.length && <Empty text={tab === 'toets' ? 'Geen toetsen gepland.' : 'Geen huiswerk. Lekker!'} />}
        </Card>
        <Card title={`Lessen ${relDay(day)}`} foot={<a href="#/agenda">agenda openen</a>}>
          <ul className="list">
            {lessons.map((o) => (
              <li key={o.key}>
                <span className="pill solid">{o.lesLabel}</span>
                <span style={{ flex: 1, textDecoration: o.cancelled ? 'line-through' : undefined }}>{o.appt.title}</span>
                <span className="small muted">{o.start} · {o.appt.location}</span>
                {d.school.some((s) => s.date === o.date && s.subject === o.appt.subject) && <BookOpen size={14} color="var(--blue)" />}
              </li>
            ))}
          </ul>
          {!lessons.length && <Empty text="Geen lessen." />}
        </Card>
        <Card title="Mijn planning vandaag" foot={<a href="#/planner">naar Planner</a>}>
          <ul className="list">
            {planning.map((p) => (
              <li key={p.id}>
                <span className="pill green">{p.start}</span>
                <span>
                  <b>{p.subject}</b> · {p.what}
                </span>
              </li>
            ))}
          </ul>
          {!planning.length && <Empty text="Nog niets gepland." action="Naar Planner" onAction={() => go('planner')} />}
        </Card>
        <Card title="Gemiddelde per vak" className="span2" foot={<a href="#/cijfers/overzicht">cijferoverzicht</a>}>
          <div className="grid3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
            {avgs.map((a) => (
              <div key={a.subject} className="row" style={{ justifyContent: 'space-between', padding: '8px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.6)', border: '1px solid var(--line)' }}>
                <span>{a.subject}</span>
                <GradeCell value={a.avg} />
              </div>
            ))}
          </div>
          {!avgs.length && <Empty text="Nog geen cijfers." />}
        </Card>
      </div>
    </>
  );
}
