import { useEffect, useMemo, useRef, useState } from 'react';
import { Ban, CalendarDays, CalendarX2, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, FileCheck, Link2, Maximize2, Settings2, MapPin, NotebookText, Plus, Printer, RefreshCw, SkipForward, Trash2, TriangleAlert, Undo2, User, UserX, Users, X } from 'lucide-react';
import EventModal, { VerantwoordForm } from '../components/EventModal';
import { Card, Empty, Field, go, Modal, PageHead, useRoute } from '../components/ui';
import { deadlinesOn, Occ, occurrences, openVerantwoordingen, setCancelled } from '../lib/agenda';
import { syncRooster, VervallenModal } from '../components/Rooster';
import { addDays, capital, DAYS_SHORT, fmtLong, fromMin, isoWeek, MONTHS, nowTime, parseIso, shortTime, startOfWeek, toMin, today, uid, weekday } from '../lib/dates';
import { fetchIcs, parseIcs } from '../lib/ics';
import { toast, update, useData } from '../lib/store';
import { Settings } from '../lib/types';
import LesDetails from './LesDetails';

type View = Settings['agendaView'];
const PX = 66.5 / 60;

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
  const [color, setColor] = useState('#3a86ee');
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
            {c.kind === 'rooster' && (
              c.url ? (
                <button className="btn sm icon" aria-label="Rooster bijwerken" title="Rooster bijwerken" onClick={() => void syncRooster()}>
                  <RefreshCw size={14} />
                </button>
              ) : (
                <button className="btn sm" onClick={() => { onClose(); go('instellingen/rooster'); }}>
                  <Link2 size={14} /> Koppelen
                </button>
              )
            )}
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
        <Card title={cur ? `${cur.lesLabel ? `${cur.lesLabel.replace('-', 'e–')}e uur · ` : ''}${cur.appt.title}` : 'Alles verantwoord'} sub={cur ? `${fmtLong(cur.date)} · ${cur.start}–${cur.end}${cur.appt.location ? ` · ${cur.appt.location}` : ''}` : undefined}>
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
                  <button
                    className="btn"
                    title="De les ging niet door, dan hoef je niets te verantwoorden"
                    onClick={() => {
                      update((dd) => setCancelled(dd, cur.appt.id, cur.date, true));
                      toast(`${cur.appt.title} is vervallen`, 'info');
                    }}
                  >
                    <Ban size={16} /> Les vervallen
                  </button>
                  <button className="btn" onClick={() => quick(cur)}>
                    <Check size={16} /> Snel: aanwezig
                  </button>
                  {open.length > 1 && (
                    <button
                      className="btn"
                      title="Alle openstaande lessen als aanwezig verantwoorden"
                      onClick={() => {
                        for (const o of open) quick(o);
                        toast(`${open.length} lessen verantwoord als aanwezig`);
                      }}
                    >
                      <Check size={16} /> Alles aanwezig ({open.length})
                    </button>
                  )}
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
                <span className="pill">{o.lesLabel ?? '–'}</span>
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
  if (route[1] === 'les' && route[2]) return <LesDetails occKey={decodeURIComponent(route[2])} />;
  return <AgendaMain />;
}

