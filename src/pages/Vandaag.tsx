import { useState } from 'react';
import { BookOpen, CalendarPlus, ChevronRight, Clock, MapPin, Paperclip, Pencil, Plus } from 'lucide-react';
import EventModal from '../components/EventModal';
import { Empty, go, PageHead } from '../components/ui';
import { briefing, planDay, planToSessions, Suggestion } from '../lib/ai';
import { deadlinesOn, nextSchoolDay, Occ, occurrences, openVerantwoordingen } from '../lib/agenda';
import { addDays, capital, DAYS_LONG, diffDays, fmtDayMonth, fmtDM, fmtLong, grade, greeting, isoWeek, nowTime, relDay, shortTime, startOfWeek, toMin, today, weekday } from '../lib/dates';
import { setUi, toast, update, useData } from '../lib/store';

const TILES: [string, string][] = [
  ['rooster', 'Rooster'],
  ['briefing', 'Mededelingen'],
  ['afspraken', 'Afspraken en taken'],
  ['school', 'Huiswerk en toetsen'],
  ['cijfers', 'Laatste cijfers'],
  ['notificaties', 'Notificaties'],
];

function Panel({ title, count, link, children, actions }: { title: string; count?: number; link?: [string, string]; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="h-panel">
      <header>
        <h2>
          {title}
          {count !== undefined && <span className="h-count">{count}</span>}
        </h2>
        {actions}
        {link && (
          <a href={link[0]} className="h-link">
            {link[1]} <ChevronRight size={14} />
          </a>
        )}
      </header>
      <div className="h-body">{children}</div>
    </section>
  );
}

