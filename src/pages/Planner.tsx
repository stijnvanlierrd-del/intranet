import { useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ClipboardCheck, Plus, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { AiBox, Card, Empty, Field, Modal, PageHead, Stars, WriteArea } from '../components/ui';
import { planDay, studyPlan } from '../lib/ai';
import { repeatsOn } from '../lib/agenda';
import { addDays, capital, fmtLong, nowTime, relDay, toMin, today, uid } from '../lib/dates';
import { SUBJECTS, subjectColor } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { Evaluation, PlannerSession, Repeat, REPEAT_LABEL } from '../lib/types';

function Evaluate({ s, date, onClose }: { s: PlannerSession; date: string; onClose: () => void }) {
  const [ev, setEv] = useState<Evaluation>(s.evaluations[date] ?? { rating: 3, done: s.what, todo: '' });
  const [carry, setCarry] = useState(true);
  const save = () => {
    update((d) => {
      const x = d.planner.find((p) => p.id === s.id);
      if (!x) return;
      x.evaluations[date] = { ...ev, carried: carry && !!ev.todo.trim() };
      if (carry && ev.todo.trim()) {
        d.planner.push({ id: uid(), date: addDays(date, 1), start: s.start, end: s.end, subject: s.subject, what: ev.todo.trim(), repeat: 'none', evaluations: {} });
      }
    });
    toast(carry && ev.todo.trim() ? 'Geëvalueerd en doorgezet naar morgen' : 'Geëvalueerd');
    onClose();
  };
  return (
    <Modal
      title={`Hoe ging ${s.subject}?`}
      onClose={onClose}
      foot={
        <button className="btn primary" onClick={save}>
          Opslaan
        </button>
      }
    >
      <Field label="Hoe ging het?">
        <Stars value={ev.rating} onChange={(n) => setEv({ ...ev, rating: n })} />
      </Field>
      <Field label="Wat heb je gedaan?">
        <WriteArea value={ev.done} onChange={(v) => setEv({ ...ev, done: v })} rows={2} />
      </Field>
      <Field label="Wat moet nog?">
        <WriteArea value={ev.todo} onChange={(v) => setEv({ ...ev, todo: v })} rows={2} />
      </Field>
      <label className="check">
        <input type="checkbox" checked={carry} onChange={(e) => setCarry(e.target.checked)} /> Wat nog moet doorzetten naar morgen ({s.start})
      </label>
    </Modal>
  );
}

export default function Planner() {
  const d = useData();
  const [date, setDate] = useState(today());
  const [form, setForm] = useState({ subject: 'Wiskunde', start: '19:00', end: '19:45', what: '', repeat: 'none' as Repeat });
  const [evalFor, setEvalFor] = useState<PlannerSession | null>(null);
  const [testId, setTestId] = useState('');
  const [custom, setCustom] = useState({ subject: 'Wiskunde', date: addDays(today(), 7), topic: '', start: '19:00' });
  const [preview, setPreview] = useState<{ date: string; start: string; end: string; subject: string; what: string }[] | null>(null);

  const sessions = d.planner.filter((p) => repeatsOn(p.date, p.repeat, date)).sort((a, b) => toMin(a.start) - toMin(b.start));
  const tests = d.school.filter((s) => s.kind === 'toets' && !s.done && s.date > today()).sort((a, b) => (a.date < b.date ? -1 : 1));
  const isPast = (s: PlannerSession) => date < today() || (date === today() && toMin(s.end) <= toMin(nowTime()));

  const add = () => {
    if (!form.what.trim()) return toast('Vul in wat je gaat doen.', 'fout');
    if (form.end <= form.start) return toast('De eindtijd moet na de begintijd liggen.', 'fout');
    update((dd) => {
      dd.planner.push({ id: uid(), date, ...form, what: form.what.trim(), evaluations: {} });
    });
    setForm({ ...form, what: '' });
    toast('Leersessie gepland (ook zichtbaar in de agenda Schoolplanner)');
  };

  const makePlan = () => {
    if (testId) {
      const t = d.school.find((s) => s.id === testId);
      if (!t) return;
      setPreview(studyPlan(t.subject, t.title, today(), t.date, custom.start));
    } else {
      if (custom.date <= today()) return toast('Kies een toetsdatum in de toekomst.', 'fout');
      setPreview(studyPlan(custom.subject, custom.topic, today(), custom.date, custom.start));
    }
  };

  const acceptPlan = () => {
    if (!preview) return;
    update((dd) => {
      for (const p of preview) dd.planner.push({ id: uid(), date: p.date, start: p.start, end: p.end, subject: p.subject, what: p.what, repeat: 'none', evaluations: {} });
    });
    toast(`${preview.length} leersessies ingepland`);
    setPreview(null);
  };

  const suggest = () => {
    const s = planDay(d, date);
    if (!s.length) return toast('Geen huiswerk, toetsen of taken om in te plannen.', 'info');
    update((dd) => {
      for (const x of s) dd.planner.push({ id: uid(), date, start: x.start, end: x.end, subject: x.subject, what: x.what, repeat: 'none', evaluations: {} });
    });
    toast(`${s.length} blokken voorgesteld en ingepland`);
  };

  return (
    <>
      <PageHead
        title="Planner"
        crumb="Planner"
        actions={
          <button className="btn primary" onClick={suggest}>
            <Wand2 size={16} /> Plan mijn dag
          </button>
        }
      />
      <div className="split right">
        <div className="stack">
          <Card
            title={capital(relDay(date))}
            sub={fmtLong(date)}
            actions={
              <>
                <button className="btn sm icon" aria-label="Vorige dag" onClick={() => setDate(addDays(date, -1))}>
                  <ChevronLeft size={16} />
                </button>
                <button className="btn sm" onClick={() => setDate(today())}>Vandaag</button>
                <button className="btn sm icon" aria-label="Volgende dag" onClick={() => setDate(addDays(date, 1))}>
                  <ChevronRight size={16} />
                </button>
              </>
            }
          >
            {sessions.map((s) => {
              const ev = s.evaluations[date];
              return (
                <div key={s.id} className="task" style={{ borderLeft: `5px solid ${subjectColor(s.subject)}` }}>
                  <span className="pill">{s.start}–{s.end}</span>
                  <div className="tt">
                    <div>
                      <b>{s.subject}</b> · {s.what}
                    </div>
                    <div className="sub">
                      {s.repeat !== 'none' && `${REPEAT_LABEL[s.repeat]} · `}
                      {ev ? `Geëvalueerd ${'★'.repeat(ev.rating)}${ev.todo ? ` · nog: ${ev.todo}` : ''}${ev.carried ? ' · doorgezet' : ''}` : isPast(s) ? 'Afgelopen, nog niet geëvalueerd' : 'Gepland'}
                    </div>
                  </div>
                  {isPast(s) && (
                    <button className={`btn sm ${ev ? '' : 'primary'}`} onClick={() => setEvalFor(s)}>
                      <ClipboardCheck size={14} /> {ev ? 'Aanpassen' : 'Evalueren'}
                    </button>
                  )}
                  <button
                    className="btn sm icon ghost danger"
                    aria-label="Verwijderen"
                    onClick={() => update((dd) => {
                      dd.planner = dd.planner.filter((p) => p.id !== s.id);
                    })}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
            {!sessions.length && <Empty text="Nog geen leersessies op deze dag." action="Plan mijn dag" onAction={suggest} />}
          </Card>
          <Card title="Leersessie toevoegen">
            <div className="grid3">
              <Field label="Vak">
                <select className="select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                  {[...SUBJECTS, 'Taak', 'Overig'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Van">
                <input className="input" type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
              </Field>
              <Field label="Tot">
                <input className="input" type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
              </Field>
            </div>
            <div className="grid2" style={{ marginTop: 12 }}>
              <Field label="Wat ga je doen?">
                <input className="input" value={form.what} onChange={(e) => setForm({ ...form, what: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Bijv. paragraaf 3.2 oefenen" />
              </Field>
              <Field label="Herhalen">
                <select className="select" value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value as Repeat })}>
                  {(Object.keys(REPEAT_LABEL) as Repeat[]).map((r) => (
                    <option key={r} value={r}>{REPEAT_LABEL[r]}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
              <button className="btn primary" onClick={add}>
                <Plus size={16} /> Toevoegen
              </button>
            </div>
          </Card>
        </div>
        <Card title="Leerplan tot een toets" sub="De AI verdeelt de stof over de dagen tot je toets">
          <div className="stack" style={{ gap: 12 }}>
            <Field label="Toets">
              <select className="select" value={testId} onChange={(e) => setTestId(e.target.value)}>
                <option value="">Zelf invullen…</option>
                {tests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.subject}: {t.title} ({relDay(t.date)})
                  </option>
                ))}
              </select>
            </Field>
            {!testId && (
              <>
                <div className="grid2">
                  <Field label="Vak">
                    <select className="select" value={custom.subject} onChange={(e) => setCustom({ ...custom, subject: e.target.value })}>
                      {SUBJECTS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Toetsdatum">
                    <input className="input" type="date" value={custom.date} onChange={(e) => setCustom({ ...custom, date: e.target.value })} />
                  </Field>
                </div>
                <Field label="Stof">
                  <input className="input" value={custom.topic} onChange={(e) => setCustom({ ...custom, topic: e.target.value })} placeholder="Bijv. hoofdstuk 3 en 4" />
                </Field>
              </>
            )}
            <Field label="Begintijd per dag">
              <input className="input" type="time" value={custom.start} onChange={(e) => setCustom({ ...custom, start: e.target.value })} />
            </Field>
            <button className="btn primary" onClick={makePlan}>
              <Sparkles size={16} /> Maak leerplan
            </button>
            {preview && (
              <AiBox label="Voorstel">
                <ul className="list">
                  {preview.map((p, i) => (
                    <li key={i} style={{ alignItems: 'flex-start' }}>
                      <span className="pill">{relDay(p.date)}</span>
                      <span className="small">
                        {p.start} · {p.what}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
                  <button className="btn sm ghost" onClick={() => setPreview(null)}>Annuleren</button>
                  <button className="btn sm primary" onClick={acceptPlan}>
                    In planner zetten <ArrowRight size={14} />
                  </button>
                </div>
              </AiBox>
            )}
          </div>
        </Card>
      </div>
      {evalFor && <Evaluate s={evalFor} date={date} onClose={() => setEvalFor(null)} />}
    </>
  );
}
