import { useState } from 'react';
import { BookOpen, CalendarPlus, ChevronLeft, ChevronRight, Paperclip, Pencil } from 'lucide-react';
import EventModal from '../components/EventModal';
import { AiBox, Card, Empty, go, PageHead } from '../components/ui';
import { briefing, planDay, planToSessions, Suggestion } from '../lib/ai';
import { deadlinesOn, nextSchoolDay, Occ, occurrences, openVerantwoordingen } from '../lib/agenda';
import { addDays, capital, DAYS_LONG, diffDays, fmtDayMonth, fmtDM, fmtLong, grade, relDay, shortTime, startOfWeek, today, weekday } from '../lib/dates';
import { setUi, toast, update, useData } from '../lib/store';

const TILES: [string, string][] = [
  ['rooster', 'Vandaag'],
  ['briefing', 'Mededelingen'],
  ['cijfers', 'Laatste cijfers'],
  ['afspraken', 'Afspraken en taken'],
  ['school', 'Huiswerk en toetsen'],
  ['notificaties', 'Notificaties'],
];

export default function Vandaag() {
  const d = useData();
  const t = today();
  const [edit, setEdit] = useState(false);
  const [occ, setOcc] = useState<Occ | null>(null);
  const [brief, setBrief] = useState<string | null>(null);
  const [plan, setPlan] = useState<Suggestion[] | null>(null);
  const [weekList, setWeekList] = useState(false);
  const hidden = d.settings.hiddenTiles ?? [];
  const show = (id: string) => !hidden.includes(id);
  const day = nextSchoolDay(d, t);
  const lessons = occurrences(d, day, day).filter((o) => o.appt.isLesson);
  const appts = occurrences(d, t, t).filter((o) => !o.appt.isLesson);
  const myTasks = d.tasks.filter((x) => !x.done && (x.myDay === t || x.deadline === t || (x.deadline && x.deadline < t)));
  const school = d.school.filter((s) => !s.done && s.date >= t && diffDays(t, s.date) <= 7).sort((a, b) => (a.date < b.date ? -1 : 1));
  const recent = [...d.grades].sort((a, b) => (a.date < b.date ? 1 : -1));
  const latest = recent[0];
  const weekGrades = recent.filter((g) => g.date >= startOfWeek(t));
  const thisWeek = weekGrades.length;
  const cancelled = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => occurrences(d, addDays(t, i), addDays(t, i)).filter((o) => o.appt.isLesson && o.cancelled));
  const briefText = brief ?? briefing(d);
  const notices = (briefText.trim() ? 1 : 0) + cancelled.length;
  const gradesToday = d.grades.filter((g) => g.date === t).length;
  const open = openVerantwoordingen(d);
  const deadlines = [0, 1, 2].flatMap((i) => deadlinesOn(d, addDays(t, i))).filter((x) => !x.done);

  const toggleTile = (id: string) =>
    update((dd) => {
      const h = dd.settings.hiddenTiles ?? [];
      dd.settings.hiddenTiles = h.includes(id) ? h.filter((x) => x !== id) : [...h, id];
    });

  const acceptPlan = () => {
    if (!plan) return;
    update((dd) => {
      dd.planner.push(...planToSessions(plan, t));
    });
    toast(`${plan.length} blokken in je planner gezet`);
    setPlan(null);
  };

  const title = `${capital(DAYS_LONG[weekday(t)])}, ${fmtLong(t).split(' ').slice(1).join(' ')}`;

  return (
    <>
      <PageHead
        title={title}
        actions={
          <button className={`btn ${edit ? 'primary' : 'outline'}`} onClick={() => setEdit(!edit)}>
            <Pencil size={16} /> {edit ? 'Klaar' : 'Pas schermindeling aan'}
          </button>
        }
      />
      {edit && (
        <Card className="" bodyClass="card-body">
          <div className="row">
            <span className="muted">Tegels tonen:</span>
            {TILES.map(([id, label]) => (
              <label key={id} className="check">
                <input type="checkbox" checked={show(id)} onChange={() => toggleTile(id)} /> {label}
              </label>
            ))}
          </div>
        </Card>
      )}
      <div className="dash" style={{ marginTop: edit ? 16 : 0 }}>
        {show('rooster') && (
          <Card
            title="Vandaag"
            className="tile-tall"
            foot={<a href="#/agenda">agenda openen</a>}
            bodyClass="tile-scroll"
          >
            <div className="day-head">
              {fmtDayMonth(day)} ({DAYS_LONG[weekday(day)]})
            </div>
            {lessons.length ? (
              <div style={{ paddingRight: 10 }}>
                {lessons.map((o) => {
                  const hw = d.school.filter((s) => s.date === o.date && s.subject === (o.appt.subject ?? o.appt.title));
                  return (
                    <div className="lesson-row" key={o.key}>
                      <div className="lesson-num">{o.lesNr ?? ''}</div>
                      <button className={`lesson ${o.cancelled ? 'cancelled' : ''}`} onClick={() => setOcc(o)}>
                        <div className="t">{o.appt.title}</div>
                        <div className="m">
                          {shortTime(o.start)} - {shortTime(o.end)}
                          {o.appt.location ? ` • ${o.appt.location}` : ''}
                        </div>
                        <span className="tags">
                          {o.appt.note && <Paperclip size={17} color="#333" />}
                          {hw.length > 0 && (
                            <span className={`hw-pill ${hw.some((h) => h.kind === 'toets') ? 'toets' : ''}`}>
                              <BookOpen size={12} /> {hw.some((h) => h.kind === 'toets') ? 'Toets' : 'Huiswerk'}
                            </span>
                          )}
                          {o.cancelled && <span className="pill red">Vervalt</span>}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty text="Geen lessen gevonden." action="Rooster bekijken" onAction={() => go('agenda')} />
            )}
          </Card>
        )}
        {show('briefing') && (
          <Card
            title={<span className={notices ? '' : 'tile-title-empty'}>Mededelingen ({notices})</span>}
            className="tile-tall"
            bodyClass="tile-scroll"
            foot={
              <>
                <button className="linkbtn" onClick={() => setBrief(briefing(d))}>vernieuwen</button>
                <button className="linkbtn" onClick={() => setPlan(planDay(d, t))}>plan mijn dag</button>
              </>
            }
          >
            <ul className="notice-list">
              {cancelled.map((o) => (
                <li key={o.key} onClick={() => setOcc(o)}>
                  <b>{o.appt.title} vervalt</b>
                  <span>{relDay(o.date)} · {shortTime(o.start)} - {shortTime(o.end)}</span>
                </li>
              ))}
              {briefText.trim() && (
                <li className="static">
                  <b>Dagbriefing</b>
                  <span style={{ whiteSpace: 'pre-wrap' }}>{briefText}</span>
                </li>
              )}
            </ul>
            {plan && (
              <div style={{ margin: '4px 12px 12px' }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Voorstel voor vandaag</div>
                {plan.length ? (
                  <ul className="list">
                    {plan.map((p, i) => (
                      <li key={i}>
                        <span className="pill">{p.start}–{p.end}</span>
                        <span>
                          <b>{p.subject}</b> · {p.what}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">Er is niets dat vandaag ingepland hoeft te worden.</p>
                )}
                <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
                  <button className="btn sm ghost" onClick={() => setPlan(null)}>Annuleren</button>
                  {plan.length > 0 && (
                    <button className="btn sm primary" onClick={acceptPlan}>
                      <CalendarPlus size={14} /> In planner zetten
                    </button>
                  )}
                </div>
              </div>
            )}
          </Card>
        )}
        {show('cijfers') && (
          <Card
            title={
              weekList ? (
                <button className="tile-back" onClick={() => setWeekList(false)}>
                  <ChevronLeft size={22} /> Cijfers van deze week
                </button>
              ) : (
                'Laatste cijfers'
              )
            }
            className="tile-tall"
            foot={<a href="#/cijfers/overzicht">periodeoverzicht</a>}
            bodyClass="tile-scroll"
          >
            {weekList ? (
              weekGrades.length ? (
                <ul className="week-grades">
                  {weekGrades.map((g) => (
                    <li key={g.id} onClick={() => go('cijfers')}>
                      <div>
                        <b>{g.subject}</b>
                        <span>{fmtDM(g.date)}</span>
                      </div>
                      <b className="v">{grade(g.value)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty-i">geen cijfers deze week</div>
              )
            ) : latest ? (
              <div style={{ display: 'flex', alignItems: 'stretch', padding: '8px 0 0 7px', borderBottom: '1px solid var(--m-border-2)' }}>
                <button className="grade-tile" style={{ border: 0, marginBottom: 8 }} onClick={() => go('cijfers')}>
                  <div>
                    <b>{grade(latest.value)}</b>
                    <small>{latest.subject}</small>
                  </div>
                </button>
                <div className="grade-side" style={{ flex: 1, minWidth: 0 }}>
                  <div className="muted-i">{gradesToday} vandaag</div>
                  <button onClick={() => setWeekList(true)} style={{ borderBottom: 0 }}>
                    <span style={{ flex: 1 }}>{thisWeek} deze week</span>
                    <span style={{ fontSize: 11 }}>▶</span>
                  </button>
                </div>
              </div>
            ) : (
              <Empty text="Nog geen cijfers." action="Cijfer toevoegen" onAction={() => go('cijfers')} />
            )}
          </Card>
        )}
        {show('notificaties') && (
          <Card title="Notificaties" bodyClass="">
            <ul className="list">
              {open.length > 0 && (
                <li style={{ cursor: 'pointer' }} onClick={() => go('agenda/verantwoorden')}>
                  <span className="pill orange">{open.length}</span>
                  <span style={{ flex: 1 }}>{open.length === 1 ? 'les nog niet verantwoord' : 'lessen nog niet verantwoord'}</span>
                  <ChevronRight size={16} />
                </li>
              )}
              {deadlines.map((x) => (
                <li key={x.id}>
                  <span className="pill gray">{x.kind}</span>
                  <span style={{ flex: 1 }}>{x.label}</span>
                  <span className="small muted">{relDay(x.date)}</span>
                </li>
              ))}
            </ul>
            {!open.length && !deadlines.length && <div className="empty-i">geen activiteiten waarop nog ingeschreven moet of kan worden</div>}
          </Card>
        )}
        {show('afspraken') && (
          <Card title="Afspraken en taken" actions={<button className="btn sm" onClick={() => setUi({ quickAdd: true })}>Snel toevoegen ⌘K</button>}>
            <ul className="list">
              {appts.map((o) => (
                <li key={o.key} style={{ cursor: 'pointer' }} onClick={() => setOcc(o)}>
                  <span className="pill" style={{ background: `${o.cal?.color ?? '#1f97f9'}22`, color: o.cal?.color }}>{o.start}</span>
                  <span style={{ flex: 1, textDecoration: o.cancelled ? 'line-through' : undefined }}>{o.appt.title}</span>
                  <span className="small muted">{o.cal?.name}</span>
                </li>
              ))}
              {myTasks.map((x) => (
                <li key={x.id}>
                  <button
                    className={`circle ${x.done ? 'on' : ''}`}
                    aria-label="Afvinken"
                    onClick={() => update((dd) => {
                      const y = dd.tasks.find((z) => z.id === x.id);
                      if (y) {
                        y.done = true;
                        y.doneAt = t;
                      }
                    })}
                  />
                  <span style={{ flex: 1 }}>{x.title}</span>
                  {x.deadline && <span className={`pill ${x.deadline < t ? 'red' : 'orange'}`}>{relDay(x.deadline)}</span>}
                </li>
              ))}
            </ul>
            {!appts.length && !myTasks.length && <Empty text="Niets meer voor vandaag." action="Iets toevoegen" onAction={() => setUi({ quickAdd: true })} />}
          </Card>
        )}
        {show('school') && (
          <Card title="Huiswerk en toetsen" foot={<a href="#/school">naar School</a>}>
            <ul className="list">
              {school.map((s) => (
                <li key={s.id}>
                  <input
                    type="checkbox"
                    checked={s.done}
                    onChange={() => update((dd) => {
                      const y = dd.school.find((z) => z.id === s.id);
                      if (y) y.done = !y.done;
                    })}
                  />
                  <span className={`pill ${s.kind === 'toets' ? 'orange' : ''}`}>{s.kind === 'toets' ? 'Toets' : 'Huiswerk'}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b>{s.subject}</b> · {s.title}
                  </span>
                  <span className="small muted">{relDay(s.date)}</span>
                </li>
              ))}
            </ul>
            {!school.length && <Empty text="Geen huiswerk of toetsen deze week." action="Toevoegen" onAction={() => go('school')} />}
          </Card>
        )}
      </div>
      {occ && <EventModal occ={occ} onClose={() => setOcc(null)} />}
    </>
  );
}