export default function Vandaag() {
  const d = useData();
  const t = today();
  const now = toMin(nowTime());
  const [edit, setEdit] = useState(false);
  const [occ, setOcc] = useState<Occ | null>(null);
  const [brief, setBrief] = useState<string | null>(null);
  const [plan, setPlan] = useState<Suggestion[] | null>(null);
  const hidden = d.settings.hiddenTiles ?? [];
  const show = (id: string) => !hidden.includes(id);
  const day = nextSchoolDay(d, t);
  const isToday = day === t;
  const lessons = occurrences(d, day, day).filter((o) => o.appt.isLesson);
  const appts = occurrences(d, t, t).filter((o) => !o.appt.isLesson);
  const myTasks = d.tasks.filter((x) => !x.done && (x.myDay === t || x.deadline === t || (x.deadline && x.deadline < t)));
  const school = d.school.filter((s) => !s.done && s.date >= t && diffDays(t, s.date) <= 7).sort((a, b) => (a.date < b.date ? -1 : 1));
  const recent = [...d.grades].sort((a, b) => (a.date < b.date ? 1 : -1));
  const weekGrades = recent.filter((g) => g.date >= startOfWeek(t));
  const cancelled = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => occurrences(d, addDays(t, i), addDays(t, i)).filter((o) => o.appt.isLesson && o.cancelled));
  const briefText = brief ?? briefing(d);
  const open = openVerantwoordingen(d);
  const deadlines = [0, 1, 2].flatMap((i) => deadlinesOn(d, addDays(t, i))).filter((x) => !x.done);
  const active = lessons.filter((o) => !o.cancelled);
  const current = isToday ? active.find((o) => toMin(o.start) <= now && now < toMin(o.end)) : undefined;
  const next = isToday ? active.find((o) => toMin(o.start) > now) : active[0];
  const toets = school.filter((s) => s.kind === 'toets').length;
  const firstName = (d.settings.name || '').split(' ')[0];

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

  const finishTask = (id: string) =>
    update((dd) => {
      const y = dd.tasks.find((z) => z.id === id);
      if (y) {
        y.done = true;
        y.doneAt = t;
      }
    });

  const title = `${capital(DAYS_LONG[weekday(t)])} ${fmtLong(t).split(' ').slice(1).join(' ')}`;
  const focus = current ?? next;

  return (
    <div className="home">
      <PageHead
        title="Vandaag"
        actions={
          <button className={`btn ${edit ? 'primary' : 'outline'}`} onClick={() => setEdit(!edit)}>
            <Pencil size={16} /> {edit ? 'Klaar' : 'Indeling'}
          </button>
        }
      />

      <div className="h-hero">
        <div className="h-hello">
          <span className="h-date">{title} · week {isoWeek(t)}</span>
          <h2>
            {greeting()}
            {firstName ? `, ${firstName}` : ''}
          </h2>
          {focus ? (
            <button className="h-focus" onClick={() => setOcc(focus)}>
              <span className="h-focus-tag">{current ? 'Nu' : isToday ? 'Straks' : relDay(day)}</span>
              <b>{focus.appt.title}</b>
              <span>
                <Clock size={13} /> {shortTime(focus.start)} - {shortTime(focus.end)}
              </span>
              {focus.appt.location && (
                <span>
                  <MapPin size={13} /> {focus.appt.location}
                </span>
              )}
            </button>
          ) : (
            <p className="h-free">Geen lessen meer vandaag.</p>
          )}
        </div>
        <div className="h-stats">
          <button onClick={() => go('agenda')}>
            <b>{active.length}</b>
            <span>lessen {isToday ? 'vandaag' : relDay(day).toLowerCase()}</span>
          </button>
          <button onClick={() => go('todo')}>
            <b>{myTasks.length}</b>
            <span>open taken</span>
          </button>
          <button onClick={() => go('school')}>
            <b>{school.length}</b>
            <span>{toets ? `huiswerk · ${toets} toets` : 'huiswerk deze week'}</span>
          </button>
          <button onClick={() => go('cijfers')}>
            <b>{weekGrades.length}</b>
            <span>cijfers deze week</span>
          </button>
        </div>
      </div>

      {edit && (
        <div className="h-edit">
          <span>Tonen:</span>
          {TILES.map(([id, label]) => (
            <label key={id} className="check">
              <input type="checkbox" checked={show(id)} onChange={() => toggleTile(id)} /> {label}
            </label>
          ))}
        </div>
      )}

      <div className="h-grid">
        <div className="h-col">
          {show('rooster') && (
            <Panel title={isToday ? 'Rooster' : `Rooster ${fmtDayMonth(day)}`} link={['#/agenda', 'Agenda']}>
              {lessons.length ? (
                <ol className="h-timeline">
                  {lessons.map((o) => {
                    const hw = d.school.filter((s) => s.date === o.date && s.subject === (o.appt.subject ?? o.appt.title));
                    const past = isToday && toMin(o.end) <= now;
                    const isNow = o === current;
                    return (
                      <li key={o.key} className={`${past ? 'past' : ''} ${isNow ? 'now' : ''} ${o.cancelled ? 'cancelled' : ''}`}>
                        <span className="h-time">{shortTime(o.start)}</span>
                        <span className="h-nr">{o.lesLabel ?? ''}</span>
                        <button onClick={() => setOcc(o)}>
                          <b>{o.appt.title}</b>
                          <span className="h-meta">
                            {shortTime(o.start)} - {shortTime(o.end)}
                            {o.appt.location ? ` · ${o.appt.location}` : ''}
                          </span>
                          <span className="h-tags">
                            {o.appt.note && <Paperclip size={14} />}
                            {hw.length > 0 && (
                              <span className="h-tag">
                                <BookOpen size={11} /> {hw.some((h) => h.kind === 'toets') ? 'Toets' : 'Huiswerk'}
                              </span>
                            )}
                            {o.cancelled && <span className="h-tag red">Vervalt</span>}
                            {isNow && <span className="h-tag solid">Nu</span>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                d.calendars.find((c) => c.id === 'rooster')?.url ? (
                  <Empty text="Geen lessen gevonden." action="Rooster bekijken" onAction={() => go('agenda')} />
                ) : (
                  <Empty text="Nog geen rooster gekoppeld. Plak de ics-link van je rooster in Instellingen." action="Rooster koppelen" onAction={() => go('instellingen/rooster')} />
                )
              )}
            </Panel>
          )}

          {show('school') && (
            <Panel title="Huiswerk en toetsen" count={school.length} link={['#/school', 'School']}>
              {school.length ? (
                <ul className="h-list">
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
                      <span className="h-grow">
                        <b>{s.subject}</b> {s.title}
                      </span>
                      {s.kind === 'toets' && <span className="h-tag">Toets</span>}
                      <span className="h-when">{relDay(s.date)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty text="Geen huiswerk of toetsen deze week." action="Toevoegen" onAction={() => go('school')} />
              )}
            </Panel>
          )}
        </div>

        <div className="h-col">
          {show('afspraken') && (
            <Panel
              title="Taken en afspraken"
              count={appts.length + myTasks.length}
              actions={
                <button className="h-add" onClick={() => setUi({ quickAdd: true })} aria-label="Snel toevoegen">
                  <Plus size={16} />
                </button>
              }
            >
              {appts.length || myTasks.length ? (
                <ul className="h-list">
                  {appts.map((o) => (
                    <li key={o.key} className="click" onClick={() => setOcc(o)}>
                      <span className="h-clock">{o.start}</span>
                      <span className="h-grow" style={{ textDecoration: o.cancelled ? 'line-through' : undefined }}>{o.appt.title}</span>
                      <span className="h-when">{o.cal?.name}</span>
                    </li>
                  ))}
                  {myTasks.map((x) => (
                    <li key={x.id}>
                      <button className="circle" aria-label="Afvinken" onClick={() => finishTask(x.id)} />
                      <span className="h-grow">{x.title}</span>
                      {x.deadline && <span className={`h-when ${x.deadline < t ? 'late' : ''}`}>{relDay(x.deadline)}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty text="Niets meer voor vandaag." action="Iets toevoegen" onAction={() => setUi({ quickAdd: true })} />
              )}
            </Panel>
          )}

          {show('notificaties') && (open.length > 0 || deadlines.length > 0) && (
            <Panel title="Openstaand" count={open.length + deadlines.length}>
              <ul className="h-list">
                {open.length > 0 && (
                  <li className="click" onClick={() => go('agenda/verantwoorden')}>
                    <span className="h-clock">{open.length}</span>
                    <span className="h-grow">{open.length === 1 ? 'les nog niet verantwoord' : 'lessen nog niet verantwoord'}</span>
                    <ChevronRight size={15} />
                  </li>
                )}
                {deadlines.map((x) => (
                  <li key={x.id}>
                    <span className="h-tag">{x.kind}</span>
                    <span className="h-grow">{x.label}</span>
                    <span className="h-when">{relDay(x.date)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {show('cijfers') && (
            <Panel title="Laatste cijfers" link={['#/cijfers/overzicht', 'Overzicht']}>
              {recent.length ? (
                <ul className="h-grades">
                  {recent.slice(0, 5).map((g) => (
                    <li key={g.id} onClick={() => go('cijfers')}>
                      <b className={`h-grade ${(g.value ?? 10) < 5.5 ? 'low' : ''}`}>{grade(g.value)}</b>
                      <span className="h-grow">{g.subject}</span>
                      <span className="h-when">{fmtDM(g.date)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty text="Nog geen cijfers." action="Cijfer toevoegen" onAction={() => go('cijfers')} />
              )}
            </Panel>
          )}

          {show('briefing') && (
            <Panel
              title="Mededelingen"
              count={cancelled.length + (briefText.trim() ? 1 : 0)}
              actions={
                <button className="h-textbtn" onClick={() => setPlan(planDay(d, t))}>
                  Plan mijn dag
                </button>
              }
            >
              <ul className="h-list">
                {cancelled.map((o) => (
                  <li key={o.key} className="click" onClick={() => setOcc(o)}>
                    <span className="h-tag red">Vervalt</span>
                    <span className="h-grow">{o.appt.title}</span>
                    <span className="h-when">{relDay(o.date)} {shortTime(o.start)}</span>
                  </li>
                ))}
              </ul>
              {briefText.trim() && (
                <p className="h-brief">
                  {briefText}
                  <button className="h-textbtn" onClick={() => setBrief(briefing(d))}>vernieuwen</button>
                </p>
              )}
              {plan && (
                <div className="h-plan">
                  <b>Voorstel voor vandaag</b>
                  {plan.length ? (
                    <ul className="h-list">
                      {plan.map((p, i) => (
                        <li key={i}>
                          <span className="h-clock">{p.start}</span>
                          <span className="h-grow">
                            <b>{p.subject}</b> {p.what}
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
            </Panel>
          )}
        </div>
      </div>
      {occ && <EventModal occ={occ} onClose={() => setOcc(null)} />}
    </div>
  );
}