function AgendaMain() {
  const d = useData();
  const route = useRoute();
  const [cursor, setCursor] = useState(today());
  const view: View = (['dag', 'schoolweek', 'week', 'maand'] as View[]).includes(route[1] as View) ? (route[1] as View) : d.settings.agendaView;
  const [occ, setOcc] = useState<Occ | null>(null);
  const [pop, setPop] = useState<{ occ: Occ; rect: DOMRect } | null>(null);
  const [newAt, setNewAt] = useState<{ date: string; start?: string; end?: string } | null>(null);
  const [cals, setCals] = useState(false);
  const [vervallen, setVervallen] = useState(false);
  const [side, setSide] = useState(() => localStorage.getItem('intranet.agendaSide') === 'open');
  const [allDayOpen, setAllDayOpen] = useState(false);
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

  const cols = `46px repeat(${days.length}, minmax(${view === 'dag' ? 0 : 110}px, 1fr))`;

  return (
    <>
      <PageHead
        title="Agenda"
        crumb="Agenda"
        band
        actions={
          <>
            {open > 0 && (
              <button className="btn" onClick={() => go('agenda/verantwoorden')}>
                <span className="pill orange">{open}</span> verantwoorden
              </button>
            )}
            <button className="btn outline" onClick={() => setVervallen(true)}>
              <CalendarX2 size={16} /> Laten vervallen
            </button>
            <button className="btn outline" onClick={() => window.print()}>
              <Printer size={16} /> Afdrukken
            </button>
            <button className="btn primary" onClick={() => setNewAt({ date: view === 'maand' ? t : days.includes(t) ? t : days[0] })}>
              <Plus size={16} /> Nieuwe afspraak
            </button>
          </>
        }
      />
      <div className={`agenda-wrap ${side ? 'side-open' : ''}`}>
      <button
        className="cal-tab"
        onClick={() => {
          localStorage.setItem('intranet.agendaSide', side ? 'dicht' : 'open');
          setSide(!side);
        }}
        title={side ? 'Maandkalender inklappen' : 'Maandkalender uitklappen'}
        aria-label={side ? 'Maandkalender inklappen' : 'Maandkalender uitklappen'}
        aria-expanded={side}
      >
        {side ? <ChevronLeft size={14} /> : <CalendarDays size={14} />}
      </button>
      {side && (
        <aside className="agenda-side">
          <MiniMonth
            selected={days}
            onPick={(day) => {
              setCursor(day);
              if (view === 'maand') setView('schoolweek');
            }}
          />
          <button className="linkbtn side-link" onClick={() => setCals(true)}>
            <Settings2 size={14} /> Agenda's tonen en koppelen
          </button>
        </aside>
      )}
      <div className="agenda-main">
      <div className="cal-toolbar">
        <button className="m-today" onClick={() => setCursor(t)}>Vandaag</button>
        <button className="m-arrow" onClick={() => step(-1)} aria-label="Vorige">
          <ChevronLeft size={22} />
        </button>
        <button className="m-arrow" onClick={() => step(1)} aria-label="Volgende">
          <ChevronRight size={22} />
        </button>
        <span className="month">{monthTitle}</span>
        {view !== 'maand' && <span className="week-pill">week {isoWeek(days[0])}</span>}
        <span style={{ flex: 1 }} />
        <select className="select m-view" value={view} onChange={(e) => setView(e.target.value as View)}>
          <option value="dag">Dag</option>
          <option value="schoolweek">Schoolweek</option>
          <option value="week">Week</option>
          <option value="maand">Maand</option>
        </select>
        <button className="m-gear" onClick={() => setCals(true)} title="Agenda's tonen en koppelen" aria-label="Agenda-instellingen">
          <Settings2 size={18} />
        </button>
      </div>
      {view === 'maand' ? (
        <MonthView cursor={cursor} onPick={(day) => { setCursor(day); setView('dag'); }} />
      ) : (
        <div className="card cal">
          <div style={{ overflowX: 'auto' }}>
            <div style={{ minWidth: view === 'dag' ? 0 : days.length * 110 + 46 }}>
              <div className="cal-head" style={{ gridTemplateColumns: cols }}>
                <div style={{ borderLeft: 0 }} />
                {days.map((day) => (
                  <div key={day} className={day === t ? 'today' : ''}>
                    {DAYS_SHORT[weekday(day)]} {String(parseIso(day).getDate()).padStart(2, '0')}
                  </div>
                ))}
              </div>
              <div className={`cal-allday ${allDayOpen ? 'open' : ''}`} style={{ gridTemplateColumns: cols }}>
                <div style={{ borderLeft: 0 }} className="allday-toggle">
                  <button onClick={() => setAllDayOpen(!allDayOpen)} aria-label={allDayOpen ? 'Deadlines inklappen' : 'Deadlines uitklappen'}>
                    {allDayOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                </div>
                {days.map((day) => {
                  const dl = deadlinesOn(d, day);
                  return (
                    <div key={day}>
                      {allDayOpen || dl.length <= 1 ? (
                        dl.map((x) => (
                          <span key={x.id} className={`deadline-chip ${x.done ? 'done' : ''}`} title={x.label}>
                            {x.label}
                          </span>
                        ))
                      ) : (
                        <button className="deadline-chip more" onClick={() => setAllDayOpen(true)}>
                          +{dl.length} deadlines <ChevronDown size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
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
                        {day === days[0] && days.includes(t) && nowM >= startMin && nowM <= endMin && <span className="cal-now-label" style={{ top: (nowM - startMin) * PX }}>{fromMin(nowM)}</span>}
                        {evs.map((o) => {
                          const l = lay.get(o.key) ?? { col: 0, cols: 1 };
                          const color = o.appt.isLesson ? 'var(--lesson-line)' : o.cal?.color ?? 'var(--blue)';
                          const v = d.verantwoordingen[o.key];
                          const hw = d.school.filter((s) => s.date === o.date && s.subject === (o.appt.subject ?? o.appt.title));
                          const h = Math.max(22, (toMin(o.end) - toMin(o.start)) * PX - 5);
                          return (
                            <button
                              key={o.key}
                              className={`ev ${o.cancelled ? 'cancelled' : ''} ${pop?.occ.key === o.key ? 'sel' : ''}`}
                              style={{
                                top: (toMin(o.start) - startMin) * PX + 1,
                                height: h,
                                left: `calc(${(l.col / l.cols) * 100}% + 4px)`,
                                width: `calc(${100 / l.cols}% - ${l.cols > 1 ? 6 : 12}px)`,
                                right: 'auto',
                                borderLeftColor: color,
                                background: o.appt.isLesson ? undefined : `color-mix(in srgb, ${o.cal?.color ?? '#1f97f9'} 14%, white)`,
                              }}
                              onClick={(e) => setPop({ occ: o, rect: e.currentTarget.getBoundingClientRect() })}
                              title={`${o.appt.title} ${o.start}-${o.end}`}
                            >
                              <div className="t">
                                {o.lesLabel && o.appt.isLesson ? <span className="nr" style={{ background: color }}>{o.lesLabel}</span> : null}
                                <span className="title">{o.appt.title}</span>
                              </div>
                              {h > 40 && (
                                <div className="m">
                                  {shortTime(o.start)} - {shortTime(o.end)}
                                  {o.appt.location ? ` • ${o.appt.location}` : ''}
                                </div>
                              )}
                              <span className="flags">
                                {v && v.status !== 'aanwezig' && (
                                  <span className="flag abs" title={v.status}>
                                    <UserX size={12} />
                                  </span>
                                )}
                                {v && v.status === 'aanwezig' && (
                                  <span className="flag ok" title="aanwezig">
                                    <Check size={11} />
                                  </span>
                                )}
                                {hw.length > 0 && (
                                  <span className={`flag ${hw.some((x) => x.kind === 'toets') ? 'toets' : 'hw'}`} title={hw.map((x) => x.title).join(', ')}>
                                    {hw.some((x) => x.kind === 'toets') ? <FileCheck size={12} strokeWidth={2.4} /> : <NotebookText size={12} strokeWidth={2.4} />}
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
      </div>
      </div>
      {pop && <LessonPopover occ={pop.occ} rect={pop.rect} onClose={() => setPop(null)} onExpand={() => { const k = pop.occ; setPop(null); if (k.appt.isLesson) go(`agenda/les/${encodeURIComponent(k.key)}`); else setOcc(k); }} />}
      {occ && <EventModal occ={occ} onClose={() => setOcc(null)} />}
      {newAt && <EventModal newAt={newAt} onClose={() => setNewAt(null)} />}
      {cals && <Calendars onClose={() => setCals(false)} />}
      {vervallen && <VervallenModal onClose={() => setVervallen(false)} from={days.includes(t) ? t : days[0]} />}
    </>
  );
}

const STATUS_TEXT: Record<string, string> = { absent: 'absent', 'te laat': 'te laat', uitgestuurd: 'uitgestuurd', aanwezig: 'aanwezig' };

function LessonPopover({ occ: o, rect, onClose, onExpand }: { occ: Occ; rect: DOMRect; onClose: () => void; onExpand: () => void }) {
  const d = useData();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const W = Math.min(390, window.innerWidth - 16);
  const leftSide = rect.left - W - 12 >= 8;
  const left = leftSide ? rect.left - W - 12 : Math.min(rect.right + 12, window.innerWidth - W - 8);
  const top = Math.max(8, Math.min(rect.top - 70, window.innerHeight - 440));
  const arrowTop = Math.max(16, Math.min(rect.top + rect.height / 2 - top, 400));
  const v = d.verantwoordingen[o.key];
  const persons = o.appt.personIds.map((id) => d.persons.find((p) => p.id === id)).filter((p) => p !== undefined);
  const tasks = d.school.filter((s) => s.date === o.date && s.subject === (o.appt.subject ?? o.appt.title));
  const day = parseIso(o.date);
  const dayText = `${fmtLong(o.date).split(' ')[0]} ${day.getDate()} ${MONTHS[day.getMonth()]}`;
  return (
    <>
      <div className="pop-scrim" onClick={onClose} />
      <div className="lesson-pop" style={{ left, top, width: W }} role="dialog" aria-label={o.appt.title}>
        <span className={`pop-arrow ${leftSide ? 'right' : 'left'}`} style={{ top: arrowTop }} />
        <div className="pop-head">
          {o.lesLabel && o.appt.isLesson ? <span className="nr">{o.lesLabel}</span> : null}
          <h3>{o.appt.title}</h3>
          <button className="pop-icon" onClick={onExpand} aria-label="Uitvouwen" title="Alles bekijken en verantwoorden">
            <Maximize2 size={18} />
          </button>
          <button className="pop-icon" onClick={onClose} aria-label="Sluiten">
            <X size={20} />
          </button>
        </div>
        <div className="pop-chips">
          {persons.map((p) => (
            <span key={p.id} className="pop-chip"><User size={13} /> {p.name}</span>
          ))}
          {o.cal && <span className="pop-chip"><Users size={13} /> {o.cal.name}</span>}
        </div>
        {o.cancelled && (
          <div className="pop-alert"><TriangleAlert size={18} /><div>Deze les vervalt</div></div>
        )}
        {v && v.status !== 'aanwezig' && (
          <div className="pop-alert">
            <TriangleAlert size={18} />
            <div>
              Je was deze les {v.status === 'absent' ? `${v.geoorloofd ? 'geoorloofd' : 'ongeoorloofd'} ` : ''}{STATUS_TEXT[v.status]}
              {(v.reden || v.notitie) && <div>{v.reden || v.notitie}</div>}
            </div>
          </div>
        )}
        <div className="pop-sep" />
        <div className="pop-row"><Clock size={18} /> {dayText} • {shortTime(o.start)} - {shortTime(o.end)}</div>
        {o.appt.location && <div className="pop-row"><MapPin size={18} /> {o.appt.location}</div>}
        {!o.cancelled && o.appt.isLesson && (
          <div className="pop-row">
            <Check size={18} />
            <button className="linkbtn" onClick={onExpand}>
              {v ? `Verantwoord (${v.status}): aanpassen` : o.date <= today() ? 'Nog niet verantwoord: nu verantwoorden' : 'Vooraf verantwoorden'}
            </button>
          </div>
        )}
        {!o.appt.plannerSessionId && (
          <div className="pop-row">
            {o.cancelled ? <Undo2 size={18} /> : <Ban size={18} />}
            <button
              className="linkbtn"
              onClick={() => {
                update((dd) => setCancelled(dd, o.appt.id, o.date, !o.cancelled));
                toast(o.cancelled ? `${o.appt.title} gaat weer door` : `${o.appt.title} vervalt`, 'info');
                onClose();
              }}
            >
              {o.cancelled ? 'Gaat toch door' : o.appt.isLesson ? 'Les laten vervallen' : 'Laten vervallen'}
            </button>
          </div>
        )}
        {(tasks.length > 0 || o.appt.note) && <div className="pop-sep" />}
        {tasks.length > 0 && (
          <>
            <div className="pop-label">Taak</div>
            {tasks.map((x) => (
              <div key={x.id} className="pop-task-row">
                <NotebookText size={22} />
                <button className="pop-task" onClick={() => go('school')}>
                  <span>
                    <span className={`hw-pill ${x.kind === 'toets' ? 'toets' : ''}`}>{x.kind === 'toets' ? <FileCheck size={12} /> : <NotebookText size={12} />} {x.kind === 'toets' ? 'Toets' : 'Huiswerk'}</span>
                    <span className="pop-task-t">{x.title}</span>
                  </span>
                  <ChevronRight size={20} />
                </button>
              </div>
            ))}
          </>
        )}
        {o.appt.note && <p className="pop-note">{o.appt.note}</p>}
      </div>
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

function MiniMonth({ selected, onPick }: { selected: string[]; onPick: (d: string) => void }) {
  const [month, setMonth] = useState(() => (selected[0] ?? today()).slice(0, 7));
  const first = `${month}-01`;
  const start = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const dt = parseIso(first);
  const t = today();
  const move = (dir: number) => {
    const n = new Date(dt.getFullYear(), dt.getMonth() + dir, 1);
    setMonth(`${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`);
  };
  const rows = Array.from({ length: 6 }, (_, r) => cells.slice(r * 7, r * 7 + 7)).filter((row) => row.some((c) => c.slice(0, 7) === month));
  return (
    <div className="mini-month">
      <div className="mm-head">
        <button onClick={() => move(-1)} aria-label="Vorige maand"><ChevronLeft size={18} /></button>
        <button className="mm-title" onClick={() => { setMonth(t.slice(0, 7)); onPick(t); }} title="Naar vandaag">
          {capital(MONTHS[dt.getMonth()])} {dt.getFullYear()}
        </button>
        <button onClick={() => move(1)} aria-label="Volgende maand"><ChevronRight size={18} /></button>
      </div>
      <div className="mm-grid">
        {['MA', 'DI', 'WO', 'DO', 'VR', 'ZA', 'ZO'].map((x) => (
          <span key={x} className="mm-dow">{x}</span>
        ))}
        {rows.map((row) =>
          row.map((c) => (
            <button
              key={c}
              className={`mm-day ${c.slice(0, 7) !== month ? 'out' : ''} ${selected.includes(c) ? 'in-week' : ''} ${c === t ? 'today' : ''}`}
              onClick={() => onPick(c)}
            >
              {parseIso(c).getDate()}
            </button>
          )),
        )}
      </div>
    </div>
  );
}
