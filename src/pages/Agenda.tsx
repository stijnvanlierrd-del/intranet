import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Link2, Plus, Printer, RefreshCw, SkipForward, Trash2, X } from 'lucide-react';
import EventModal, { VerantwoordForm } from '../components/EventModal';
import { Card, Empty, Field, go, Modal, PageHead, useRoute } from '../components/ui';
import { deadlinesOn, Occ, occurrences, openVerantwoordingen } from '../lib/agenda';
import { addDays, DAYS_SHORT, fmtLong, fromMin, isoWeek, MONTHS, nowTime, parseIso, shortTime, startOfWeek, toMin, today, uid, weekday } from '../lib/dates';
import { fetchIcs, parseIcs } from '../lib/ics';
import { toast, update, useData } from '../lib/store';
import { Settings } from '../lib/types';

type View = Settings['agendaView'];
const PX = 1.4;

function layout(evs: Occ[]): Map<string, { col: number; cols: number }> {
  const res = new Map<string, { col: number; cols: number }>();
  const sorted = [...evs].sort((a, b) => toMin(a.start) - toMin(b.start));
  let cluster: Occ[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const cols: number[] = [];
    const assign = new Map<string, number>();
    for (const e of cluster) {
      let c = cols.findIndex((end) => end <= toMin(e.start));
      if (c < 0) {
        c = cols.length;
        cols.push(0);
      }
      cols[c] = toMin(e.end);
      assign.set(e.key, c);
    }
    for (const e of cluster) res.set(e.key, { col: assign.get(e.key) ?? 0, cols: cols.length });
    cluster = [];
  };
  for (const e of sorted) {
    if (cluster.length && toMin(e.start) >= clusterEnd) flush();
    cluster.push(e);
    clusterEnd = Math.max(clusterEnd, toMin(e.end));
  }
  flush();
  return res;
}

function Calendars({ onClose }: { onClose: () => void }) {
  const d = useData();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [color, setColor] = useState('#13a3b8');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<string | null>(null);

  const subscribe = async (text?: string) => {
    if (!name.trim()) return toast('Geef de agenda een naam.', 'fout');
    setBusy(true);
    try {
      const ics = text ?? (await fetchIcs(url.trim()));
      const id = uid();
      const events = parseIcs(ics, id);
      update((dd) => {
        dd.calendars.push({ id, name: name.trim(), color, visible: true, kind: 'abonnement', url: url.trim() || undefined, lastSync: new Date().toISOString() });
        dd.appointments.push(...events);
      });
      toast(`${events.length} afspraken uit “${name}” gekoppeld`);
      setName('');
      setUrl('');
    } catch (e) {
      toast(e instanceof Error && !/fetch/i.test(e.message) ? e.message : 'Deze link kan de browser niet ophalen (de agenda staat dat niet toe). Download het .ics-bestand en kies het hieronder.', 'fout');
    }
    setBusy(false);
  };

  const refresh = async (id: string, link: string) => {
    try {
      const events = parseIcs(await fetchIcs(link), id);
      update((dd) => {
        dd.appointments = [...dd.appointments.filter((a) => a.calendarId !== id), ...events];
        const c = dd.calendars.find((x) => x.id === id);
        if (c) c.lastSync = new Date().toISOString();
      });
      toast('Agenda bijgewerkt');
    } catch {
      toast('Bijwerken lukte niet. Controleer de link.', 'fout');
    }
  };

  return (
    <Modal title="Agenda's" onClose={onClose} wide>
      <ul className="list">
        {d.calendars.map((c) => (
          <li key={c.id}>
            <label className="check" style={{ flex: 1 }}>
              <input
                type="checkbox"
                checked={c.visible}
                onChange={() => update((dd) => {
                  const x = dd.calendars.find((y) => y.id === c.id);
                  if (x) x.visible = !x.visible;
                })}
              />
              <span style={{ width: 12, height: 12, borderRadius: 4, background: c.color, display: 'inline-block' }} />
              {c.name}
            </label>
            <span className="pill gray">{c.kind === 'abonnement' ? 'abonnement' : c.kind === 'planner' ? 'planner' : c.kind}</span>
            <input
              type="color"
              value={c.color}
              aria-label="Kleur"
              onChange={(e) => update((dd) => {
                const x = dd.calendars.find((y) => y.id === c.id);
                if (x) x.color = e.target.value;
              })}
              style={{ width: 30, height: 30, border: 0, background: 'none' }}
            />
            {c.kind === 'abonnement' && c.url && (
              <button className="btn sm icon" aria-label="Bijwerken" onClick={() => void refresh(c.id, c.url ?? '')}>
                <RefreshCw size={14} />
              </button>
            )}
            {(c.kind === 'abonnement' || (c.kind === 'eigen' && c.id !== 'eigen')) && (
              <button
                className="btn sm icon danger"
                aria-label="Verwijderen"
                onClick={() => update((dd) => {
                  dd.calendars = dd.calendars.filter((x) => x.id !== c.id);
                  dd.appointments = dd.appointments.filter((a) => a.calendarId !== c.id);
                })}
              >
                <Trash2 size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="card" style={{ padding: 16 }}>
        <div style={{ fontWeight: 700, marginBottom: 10 }}>
          <Link2 size={15} /> Agenda koppelen of toevoegen
        </div>
        <div className="grid2">
          <Field label="Naam">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Bijv. Sportclub" />
          </Field>
          <Field label="Kleur">
            <input className="input" type="color" value={color} onChange={(e) => setColor(e.target.value)} />
          </Field>
        </div>
        <Field label="Link (abonnement, .ics of webcal://)">
          <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/agenda.ics" />
        </Field>
        <div className="row" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
          <button
            className="btn"
            onClick={() => {
              if (!name.trim()) return toast('Geef de agenda eerst een naam.', 'fout');
              update((dd) => {
                dd.calendars.push({ id: uid(), name: name.trim(), color, visible: true, kind: 'eigen' });
              });
              setName('');
              toast('Agenda toegevoegd');
            }}
          >
            <Plus size={14} /> Lege agenda
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>.ics-bestand kiezen</button>
          <button className="btn primary" disabled={busy || !url.trim()} onClick={() => void subscribe()}>
            {busy ? 'Koppelen…' : 'Koppelen via link'}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".ics,text/calendar"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const text = await f.text();
            if (!name.trim()) setName(f.name.replace(/\.ics$/i, ''));
            setPendingFile(text);
          }}
        />
        {pendingFile && (
          <div className="row" style={{ marginTop: 10 }}>
            <span className="muted small">Bestand gelezen.</span>
            <button className="btn sm primary" onClick={() => { void subscribe(pendingFile); setPendingFile(null); }}>Toevoegen</button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function Verantwoorden() {
  const d = useData();
  const open = openVerantwoordingen(d);
  const [idx, setIdx] = useState(0);
  const cur = open[Math.min(idx, open.length - 1)];
  const quick = (o: Occ) =>
    update((dd) => {
      dd.verantwoordingen[o.key] = {
        key: o.key, date: o.date, subject: o.appt.subject ?? o.appt.title, lesNr: o.lesNr, status: 'aanwezig', huiswerkVergeten: false,
        materiaalVergeten: false, mobiel: false, ziek: false, vrijstelling: false, geoorloofd: true, reden: '', notitie: '', personIds: [],
      };
    });
  return (
    <>
      <PageHead title="Verantwoorden" crumb="Agenda" actions={<button className="btn" onClick={() => go('agenda')}><CalendarDays size={16} /> Terug naar agenda</button>} />
      <div className="split right">
        <Card title={cur ? `${cur.lesNr ? `${cur.lesNr}e uur · ` : ''}${cur.appt.title}` : 'Alles verantwoord'} sub={cur ? `${fmtLong(cur.date)} · ${cur.start}–${cur.end}${cur.appt.location ? ` · ${cur.appt.location}` : ''}` : undefined}>
          {cur ? (
            <>
              <div className="row" style={{ marginBottom: 14 }}>
                <span className="pill orange">Nog {open.length} te verantwoorden</span>
                <div className="progress" style={{ flex: 1, minWidth: 120 }}>
                  <div style={{ width: `${Math.max(4, 100 - (open.length / Math.max(1, open.length + Object.keys(d.verantwoordingen).length)) * 100)}%` }} />
                </div>
              </div>
              <VerantwoordForm key={cur.key} occ={cur} compact={false} />
              <div className="row" style={{ marginTop: 10, justifyContent: 'space-between' }}>
                <button className="btn ghost" disabled={idx === 0} onClick={() => setIdx(Math.max(0, idx - 1))}>
                  <ChevronLeft size={16} /> Vorige
                </button>
                <div className="row">
                  <button className="btn" onClick={() => quick(cur)}>
                    <Check size={16} /> Snel: aanwezig
                  </button>
                  <button className="btn ghost" onClick={() => setIdx((i) => (i + 1) % Math.max(1, open.length))}>
                    Overslaan <SkipForward size={16} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <Empty text="Je hebt alle lessen verantwoord." action="Naar de agenda" onAction={() => go('agenda')} />
          )}
        </Card>
        <Card title="Wachtrij" sub="Oudste eerst">
          <ul className="list" style={{ maxHeight: 520, overflow: 'auto' }}>
            {open.map((o, i) => (
              <li key={o.key} style={{ cursor: 'pointer', fontWeight: o.key === cur?.key ? 700 : 400 }} onClick={() => setIdx(i)}>
                <span className="pill">{o.lesNr ?? '–'}</span>
                <span style={{ flex: 1 }}>{o.appt.title}</span>
                <span className="small muted">{DAYS_SHORT[weekday(o.date)]} {parseIso(o.date).getDate()}</span>
              </li>
            ))}
          </ul>
          {!open.length && <div className="empty">Leeg</div>}
        </Card>
      </div>
    </>
  );
}

export default function Agenda() {
  const route = useRoute();
  if (route[1] === 'verantwoorden') return <Verantwoorden />;
  return <AgendaMain />;
}

function AgendaMain() {
  const d = useData();
  const route = useRoute();
  const [cursor, setCursor] = useState(today());
  const view: View = (['dag', 'schoolweek', 'week', 'maand'] as View[]).includes(route[1] as View) ? (route[1] as View) : d.settings.agendaView;
  const [occ, setOcc] = useState<Occ | null>(null);
  const [newAt, setNewAt] = useState<{ date: string; start?: string; end?: string } | null>(null);
  const [cals, setCals] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const open = openVerantwoordingen(d).length;

  const setView = (v: View) => {
    update((dd) => {
      dd.settings.agendaView = v;
    });
    go(`agenda/${v}`);
  };

  const days = useMemo(() => {
    if (view === 'dag') return [cursor];
    const mon = startOfWeek(cursor);
    return Array.from({ length: view === 'schoolweek' ? 5 : 7 }, (_, i) => addDays(mon, i));
  }, [view, cursor]);

  const step = (dir: number) => {
    if (view === 'dag') {
      let n = addDays(cursor, dir);
      setCursor(n);
      return;
    }
    if (view === 'maand') {
      const dt = parseIso(cursor);
      dt.setDate(1);
      dt.setMonth(dt.getMonth() + dir);
      setCursor(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`);
      return;
    }
    setCursor(addDays(cursor, 7 * dir));
  };

  const t = today();
  const occs = view === 'maand' ? [] : occurrences(d, days[0], days[days.length - 1]);
  const lessonStart = Math.min(...d.settings.lessons.map((l) => toMin(l.start)), 8 * 60);
  const minStart = Math.min(lessonStart - 30, ...occs.map((o) => toMin(o.start)));
  const maxEnd = Math.max(17 * 60, ...occs.map((o) => toMin(o.end)));
  const startMin = Math.max(0, Math.floor(minStart / 60) * 60);
  const endMin = Math.min(24 * 60, Math.ceil(maxEnd / 60) * 60);
  const height = (endMin - startMin) * PX;
  const hours: number[] = [];
  for (let m = startMin; m <= endMin; m += 60) hours.push(m);
  const nowM = toMin(nowTime());

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, (lessonStart - 20 - startMin) * PX);
  }, [view]);

  const monthTitle = (() => {
    const dt = parseIso(view === 'maand' ? cursor : days[0]);
    return `${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
  })();

  const cols = `56px repeat(${days.length}, minmax(${view === 'dag' ? 0 : 110}px, 1fr))`;

  return (
    <>
      <PageHead
        title="Agenda"
        crumb="Agenda"
        actions={
          <>
            {open > 0 && (
              <button className="btn" onClick={() => go('agenda/verantwoorden')}>
                <span className="pill orange">{open}</span> te verantwoorden
              </button>
            )}
            <button className="btn outline" onClick={() => window.print()}>
              <Printer size={16} /> Afdrukken
            </button>
            <button className="btn primary" onClick={() => setNewAt({ date: view === 'maand' ? t : days.includes(t) ? t : days[0] })}>
              <Plus size={16} /> Nieuwe afspraak
            </button>
          </>
        }
      />
      <div className="cal-toolbar">
        <button className="btn outline" onClick={() => setCursor(t)}>Vandaag</button>
        <button className="btn ghost icon" onClick={() => step(-1)} aria-label="Vorige">
          <ChevronLeft size={22} />
        </button>
        <button className="btn ghost icon" onClick={() => step(1)} aria-label="Volgende">
          <ChevronRight size={22} />
        </button>
        <span className="month">{monthTitle}</span>
        {view !== 'maand' && <span className="week-pill">week {isoWeek(days[0])}</span>}
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => setCals(true)}>
          <CalendarDays size={16} /> Agenda's
        </button>
        <select className="select" style={{ width: 170, height: 42 }} value={view} onChange={(e) => setView(e.target.value as View)}>
          <option value="dag">Dag</option>
          <option value="schoolweek">Schoolweek</option>
          <option value="week">Week</option>
          <option value="maand">Maand</option>
        </select>
      </div>
      <div className="row small" style={{ marginBottom: 10 }}>
        {d.calendars.map((c) => (
          <label key={c.id} className="check">
            <input
              type="checkbox"
              checked={c.visible}
              onChange={() => update((dd) => {
                const x = dd.calendars.find((y) => y.id === c.id);
                if (x) x.visible = !x.visible;
              })}
              style={{ accentColor: c.color }}
            />
            {c.name}
          </label>
        ))}
      </div>
      {view === 'maand' ? (
        <MonthView cursor={cursor} onPick={(day) => { setCursor(day); setView('dag'); }} />
      ) : (
        <div className="card cal">
          <div style={{ overflowX: 'auto' }}>
            <div style={{ minWidth: view === 'dag' ? 0 : days.length * 110 + 56 }}>
              <div className="cal-head" style={{ gridTemplateColumns: cols }}>
                <div style={{ borderLeft: 0 }} />
                {days.map((day) => (
                  <div key={day} className={day === t ? 'today' : ''}>
                    {DAYS_SHORT[weekday(day)]} {String(parseIso(day).getDate()).padStart(2, '0')}
                  </div>
                ))}
              </div>
              <div className="cal-allday" style={{ gridTemplateColumns: cols }}>
                <div style={{ borderLeft: 0 }} />
                {days.map((day) => (
                  <div key={day}>
                    {deadlinesOn(d, day).map((x) => (
                      <span key={x.id} className={`deadline-chip ${x.done ? 'done' : ''}`} title={x.label}>
                        {x.kind === 'toets' ? '📝' : x.kind === 'huiswerk' ? '📘' : x.kind === 'project' ? '💼' : '✓'} {x.label}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
              <div className="cal-scroll" ref={scroller}>
                <div className="cal-body" style={{ gridTemplateColumns: cols, height }}>
                  <div className="cal-times">
                    {hours.map((m) => (
                      <span key={m} className="cal-time" style={{ top: (m - startMin) * PX }}>
                        {m > startMin && m < endMin ? `${Math.floor(m / 60)}:00` : ''}
                      </span>
                    ))}
                  </div>
                  {days.map((day) => {
                    const evs = occs.filter((o) => o.date === day);
                    const lay = layout(evs);
                    return (
                      <div
                        key={day}
                        className="cal-col"
                        onClick={(e) => {
                          if (e.target !== e.currentTarget) return;
                          const y = e.nativeEvent.offsetY;
                          const m = Math.round((startMin + y / PX) / 15) * 15;
                          const slot = d.settings.lessons.find((l) => m >= toMin(l.start) && m < toMin(l.end));
                          setNewAt({ date: day, start: slot?.start ?? fromMin(m), end: slot?.end ?? fromMin(m + 60) });
                        }}
                      >
                        {hours.map((m) => (
                          <div key={m} className="cal-line" style={{ top: (m - startMin) * PX }} />
                        ))}
                        {d.settings.breaks.map((b) => (
                          <div key={b.start} className="cal-break" style={{ top: (toMin(b.start) - startMin) * PX, height: (toMin(b.end) - toMin(b.start)) * PX }} title={b.label} />
                        ))}
                        {day === t && nowM >= startMin && nowM <= endMin && <div className="cal-now" style={{ top: (nowM - startMin) * PX }} />}
                        {evs.map((o) => {
                          const l = lay.get(o.key) ?? { col: 0, cols: 1 };
                          const color = o.appt.isLesson ? 'var(--lesson-line)' : o.cal?.color ?? 'var(--blue)';
                          const v = d.verantwoordingen[o.key];
                          const hw = d.school.filter((s) => s.date === o.date && s.subject === (o.appt.subject ?? o.appt.title));
                          const h = Math.max(22, (toMin(o.end) - toMin(o.start)) * PX - 3);
                          return (
                            <button
                              key={o.key}
                              className={`ev ${o.cancelled ? 'cancelled' : ''}`}
                              style={{
                                top: (toMin(o.start) - startMin) * PX + 1,
                                height: h,
                                left: `calc(${(l.col / l.cols) * 100}% + 4px)`,
                                width: `calc(${100 / l.cols}% - 8px)`,
                                right: 'auto',
                                borderLeftColor: color,
                                background: o.appt.isLesson ? undefined : `color-mix(in srgb, ${o.cal?.color ?? '#1f97f9'} 14%, white)`,
                              }}
                              onClick={() => setOcc(o)}
                              title={`${o.appt.title} ${o.start}-${o.end}`}
                            >
                              <div className="t">
                                {o.lesNr && o.appt.isLesson ? <span className="nr" style={{ background: color }}>{o.lesNr}</span> : null}
                                <span className="title">{o.appt.title}</span>
                              </div>
                              {h > 40 && (
                                <div className="m">
                                  {shortTime(o.start)} - {shortTime(o.end)}
                                  {o.appt.location ? ` • ${o.appt.location}` : ''}
                                </div>
                              )}
                              <span className="flags">
                                {hw.length > 0 && (
                                  <span className="flag" style={{ background: hw.some((x) => x.kind === 'toets') ? 'var(--orange)' : 'var(--blue-2)' }}>
                                    <BookOpen size={11} />
                                  </span>
                                )}
                                {v && (
                                  <span className="flag" style={{ background: v.status === 'aanwezig' ? 'var(--green)' : 'var(--red)' }} title={v.status}>
                                    {v.status === 'aanwezig' ? <Check size={11} /> : <X size={11} />}
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {occ && <EventModal occ={occ} onClose={() => setOcc(null)} />}
      {newAt && <EventModal newAt={newAt} onClose={() => setNewAt(null)} />}
      {cals && <Calendars onClose={() => setCals(false)} />}
    </>
  );
}

function MonthView({ cursor, onPick }: { cursor: string; onPick: (d: string) => void }) {
  const d = useData();
  const first = `${cursor.slice(0, 7)}-01`;
  const start = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const occs = occurrences(d, cells[0], cells[41]);
  const t = today();
  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <div className="month-grid">
        {['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((x) => (
          <div key={x} className="mh">{x}</div>
        ))}
        {cells.map((c) => {
          const evs = occs.filter((o) => o.date === c && !o.appt.isLesson);
          const lessons = occs.filter((o) => o.date === c && o.appt.isLesson && !o.cancelled).length;
          const dl = deadlinesOn(d, c).filter((x) => !x.done);
          return (
            <div key={c} className={`month-cell ${c.slice(0, 7) !== cursor.slice(0, 7) ? 'other' : ''} ${c === t ? 'today' : ''}`} onClick={() => onPick(c)}>
              <span className="dn">{parseIso(c).getDate()}</span>
              {dl.slice(0, 2).map((x) => (
                <span key={x.id} className="deadline-chip">{x.label}</span>
              ))}
              {lessons > 0 && <span className="mev">{lessons} lessen</span>}
              {evs.slice(0, 3).map((o) => (
                <span key={o.key} className="mev" style={{ borderLeftColor: o.cal?.color, textDecoration: o.cancelled ? 'line-through' : undefined }}>
                  {o.start} {o.appt.title}
                </span>
              ))}
              {evs.length > 3 && <span className="small muted">+{evs.length - 3}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
